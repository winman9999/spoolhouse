import {showcase} from './showcase.mjs';
import {validateProfile,safeURL} from './artist-profile.mjs';

const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const json=(obj,status=200)=>Response.json(obj,{status,headers});
const fail=(error,status=400)=>json({error},status);
const html=body=>new Response(body,{headers:{...headers,'content-type':'text/html; charset=utf-8','x-frame-options':'SAMEORIGIN'}});
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const info=row=>({slug:row.slug,revision:row.revision,draft:JSON.parse(row.draft),live:!!row.published,changed:row.draft!==row.published});
const slots=['photo','song1','song2','song3'];
function field(s,n){if(typeof s!=='string'||s.length>n)throw Error('Check field lengths.');return s.trim()}
function validate(input,old){
  const p=validateProfile({...input,imageUrl:''});
  for(const key of ['booking','genre','press','video','quote','credit','rider']){
    p[key]=field(input[key]??'', ['press','rider','video'].includes(key)?2000:key==='quote'?320:140);
  }
  for(const key of ['press','video','rider']) p[key]=safeURL(p[key]);
  if(p.booking&&!/^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(p.booking)) throw Error('Check the booking email address.');
  if(!['original','vinyl','cd','playtime','voltage','basement','millennium'].includes(input.skin))throw Error('Select a deck.');
  p.skin=input.skin;
  p.media={};
  for(const key of slots){
    const file=old.media[key];
    if(!file||!input.media?.[key]) continue;
    p.media[key]={...file};
    if(key!=='photo')p.media[key].title=field(input.media[key].title,72)||file.title;
  }
  return p;
}
async function read(req,max){
  if(Number(req.headers.get('content-length'))>max) throw Error('File is too large.');
  const reader=req.body?.getReader();if(!reader)throw Error('Missing data.');
  const chunks=[];let length=0;
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>max){await reader.cancel();throw Error('Too much data.');}chunks.push(value)}
  const out=new Uint8Array(length);let at=0;for(const c of chunks){out.set(c,at);at+=c.length}
  return out;
}
function page(player,slug,p,epk,preview){
  const data={...p,slug,epk,preview,imageUrl:p.media.photo?.src||''};
  const inject='<script>window.room='+JSON.stringify(data).replaceAll('<','\\u003c')+';const tracks=Object.values(window.room.media).filter(t=>t.title).sort((a,b)=>a.src.localeCompare(b.src)).map(t=>({...t,artist:window.room.name}));</script>';
  const title=esc(p.name)+(epk?' — Press kit':'')+' · Spoolhouse';
  const meta='<title>'+title+'</title><meta property="og:title" content="'+title+'"><meta name="description" content="'+esc(p.tagline||p.bio.slice(0,160))+'">';
  return html(player.replace(/<meta name="description".*?<\/title>/,()=>meta)
    .replace('data-skin="massacre"','data-skin="'+p.skin+'" class="custom-room"')
    .replaceAll('It’s a Massacre!',()=>esc(p.name))
    .replace('<script src="tracks.js"></script>',()=>inject)
    .replace('</body>','<script src="/room.js"></script></body>'));
}
async function stream(req,bucket,key){
  const opts={},range=req.headers.get('range');
  const meta=await bucket.head(key);
  if(!meta)return fail('File unavailable.',404);
  let start=0,end=meta.size-1;
  if(range){
    const m=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(m){start=m[1]?Number(m[1]):Math.max(0,meta.size-Number(m[2]));if(m[1]&&m[2])end=Math.min(end,Number(m[2]))}
    if(!m||start>end)return new Response(null,{status:416,headers:{'content-range':'bytes */'+meta.size}});
    opts.range={offset:start,length:end-start+1};
  }
  const h={...headers,'content-type':meta.httpMetadata.contentType,'accept-ranges':'bytes','content-length':String(end-start+1),'content-security-policy':"default-src 'none'; sandbox"};
  if(range)h['content-range']='bytes '+start+'-'+end+'/'+meta.size;
  const obj=req.method==='HEAD'?null:await bucket.get(key,opts);
  return new Response(obj?.body??null,{status:range?206:200,headers:h});
}
export async function router(req,env,owner,player,studio,mode){
  const url=new URL(req.url),path=url.pathname,method=req.method;
  if(path==='/studio')return html(studio);
  const match=/^\/(?:a\/([a-z0-9-]+)(\/epk)?|media\/([a-z0-9-]+)\/((?:photo|song[123])-[a-f0-9-]+))$/.exec(path);
  if(match?.[1]==='its-a-massacre')return page(player,match[1],showcase,!!match[2],false);
  if(!match&&!['/preview','/api/room','/api/room/file'].includes(path))return null;
  const db=env.DB,bucket=env.BUCKET;
  if(!db||!bucket)return fail('Studio storage is not configured.',503);
  if(match){
    const slug=match[1]||match[3];
    const row=await db.prepare('SELECT * FROM rooms WHERE slug=?').bind(slug).first();
    const live=row?.published&&JSON.parse(row.published);
    if(match[4]){
      const includes=p=>p&&Object.values(p.media).some(m=>m.src===path);
      if(!includes(live)&&!(row&&owner===row.owner&&includes(JSON.parse(row.draft))))return fail('File unavailable.',404);
      return stream(req,bucket,path.slice(1));
    }
    return live?page(player,slug,live,!!match[2],false):new Response('This artist page is not published.',{status:404,headers});
  }
  if(!owner)return json({mode,error:'Sign in to open your studio.'},401);
  const row=await db.prepare('SELECT * FROM rooms WHERE owner=?').bind(owner).first();
  if(path==='/preview')return row?page(player,row.slug,JSON.parse(row.draft),url.searchParams.has('epk'),true):fail('Save your draft first.',404);
  if(method==='GET')return json({mode,room:row?info(row):null});
  if(req.headers.get('origin')!==url.origin)return fail('Use the studio on this site.',403);
  const conflict=()=>fail('This session is out of date. Reload before editing.',409);
  if(method==='POST'&&path==='/api/room'){
    if(row)return conflict();
    let slug,name,timeZone;
    try{
      const o=JSON.parse(new TextDecoder().decode(await read(req,2048)));
      slug=field(o.slug,48);name=field(o.name,100);timeZone=field(o.timeZone,80);
      new Intl.DateTimeFormat('en',{timeZone});
      if(!name||!/^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/.test(slug)||['admin','spoolhouse','its-a-massacre','itsamassacre','support'].includes(slug))throw Error();
    }catch{return fail('Use a name and a unique address with 3–48 lowercase letters, numbers or hyphens.')}
    const draft=JSON.stringify({name,timeZone,bio:'',location:'',tagline:'',links:[],events:[],media:{},skin:'original'});
    const added=await db.prepare('INSERT OR IGNORE INTO rooms (owner,slug,draft) VALUES (?,?,?) RETURNING *').bind(owner,slug,draft).first();
    return added?json(info(added),201):fail('Address already taken. Choose another.',409);
  }
  if(!row)return fail('Create a page first.',404);
  if(Number(req.headers.get('x-revision'))!==row.revision)return conflict();
  const old=JSON.parse(row.draft);let draft=old,published=row.published,uploaded;
  if(method==='POST'&&path==='/api/room/file'){
    const slot=url.searchParams.get('slot');
    if(!slots.includes(slot))return fail('Unknown file slot.');
    const photo=slot==='photo';
    let bytes,meta={},type;
    try{
      bytes=await read(req,(photo?4:12)*1024*1024);
      if(photo){
        if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)type='image/jpeg';
        if(bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10')type='image/png';
        if(!type)throw Error('Choose a JPG or PNG.');
      }else{
        if(!(bytes[0]===255&&(bytes[1]&224)===224)&&bytes.slice(0,3).join(',')!=='73,68,51')throw Error('Choose an MP3.');
        type='audio/mpeg';
        const duration=Number(url.searchParams.get('duration'));
        if(!Number.isFinite(duration)||duration<=0||duration>1200)throw Error('Choose a track under 20 minutes.');
        const peaks=(req.headers.get('x-peaks')||'').split(',').map(Number);
        if(peaks.length>156||peaks.some(n=>!Number.isFinite(n)||n<0||n>1))throw Error('Invalid waveform.');
        meta={duration,peaks,title:field(url.searchParams.get('title'),72)||'Untitled'};
      }
    }catch(e){return fail(e.message)}
    uploaded='media/'+row.slug+'/'+slot+'-'+crypto.randomUUID();
    await bucket.put(uploaded,bytes,{httpMetadata:{contentType:type}});
    draft=structuredClone(old);draft.media[slot]={...meta,src:'/'+uploaded};
  }else if(method==='PUT'&&path==='/api/room'){
    try{
      const body=JSON.parse(new TextDecoder().decode(await read(req,100*1024)));
      if(body.action==='unpublish')published=null;
      else{
        draft=validate(body.draft,old);
        if(body.action==='publish')published=JSON.stringify(draft);
        else if(body.action!=='save')throw Error('Unknown action.');
      }
    }catch(e){return fail(e.message)}
  }else return fail('Unsupported request.',405);
  const next=await db.prepare('UPDATE rooms SET draft=?,published=?,revision=revision+1 WHERE owner=? AND revision=? RETURNING *').bind(JSON.stringify(draft),published,owner,row.revision).first();
  if(!next){if(uploaded)await bucket.delete(uploaded);return conflict()}
  const refs=(a,b)=>[...Object.values(a.media),...Object.values(b?JSON.parse(b).media:{})].map(x=>x.src);
  const keep=refs(draft,published);
  const stale=[...new Set(refs(old,row.published))].filter(s=>!keep.includes(s)).map(s=>s.slice(1));
  if(stale.length)await bucket.delete(stale).catch(()=>console.warn('Media cleanup pending'));
  return json(info(next));
}
