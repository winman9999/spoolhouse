'use strict';
(() => {
  const panel = document.createElement('section');
  panel.id = 'turntable'; panel.setAttribute('aria-label', 'Direct drive turntable');
  panel.innerHTML = `<div class="turntable-body">
    <div class="tt-heading"><b>Spoolhouse SL–01</b><span>DIRECT DRIVE / STEREO</span></div>
    <div class="platter-area">
      <div class="platter" id="platter" tabindex="0" role="slider" aria-label="Scratch record" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-describedby="scratch-help">
        <div class="record" id="vinyl-record"><div class="record-marker"></div><div class="record-label" id="record-label"><strong>SPOOLHOUSE</strong><img class="record-wordmark" src="surfaces/massacre/wordmark.png" alt="" draggable="false"><span class="record-edition" aria-hidden="true"></span><span id="record-title">SIDE A</span><i></i><small>STEREO · LONG PLAY</small></div></div>
      </div><div class="tonearm" aria-hidden="true"><i></i></div>
    </div>
    <div class="tt-readout"><span><i class="tt-lamp"></i>TOUCH / SCRATCH</span><output id="vinyl-rate">33⅓ RPM · +0%</output></div>
    <div class="tt-controls" role="group" aria-label="Record controls">
      <button id="vinyl-reverse" aria-pressed="false">↶ REVERSE</button><button id="vinyl-rpm" aria-pressed="false">33⅓ / 45 RPM</button><button id="vinyl-cut" aria-pressed="false">HOLD TO CUT</button>
      <button id="vinyl-slow">− NUDGE</button><button id="vinyl-fast">+ NUDGE</button><button id="vinyl-cue" title="Return to the start of the track">↤ CUE / START</button>
    </div>
    <p class="tt-help" id="scratch-help">Press play, then drag the record back and forth. Hold still to stop it; release to keep spinning. Focus the record and use <kbd>←</kbd> <kbd>→</kbd> to scratch.</p>
    <p id="vinyl-message" role="status">Choose a track. Your tapes work here, too.</p>
  </div>`;
  $('machine').prepend(panel);
  const platter = $('platter'), record = $('vinyl-record'), message = $('vinyl-message');
  let active = false, position = 0, node, nodePromise, generation = 0, loadedKey = null, pending;
  let version = 0, reverse = false, rpm45 = false, nudge = 0, cut = false;
  let grip = null, keyboardTimer, lastMotion = 0, rotation = 0, lastFrame = 0;
  let playable = false, loading = false, activeFetch;
  const baseRate = () => (reverse ? -1 : 1) * (rpm45 ? 1.35 : 1) * Number($('speed').value) * (1 + nudge);
  const post = m => node?.port.postMessage(m);
  const sendRate = value => post({type:'rate',value:Math.max(-6,Math.min(6,value))});
  const key = () => current === null ? null : (tracks[current].id || tracks[current].src);
  function updateRate() {
    if (!grip) sendRate(active && wantPlay && playable ? baseRate() : 0);
    $('vinyl-rate').textContent = `${rpm45 ? '45' : '33⅓'} RPM · ${Number($('speed').value) >= 1 ? '+' : ''}${Math.round((Number($('speed').value)-1)*100)}%${reverse ? ' · REV' : ''}`;
    $('vinyl-reverse').setAttribute('aria-pressed', reverse);
    $('vinyl-rpm').setAttribute('aria-pressed', rpm45);
  }
  function updateMute() { post({type:'gain',value:audio.muted || cut ? 0 : 1}); }
  async function processor() {
    if (node) return node;
    if (!nodePromise) nodePromise = (async () => {
      const {ctx, shape} = audioEngine();
      if (!ctx.audioWorklet) throw new Error('This browser cannot scratch audio. Try a current Safari, Chrome, Edge, or Firefox.');
      await ctx.audioWorklet.addModule('vinyl-processor.js');
      node = new AudioWorkletNode(ctx, 'spoolhouse-vinyl', {numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]});
      node.connect(shape);
      node.port.onmessage = ({data:m}) => {
        if (!active || !playable || m.version !== version) return;
        position = m.position;
        if (m.type === 'ended') {
          wantPlay = false; releaseGrip(); setPhase('ended');
          message.textContent = reverse ? 'Start of record. Switch direction or cue another position.' : 'End of record. Cue it up and go again.';
        }
        paintPosition();
      };
      updateMute(); return node;
    })().catch(error => {nodePromise = null; throw error;});
    return nodePromise;
  }
  function available() {
    const ok = current !== null && !['empty','ejecting','loading'].includes(phase);
    platter.setAttribute('aria-disabled', !ok);
    panel.querySelectorAll('button').forEach(b => { b.disabled = !ok; });
    $('record-title').textContent = current === null ? 'NO RECORD' : tracks[current].title;
    const bandRecord = !window.room && current !== null && !tracks[current].id;
    const label = $('record-label');
    label.classList.toggle('band-label', bandRecord);
    label.dataset.art = bandRecord && current === 5 ? 'wings' : 'skulls';
    label.querySelector('.record-edition').textContent = bandRecord ? 'IAM / '+String(current+1).padStart(2,'0')+' · SIDE A' : '';
    label.querySelector('strong').textContent = current !== null && tracks[current].artist ? tracks[current].artist : 'SPOOLHOUSE';
    if(current === null) message.textContent = 'No record loaded. Choose a track from the library.';
    return ok;
  }
  async function prepare() {
    if (!active || current === null) return false;
    const selected = key();
    if (loadedKey === selected && playable) return true;
    if (pending) return pending;
    const ticket = generation;
    loading = true; message.textContent = 'Preparing record for scratching…';
    activeFetch = new AbortController();
    const signal = activeFetch.signal;
    pending = (async () => {
      await processor();
      if (!active || ticket !== generation) return false;
      const track = tracks[current];
      // Bound memory use on mobile: keep longer recordings streamable in the tape skins.
      if (track.duration > 1200) throw new Error('Scratch mode supports tracks up to 20 minutes. Use a tape skin for longer recordings.');
      const blob = track.id ? await readLocalFile(track.id) : await (async () => {
        const response = await fetch(track.src, {signal});
        if (!response.ok) throw new Error('Could not load this record. Select it again to retry.');
        return response.blob();
      })();
      if (!blob) throw new Error('This recording is missing. Add it to your tapes again.');
      if (blob.size > 80 * 1024 * 1024) throw new Error('Scratch mode supports files up to 80 MB. Use a tape skin for larger files.');
      if (!active || ticket !== generation) return false;
      const decoded = await engine.ctx.decodeAudioData(await blob.arrayBuffer());
      if (!active || ticket !== generation || selected !== key()) return false;
      const channels = [];
      for (let c = 0; c < Math.min(2, decoded.numberOfChannels); c++) channels.push(decoded.getChannelData(c));
      version++;
      node.port.postMessage({type:'load',channels,position,version}, channels.map(c=>c.buffer));
      loadedKey = selected; playable = true;
      message.textContent = 'Record ready. Press play and put your hand on the vinyl.';
      updateRate(); return true;
    })().catch(error => {
      if (ticket === generation && active && error.name !== 'AbortError') {
        message.textContent = error.message || 'Could not prepare this record. Select another track to retry.';
        wantPlay = false; setPhase('paused');
      }
      return false;
    }).finally(() => { if (ticket === generation) {pending = null; loading = false; activeFetch = null;} });
    return pending;
  }
  function unload() {
    generation++; activeFetch?.abort(); activeFetch = null; pending = null;
    playable = false; loading = false; loadedKey = null; releaseGrip();
    post({type:'unload'}); position = 0; rotation = 0;
  }
  function trackChanged() {
    if (!active) return;
    position = 0; available(); prepare();
  }
  async function playVinyl() {
    if (!active || !available()) return;
    const ticket = ++serial, gen = generation;
    wantPlay = true; setPhase('starting'); audio.pause();
    // Resume immediately during the gesture, before file decoding yields.
    try {
      const ctx = audioEngine().ctx;
      const resume = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
      const [, ready] = await Promise.all([resume, prepare()]);
      if (!ready || !active || gen !== generation || ticket !== serial || !wantPlay) return;
      if ((!reverse && position >= duration() - .05) || (reverse && position <= .01)) seekVinyl(reverse ? duration() - .05 : 0);
      updateRate(); setPhase('playing');
      message.textContent = 'Drag to scratch. Let go to return to the groove.';
    } catch (error) {
      if (ticket === serial && active) {wantPlay = false; setPhase('paused'); message.textContent = 'Audio could not start. Press play to retry.';}
    }
  }
  function pauseVinyl() { releaseGrip(); sendRate(0); }
  function seekVinyl(value) {
    position = Math.max(0, Math.min(duration(), value));
    version++; post({type:'seek',value:position,version});
    if (phase === 'ended') setPhase('paused');
    updateRate(); paintPosition();
  }
  function reset() { reverse = rpm45 = false; nudge = 0; cut = false; $('vinyl-cut').setAttribute('aria-pressed',false); updateMute(); updateRate(); }
  function releaseGrip() {
    if (grip?.id !== undefined && platter.hasPointerCapture(grip.id)) platter.releasePointerCapture(grip.id);
    grip = null; clearTimeout(keyboardTimer); platter.classList.remove('scratching');
    updateRate();
  }
  function angleAt(e) {
    const rect = platter.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2, y = e.clientY - rect.top - rect.height / 2;
    return {angle:Math.atan2(y,x),radius:Math.hypot(x,y),min:rect.width * .12};
  }
  platter.addEventListener('pointerdown', e => {
    if (e.button !== 0 || grip || !available()) return;
    if (!playable || !wantPlay || phase !== 'playing') {
      message.textContent = loading ? 'The record is still preparing. Press play when it is ready.' : 'Press play first, then drag the vinyl to scratch.';
      return;
    }
    e.preventDefault(); platter.focus({preventScroll:true}); platter.setPointerCapture(e.pointerId);
    grip = {id:e.pointerId,angle:angleAt(e).angle,time:performance.now()};
    lastMotion = performance.now(); sendRate(0); platter.classList.add('scratching');
    message.textContent = 'Hand on vinyl · move clockwise or counterclockwise.';
  });
  platter.addEventListener('pointermove', e => {
    if (grip?.id !== e.pointerId) return;
    e.preventDefault();
    const point = angleAt(e), now = performance.now();
    let delta = point.angle - grip.angle;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;
    const elapsed = Math.max(.008, (now - grip.time) / 1000);
    if (point.radius >= point.min) {
      const rate = delta / (2 * Math.PI * (33.333 / 60)) / elapsed;
      sendRate(rate); rotation += delta * 180 / Math.PI;
    } else sendRate(0);
    grip.angle = point.angle; grip.time = now; lastMotion = now;
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(type => platter.addEventListener(type, e => {
    if (grip?.id === e.pointerId) { releaseGrip(); message.textContent = 'Back in the groove. Drag again to scratch.'; }
  }));
  platter.addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Home' || e.key === 'End') {seekVinyl(e.key === 'Home' ? 0 : duration() - .1); return;}
    if (!playable || !wantPlay) {message.textContent = 'Press play first to scratch with the arrow keys.'; return;}
    if(grip?.id !== undefined)return;
    grip = {keyboard:true,rate:e.key === 'ArrowLeft' ? -1.8 : 1.8}; platter.classList.add('scratching');
    sendRate(e.key === 'ArrowLeft' ? -1.8 : 1.8); lastMotion = performance.now();
    clearTimeout(keyboardTimer); keyboardTimer = setTimeout(releaseGrip, 200);
  });
  platter.addEventListener('keyup', e => { if (['ArrowLeft','ArrowRight'].includes(e.key) && grip?.keyboard) releaseGrip(); });
  platter.addEventListener('blur', releaseGrip);
  platter.addEventListener('contextmenu', e => e.preventDefault());
  $('vinyl-reverse').onclick = () => {reverse = !reverse; if (reverse && position <= .01) seekVinyl(duration() - .05); updateRate();};
  $('vinyl-rpm').onclick = () => {rpm45 = !rpm45; updateRate();};
  $('vinyl-cue').onclick = () => seekVinyl(reverse ? duration() - .05 : 0);
  function hold(id, start, stop) {
    const button = $(id); let timer;
    button.addEventListener('pointerdown', e => {
      if (e.button !== 0) return; e.preventDefault(); button.focus(); button.setPointerCapture(e.pointerId); start();
    });
    ['pointerup','pointercancel','lostpointercapture','blur'].forEach(type => button.addEventListener(type, stop));
    button.addEventListener('click', e => {if(e.detail === 0){clearTimeout(timer); start(); timer = setTimeout(stop, 200);}});
    button.addEventListener('keydown', e => {if([' ','Enter'].includes(e.key)){e.preventDefault();start();}});
    button.addEventListener('keyup', e => {if([' ','Enter'].includes(e.key)){e.preventDefault();stop();}});
  }
  hold('vinyl-cut', () => {cut = true; $('vinyl-cut').setAttribute('aria-pressed',true); updateMute();}, () => {cut = false; $('vinyl-cut').setAttribute('aria-pressed',false); updateMute();});
  hold('vinyl-slow', () => {nudge = -.15; updateRate();}, () => {nudge = 0; updateRate();});
  hold('vinyl-fast', () => {nudge = .15; updateRate();}, () => {nudge = 0; updateRate();});
  function releaseAll() { releaseGrip(); nudge = 0; cut = false; $('vinyl-cut').setAttribute('aria-pressed',false); updateMute(); updateRate(); }
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => {if(document.hidden) releaseAll();});
  async function skinChanged() {
    const next = document.body.dataset.skin === 'vinyl';
    if (next !== active) {
      if (next) {
        position = audio.currentTime || 0; active = true; audio.pause();
        if (wantPlay) playVinyl(); else prepare();
      } else {
        const carry = position, resume = wantPlay; active = false; unload();
        if (current !== null) {seekTo(carry); if (resume) play();}
      }
    }
    if(document.body.dataset.skin === 'cd'){available();updateRate();return;}
    document.querySelector('.player .sec-head h1').textContent = next ? 'Turntable' : 'Tape deck';
    document.querySelector('.effects-title h2').textContent = next ? 'Record controls' : 'Tape controls';
    document.querySelector('.header-sub').textContent = next ? 'Direct drive record player' : 'Portable cassette player';
    $('play').title = next ? 'Play record' : 'Play cassette';
    $('pause').title = next ? 'Pause record' : 'Pause cassette';
    $('eject').title = next ? 'Eject record' : 'Eject cassette';
    $('speed').setAttribute('aria-label',next ? 'Record pitch and speed' : 'Speed');
    seek.setAttribute('aria-label',next ? 'Record position' : 'Tape position');
    setPhase(phase);
    available(); updateRate();
  }
  new MutationObserver(available).observe($('status'), {childList:true});
  window.Turntable = {get active(){return active;}, get position(){return position;},play:playVinyl,pause:pauseVinyl,seek:seekVinyl,unload,trackChanged,updateRate,updateMute,reset,refresh:available};
  window.addEventListener('spoolhouse:skin',skinChanged); skinChanged();
  function frame(ms) {
    const dt = Math.min(.1, (ms-lastFrame)/1000); lastFrame = ms;
    if (active) {
      if (grip && !grip.keyboard && ms - lastMotion > 85) sendRate(0);
      if (!grip && wantPlay && playable && !motion.matches) rotation += dt * 200 * baseRate();
      if (grip?.keyboard) rotation += dt * 200 * grip.rate;
      rotation %= 360; record.style.transform = `rotate(${rotation}deg)`;
      platter.setAttribute('aria-valuenow', Math.round(duration() ? position/duration()*100 : 0));
      platter.setAttribute('aria-valuetext',`${formatTime(position)} of ${formatTime(duration())}`);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
