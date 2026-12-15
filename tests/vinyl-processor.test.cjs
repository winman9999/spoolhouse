const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
let Processor;
const sampleRate = 48000;
vm.runInNewContext(readFileSync(require('node:path').join(__dirname, '../public/vinyl-processor.js'), 'utf8'), {
  sampleRate,
  AudioWorkletProcessor: class {constructor(){this.port={postMessage:m=>this.messages.push(m)};this.messages=[];}},
  registerProcessor:(name, value)=>{Processor=value;}
});
const send = (p,m)=>p.port.onmessage({data:m});
const render = p=>{
  const out=[new Float32Array(128),new Float32Array(128)];
  p.process([], [out]);
  assert.ok(out.every(c=>c.every(Number.isFinite)), 'audio samples must stay finite');
  return out;
};
const p=new Processor();
const ramp=Float32Array.from({length:sampleRate*2},(_,i)=>(i/(sampleRate*2))*.5);
send(p,{type:'load',channels:[ramp],position:1,version:1});
assert.ok(render(p)[0].every(v=>v===0),'stopped vinyl is silent');
send(p,{type:'rate',value:1});
for(let i=0;i<30;i++) render(p);
assert.ok(p.position>sampleRate,'forward playback advances the source');
let out=render(p);
assert.deepEqual(out[0],out[1],'mono records feed both stereo outputs');
assert.ok(out[0][100]>out[0][0],'forward audio follows the increasing source samples');
const forward=p.position;
send(p,{type:'rate',value:-2});
for(let i=0;i<30;i++) render(p);
assert.ok(p.position<forward,'reverse playback moves the source backward');
out=render(p);
assert.ok(out[0][100]<out[0][0],'actual audio samples play in reverse');
send(p,{type:'rate',value:0});
for(let i=0;i<50;i++) render(p);
assert.ok(render(p)[0].every(v=>Math.abs(v)<1e-12),'holding a record still becomes silent');
send(p,{type:'gain',value:0});send(p,{type:'rate',value:1});
for(let i=0;i<50;i++) render(p);
assert.ok(render(p)[0].every(v=>Math.abs(v)<1e-12),'cut and mute suppress audio');
send(p,{type:'seek',value:.001,version:2});send(p,{type:'rate',value:-6});
for(let i=0;i<30;i++) render(p);
assert.ok(p.messages.some(m=>m.type==='ended'&&m.version===2),'start boundary reports an end with the current seek version');
assert.ok(p.position>=0,'reverse playhead cannot underflow');
send(p,{type:'seek',value:1.999,version:3});send(p,{type:'rate',value:6});
for(let i=0;i<30;i++) render(p);
assert.ok(p.position<ramp.length,'forward playhead cannot overflow');
send(p,{type:'unload'});
assert.ok(render(p)[0].every(v=>v===0),'eject clears the previous audio');
console.log('PASS: forward/reverse samples, stereo, stop, cut/mute, seeking, boundaries, eject');
