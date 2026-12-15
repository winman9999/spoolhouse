'use strict';
const $ = id => document.getElementById(id);
const audio=$('audio'), deck=$('deck-tape'), statusEl=$('status'), seek=$('seek');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const formatTime=n=>[Math.floor(Math.max(0,n)/60),Math.floor(Math.max(0,n)%60)].map(v=>String(v).padStart(2,'0')).join(':');
const icons={
  play:'<path d="M5 2l15 10-15 10z"/>', pause:'<path d="M4 3h6v18H4zm10 0h6v18h-6z"/>',rew:'<path d="M12 3L0 12l12 9zm12 0l-12 9 12 9z"/>',
  ff:'<path d="M0 3l12 9L0 21zm12 0l12 9-12 9z"/>',eject:'<path d="M12 2L2 15h20zM2 18h20v3H2z"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3zM15 8q5 4 0 8m3-11q8 7 0 14"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6l-6 6"/>',
  reset:'<path d="M4 11a8 8 0 1 1 2 6M4 5v6h6"/>',
  sliders:'<path d="M2 6h6m4 0h10M2 12h12m4 0h4M2 18h4m4 0h12"/><path d="M8 3v6m6 0v6M6 15v6"/>'
};
function svg(name){const filled=['play','pause','ff','rew','eject'].includes(name);return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" '+(filled?'fill="currentColor"':'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"')+'>'+icons[name]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=svg(el.dataset.icon));
let current=tracks.length?0:null, phase='ready', swapTimer, serial=0, wantPlay=false, engine, winding=0, angle=0, lastFrame=0, lastPaint=0;
const rows=[];
function appendRow(t,i){
  const row=document.createElement('button');row.className='tape-row';
  row.innerHTML='<canvas class="thumb" width="256" height="157" aria-hidden="true"></canvas><span class="row-text"><span class="number"></span><span class="row-title"></span></span><span class="row-end"><span class="duration"></span><span class="loaded" hidden>Loaded</span></span>';
  row.querySelector('.number').textContent='TAPE '+String(i+1).padStart(2,'0');row.querySelector('.row-title').textContent=t.title;
  row.querySelector('.duration').textContent=formatTime(t.duration);row.setAttribute('aria-label','Load '+t.title);row.addEventListener('click',()=>loadTape(i,true));
  if(t.id){
    const wrap=document.createElement('div');
    wrap.className='personal-row';
    const edit=document.createElement('button');
    edit.type='button';edit.className='edit-tape';edit.textContent='Edit';edit.setAttribute('aria-label','Edit '+t.title);
    edit.addEventListener('click',()=>openEditor(t));
    row.querySelector('.number').textContent=t.artist || 'PERSONAL TAPE';
    wrap.append(row,edit);$('personal-shelf').append(wrap);
  } else {
    $('shelf').append(row);
  }
  Cassette.draw(row.querySelector('canvas'),i);rows.push(row);
}
tracks.forEach(appendRow);
function updateRows(){rows.forEach((r,i)=>{r.setAttribute('aria-pressed',i===current);r.querySelector('.loaded').hidden=i!==current})}
function setPhase(next){phase=next;const labels={ready:'● READY',playing:'▶ PLAYING',paused:'Ⅱ PAUSED',loading:'↓ LOADING',empty:'NO TAPE',ejecting:'↑ EJECTING',ended:'■ TAPE END',error:'AUDIO ERROR · PRESS PLAY TO RETRY',starting:'▶ STARTING'};
  if(document.body.dataset.skin==='vinyl'){labels.empty='NO RECORD';labels.ended='■ RECORD END'}
  if(document.body.dataset.skin==='cd'){labels.empty='NO DISC';labels.ended='■ DISC END'}
  statusEl.textContent=labels[next];
  const available=current!==null && !['loading','ejecting','empty'].includes(next);
  ['rew','play','pause','ff','eject','seek'].forEach(id=>$(id).disabled=!available);
  $('play').setAttribute('aria-pressed',next==='playing');$('pause').setAttribute('aria-pressed',next==='paused');
}
function setSource(i){audio.src=tracks[i].id?tapeURL:tracks[i].src;audio.load();audio.defaultPlaybackRate=Number($('speed').value);audio.playbackRate=audio.defaultPlaybackRate;audio.preservesPitch=false;audio.webkitPreservesPitch=false}
let tapeURL=null;
async function loadTape(i,animate){
  if(animate && matchMedia('(max-width:735px)').matches){
    document.querySelector('.player').scrollIntoView({block:'start',behavior:'instant'});
  }
  const ticket=++serial, track=tracks[i];wantPlay=false;window.Turntable?.unload();window.CDPlayer?.unload();clearTimeout(swapTimer);stopWind();audio.pause();
  if(tapeURL){URL.revokeObjectURL(tapeURL);tapeURL=null}
  current=i;angle=0;setPhase(animate || track.id?'loading':'ready');
  if(track.id){
    audio.removeAttribute('src');audio.load();
    try{
      const blob=await readLocalFile(track.id);
      if(ticket!==serial)return;
      if(!blob)throw new Error('Missing audio file');
      tapeURL=URL.createObjectURL(blob);
    }catch{if(ticket===serial){setPhase('error');updateRows()}return}
  }
  setSource(current);
  window.Turntable?.trackChanged();window.CDPlayer?.trackChanged(animate);
  if(!animate)setPhase('ready');
  deck.hidden=false;deck.style.visibility='visible';deck.setAttribute('aria-label',tracks[current].title+' cassette');Cassette.draw(deck,current);updateRows();
  $('machine').classList.remove('loading','ejecting');void deck.offsetWidth;
  if(animate){$('machine').classList.add('loading');swapTimer=setTimeout(()=>{$('machine').classList.remove('loading');if(phase==='loading')setPhase('ready')},motion.matches?20:document.body.dataset.skin==='cd'?1100:640)}
  paintPosition();
}
function clearDeck(){
  serial++;wantPlay=false;window.Turntable?.unload();window.CDPlayer?.unload();clearTimeout(swapTimer);stopWind();audio.pause();current=null;
  audio.removeAttribute('src');audio.load();
  if(tapeURL){URL.revokeObjectURL(tapeURL);tapeURL=null}
  deck.style.visibility='hidden';$('machine').classList.remove('ejecting','loading');
  updateRows();setPhase('empty');paintPosition();
}
function eject(){
  if(window.CDPlayer?.active){window.CDPlayer.eject();return;}
  if(current===null)return;
  serial++;wantPlay=false;window.Turntable?.unload();window.CDPlayer?.unload();stopWind();audio.pause();clearTimeout(swapTimer);
  setPhase('ejecting');$('machine').classList.add('ejecting');
  swapTimer=setTimeout(clearDeck,motion.matches?20:320);
}
function setSaturation(){
  if(!engine)return;const amount=Number($('saturation').value)/100;
  if(!amount){engine.shape.curve=null;return}
  const drive=1+amount*7, curve=new Float32Array(4097);
  for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1;curve[i]=(1-amount)*x+amount*Math.tanh(x*drive)/Math.tanh(drive)}
  engine.shape.curve=curve;
}
function setWarble(){if(!engine)return;const a=Number($('warble').value)/100;engine.wow.gain.setTargetAtTime(a*.006,engine.ctx.currentTime,.03);engine.flutter.gain.setTargetAtTime(a*.00075,engine.ctx.currentTime,.03)}
function audioEngine(){
  if(engine)return engine;const ctx=new (window.AudioContext||window.webkitAudioContext)(),source=ctx.createMediaElementSource(audio);
  const shape=ctx.createWaveShaper(),delay=ctx.createDelay(.05);shape.oversample='2x';delay.delayTime.value=.012;
  function modulation(hz){const osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=hz;gain.gain.value=0;osc.connect(gain).connect(delay.delayTime);osc.start();return gain}
  const output=ctx.createGain();source.connect(shape).connect(delay).connect(output).connect(ctx.destination);engine={ctx,shape,delay,output,wow:modulation(.67),flutter:modulation(5.1)};setSaturation();setWarble();return engine;
}
async function play(){
  if(current===null||['loading','ejecting','empty'].includes(phase))return;
  if(phase==='error' && tracks[current].id && !tapeURL){await loadTape(current,false);if(phase!=='ready')return}
  if(window.Turntable?.active)return window.Turntable.play();
  if(window.CDPlayer?.active && !window.CDPlayer.canPlay())return;
  const ticket=++serial;wantPlay=true;if(phase==='error')setSource(current);if(audio.ended)audio.currentTime=0;setPhase('starting');
  try{const ctx=audioEngine().ctx;const resume=ctx.state==='running'?Promise.resolve():ctx.resume();await Promise.all([resume,window.CDPlayer?.active?window.CDPlayer.prepare():Promise.resolve()]);if(serial!==ticket||!wantPlay)return;await audio.play();if(serial===ticket&&wantPlay)setPhase('playing')}
  catch(err){if(serial===ticket){wantPlay=false;audio.pause();setPhase('error')}}
}
function pause(){if(current===null||['ejecting','loading'].includes(phase))return;serial++;wantPlay=false;window.Turntable?.pause();window.CDPlayer?.stopShake();audio.pause();setPhase('paused');paintPosition()}
audio.addEventListener('ended',()=>{if(current!==null){wantPlay=false;setPhase('ended');paintPosition()}});
audio.addEventListener('error',()=>{if(current!==null&&audio.getAttribute('src')){setPhase('error')}});
audio.addEventListener('timeupdate',paintPosition);
$('play').addEventListener('click',play);$('pause').addEventListener('click',pause);$('eject').addEventListener('click',eject);
function duration(){return current===null?0:Number.isFinite(audio.duration)?audio.duration:tracks[current].duration}
function seekTo(value){if(current===null)return;if(window.Turntable?.active){window.Turntable.seek(value);return;}const t=Math.max(0,Math.min(duration(),value));if(audio.readyState>0){audio.currentTime=t}else{const id=current;audio.addEventListener('loadedmetadata',()=>{if(id===current)audio.currentTime=Math.min(t,duration());paintPosition()},{once:true})}if(phase==='ended'&&t<duration())setPhase('paused');paintPosition()}
seek.addEventListener('input',()=>seekTo(Number(seek.value)));
let windTimer;
function stopWind(){winding=0;clearInterval(windTimer)}
function windKey(id,dir){
  const key=$(id);
  key.addEventListener('pointerdown',ev=>{if(ev.button!==0)return;key.setPointerCapture(ev.pointerId);stopWind();winding=dir;seekTo((window.Turntable?.active?window.Turntable.position:audio.currentTime)+dir*5);windTimer=setInterval(()=>seekTo((window.Turntable?.active?window.Turntable.position:audio.currentTime)+dir*1.5),140)});
  ['pointerup','pointercancel','lostpointercapture'].forEach(event=>key.addEventListener(event,stopWind));
  key.addEventListener('click',ev=>{if(ev.detail===0)seekTo((window.Turntable?.active?window.Turntable.position:audio.currentTime)+dir*5)});
}
windKey('rew',-1);windKey('ff',1);window.addEventListener('blur',stopWind);
function paintPosition(){
  const d=duration(), t=current===null?0:Math.min((window.Turntable?.active?window.Turntable.position:audio.currentTime)||0,d);seek.max=d||1;seek.value=t;seek.setAttribute('aria-valuetext',formatTime(t)+' of '+formatTime(d));
  $('clock').textContent=formatTime(t)+' / '+formatTime(d);const wave=$('wave'),w=Math.max(1,Math.round(wave.clientWidth*devicePixelRatio)),h=Math.max(1,Math.round(wave.clientHeight*devicePixelRatio));
  if(wave.width!==w||wave.height!==h){wave.width=w;wave.height=h}const c=wave.getContext('2d');c.clearRect(0,0,w,h);
  if(current===null)return;const peaks=tracks[current].peaks,pos=d?t/d:0;
  const bandSkin=document.body.dataset.skin==='massacre', unplayed=bandSkin?'#ae9e90':'#828b70', played=bandSkin?'#f56968':'#eea575';
  if(!peaks?.length){c.fillStyle=unplayed;c.fillRect(0,h/2-1,w,2);c.fillStyle=played;c.fillRect(0,h/2-2,w*pos,4);return}
  const step=w/peaks.length;
  peaks.forEach((p,k)=>{const height=Math.max(2,Math.pow(p,.8)*h*.92);c.fillStyle=k/peaks.length<=pos?played:unplayed;c.fillRect(k*step,(h-height)/2,Math.max(1,step*.62),height)});
  c.fillStyle=bandSkin?'#fff1de':'#f4bb85';c.fillRect(Math.min(w-2,pos*w),0,2*devicePixelRatio,h)
}
function updateControl(id){const el=$(id),v=Number(el.value);$(id+'-v').value=id==='speed'?v.toFixed(2)+'×':v+'%';el.style.setProperty('--pct',100*(v-Number(el.min))/(Number(el.max)-Number(el.min))+'%');
  if(id==='speed'){window.Turntable?.updateRate();audio.defaultPlaybackRate=v;audio.playbackRate=v;audio.preservesPitch=false;audio.webkitPreservesPitch=false}
  else if(id==='saturation')setSaturation();else setWarble();
}
const controls=['speed','saturation','warble'];
controls.forEach(id=>{$(id).addEventListener('input',()=>updateControl(id));updateControl(id)});
$('reset').addEventListener('click',()=>{window.Turntable?.reset();window.CDPlayer?.reset();controls.forEach(id=>{$(id).value=id==='speed'?1:0;updateControl(id)})});
$('sound').addEventListener('click',()=>{audio.muted=!audio.muted;window.Turntable?.updateMute();$('sound').setAttribute('aria-pressed',audio.muted);$('sound-label').textContent=audio.muted?'Sound off':'Sound on';$('sound').firstElementChild.innerHTML=svg(audio.muted?'mute':'sound')});
document.addEventListener('keydown',ev=>{if(ev.code==='Space'&&!document.querySelector('dialog[open]')&&!ev.repeat&&!/INPUT|BUTTON/.test(ev.target.tagName)){ev.preventDefault();if(wantPlay)pause();else play()}});
function animate(ms){const delta=Math.min((ms-lastFrame)/1000,.15);lastFrame=ms;
  if(current!==null&&(winding||(!motion.matches&&phase==='playing'))){angle+=delta*(winding?winding*12:Number($('speed').value)*1.8);if(ms-lastPaint>33){Cassette.draw(deck,current,angle);lastPaint=ms}}
  requestAnimationFrame(animate)
}
if(tracks.length)loadTape(0,false);else setPhase("empty");document.fonts.load('italic bold 35px "Tape Script"').then(()=>{Cassette.clearCache();rows.forEach((r,i)=>Cassette.draw(r.querySelector('canvas'),i));if(current!==null)Cassette.draw(deck,current,angle)});
new ResizeObserver(paintPosition).observe($('wave'));requestAnimationFrame(animate);
