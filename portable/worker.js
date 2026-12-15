// Direct Workers deployment. Never trust forwarded identity headers on this origin.
import {kvMedia} from './media.js';
import player from '../app/player.html';
import studio from '../app/studio.html';
import {router} from '../lib/rooms.mjs';
import {defaultProfile} from '../lib/artist-profile.mjs';
const cookie='__Host-spoolhouse';
const valid=k=>typeof k==='string'&&/^[0-9a-f]{64}$/.test(k);
async function identity(req){
  const key=req.headers.get('cookie')?.split(/; */).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);
  if(!valid(key)) return null;
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
async function session(req,url){
  if(req.method!=='POST'||req.headers.get('origin')!==url.origin||!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>512)return Response.json({error:'Invalid request.'},{status:403});
  const reader=req.body?.getReader();let body='',data;
  if(reader){while(true){const {done,value}=await reader.read();if(done)break;if(body.length+value.length>512){await reader.cancel();return new Response(null,{status:413})}body+=new TextDecoder().decode(value)}try{data=JSON.parse(body)}catch{}}
  if(data?.key!==''&&!valid(data?.key))return Response.json({error:'Check your saved studio key.'},{status:400});
  return Response.json({ok:true},{headers:{'cache-control':'no-store','set-cookie':cookie+'='+data.key+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age='+(data.key?604800:0)}});
}
export default {
  async fetch(req,env){
    const url=new URL(req.url),path=url.pathname;
    if(path==='/')return new Response(player.replace('<body ','<body data-portable="true" '),{headers:{'content-type':'text/html;charset=utf-8'}});
    if(path==='/api/artist')return Response.json({profile:defaultProfile,canEdit:false,signedIn:false});
    if(path.startsWith('/api/')&&req.method!=='GET'&&env.WRITES){
      const {success}=await env.WRITES.limit({key:req.headers.get('cf-connecting-ip')||'local'});
      if(!success)return Response.json({error:'Too many changes. Try again in a minute.'},{status:429});
    }
    if(path==='/api/session')return session(req,url);
    if(path==='/api/room'&&req.method==='POST'&&env.CLAIMS){
      const {success}=await env.CLAIMS.limit({key:req.headers.get('cf-connecting-ip')||'local'});
      if(!success)return Response.json({error:'Please wait before creating another page.'},{status:429});
    }
    const storage={DB:env.DB,BUCKET:env.BUCKET||(env.MEDIA&&kvMedia(env.MEDIA))};
    return (await router(req,storage,await identity(req),player,studio,'standalone'))||new Response('Page not found',{status:404});
  }
};
