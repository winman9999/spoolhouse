'use strict';
(() => {
  const panel=document.createElement('section');panel.id='cd-player';panel.setAttribute('aria-label','Portable CD player');
  panel.innerHTML=`<div class="cd-unit" id="cd-unit">
    <div class="cd-brand"><b>Spoolhouse digital</b><span>CD–08 / PORTABLE AUDIO</span></div>
    <button class="cd-stage" id="cd-shake" aria-label="Hold CD player to shake and skip audio" aria-pressed="false" aria-describedby="cd-message">
      <span class="cd-housing"></span><span class="cd-chamber" id="cd-chamber" aria-hidden="true"><span class="compact-disc" id="compact-disc"><span class="cd-disc-art" id="cd-disc-art"><img src="surfaces/massacre/wordmark.png" alt="" draggable="false"></span><span class="cd-disc-hole"></span></span><span class="cd-laser"></span></span>
      <span class="cd-lid" aria-hidden="true"><span class="cd-lid-brand">SPOOLHOUSE</span><span class="cd-lid-caption">COMPACT DISC<small>DIGITAL AUDIO · ZERO ANTI-SHOCK</small></span></span><span class="cd-hinge" aria-hidden="true"></span>
    </button>
    <div class="cd-lcd" aria-label="CD display"><strong id="cd-track-number">01</strong><strong id="cd-clock">00:00</strong><small id="cd-state">READY</small><small id="cd-format">HI-FI</small><span class="cd-title" id="cd-title"></span></div>
    <div class="cd-buttons"><button class="cd-lid-toggle" id="cd-lid-toggle" aria-expanded="false" aria-controls="cd-chamber">OPEN LID ↗</button><span class="cd-shake-hint">PRESS & HOLD THE PLAYER<br>TO SHAKE / SKIP</span></div>
    <label class="cd-quality" for="cd-quality"><span>Playback quality</span><output id="cd-quality-value">Hi-Fi · Original</output><input id="cd-quality" type="range" min="8" max="24" step="1" value="24" aria-label="CD playback quality" aria-describedby="cd-quality-scale"><span class="quality-scale" id="cd-quality-scale"><span>8-BIT / CRUSHED</span><span>HI-FI / ORIGINAL</span></span></label>
    <p class="cd-message" id="cd-message" role="status">Press play, then hold the player to shake it. Open the lid to see the disc.</p>
  </div>`;
  $('machine').prepend(panel);
  const unit=$('cd-unit'),shakeButton=$('cd-shake'),quality=$('cd-quality'),message=$('cd-message');
  let active=false,lid='closed',lidTimer,autoCloseTimer,shakeTimer,dropTimer,keyboardTimer;
  let shaking=false,shakePointer=null,skipCount=0,processorNode,processorPromise,processorFailed=false;
  const put=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
  const cleanOutput=()=>{if(engine?.output)engine.output.gain.setTargetAtTime(1,engine.ctx.currentTime,.008);};
  function setQuality(){
    const bits=Number(quality.value),amount=(24-bits)/16;
    const sampleRate=engine?.ctx.sampleRate||48000;
    const hz=6000+(sampleRate-6000)*(1-amount)**2;
    $('cd-quality-value').value=bits===24?'Hi-Fi · Original':`${bits}-bit · ${(hz/1000).toFixed(1)} kHz`;
    quality.setAttribute('aria-valuetext',bits===24?'Hi-fi original audio':`${bits} bit crushed audio at ${(hz/1000).toFixed(1)} kilohertz`);
    put('cd-format',bits===24?'HI-FI':bits+' BIT');
    processorNode?.port.postMessage({type:'quality',bits:active?bits:24});
  }
  async function prepare(){
    if(!active)return;
    if(processorNode){setQuality();return;}
    if(processorFailed)return;
    if(!processorPromise)processorPromise=(async()=>{
      const {ctx,delay,output}=audioEngine();
      if(!ctx.audioWorklet)throw new Error('Audio effects are unavailable.');
      await ctx.audioWorklet.addModule('cd-processor.js');
      const node=new AudioWorkletNode(ctx,'spoolhouse-cd-quality',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2]});
      delay.disconnect(output);delay.connect(node).connect(output);processorNode=node;setQuality();
    })().catch(()=>{
      processorFailed=true;quality.disabled=true;quality.value=24;setQuality();
      message.textContent='Hi-fi playback is available. This browser could not load the 8-bit effect.';
    }).finally(()=>{processorPromise=null;});
    return processorPromise;
  }
  function canPlay(){
    if(lid!=='closed'){message.textContent='Close the lid before pressing play.';return false;}
    return true;
  }
  function sync(){
    if(!active)return;
    const hasDisc=current!==null;
    unit.classList.toggle('no-disc',!hasDisc);
    unit.classList.toggle('spinning',hasDisc&&lid==='closed'&&phase==='playing');
    put('cd-title',hasDisc?tracks[current].title:'NO DISC LOADED');
    put('cd-track-number',hasDisc?String(current+1).padStart(2,'0'):'--');
    put('cd-clock',formatTime(hasDisc?audio.currentTime:0));
    const state=lid==='open'?'LID OPEN':lid==='opening'?'OPENING':lid==='closing'?'CLOSING':shaking?'SKIP / '+String(skipCount).padStart(2,'0'):phase==='playing'?'PLAY':phase==='paused'?'PAUSE':phase==='loading'?'READING':phase==='starting'?'STARTING':phase==='ended'?'END':!hasDisc?'NO DISC':phase==='error'?'ERROR':'READY';
    put('cd-state',state);
    $('cd-disc-art').dataset.art=current===5?'wings':'skulls';
    $('cd-disc-art').hidden=!!window.room||!hasDisc||Boolean(tracks[current]?.id);
    $('cd-lid-toggle').setAttribute('aria-expanded',lid!=='closed');
    put('cd-lid-toggle',lid==='closed'?'OPEN LID ↗':'CLOSE LID ↙');
    $('cd-lid-toggle').disabled=['opening','closing'].includes(lid);
    if(lid!=='closed')$('play').disabled=true;
    else $('play').disabled=!hasDisc||['loading','ejecting','empty'].includes(phase);
    if(shaking&&(phase!=='playing'||!wantPlay||!hasDisc||lid!=='closed'))stopShake();
  }
  function cancelLid(){clearTimeout(lidTimer);clearTimeout(autoCloseTimer);}
  function openLid(automatic=false){
    cancelLid();stopShake();
    if(!automatic&&current!==null&&wantPlay)pause();
    lid=motion.matches?'open':'opening';unit.classList.add('lid-open');sync();
    message.textContent=automatic?'Lid open · changing disc…':'Lid open. Close it, then press play when you’re ready.';
    lidTimer=setTimeout(()=>{lid='open';sync();},motion.matches?0:420);
  }
  function closeLid(){
    cancelLid();lid=motion.matches?'closed':'closing';unit.classList.remove('lid-open');sync();
    message.textContent='Closing the lid…';
    lidTimer=setTimeout(()=>{lid='closed';sync();message.textContent=current===null?'No disc loaded. Choose a recording from the library.':'Disc ready. Press play, then hold the player to make it skip.';},motion.matches?0:420);
  }
  function trackChanged(animate){
    if(!active)return;
    cancelLid();stopShake();skipCount=0;
    if(animate){openLid(true);autoCloseTimer=setTimeout(closeLid,motion.matches?0:650);}
    else{lid='closed';unit.classList.remove('lid-open');sync();}
  }
  function unload(){stopShake();cancelLid();}
  function ejectDisc(){
    if(current!==null)clearDeck();
    openLid(true);message.textContent='Disc ejected. Choose a recording to load another disc.';
  }
  function skip(){
    if(!active||lid!=='closed'||phase!=='playing'||!wantPlay){stopShake();return;}
    // Repeat and jump across short fragments, with brief read-error dropouts.
    const jumps=[-.19,.11,-.32,.24,-.08,.43,-.21];
    const target=Math.max(0,Math.min(Math.max(0,duration()-.12),audio.currentTime+jumps[skipCount%jumps.length]));
    seekTo(target);skipCount++;unit.classList.add('skipping');
    if(engine?.output)engine.output.gain.setTargetAtTime(0,engine.ctx.currentTime,.003);
    clearTimeout(dropTimer);dropTimer=setTimeout(()=>{unit.classList.remove('skipping');cleanOutput();},45+(skipCount%3)*18);
    sync();
    shakeTimer=setTimeout(skip,165+(skipCount%4)*31);
  }
  function beginShake(){
    if(shaking||!active)return;
    if(lid!=='closed'){message.textContent='Close the lid before shaking the player.';return;}
    if(!wantPlay||phase!=='playing'){message.textContent='Press play first, then hold the player to shake it.';return;}
    shaking=true;skipCount=0;unit.classList.add('shaking');shakeButton.setAttribute('aria-pressed','true');
    message.textContent='Read errors! Keep holding to shake; release to get back to the music.';skip();
  }
  function stopShake(){
    const wasShaking=shaking;shaking=false;
    clearTimeout(shakeTimer);clearTimeout(dropTimer);clearTimeout(keyboardTimer);
    unit.classList.remove('shaking','skipping');shakeButton.setAttribute('aria-pressed','false');cleanOutput();
    if(shakePointer!==null&&shakeButton.hasPointerCapture(shakePointer))shakeButton.releasePointerCapture(shakePointer);
    shakePointer=null;
    if(wasShaking&&active){message.textContent='Back on track · '+skipCount+' skips. Hold the player again to shake it.';sync();}
  }
  shakeButton.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;e.preventDefault();shakeButton.focus({preventScroll:true});
    if(shakePointer!==null)return;shakePointer=e.pointerId;shakeButton.setPointerCapture(e.pointerId);beginShake();
  });
  ['pointerup','pointercancel','lostpointercapture','blur'].forEach(type=>shakeButton.addEventListener(type,stopShake));
  shakeButton.addEventListener('contextmenu',e=>e.preventDefault());
  shakeButton.addEventListener('keydown',e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();beginShake();}});
  shakeButton.addEventListener('keyup',e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();stopShake();}});
  shakeButton.addEventListener('click',e=>{if(e.detail===0&&!shaking){beginShake();keyboardTimer=setTimeout(stopShake,400);}});
  window.addEventListener('blur',stopShake);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopShake();});
  $('cd-lid-toggle').onclick=()=>{if(lid==='closed')openLid();else if(lid==='open')closeLid();};
  quality.addEventListener('input',()=>{setQuality();if(active&&engine)prepare();});
  function reset(){quality.value=24;setQuality();stopShake();}
  function skinChanged(){
    const next=document.body.dataset.skin==='cd',was=active;active=next;
    if(!next){if(was){unload();lid='closed';unit.classList.remove('lid-open');setQuality();}return;}
    if(!was){cancelLid();lid='closed';unit.classList.remove('lid-open');if(engine)prepare();}
    document.querySelector('.player .sec-head h1').textContent='CD player';
    document.querySelector('.effects-title h2').textContent='Playback controls';
    document.querySelector('.header-sub').textContent='Portable digital CD player';
    $('play').title='Play CD';$('pause').title='Pause CD';$('eject').title='Open lid and eject CD';seek.setAttribute('aria-label','CD position');$('speed').setAttribute('aria-label','CD playback speed');
    setQuality();setPhase(phase);sync();
  }
  new MutationObserver(sync).observe($('status'),{childList:true});
  audio.addEventListener('timeupdate',sync);
  window.CDPlayer={get active(){return active;},canPlay,prepare,stopShake,unload,trackChanged,eject:ejectDisc,reset,refresh:sync};
  window.addEventListener('spoolhouse:skin',skinChanged);skinChanged();
})();
