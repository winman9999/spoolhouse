const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
let Processor;
vm.runInNewContext(readFileSync(require('node:path').join(__dirname,'../public/cd-processor.js'),'utf8'),{
  sampleRate:48000,AudioWorkletProcessor:class{constructor(){this.port={};}},registerProcessor:(name,value)=>{Processor=value;}
});
const p=new Processor();
const left=Float32Array.from({length:128},(_,i)=>Math.sin(i*.31)*.6);
const right=Float32Array.from({length:128},(_,i)=>Math.cos(i*.19)*.4);
function render(channels=[left,right]){const output=[new Float32Array(128),new Float32Array(128)];p.process([channels],[output]);assert.ok(output.every(c=>c.every(v=>Number.isFinite(v)&&Math.abs(v)<=1)));return output;}
let out=render();assert.deepEqual(out[0],left,'Hi-fi must preserve input samples');assert.deepEqual(out[1],right,'Hi-fi must preserve stereo channels');
p.port.onmessage({data:{type:'quality',bits:8}});
for(let n=0;n<30;n++)out=render();
assert.ok(out[0].some((v,i)=>Math.abs(v-left[i])>.01),'8-bit mode changes the sound');
assert.ok(out[0].filter((v,i)=>i&&v===out[0][i-1]).length>80,'low-rate sample holding repeats samples');
assert.ok(out[0].every(v=>Math.abs(v*128-Math.round(v*128))<.00001),'8-bit output is quantized');
assert.notDeepEqual(out[0],out[1],'crushed stereo remains stereo');
p.port.onmessage({data:{type:'quality',bits:24}});
for(let n=0;n<30;n++)out=render();
assert.deepEqual(out[0],left,'returning to hi-fi restores original samples');
for(let n=0;n<3;n++)out=render([]);
assert.ok(out[0].every(v=>v===0),'missing input remains silent');
console.log('PASS: sample-exact hi-fi, stereo, 8-bit quantization, downsampling, clean return, silent input');
