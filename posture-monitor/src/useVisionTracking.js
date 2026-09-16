import { useCallback, useEffect, useRef, useState } from 'react';
import { measurePose } from './postureMath.js';

const BASE = import.meta.env.BASE_URL;
const CONNECTIONS = [[0,2],[0,5],[2,7],[5,8],[7,11],[8,12],[11,12]];
const FACE_PATHS = [
  [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109,10],
  [33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246,33],
  [362,382,381,380,374,373,390,249,263,466,388,387,386,385,384,398,362],
  [61,146,91,181,84,17,314,405,321,375,291,308,324,318,402,317,14,87,178,88,95,78,61]
];

function drawFaceMesh(canvas, landmarks) {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width * Math.min(devicePixelRatio, 1.5)));
  const height = Math.max(1, Math.round(rect.height * Math.min(devicePixelRatio, 1.5)));
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, width, height);
  if (!landmarks?.length) return;
  const xs = landmarks.map((point) => point.x);
  const ys = landmarks.map((point) => point.y);
  const minX = Math.min(...xs); const maxX = Math.max(...xs);
  const minY = Math.min(...ys); const maxY = Math.max(...ys);
  const scale = Math.min(width / Math.max(maxX - minX, 0.01), height / Math.max(maxY - minY, 0.01)) * 0.72;
  const centerX = (minX + maxX) / 2; const centerY = (minY + maxY) / 2;
  const project = (point) => ({ x: width / 2 + (0.5 - point.x + centerX - 0.5) * scale, y: height / 2 + (point.y - centerY) * scale });
  context.globalCompositeOperation = 'lighter';
  landmarks.forEach((point, index) => {
    if (index % 2) return;
    const p = project(point);
    const depth = Math.max(0.18, Math.min(1, 0.55 - (point.z || 0) * 3));
    context.fillStyle = `rgba(66,235,239,${depth})`;
    context.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4);
  });
  context.lineWidth = 1.4;
  context.strokeStyle = 'rgba(65,226,235,.55)';
  FACE_PATHS.forEach((path) => {
    context.beginPath();
    path.forEach((index, order) => { const p = project(landmarks[index]); if (order) context.lineTo(p.x, p.y); else context.moveTo(p.x, p.y); });
    context.stroke();
  });
  context.globalCompositeOperation = 'source-over';
}

function drawTracking(canvas, video, landmarks) {
  if (!canvas) return;
  const width = video.videoWidth || 1280;
  const height = video.videoHeight || 720;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, width, height);
  if (!landmarks) return;
  context.strokeStyle = 'rgba(65,225,235,.82)';
  context.fillStyle = '#48edf2';
  context.lineWidth = Math.max(2, width / 560);
  CONNECTIONS.forEach(([from, to]) => {
    const a = landmarks[from];
    const b = landmarks[to];
    if (!a || !b) return;
    context.beginPath();
    context.moveTo((1 - a.x) * width, a.y * height);
    context.lineTo((1 - b.x) * width, b.y * height);
    context.stroke();
  });
  [0,2,5,7,8,11,12].forEach((index) => {
    const point = landmarks[index];
    if (!point) return;
    context.beginPath();
    context.arc((1 - point.x) * width, point.y * height, index === 0 ? 8 : 5, 0, Math.PI * 2);
    context.fill();
  });
}

export function useVisionTracking(onFrame) {
  const videoRef = useRef(null);
  const overlayRef = useRef(null);
  const meshRef = useRef(null);
  const streamRef = useRef(null);
  const poseRef = useRef(null);
  const faceRef = useRef(null);
  const frameRef = useRef(0);
  const callbackRef = useRef(onFrame);
  const lastVideoTimeRef = useRef(-1);
  const lastInferenceRef = useRef(0);
  const blinkClosedRef = useRef(false);
  const [devices, setDevices] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [modelState, setModelState] = useState('idle');
  const [error, setError] = useState('');
  callbackRef.current = onFrame;

  const refreshDevices = useCallback(async () => {
    const list = await navigator.mediaDevices.enumerateDevices();
    setDevices(list.filter((device) => device.kind === 'videoinput'));
  }, []);

  const ensureModels = useCallback(async () => {
    if (poseRef.current && faceRef.current) return;
    setModelState('loading');
    const { FaceLandmarker, FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const files = await FilesetResolver.forVisionTasks(`${BASE}wasm`);
    const [pose, face] = await Promise.all([
      PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: `${BASE}models/pose_landmarker_lite.task`, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.58,
        minPosePresenceConfidence: 0.58,
        minTrackingConfidence: 0.56
      }),
      FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: `${BASE}models/face_landmarker.task`, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        minFaceDetectionConfidence: 0.55,
        minTrackingConfidence: 0.55
      })
    ]);
    poseRef.current = pose;
    faceRef.current = face;
    setModelState('ready');
  }, []);

  const analyze = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !poseRef.current) {
      frameRef.current = requestAnimationFrame(analyze);
      return;
    }
    const now = performance.now();
    if (video.currentTime !== lastVideoTimeRef.current && now - lastInferenceRef.current > 66) {
      lastVideoTimeRef.current = video.currentTime;
      lastInferenceRef.current = now;
      const poseResult = poseRef.current.detectForVideo(video, now);
      const landmarks = poseResult.landmarks?.[0] || null;
      const metrics = measurePose(landmarks, video.videoWidth);
      drawTracking(overlayRef.current, video, landmarks);

      let blink = false;
      let faceLandmarks = null;
      if (faceRef.current) {
        const faceResult = faceRef.current.detectForVideo(video, now);
        faceLandmarks = faceResult.faceLandmarks?.[0] || null;
        drawFaceMesh(meshRef.current, faceLandmarks);
        const categories = faceResult.faceBlendshapes?.[0]?.categories || [];
        const left = categories.find((item) => item.categoryName === 'eyeBlinkLeft')?.score || 0;
        const right = categories.find((item) => item.categoryName === 'eyeBlinkRight')?.score || 0;
        const closed = left > 0.52 && right > 0.52;
        blink = closed && !blinkClosedRef.current;
        blinkClosedRef.current = closed;
      }
      callbackRef.current?.({ landmarks, metrics, blink, faceLandmarks });
    }
    frameRef.current = requestAnimationFrame(analyze);
  }, []);

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
    drawTracking(overlayRef.current, videoRef.current || {}, null);
    drawFaceMesh(meshRef.current, null);
  }, []);

  const startCamera = useCallback(async (deviceId = selectedDevice) => {
    setError('');
    try {
      stopCamera();
      await ensureModels();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } } : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setCameraActive(true);
      await refreshDevices();
      frameRef.current = requestAnimationFrame(analyze);
      return true;
    } catch (caught) {
      setModelState('error');
      setError(caught?.message || '摄像头或体态模型无法启动');
      return false;
    }
  }, [analyze, ensureModels, refreshDevices, selectedDevice, stopCamera]);

  useEffect(() => {
    refreshDevices().catch(() => {});
    return () => {
      cancelAnimationFrame(frameRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      poseRef.current?.close();
      faceRef.current?.close();
    };
  }, [refreshDevices]);

  return {
    videoRef,
    overlayRef,
    meshRef,
    devices,
    selectedDevice,
    setSelectedDevice,
    cameraActive,
    modelState,
    error,
    startCamera,
    stopCamera,
    refreshDevices
  };
}
