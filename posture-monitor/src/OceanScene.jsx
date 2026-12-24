import { memo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BOATS = {
  wooden: `${import.meta.env.BASE_URL}boats/01_wooden_rowboat.glb`,
  white: `${import.meta.env.BASE_URL}boats/02_white_dayboat.glb`,
  origami: `${import.meta.env.BASE_URL}boats/03_origami_boat.glb`
};

const PAPER_TIDE_SPRITES = {
  goldfish: 'fish-sun.png',
  'moon-jelly': 'jellyfish.png',
  'pink-coral': 'coral-branch.png',
  kelp: 'seaweed-kelp.png',
  'star-rock': 'rock-big.png',
  'pearl-lamp': 'shell.png'
};

const PAPER_TIDE_SPRITE_SIZES = {
  goldfish: [1.65, 1.05],
  'moon-jelly': [1.35, 1.55],
  'pink-coral': [1.15, 1.55],
  kelp: [1.15, 1.9],
  'star-rock': [1.2, 0.9],
  'pearl-lamp': [0.9, 0.9]
};

function createDecoration(item, textureLoader) {
  const group = new THREE.Group();
  const spriteAsset = PAPER_TIDE_SPRITES[item.id];
  const texture = textureLoader.load(`${import.meta.env.BASE_URL}paper-tide/sprites-512/${spriteAsset}`);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.renderOrder = 12;
  const [width, height] = PAPER_TIDE_SPRITE_SIZES[item.id] || [1, 1];
  sprite.scale.set(width, height, 1);
  sprite.position.y = item.id === 'moon-jelly' ? 1.05 : item.id === 'goldfish' ? 0.75 : 0.4;
  sprite.userData.baseY = sprite.position.y;
  group.add(sprite);
  group.userData.sprite = sprite;
  group.userData.texture = texture;
  group.userData.material = material;
  group.position.set(item.x, -3.86, item.z);
  return group;
}

function OceanScene({ badness, score, nose, boatSkin, placedItems = [], placementItem = null, onPlace, compact = false }) {
  const mountRef = useRef(null);
  const latestRef = useRef({ badness, score, nose, placedItems, placementItem, onPlace });
  latestRef.current = { badness, score, nose, placedItems, placementItem, onPlace };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#79c8e8');
    scene.fog = new THREE.FogExp2('#0b3550', 0.055);
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
    camera.position.set(0, compact ? 5.2 : 6.5, compact ? 9 : 11.5);
    camera.lookAt(0, 0, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.append(renderer.domElement);

    const textureLoader = new THREE.TextureLoader();
    const backdropTexture = textureLoader.load(`${import.meta.env.BASE_URL}paper-tide/backgrounds/1-water-1920x1080.png`);
    backdropTexture.colorSpace = THREE.SRGBColorSpace;
    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 14.625),
      new THREE.MeshBasicMaterial({ map: backdropTexture, transparent: true, opacity: 0.6, depthWrite: false })
    );
    backdrop.position.set(0, 0.2, -10);
    scene.add(backdrop);

    scene.add(new THREE.HemisphereLight('#dff8ff', '#032038', 2.7));
    const sun = new THREE.DirectionalLight('#fff0d2', 3.2);
    sun.position.set(-5, 8, 4);
    sun.castShadow = true;
    scene.add(sun);
    const warningLight = new THREE.PointLight('#ff4b3e', 0, 13, 2);
    warningLight.position.set(0, 2.5, 2);
    scene.add(warningLight);
    const searchLight = new THREE.SpotLight('#ffc26b', 0, 18, Math.PI / 5, 0.55, 1.2);
    searchLight.position.set(0, 4, 3);
    scene.add(searchLight);

    const waterGeometry = new THREE.PlaneGeometry(22, 22, 80, 80);
    const waterMaterial = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uDanger: { value: 0 },
        uDeep: { value: new THREE.Color('#096f99') },
        uLight: { value: new THREE.Color('#56d6e8') }
      },
      vertexShader: `
        uniform float uTime;
        uniform float uDanger;
        varying float vWave;
        void main(){
          vec3 p=position;
          float a=sin(p.x*1.35+uTime*1.4)*0.16;
          float b=cos(p.y*1.05-uTime*1.05)*0.12;
          float c=sin((p.x+p.y)*2.2+uTime*1.8)*0.035;
          p.z=a+b+c+uDanger*0.1*sin(p.x*4.0+uTime*3.5);
          vWave=p.z;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
        }
      `,
      fragmentShader: `
        uniform float uDanger;
        uniform vec3 uDeep;
        uniform vec3 uLight;
        varying float vWave;
        void main(){
          vec3 safe=mix(uDeep,uLight,smoothstep(-0.3,0.3,vWave));
          vec3 danger=mix(vec3(0.01,0.06,0.10),vec3(0.28,0.035,0.035),uDanger*0.72);
          vec3 color=mix(safe,danger,uDanger);
          gl_FragColor=vec4(color,0.94);
        }
      `
    });
    const water = new THREE.Mesh(waterGeometry, waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0;
    water.renderOrder = 2;
    scene.add(water);

    const seabed = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshStandardMaterial({ color: '#04243a', roughness: 1 })
    );
    seabed.rotation.x = -Math.PI / 2;
    seabed.position.y = -4.3;
    scene.add(seabed);

    const bubbleCount = compact ? 90 : 220;
    const bubblePositions = new Float32Array(bubbleCount * 3);
    for (let index = 0; index < bubbleCount; index += 1) {
      bubblePositions[index * 3] = (Math.random() - 0.5) * 13;
      bubblePositions[index * 3 + 1] = Math.random() * 8 - 4;
      bubblePositions[index * 3 + 2] = (Math.random() - 0.5) * 8;
    }
    const bubbleGeometry = new THREE.BufferGeometry();
    bubbleGeometry.setAttribute('position', new THREE.BufferAttribute(bubblePositions, 3));
    const bubbleMaterial = new THREE.PointsMaterial({ color: '#6de9f3', size: compact ? 0.07 : 0.1, transparent: true, opacity: 0.72 });
    const bubbles = new THREE.Points(bubbleGeometry, bubbleMaterial);
    scene.add(bubbles);

    const ecosystem = new THREE.Group();
    ecosystem.renderOrder = 10;
    scene.add(ecosystem);
    let placedSignature = '';

    const boatAnchor = new THREE.Group();
    scene.add(boatAnchor);
    const loader = new GLTFLoader();
    let loadedBoat = null;
    loader.load(BOATS[boatSkin] || BOATS.wooden, (gltf) => {
      loadedBoat = gltf.scene;
      const box = new THREE.Box3().setFromObject(loadedBoat);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      loadedBoat.position.sub(center);
      const scale = 2.4 / Math.max(size.x, size.y, size.z, 0.01);
      loadedBoat.scale.setScalar(scale);
      loadedBoat.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      boatAnchor.add(loadedBoat);
    });

    const clock = new THREE.Clock();
    let animationFrame = 0;
    const render = () => {
      const elapsed = clock.getElapsedTime();
      const current = latestRef.current;
      waterMaterial.uniforms.uTime.value = elapsed;
      waterMaterial.uniforms.uDanger.value += (current.badness - waterMaterial.uniforms.uDanger.value) * 0.045;
      water.position.y += ((current.badness * 1.7) - water.position.y) * 0.035;
      const targetX = ((current.nose?.x ?? 0.5) - 0.5) * -7;
      const targetY = 0.95 - current.badness * 2.75 + Math.sin(elapsed * 1.8) * 0.09;
      boatAnchor.position.x += (targetX - boatAnchor.position.x) * 0.08;
      boatAnchor.position.y += (targetY - boatAnchor.position.y) * 0.07;
      boatAnchor.rotation.z += (((current.nose?.x ?? 0.5) - 0.5) * 0.32 - boatAnchor.rotation.z) * 0.04;
      boatAnchor.rotation.x = Math.sin(elapsed * 1.5) * 0.055;
      warningLight.intensity = current.badness * 7;
      searchLight.intensity = current.badness > 0.35 ? 5 : 0;
      searchLight.target = boatAnchor;
      bubbleMaterial.color.lerp(new THREE.Color(current.badness > 0.45 ? '#ff403d' : '#6de9f3'), 0.06);
      bubbles.position.y += 0.018 + current.badness * 0.028;
      if (bubbles.position.y > 4) bubbles.position.y = -4;
      const nextSignature = JSON.stringify(current.placedItems);
      if (nextSignature !== placedSignature) {
        while (ecosystem.children.length) {
          const child = ecosystem.children.pop();
          child.traverse((node) => { node.geometry?.dispose(); node.material?.dispose(); });
        }
        current.placedItems.forEach((item) => ecosystem.add(createDecoration(item, textureLoader)));
        placedSignature = nextSignature;
      }
      ecosystem.children.forEach((item, index) => {
        const sprite = item.userData.sprite;
        if (!sprite) return;
        const baseY = sprite.userData.baseY || 0;
        sprite.position.y = baseY + Math.sin(elapsed * 1.4 + index * 0.8) * 0.06;
        item.rotation.z = Math.sin(elapsed * 0.7 + index) * 0.025;
      });
      scene.background.lerp(new THREE.Color(current.badness > 0.5 ? '#020710' : '#79c8e8'), 0.025);
      renderer.render(scene, camera);
      animationFrame = requestAnimationFrame(render);
    };

    const resize = () => {
      const rect = mount.getBoundingClientRect();
      renderer.setSize(rect.width, rect.height, false);
      camera.aspect = rect.width / Math.max(rect.height, 1);
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const placeDecoration = (event) => {
      const current = latestRef.current;
      if (!current.placementItem || !current.onPlace || compact) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObject(seabed, false)[0];
      if (hit) current.onPlace(current.placementItem, Math.max(-6, Math.min(6, hit.point.x)), Math.max(-4, Math.min(4, hit.point.z)));
    };
    renderer.domElement.addEventListener('pointerdown', placeDecoration);
    resize();
    render();

    return () => {
      cancelAnimationFrame(animationFrame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', placeDecoration);
      waterGeometry.dispose();
      waterMaterial.dispose();
      bubbleGeometry.dispose();
      bubbleMaterial.dispose();
      renderer.dispose();
      backdrop.geometry.dispose();
      backdrop.material.dispose();
      backdropTexture.dispose();
      renderer.domElement.remove();
    };
  }, [boatSkin, compact]);

  return <div className="ocean-scene" ref={mountRef} aria-label="体态控制的三维水族箱" />;
}

export default memo(OceanScene);
