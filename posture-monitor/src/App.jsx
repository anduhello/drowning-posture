import { Appearance, DressingRoom, usePet } from './DressingRoom.jsx';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { distanceDescription, evaluatePosture } from './postureMath.js';
import { useVisionTracking } from './useVisionTracking.js';

const OceanScene = lazy(() => import('./OceanScene.jsx'));

const REWARDS = [
  { id: 'goldfish', name: '琉金鱼', type: '鱼类', rarity: '常见' },
  { id: 'moon-jelly', name: '月光水母', type: '鱼类', rarity: '稀有' },
  { id: 'pink-coral', name: '粉枝珊瑚', type: '珊瑚', rarity: '常见' },
  { id: 'kelp', name: '摇曳海草', type: '海草', rarity: '常见' },
  { id: 'star-rock', name: '星纹礁石', type: '礁石', rarity: '稀有' },
  { id: 'pearl-lamp', name: '珍珠探照灯', type: '装饰', rarity: '珍稀' }
];
const BOATS = [
  { id: 'wooden', name: '木质划艇', unlockAt: 0 },
  { id: 'white', name: '白色日光艇', unlockAt: 15 * 60 },
  { id: 'origami', name: '折纸小船', unlockAt: 30 * 60 }
];
const EMPTY_GAME = { version: 2, progress: 0, goodSeconds: 0, playSeconds: 0, chests: 0, inventory: [], placedItems: [], boatSkin: 'wooden', blinkCount: 0 };

function readGame() {
  try {
    const saved = JSON.parse(localStorage.getItem('drowningPostureGameV2') || 'null');
    if (saved?.version !== 2) return EMPTY_GAME;
    const placedItems = (saved.placedItems || []).map((item, index) => typeof item === 'string' ? { id: item, x: (index - 2) * 1.25, z: 0 } : item);
    return { ...EMPTY_GAME, ...saved, placedItems };
  } catch {
    return EMPTY_GAME;
  }
}

function Metric({ label, value, state = 'neutral' }) {
  return <div className={`metric metric-${state}`}><span>{label}</span><strong>{value}</strong></div>;
}

import './pet.css';
const art = name => new URL(import.meta.env.BASE_URL+'paper-tide/sprites-512/'+name+'.png',document.baseURI).href;
const icons = ['fish-sun','jellyfish','coral-branch','seaweed-kelp','rock-big','shell'];
const gift = id => art(icons[REWARDS.findIndex(r=>r.id===id)]);
const tips = {'低头或颈部缩短':'轻轻抬头，看向前方','头部前伸或靠屏幕过近':'试着往后坐一点','双肩不平衡':'放松双肩，慢慢回正','头部侧倾':'把头轻轻摆正'};

function Companion({skin, dress, game, status, posture, vision, baseline, calibrate, toggle, busy, expand, openChest, reward, eyeBreak, dismiss, note}) {
  const [touch,setTouch] = useState(0);
  useEffect(()=>{
    if(!touch) return;
    const t=setTimeout(()=>setTouch(0),1800);
    return ()=>clearTimeout(t);
  },[touch]);
  const danger = status.tone==='danger';
  const message = reward ? '发现了'+reward.name : eyeBreak ? '看看远处，休息 20 秒' :
    vision.error ? (vision.error.length<19 ? vision.error : '连接失败，展开查看详情') : busy ? '正在准备摄像头…' :
    !vision.cameraActive ? '准备好就一起出发吧' : vision.modelState==='loading' ? '已连接，载入识别模型…' : !posture.detected ? '让我看看你的脸和双肩' :
    !baseline ? '坐舒服了，点一下校准' : danger ? tips[posture.reasons[0]] || '慢慢回到校准时的坐姿' :
    note || (touch ? '咕噜！我在这里' : status.label);
  const left = 300-game.goodSeconds%300;
  return <section className={'companion '+status.tone}>
    <header><button className="pet-dress" title="更换桌宠" onClick={dress}>换装</button><span role="status">{message}</span><button className="pet-expand" onClick={expand}>展开</button></header>
    <div className="lagoon">
      <img className="frond" src={art('seaweed-bush')} alt=""/>
      <img className="reef" src={art('coral-branch')} alt=""/>
      <img className="foam" src={art('bubbles')} alt=""/>
      <button className={'buddy '+(touch || note ? 'jump':'')} aria-label="逗逗桌宠" onClick={()=>setTouch(Date.now())}
        style={{left: (50+Math.max(-20,Math.min(20,(.5-posture.nose.x)*75)))+'%'}}>
        {reward ? <img src={gift(reward.id)} alt=""/> :
          <Appearance asset={(danger && skin.alert) || skin.normal} fallback={art(danger?'fish-coral':'fish-sun')}/>}
      </button>
      <button className="loot" disabled={!game.chests || !!reward || eyeBreak} onClick={openChest} aria-label={'开启宝箱 '+game.chests}>
        <img src={art('treasure-chest')} alt=""/><b>× {game.chests}</b>
      </button>
      {vision.cameraActive && baseline && posture.detected && <strong>{Math.round(posture.score)}</strong>}
    </div>
    <footer>
      <div>下个宝箱 · {Math.floor(left/60)}:{String(left%60).padStart(2,'0')}<progress max="300" value={300-left}/></div>
      {reward || eyeBreak ? <button onClick={dismiss}>{reward?'收下':'休息好了'}</button> :
        vision.cameraActive && <button onClick={calibrate} disabled={!posture.detected}>{baseline?'重校':'校准'}</button>}
      <button disabled={busy} onClick={toggle}>{vision.cameraActive?'暂停':'开启摄像头'}</button>
    </footer>
  </section>;
}

export default function App() {
  const [nativeMode,setNativeMode] = useState(()=>new URLSearchParams(location.search).get('desktop')==='1');
  const [game, setGame] = useState(readGame);
  const [baseline, setBaseline] = useState(() => {
    try { return JSON.parse(localStorage.getItem('drowningPostureBaseline') || 'null'); }
    catch { return null; }
  });
  const [liveMetrics, setLiveMetrics] = useState(null);
  const [posture, setPosture] = useState({ score: 100, badness: 0, reasons: [], nose: { x: 0.5, y: 0.35 }, detected: false });
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [placementItem, setPlacementItem] = useState(null);
  const [reward, setReward] = useState(null);
  const [eyeBreak, setEyeBreak] = useState(false);
  const [eyeSeconds, setEyeSeconds] = useState(20 * 60);
  const [pipBody, setPipBody] = useState(null);
  const [pinState, setPinState] = useState('idle');
  const badSinceRef = useRef(0);
  const smoothScoreRef = useRef(100);
  const lastBlinkRef = useRef(0);

  const handleVisionFrame = useCallback(({ metrics, blink }) => {
    fresh.current=performance.now();
    setLiveMetrics(metrics);
    if (!metrics) {
      badSinceRef.current=0;
      smoothScoreRef.current=100;
      setPosture((current) => ({ ...current, score:100, badness:0, nose:{x:.5,y:.35}, detected: false, reasons: ['请让脸部与双肩完整进入画面'] }));
      return;
    }
    const evaluated = evaluatePosture(metrics, baseline);
    smoothScoreRef.current = smoothScoreRef.current * 0.82 + evaluated.score * 0.18;
    const score = smoothScoreRef.current;
    const now = performance.now();
    if (score < 66) {
      if (!badSinceRef.current) badSinceRef.current = now;
    } else {
      badSinceRef.current = 0;
    }
    const sustained = badSinceRef.current && now - badSinceRef.current > 1600;
    setPosture({
      score,
      badness: sustained ? evaluated.badness : Math.min(evaluated.badness, 0.16),
      reasons: evaluated.reasons,
      nose: metrics.nose,
      detected: true
    });
    if (baseline && blink && now - lastBlinkRef.current > 500) {
      lastBlinkRef.current = now;
      setGame((current) => {
        const next = { ...current, blinkCount: current.blinkCount + 1 };
        if (Math.random() < 0.22) {
          const blinkReward = REWARDS[Math.floor(Math.random() * 4)];
          if (!current.inventory.includes(blinkReward.id)) next.inventory = [...current.inventory, blinkReward.id];
        }
        return next;
      });
    }
  }, [baseline]);

  const vision = useVisionTracking(handleVisionFrame);

  useEffect(() => {
    localStorage.setItem('drowningPostureGameV2', JSON.stringify(game));
  }, [game]);

  const [busy,setBusy] = useState(false);
  const [note,setNote] = useState('');
  const hadWarning = useRef(false);
  const active = !!(baseline && vision.cameraActive && posture.detected);
  const good = active && posture.score >= 76;
  const fresh = useRef(0);
  useEffect(()=>{
    if (!active) { hadWarning.current=false; setNote(''); return; }
    if (posture.badness > .5) hadWarning.current=true;
    if (good && hadWarning.current) {
      hadWarning.current=false;
      setNote('回到水面啦，继续航行！');
    }
  },[active,good,posture.badness]);
  useEffect(()=>{
    if(!note) return;
    const timer=setTimeout(()=>setNote(''),3500);
    return ()=>clearTimeout(timer);
  },[note]);
  const isGood=useRef(false);
  useEffect(()=>{isGood.current=good;},[good]);
  useEffect(()=>{
    if(!active || eyeBreak) return;
    const timer=setInterval(()=>{
      if(performance.now()-fresh.current>1600) return;
      const good=isGood.current;
      setGame(current=>{
        const seconds=current.goodSeconds+Number(good);
        return {...current,playSeconds:current.playSeconds+1,goodSeconds:seconds,
          progress:(seconds%300)/3,chests:current.chests+Number(good && seconds%300===0)};
      });
      setEyeSeconds(s=>Math.max(0,s-1));
    },1000);
    return ()=>clearInterval(timer);
  },[active,eyeBreak]);
  useEffect(()=>{
    if(eyeSeconds===0) {setEyeBreak(true);setEyeSeconds(1200);}
  },[eyeSeconds]);
  useEffect(()=>{
    if(game.goodSeconds && good && game.goodSeconds%60===0)
      setNote(game.goodSeconds%300===0?'宝箱到了，点开看看！':'又攒了 1 分钟，真稳！');
  },[game.goodSeconds]);
  async function switchDevice(event) {
    const id = event.target.value;
    vision.setSelectedDevice(id);
    if (!vision.cameraActive) return;
    setBusy(true);
    try { await vision.startCamera(id); } finally { setBusy(false); }
  }
  async function toggle(){
    if(vision.cameraActive) {vision.stopCamera();return;}
    setBusy(true);
    try {await vision.startCamera();} finally {setBusy(false);}
  }

  const status = useMemo(() => {
    if (!vision.cameraActive) return { label: '等待摄像头', tone: 'idle' };
    if (!posture.detected) return { label: '寻找面部与肩膀', tone: 'idle' };
    if (!baseline) return { label: '等待校准', tone: 'idle' };
    if (posture.badness > 0.5) return { label: '溺水中', tone: 'danger' };
    if (posture.score < 76) return { label: '正在调整', tone: 'warn' };
    return { label: '平稳航行', tone: 'safe' };
  }, [baseline, posture.badness, posture.detected, posture.score, vision.cameraActive]);

  const calibrate = useCallback(() => {
    if (!liveMetrics) return;
    const nextBaseline = { ...liveMetrics };
    setBaseline(nextBaseline);
    localStorage.setItem('drowningPostureBaseline', JSON.stringify(nextBaseline));
    smoothScoreRef.current = 100;
    badSinceRef.current = 0;
    setNote('校准完成，出发！');
  }, [liveMetrics]);

  const openChest = useCallback(() => {
    if (!game.chests) return;
      const pool = REWARDS.flatMap((item) => item.rarity === '常见' ? [item, item, item] : item.rarity === '稀有' ? [item, item] : [item]);
      const found = pool[Math.floor(Math.random() * pool.length)];
      setReward(found);
      setGame(current=>({ ...current, chests: current.chests - 1, inventory: [...current.inventory, found.id] }));
  }, [game.chests]);

  const choosePlacement = useCallback((id) => {
    setGame((current) => ({ ...current, placedItems: current.placedItems.filter((item) => item.id !== id) }));
    setPlacementItem(id);
    setInventoryOpen(false);
  }, []);

  const placeItem = useCallback((id, x, z) => {
    setGame((current) => ({ ...current, placedItems: [...current.placedItems.filter((item) => item.id !== id), { id, x, z }] }));
    setPlacementItem(null);
  }, []);

  async function openDesktopPet(){
    setPinState('opening');
    try {
      if(window.postureDesktop) {
        await window.postureDesktop.pin();
        setNativeMode(true);
      } else {
        const pip=window.documentPictureInPicture
          ? await window.documentPictureInPicture.requestWindow({width:336,height:206})
          : window.open('','posture-pet','popup=yes,width=336,height=206');
        if(!pip) throw Error('popup');
        document.querySelectorAll('link[rel="stylesheet"],style').forEach(el=>pip.document.head.append(el.cloneNode(true)));
        pip.document.body.className='pip-body';
        setPipBody(pip.document.body);
        pip.addEventListener('pagehide',()=>{setPipBody(null);setPinState('idle');},{once:true});
      }
      setPinState('opened');
    } catch {setPinState('error');}
  }
  async function expand(){
    if(pipBody) return pipBody.ownerDocument.defaultView.close();
    await window.postureDesktop?.restore();
    setNativeMode(false);
    setPinState('idle');
  }
  const [skin,saveSkin]=usePet();
  const [dressing,setDressing]=useState(false);
  async function dress(){
    if(nativeMode)await expand();
    if(pipBody)window.focus();
    setDressing(nativeMode && window.postureDesktop ? 'pet' : 'full');
  }
  function finishDress(){
    setDressing(false);
    if(dressing==='pet') openDesktopPet();
  }
  const pet = <Companion skin={skin} dress={dress} {...{game,status,vision,posture,baseline,calibrate,toggle,busy,expand,openChest,reward,eyeBreak,note}}
    dismiss={()=>reward ? setReward(null) : setEyeBreak(false)}/>;

  const unlockedBoats = BOATS.map((boat) => ({ ...boat, unlocked: game.playSeconds >= boat.unlockAt }));
  const uniqueInventory = [...new Set(game.inventory)];
  const minutes = Math.floor(game.playSeconds / 60);
  const eyeClock = `${String(Math.floor(eyeSeconds / 60)).padStart(2, '0')}:${String(eyeSeconds % 60).padStart(2, '0')}`;

  return <>
    {dressing && <DressingRoom skin={skin} save={saveSkin} art={art} close={finishDress}/>}
    {nativeMode && pet}
    <main hidden={nativeMode} className={`app-shell tone-${status.tone}`}>
      <header className="topbar">
        <a href="../project-posture.html">← 返回项目说明</a>
        <strong>溺水请注意</strong>
        <div className="pet-actions"><button onClick={dress}>更换桌宠</button>
        <button type="button" onClick={openDesktopPet} disabled={!!pipBody || pinState === 'opening'}>{pinState === 'opening' ? '正在固定…' : pinState === 'opened' ? '已固定到右下角' : pinState === 'error' ? '固定失败，请重试' : '固定到桌面右下角'}</button></div>
      </header>

      <section className="intro">
        <div><h1>体态监视器</h1><p>面部、颈部与肩线的实时体态监测，让小船替身体发出信号。</p></div>
        <div className="session-meta"><span>累计航行</span><strong>{minutes} 分钟</strong><span>护眼提醒 {eyeClock}</span></div>
      </section>

      <section className="monitor-grid">
        <div className="camera-stage">
          <div className="face-capture">
            <canvas ref={vision.meshRef} className="face-mesh-canvas" />
            <div className="face-capture-copy"><span>面部捕捉</span><strong>{posture.detected ? 'FACE LOCKED' : 'WAITING FOR FACE'}</strong><small>眼睛 · 耳朵 · 鼻尖 · 肩线</small></div>
          </div>
          <div className="camera-preview">
            <video ref={vision.videoRef} muted playsInline autoPlay />
            <canvas ref={vision.overlayRef} />
            <div className="camera-copy"><strong>{vision.error || (busy ? '正在连接…' : !vision.cameraActive ? '请启用摄像头' : vision.modelState === 'loading' ? '已连接，载入识别模型…' : posture.detected ? '头肩追踪中' : '让头部与双肩进入画面')}</strong><span>画面只在当前设备处理</span></div>
          </div>
          <div className="camera-actions">
            <select value={vision.selectedDevice} onChange={switchDevice} disabled={busy} aria-label="选择摄像头">
              <option value="">默认摄像头</option>
              {vision.devices.map((device, index) => <option key={device.deviceId || index} value={device.deviceId}>{device.label || `摄像头 ${index + 1}`}</option>)}
            </select>
            <button type="button" onClick={toggle} disabled={busy}>{vision.cameraActive ? '关闭摄像头' : busy ? '连接摄像头…' : '启用摄像头'}</button>
          </div>
        </div>

        <div className="ocean-stage">
          {!nativeMode && <Suspense fallback={<div className="scene-loading">海面正在形成</div>}><OceanScene badness={posture.badness} score={posture.score} nose={posture.nose} boatSkin={game.boatSkin} placedItems={game.placedItems} placementItem={placementItem} onPlace={placeItem} /></Suspense>}
          <div className={`drowning-vignette ${posture.badness > 0.45 ? 'visible' : ''}`} />
          <div className="ocean-score"><span>体态安全度</span><strong>{baseline ? Math.round(posture.score) : '--'}</strong></div>
          <div className="ocean-message"><i /><strong>{status.label}</strong><span>{(status.tone==="safe" && note) || posture.reasons[0] || '小船正在安全水位线上航行'}</span></div>
          <button className="chest-button" type="button" onClick={openChest} disabled={game.chests < 1}>金鱼宝箱 × {game.chests}</button>
          {placementItem ? <div className="placement-hint">点击海底，放置 {REWARDS.find((item) => item.id === placementItem)?.name}</div> : null}
        </div>

        <aside className="inspector">
          <div className="inspector-head"><span>实时分析</span><strong>{baseline ? '已校准' : '未校准'}</strong></div>
          <Metric label="垂直比率 · 颈长/眼距" value={liveMetrics ? liveMetrics.verticalRatio.toFixed(2) : '等待'} state={posture.score < 70 ? 'warn' : 'safe'} />
          <Metric label="水平比率 · 肩宽/眼距" value={liveMetrics ? liveMetrics.horizontalRatio.toFixed(2) : '等待'} state={posture.score < 70 ? 'warn' : 'safe'} />
          <Metric label="肩线倾斜" value={liveMetrics ? `${Math.round(liveMetrics.shoulderTilt * 100)}%` : '等待'} />
          <Metric label="电脑距离 · 估算" value={distanceDescription(liveMetrics, baseline)} />
          <button className="calibrate-button" type="button" disabled={!liveMetrics} onClick={calibrate}>{baseline ? '重新校准体态' : '校准体态'}</button>
          <p>保持最舒服且端正的坐姿，只需确保头部、颈部和双肩完整可见后再校准。</p>
          {vision.error ? <div className="error-copy">{vision.error}</div> : null}
        </aside>
      </section>

      <section className="game-dock">
        <div className="growth"><span>下一只金鱼宝箱</span><strong>{Math.round(game.progress)}%</strong><div><i style={{ width: `${game.progress}%` }} /></div><small>累计 5 分钟良好体态即可获得</small></div>
        <div className="skin-picker"><span>船舶皮肤</span><div>{unlockedBoats.map((boat) => <button type="button" key={boat.id} disabled={!boat.unlocked} className={game.boatSkin === boat.id ? 'active' : ''} onClick={() => setGame((current) => ({ ...current, boatSkin: boat.id }))}>{boat.name}{boat.unlocked ? '' : ` · ${boat.unlockAt / 60} 分钟`}</button>)}</div></div>
        <button className="inventory-button" type="button" onClick={() => setInventoryOpen(true)}>打开水底背包 <strong>{uniqueInventory.length}</strong></button>
        <div className="blink-stat"><span>眨眼互动</span><strong>{game.blinkCount}</strong><small>每次眨眼都有机会生成生态物品</small></div>
      </section>

      {inventoryOpen ? <div className="modal-backdrop" role="presentation" onMouseDown={() => setInventoryOpen(false)}><section className="inventory-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}><header><div><span>水底背包</span><h2>选择后，点击海底放置</h2></div><button type="button" onClick={() => setInventoryOpen(false)}>关闭</button></header><div className="inventory-grid">{uniqueInventory.length ? uniqueInventory.map((id) => { const item = REWARDS.find((entry) => entry.id === id); const active = game.placedItems.some((entry) => entry.id === id); return <button type="button" key={id} className={active ? 'placed' : ''} onClick={() => choosePlacement(id)}><i>{item.type}</i><strong>{item.name}</strong><span>{active ? '重新选择位置' : '选择并自由放置'}</span></button>; }) : <p>背包还是空的。保持好体态或眨眨眼，等待第一份生态礼物。</p>}</div></section></div> : null}
      {reward ? <div className="modal-backdrop"><section className="reward-modal" role="dialog" aria-modal="true"><img src={gift(reward.id)} alt={reward.name} /><span>{reward.rarity}生态奖励</span><h2>发现 {reward.name}</h2><p>它已经放进水底背包，可以自由布置。</p><button type="button" onClick={() => setReward(null)}>收下礼物</button></section></div> : null}
      {eyeBreak ? <div className="eye-break"><div><span>护眼时间</span><h2>把视线交给远方 20 秒</h2><p>眨眨眼，看看窗外最远的一处。你的航行进度已经安全保存。</p><button type="button" onClick={() => setEyeBreak(false)}>我已经休息好了</button></div></div> : null}
    </main>
    {pipBody && createPortal(pet,pipBody)}
  </>;
}
