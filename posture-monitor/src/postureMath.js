const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z || 0) + (b.z || 0)) / 2 });
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function measurePose(points, videoWidth = 1280) {
  if (!points?.length) return null;
  const required = [0, 2, 5, 7, 8, 11, 12];
  if (required.some((index) => !points[index] || (points[index].visibility ?? 1) < 0.42)) return null;

  const nose = points[0];
  const eyeCenter = midpoint(points[2], points[5]);
  const earCenter = midpoint(points[7], points[8]);
  const shoulderCenter = midpoint(points[11], points[12]);
  const eyeDistance = Math.max(distance(points[2], points[5]), 0.01);
  const shoulderWidth = Math.max(distance(points[11], points[12]), 0.01);
  const neckLength = distance(earCenter, shoulderCenter);
  const normalizedEyePixels = eyeDistance * videoWidth;
  const focalPixels = videoWidth / (2 * Math.tan(Math.PI / 6));
  const estimatedDistanceCm = (focalPixels * 6.3) / Math.max(normalizedEyePixels, 1);

  return {
    nose,
    eyeCenter,
    shoulderCenter,
    eyeDistance,
    shoulderWidth,
    verticalRatio: neckLength / eyeDistance,
    horizontalRatio: shoulderWidth / eyeDistance,
    shoulderTilt: Math.abs(points[11].y - points[12].y) / shoulderWidth,
    headTilt: Math.abs(points[2].y - points[5].y) / eyeDistance,
    estimatedDistanceCm: clamp(estimatedDistanceCm, 20, 160)
  };
}

export function evaluatePosture(metrics, baseline) {
  if (!metrics || !baseline) return { score: 100, reasons: [], badness: 0 };
  const verticalChange = metrics.verticalRatio / Math.max(baseline.verticalRatio, 0.01);
  const horizontalChange = metrics.horizontalRatio / Math.max(baseline.horizontalRatio, 0.01);
  const distanceChange = baseline.estimatedDistanceCm / Math.max(metrics.estimatedDistanceCm, 1);
  const reasons = [];

  const headDropPenalty = Math.max(0, 0.91 - verticalChange) * 230;
  const forwardPenalty = Math.max(0, 0.9 - horizontalChange) * 205;
  const closePenalty = Math.max(0, distanceChange - 1.2) * 70;
  const shoulderPenalty = Math.max(0, metrics.shoulderTilt - Math.max(0.08, baseline.shoulderTilt + 0.045)) * 185;
  const headTiltPenalty = Math.max(0, metrics.headTilt - Math.max(0.15, baseline.headTilt + 0.08)) * 80;

  if (headDropPenalty > 8) reasons.push('低头或颈部缩短');
  if (forwardPenalty > 8 || closePenalty > 8) reasons.push('头部前伸或靠屏幕过近');
  if (shoulderPenalty > 6) reasons.push('双肩不平衡');
  if (headTiltPenalty > 5) reasons.push('头部侧倾');

  const score = clamp(100 - headDropPenalty - forwardPenalty - closePenalty - shoulderPenalty - headTiltPenalty, 0, 100);
  return { score, reasons, badness: clamp((72 - score) / 72, 0, 1) };
}

export function distanceDescription(metrics, baseline) {
  if (!metrics) return '等待检测';
  const estimate = `约 ${Math.round(metrics.estimatedDistanceCm)} cm`;
  if (!baseline) return `${estimate}，校准后显示相对变化`;
  const delta = ((metrics.estimatedDistanceCm - baseline.estimatedDistanceCm) / baseline.estimatedDistanceCm) * 100;
  if (Math.abs(delta) < 6) return `${estimate}，接近校准位置`;
  return `${estimate}，比校准位置${delta < 0 ? '近' : '远'} ${Math.round(Math.abs(delta))}%`;
}
