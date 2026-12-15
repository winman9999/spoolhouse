import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const origin='https://spoolhouse-tape-deck.humbleoffering69420.chatgpt.site/';
const hash=buf=>createHash('sha256').update(buf).digest('hex');
await mkdir('public/audio',{recursive:true});
for(const line of (await readFile('portable/audio.sha256','utf8')).trim().split('\n')){
  const [digest,path]=line.split(/ +/);
  if(!/^public\/audio\/tape-\d+\.mp3$/.test(path))throw Error('Invalid recording path');
  let bytes=await readFile(path).catch(()=>null);
  if(!bytes){
    const res=await fetch(origin+path.slice(7),{signal:AbortSignal.timeout(60000)});
    if(!res.ok) throw Error('Restore '+path+' from the original Spoolhouse export. HTTP '+res.status);
    bytes=Buffer.from(await res.arrayBuffer());
    if(hash(bytes)===digest)await writeFile(path,bytes);
  }
  if(hash(bytes)!==digest)throw Error('Recording changed. Check '+path);
}
console.log('Verified all featured tracks.');
