import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {kvMedia} from '../portable/media.js';
// A lost revision race discards one upload. A republish can retire several.
const deleted=[];
const cleanup=kvMedia({delete:async key=>deleted.push(key)});
await cleanup.delete('conflicting-upload');
await cleanup.delete(['retired-photo','retired-track']);
assert.deepEqual(deleted,['conflicting-upload','retired-photo','retired-track']);
const bundle=await build({entryPoints:['portable/worker.js'],write:false,bundle:true,format:'esm',platform:'neutral',loader:{'.html':'text'}});
const mf=new Miniflare({modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-05-15',d1Databases:['DB'],...(process.env.TEST_R2?{r2Buckets:['BUCKET']}:{kvNamespaces:['MEDIA']})});
try{
 const db=await mf.getD1Database('DB');
 for(const stmt of readFileSync('drizzle/0000_furry_spectrum.sql','utf8').split('--> statement-breakpoint'))await db.prepare(stmt.trim()).run();
 const origin='https://studio.test';
 const call=(path,cookie='',method='GET',data,rev=1,extra={})=>mf.dispatchFetch(origin+path,{method,headers:{origin,cookie,'x-revision':String(rev),'content-type':'application/json',...extra},body:data instanceof Buffer?data:JSON.stringify(data)});
 async function login(){const key=crypto.randomUUID().replaceAll('-','').repeat(2);const r=await call('/api/session','','POST',{key});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0]}
 const a=await login(),b=await login(),api='/api/room',body={name:'Echo',slug:'echo',timeZone:'UTC'};
 assert.equal((await call(api,'','GET',undefined,1,{'oai-authenticated-user-id':'test'})).status,401);
 assert.equal((await call(api,a,'POST',body,1,{origin:'https://elsewhere.test'})).status,403);
 assert.equal((await call(api,a,'POST',body)).status,201);
 assert.equal((await call(api,b,'POST',body)).status,409);
 assert.equal((await call(api,b,'POST',{...body,slug:'second'})).status,201);
 assert.equal((await call('/a/echo')).status,404);
 assert.equal((await call('/preview',a)).status,200);
 const upload=api+'/file?slot=song1&duration=15&title=Track';
 assert.equal((await call(upload,a,'POST',Buffer.from('bad'))).status,400);
 const first=await (await call(upload,a,'POST',Buffer.from('ID3abcdefg'))).json();
 const {draft}=first,src=draft.media.song1.src;
 assert.equal((await call(src,b)).status,404);
 assert.equal((await call(src,a)).status,200);
 const update=(action,rev,d=draft)=>call(api,a,'PUT',{action,draft:d},rev);
 draft.bio='Opening night </script><b> example';draft.booking='band@example.org';
 assert.equal((await update('publish',1)).status,409);
 assert.equal((await update('publish',2,{...draft,press:'javascript:alert(1)'})).status,400);
 assert.equal((await update('publish',2)).status,200);
 const press=await (await call('/a/echo/epk')).text();
 assert.match(press,/Opening night/);assert.doesNotMatch(press,/<\/script><b>/);assert.match(press,/"epk":true/);
 const range=await call(src,'','GET',undefined,1,{range:'bytes=1-3'});assert.equal(range.status,206);assert.equal(await range.text(),'D3a');
 assert.equal((await update('save',3,{...draft,bio:'Private edit'})).status,200);
 assert.doesNotMatch(await (await call('/a/echo')).text(),/Private edit/);
 assert.match(await (await call('/preview',a)).text(),/Private edit/);
 assert.equal((await update('unpublish',4)).status,200);
 assert.equal((await call('/a/echo/epk')).status,404);assert.equal((await call(src)).status,404);
 assert.equal((await call(src,a)).status,200);
 console.log('PASS • authentication, two artists, conflict checks, media isolation, ranges, EPK, snapshots and withdrawal');
}finally{await mf.dispose()}
