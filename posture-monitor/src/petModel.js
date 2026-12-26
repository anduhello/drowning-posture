import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function dispose(root) {
  const resources = new Set();
  root.traverse(node => {
    if (node.geometry) resources.add(node.geometry);
    if (node.skeleton) resources.add(node.skeleton);
    for (const material of [node.material].flat().filter(Boolean)) {
      resources.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
    }
  });
  for (const resource of resources) {
    resource.image?.close?.();
    resource.dispose();
  }
}

export async function mountModel(canvas, file, angle) {
  const data = await file.arrayBuffer();
  const view = new DataView(data);
  if (view.getUint32(0,true)!==0x46546c67 || view.getUint32(4,true)!==2) throw Error();
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,view.getUint32(12,true))));
  if ([...json.buffers||[],...json.images||[]].some(entry=>entry.uri && !entry.uri.startsWith('data:'))) throw Error();
  const manager = new T.LoadingManager();
  manager.setURLModifier(url=>{
    if (!/^(data:|blob:)/.test(url)) throw Error();
    return url;
  });
  const {scene, animations} = await new GLTFLoader(manager).parseAsync(data,'');
  let renderer, timer, mixer;
  function close() {
    clearInterval(timer);
    mixer?.stopAllAction();
    dispose(scene);
    renderer?.dispose();
  }
  try {
    const box = new T.Box3().setFromObject(scene);
    const {radius, center} = box.getBoundingSphere(new T.Sphere());
    if (!Number.isFinite(radius) || radius<=0) throw Error();
    const root = new T.Scene();
    const pivot = new T.Group();
    const offset = new T.Group();
    offset.position.copy(center).negate();
    offset.add(scene);
    pivot.add(offset);
    pivot.scale.setScalar(1/radius);
    const key = new T.DirectionalLight(0xfff5df, 2.5);
    key.position.set(2,4,4);
    root.add(pivot,key,new T.HemisphereLight(0xffffff,0x97c6dd,2));
    const camera = new T.OrthographicCamera(-1.04,1.04,1.04,-1.04,.01,20);
    camera.position.set(0,.36,4);
    camera.lookAt(0,0,0);
    renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true});
    renderer.setSize(384,384,false);
    if (animations.length) {
      mixer = new T.AnimationMixer(scene);
      mixer.clipAction(animations.find(a=>/idle/i.test(a.name)) || animations[0]).play();
    }
    let last=performance.now();
    function draw(){
      const now=performance.now();
      mixer?.update(Math.min(.1,(now-last)/1000));
      last=now;
      pivot.rotation.y=angle.current*Math.PI/180 + Math.sin(now*.0015)*.14;
      renderer.render(root,camera);
    }
    draw();
    timer=setInterval(draw,50);
    return close;
  } catch(error) {
    close();
    throw error;
  }
}
