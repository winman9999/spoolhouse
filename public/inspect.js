async function inspectAudio(blob){
  const probe=new Audio(),url=URL.createObjectURL(blob);
  try{
    const duration=await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(new Error('The browser could not read this recording. Try an MP3, WAV, or M4A file.')),20000);
      probe.onloadedmetadata=()=>{
        clearTimeout(timeout);
        if(Number.isFinite(probe.duration)&&probe.duration>0)resolve(probe.duration);
        else reject(new Error('This recording has no readable duration. Try an MP3, WAV, or M4A file.'));
      };
      probe.onerror=()=>{clearTimeout(timeout);reject(new Error('This audio format cannot play in this browser. Try MP3, WAV, or M4A.'))};
      probe.preload='metadata';probe.src=url;
    });
    const peaks=[];
    // Keep long recordings streamable without decoding the entire file into memory.
    if(blob.size<80*1024*1024 && duration<=1200){
      try{
        const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
        const decoder=new Offline(1,1,8000);
        const decoded=await decoder.decodeAudioData(await blob.arrayBuffer());
        const data=decoded.getChannelData(0);
        for(let n=0;n<156;n++){
          const start=Math.floor(data.length*n/156),end=Math.floor(data.length*(n+1)/156);
          let energy=0,count=0;
          for(let s=start;s<end;s+=4){energy+=data[s]*data[s];count++}
          peaks.push(Math.sqrt(energy/Math.max(1,count)));
        }
        const max=Math.max(...peaks,.0001);
        for(let n=0;n<peaks.length;n++)peaks[n]=Math.round(peaks[n]/max*1000)/1000;
      }catch{peaks.length=0}
    }
    return {duration,peaks};
  }finally{probe.onloadedmetadata=null;probe.onerror=null;probe.removeAttribute('src');probe.load();URL.revokeObjectURL(url)}
}
