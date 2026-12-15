// Digital sample-and-hold plus quantization. Hi-fi bypass is sample-exact.
class CDQualityProcessor extends AudioWorkletProcessor {
  constructor(){
    super();this.quality=24;this.phase=1;this.held=[];this.mix=0;
    this.port.onmessage=({data})=>{if(data.type==='quality')this.quality=Math.max(8,Math.min(24,Math.round(data.bits)));};
  }
  process(inputs,outputs){
    const input=inputs[0],output=outputs[0];
    const amount=(24-this.quality)/16,steps=2**(this.quality-1);
    const holdRate=6000+(sampleRate-6000)*(1-amount)**2;
    for(let i=0;i<output[0].length;i++){
      this.mix+=((amount>0?1:0)-this.mix)*.025;
      this.phase+=holdRate/sampleRate;
      const capture=this.phase>=1;if(capture)this.phase%=1;
      for(let c=0;c<output.length;c++){
        const sample=input[Math.min(c,input.length-1)]?.[i]||0;
        if(capture){const driven=amount?Math.tanh(sample*(1+amount*2.5))/Math.tanh(1+amount*2.5):sample;this.held[c]=Math.round(driven*steps)/steps;}
        output[c][i]=this.quality===24&&this.mix<1e-6?sample:sample*(1-this.mix)+(this.held[c]||0)*this.mix;
      }
    }
    return true;
  }
}
registerProcessor('spoolhouse-cd-quality',CDQualityProcessor);
