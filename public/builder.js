'use strict';
const el=id=>document.getElementById(id), form=el('edit'), fields=form.elements;
let currentRoom,working=false,custom=false;
const msg=s=>el('status').textContent=s;
const error=s=>el('issue').textContent=s;
async function run(fn){
  if(working)return;
  working=true;error('');msg('');
  const controls=[...document.querySelectorAll('button,input,textarea,select')].filter(n=>!n.disabled);
  controls.forEach(n=>n.disabled=true);
  try{await fn()}catch(e){error(e.message);msg('')}
  finally{working=false;controls.forEach(n=>n.disabled=false)}
}
async function api(path='/api/room',method='GET',data){
  const headers={'x-revision':String(currentRoom?.revision||0)};
  if(data instanceof File){headers['x-peaks']=data.wave||''}
  else if(data){headers['content-type']='application/json';data=JSON.stringify(data)}
  const r=await fetch(path,{method,headers,body:data,cache:'no-store'});
  const payload=await r.json();
  if(!r.ok&&!(method==='GET'&&r.status===401))throw Error(payload.error||'The studio is unavailable. Try again.');
  return payload;
}
function draw(){Cassette.draw(el('sample'),0,0,{title:el('band').value||'Your band here',artist:'S P O O L H O U S E',color:0})}
draw();document.fonts.load('italic bold 35px "Tape Script"').then(draw);
el('band').oninput=()=>{draw();if(!custom)el('slug').value=el('band').value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g,'').replace(/[^a-z0-9]+/g,'-').slice(0,48).replace(/^-|-$/g,'')};
el('slug').oninput=()=>custom=true;
const tabs=[...form.querySelectorAll('[data-tab]')];
function select(panel){tabs.forEach((p,i)=>{p.hidden=p!==panel;el('tabs').children[i].setAttribute('aria-pressed',p===panel)})}
function add(parent,tag,text){const child=document.createElement(tag);child.textContent=text||'';parent.append(child);return child}
function button(parent,label,fn){const b=add(parent,'button',label);b.type='button';b.className='sub';b.onclick=fn;return b}
tabs.forEach(p=>button(el('tabs'),p.dataset.tab,()=>select(p)));select(tabs[0]);
form.addEventListener('invalid',e=>{const t=e.target.closest('[data-tab]');if(t)select(t)},true);
function row(group,data={}){
  const dates=group==='events',container=el(group);
  if(container.children.length>=(dates?40:8))return error('This section is full.');
  const box=add(container,'fieldset');box.dataset.id=data.id||crypto.randomUUID();
  const grid=add(box,'div');grid.className='pair';
  const schema=dates?{type:'Event type',title:'Title',date:'Date',time:'Time',venue:'Venue',location:'City',url:'Ticket or release URL',linkLabel:'Button text',description:'Details'}:{label:'Link name',url:'Link URL'};
  for(const [key,label] of Object.entries(schema)){
    const n=add(add(grid,'label',label),key==='type'?'select':'input');n.dataset.key=key;
    if(key==='type'){add(n,'option','Show').value='show';add(n,'option','Release').value='release'}
    else n.type=['date','time','url'].includes(key)?key:'text';
    n.value=data[key]||(key==='type'?'show':'');n.required=['title','date','label'].includes(key)||(!dates&&key==='url');
  }
  button(box,dates?'Remove date':'Remove link',()=>box.remove());
}
el('addlink').onclick=()=>row('links');el('adddate').onclick=()=>row('events');
function collect(){
  const d=structuredClone(currentRoom.draft);
  for(const n of fields)if(n.name)d[n.name]=n.value.trim();
  for(const group of ['events','links']) d[group]=[...el(group).children].map(box=>{
    const o={id:box.dataset.id};for(const n of box.querySelectorAll('[data-key]'))o[n.dataset.key]=n.value.trim();return o;
  });
  for(const slot of Object.keys(d.media)){
    if(!el(slot))delete d.media[slot];
    else if(slot!=='photo')d.media[slot].title=el(slot).value;
  }
  return d;
}
function media(slot,file){
  const photo=slot==='photo',box=add(el(photo?'portrait':'songs'),'fieldset');
  const title=photo?'Press photo':'Track '+slot.slice(-1);
  add(box,'legend',title);
  if(file){
    const view=add(box,photo?'img':'audio');view.src=file.src;
    if(photo){view.alt='Press photo';view.id=slot}
    else{view.controls=true;view.preload='metadata';const name=add(add(box,'label','Track title'),'input');name.id=slot;name.value=file.title;name.maxLength=72;name.required=true}
    button(box,'Remove from draft',()=>{box.remove();media(slot,null);msg('Save to confirm removal.')});
  }
  const pick=add(add(box,'label',photo?'JPG or PNG · 4 MB max':'MP3 · 12 MB max'),'input');
  pick.type='file';pick.accept=photo?'image/jpeg,image/png':'audio/mpeg,.mp3';
  pick.onchange=()=>{
    const f=pick.files[0];if(!f)return;
    if(!form.reportValidity()){pick.value='';return}
    run(async()=>{
      if(f.size>(photo?4:12)*1024*1024)throw Error('File too large for this slot.');
      const params=new URLSearchParams({slot});
      msg('Preparing file…');
      if(!photo){const a=await inspectAudio(f);f.wave=a.peaks.join(',');params.set('duration',a.duration);params.set('title',f.name.replace(/\.mp3$/i,'').slice(0,72))}
      await save('save');msg('Uploading '+title+'…');
      render(await api('/api/room/file?'+params,'POST',f));msg('File saved to your private draft.');
    }).finally(()=>pick.value='');
  };
}
function render(room){
  currentRoom=room;el('start').hidden=true;el('desk').hidden=false;
  const d=room.draft;el('heading').textContent=d.name;el('state').textContent='/a/'+room.slug+' · '+(room.live?(room.changed?'Live · unpublished edits':'Live'):'Private draft');
  el('published').hidden=!room.live;el('live').href='/a/'+room.slug;el('epk').href=el('live').href+'/epk';
  for(const n of fields)if(n.name)n.value=d[n.name]||'';
  for(const id of ['links','events','songs','portrait'])el(id).replaceChildren();
  for(const group of ['links','events'])d[group].forEach(item=>row(group,item));
  for(const slot of ['photo','song1','song2','song3'])media(slot,d.media[slot]);
}
async function save(action){render(await api('/api/room','PUT',{action,draft:collect()}))}
el('claim').onsubmit=e=>{e.preventDefault();run(async()=>render(await api('/api/room','POST',{name:el('band').value,slug:el('slug').value,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'})))};
form.onsubmit=e=>{e.preventDefault();const action=e.submitter?.value||'save';
  if(action==='publish'&&!confirm('Publish your music, links and contact details publicly?'))return;
  run(async()=>{msg('Saving…');await save(action==='publish'?'publish':'save');msg(action==='publish'?'Your page and press kit are live.':'Draft saved.');if(action==='preview')location.assign('/preview')})
};
el('copy').onclick=()=>run(async()=>{await navigator.clipboard.writeText(el('epk').href);msg('Press kit link copied.')});
el('hide').onclick=()=>{if(confirm('Hide both pages? Unsaved changes will be discarded.'))run(async()=>save('unpublish'))};
async function session(key){await api('/api/session','POST',{key});location.reload()}
el('newkey').onclick=()=>{el('secret').textContent=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');el('backup').showModal()};
el('saved').onclick=()=>run(async()=>{el('backup').close();await session(el('secret').textContent)});
el('restore').onsubmit=e=>{e.preventDefault();run(()=>session(el('key').value.trim()))};
run(async()=>{
  const res=await api(),site=res.mode==='sites';
  if(res.error){el(site?'signin':'keys').hidden=false;el('note').textContent=site?'Sign in to create or manage your page. Anyone can listen.':'Keep your private key to edit from another device.';return}
  el('logout').hidden=false;el('logout').onclick=()=>site?location.assign('/signout-with-chatgpt?return_to=%2Fstudio'):run(()=>session(''));
  if(res.room)render(res.room);
  else{el('claim').hidden=false;el('note').textContent='One page per account. You choose when to publish.'}
});
