import { useEffect, useRef, useState } from 'react';

function wardrobe(value) {
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('posturePets',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('pets');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result;
      const tx=db.transaction('pets',value?'readwrite':'readonly');
      const pets=tx.objectStore('pets');
      const request=value ? pets.put(value,'active') : pets.get('active');
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error);
      db.close();
    };
  });
}

export function usePet(){
  const [skin,setSkin]=useState({});
  useEffect(()=>{
    let active=true;
    wardrobe().then(async saved=>{
      if (!active || !saved) return;
      const file = saved.alert?.file;
      if (file?.name === 'pufferfish.png' && file.size === 267293) {
        const response = await fetch(import.meta.env.BASE_URL+'paper-tide/sprites-512/fish-coral.png');
        if (response.ok) saved.alert = {file:new File([await response.blob()],'fish-coral.png',{type:'image/png'})};
      }
      if (active) setSkin(saved);
    }).catch(()=>{});
    return ()=>{active=false};
  },[]);
  return [skin,async draft=>{await wardrobe(draft);setSkin(draft)}];
}

export function Appearance({asset,fallback,onResult}){
  const canvas=useRef(null);
  const angle=useRef(0);
  angle.current=asset?.angle || 0;
  const [url,setUrl]=useState('');
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    setFailed(false);
    if(!asset) return;
    let active=true, release;
    function report(ok){
      if(!active)return;
      setFailed(!ok);
      onResult?.(ok);
    }
    if(asset.model){
      import('./petModel.js').then(({mountModel})=>{
        if(active)return mountModel(canvas.current,asset.file,angle);
      }).then(close=>{
        if(!active) close?.();
        else {release=close;report(true);}
      }).catch(()=>report(false));
    }else{
      const src=URL.createObjectURL(asset.file);
      release=()=>URL.revokeObjectURL(src);
      const image=new Image();
      image.onload=()=>{if(active)setUrl(src);report(true)};
      image.onerror=()=>report(false);
      image.src=src;
    }
    return ()=>{active=false;release?.()};
  },[asset?.file]);
  if(!asset || failed)return <img src={fallback} alt=""/>;
  if(asset.model)return <canvas ref={canvas} aria-label="桌宠模型"/>;
  return url ? <img src={url} alt="自定义桌宠"/> : null;
}

export function DressingRoom({skin,save,art,close}){
  const dialog=useRef(null);
  const [draft,setDraft]=useState(skin);
  const [slot,setSlot]=useState('normal');
  const [state,setState]=useState('ready');
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);
  const input=useRef(null);
  const [revision,setRevision]=useState(0);
  const asset=draft[slot] || draft.normal;
  const invalid=state!=='ready';
  useEffect(()=>{dialog.current.showModal()},[]);
  function change(file){
    setError('');
    if(file && (!/\.(png|jpe?g|webp|gif|glb)$/i.test(file.name) || file.size>20*1024*1024)){
      setError('请选择 20 MB 以内的图片或 GLB 文件');
      return;
    }
    setRevision(n=>n+1);
    setState(file?'loading':'ready');
    setDraft({...draft,[slot]:file?{file,model:/\.glb$/i.test(file.name),angle:0}:undefined});
  }
  async function apply(){
    setSaving(true);
    try{
      const snapshot={...draft};
      for(const id of ['normal','alert']){
        if(!draft[id] || draft[id]===skin[id]) continue;
        const {file}=draft[id];
        snapshot[id]={...draft[id],file:new File([await file.arrayBuffer()],file.name,{type:file.type})};
      }
      await save(snapshot);
      close();
    }
    catch{setError('保存失败，请检查本机存储空间或权限');setSaving(false);}
  }
  return <dialog className="dressing" ref={dialog} aria-label="更换桌宠" onCancel={event=>{event.preventDefault();if(!saving)close()}}>
    <header><h2>更换桌宠</h2><button disabled={saving} onClick={close}>取消</button></header>
    <nav>{['normal','alert'].map((id,i)=><button key={id} disabled={invalid && slot!==id}
      aria-pressed={slot===id} onClick={()=>{setSlot(id);setError('')}}>{i?'提醒时':'平时'}</button>)}</nav>
    <div className="lagoon" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();change(e.dataTransfer.files[0])}}>
      <img className="frond" src={art('seaweed-bush')} alt=""/>
      <img className="reef" src={art('coral-branch')} alt=""/>
      <div className="buddy" style={{left:'50%',top:slot==='alert'?'59%':'44%'}}>
        <Appearance key={slot+revision} asset={asset} fallback={art(slot==='alert'?'fish-coral':'fish-sun')}
          onResult={ok=>setState(ok?'ready':'failed')}/>
      </div>
    </div>
    {asset?.model && <label>模型朝向<input type="range" min="-180" max="180" value={asset.angle}
      onChange={e=>setDraft({...draft,[draft[slot]?slot:'normal']:{...asset,angle:Number(e.target.value)}})}/></label>}
    <p>{draft[slot]?.file.name || (slot==='alert' && draft.normal?'沿用平时形象，提醒时下沉':'使用默认形象')}</p>
    <input ref={input} hidden type="file" accept=".png,.jpg,.jpeg,.webp,.gif,.glb" onChange={e=>{change(e.target.files[0]);e.target.value=''}}/>
    <button className="pick" onClick={()=>input.current.click()}>选择图片或 GLB 模型</button>
    <p>也可拖到预览区 · PNG、JPG、WebP、GIF 或内嵌贴图的 GLB<br/>每个文件最多 20 MB，仅保存在当前设备。</p>
    {(error || invalid) && <p role="status">{error || (state==='loading'?'载入中…':'无法读取，请换一份图片或未压缩的独立 GLB。')}</p>}
    <footer>
      <button onClick={()=>{setDraft({});setError('');setState('ready')}}>恢复默认</button>
      {draft[slot] && <button onClick={()=>change(null)}>移除当前</button>}
      <button disabled={invalid||saving} onClick={apply}>应用桌宠</button>
    </footer>
  </dialog>
}
