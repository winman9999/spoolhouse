// Bundle for editing a Worker directly in Cloudflare without granting Git access.
import {build} from 'esbuild';
import {readFileSync, readdirSync, mkdirSync,writeFileSync} from 'node:fs';
const files=readdirSync('public').filter(n=>/\.(css|js|svg)$/.test(n));
const assets=Object.fromEntries(files.map(n=>['/'+n,readFileSync('public/'+n,'utf8')]));
const binary=['/tape-script.otf',...readdirSync('public/surfaces',{recursive:true}).filter(n=>/\.(webp|png)$/.test(n)).map(n=>'/surfaces/'+n.replaceAll('\\','/')),...Array.from({length:11},(_,i)=>'/audio/tape-'+(i+1)+'.mp3')];
const source=`
import worker from './portable/worker.js';
const assets=${JSON.stringify(assets)};
const binary=new Set(${JSON.stringify(binary)});
export default {
 async fetch(req,env,ctx){
   const path=new URL(req.url).pathname;
   if(req.method==='GET'||req.method==='HEAD'){
     if(Object.hasOwn(assets,path)){
       const type=path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'image/svg+xml';
       return new Response(req.method==='HEAD'?null:assets[path],{headers:{'content-type':type+';charset=utf-8','cache-control':'no-cache'}});
     }
     if(binary.has(path)){
       const h=new Headers();
       if(req.headers.has('range'))h.set('range',req.headers.get('range'));
       const r=await fetch('https://spoolhouse-tape-deck.humbleoffering69420.chatgpt.site'+path,{headers:h,method:req.method,redirect:'follow'});
       if(!r.ok||r.headers.get('content-type')?.includes('text/html'))return new Response('Asset unavailable ('+r.status+')',{status:502});
       const headers=new Headers({'content-type':path.endsWith('.mp3')?'audio/mpeg':path.endsWith('.otf')?'font/otf':path.endsWith('.webp')?'image/webp':'image/png','x-content-type-options':'nosniff','cache-control':'public,max-age=3600'});
       for(const k of ['accept-ranges','content-range','content-length','etag'])if(r.headers.has(k))headers.set(k,r.headers.get(k));
       return new Response(r.body,{status:r.status,headers});
     }
   }
   return worker.fetch(req,env);
 }
};
`;
mkdirSync('dist',{recursive:true});
await build({stdin:{contents:source,resolveDir:process.cwd()},outfile:'dist/dashboard.js',bundle:true,loader:{'.html':'text'},format:'esm',platform:'browser',minify:true,charset:'utf8'});
