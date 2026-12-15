'use strict';

const skins = [
  {key:'massacre', name:'Massacre!', description:'It’s a Massacre!', mark:'It’s a Massacre!', model:''},
  {key:'vinyl', name:'Turntable', description:'Direct drive · Scratch lab', mark:'SL–01', model:'DIRECT DRIVE'},
  {key:'cd', name:'CD player', description:'Digital · Skip & crush', mark:'CD–08', model:'COMPACT DISC'},
  {key:'original', name:'Original', description:'Original stereo', mark:'SP–01', model:'PORTABLE STEREO'},
  {key:'millennium', name:'Y2K', description:'Millennium chrome', mark:'X–02', model:'CYBER STEREO'},
  {key:'voltage', name:'Hair metal', description:'1980s · High Voltage', mark:'HV–83', model:'HIGH VOLTAGE'},
  {key:'basement', name:'Grunge', description:'1990s · Basement Demo', mark:'BD–94', model:'BASEMENT DEMO'},
  {key:'playtime', name:'Kids', description:'Color Pop', mark:'POP!', model:'COLOR POP STEREO'}
];
if(window.room) skins.shift();
const swatches = [['Tangerine','#d26b37'],['Sage','#6e978a'],['Denim','#597c99'],['Rose','#b87580'],['Gold','#b69950'],['Lilac','#9985a1']];
const featuredCount=tracks.length;
$('featured-count').textContent=featuredCount;
const editor=$('tape-editor'), form=$('tape-form');
let color=0, editing=null, file=null, busy=false, collection='featured', databasePromise;
let skinKey='massacre';

function refreshArtwork(){
  Cassette.clearCache();
  rows.forEach((row,i)=>Cassette.draw(row.querySelector('canvas'),i));
  if(current!==null)Cassette.draw(deck,current,angle);
}
function applySkin(skin, remember=false){
  skinKey=skin.key;
  document.body.dataset.skin=skin.key;
  document.querySelector('.model b').textContent=skin.mark;
  document.querySelector('.model small').textContent=skin.model;
  $('skin-caption').textContent=skin.description;
  for(const button of $('skins').children)button.setAttribute('aria-pressed',button.dataset.skin===skin.key);
  refreshArtwork();
  paintPosition();
  window.dispatchEvent(new CustomEvent('spoolhouse:skin'));
  if(remember&&!window.room){
    try{localStorage.setItem('spoolhouse.chosenSkin',skin.key)}catch{}
  }
}
for(const skin of skins){
  const button=document.createElement('button');button.className='skin-choice';button.dataset.skin=skin.key;
  button.setAttribute('aria-label',skin.name+' skin — '+skin.description);
  const art=document.createElement('span');art.className='skin-art '+skin.key;art.setAttribute('aria-hidden','true');
  const mark=document.createElement('b');mark.textContent=skin.mark;art.append(mark);
  const name=document.createElement('span');name.textContent=skin.name;
  button.append(art,name);button.addEventListener('click',()=>applySkin(skin,true));$('skins').append(button);
}
try{
  // Earlier versions saved Original even when the listener had never chosen a skin.
  const legacy=localStorage.getItem('spoolhouse.skin');
  skinKey=localStorage.getItem('spoolhouse.chosenSkin') || (legacy==='original'?null:legacy) || 'massacre';
}catch{}
if(window.room) skinKey=window.room.skin;
applySkin(skins.find(s=>s.key===skinKey)||skins[0]);
Cassette.bandArtReady.then(()=>{
  if(skinKey==='massacre'){
    refreshArtwork();
    if(editor.open)previewLabel();
  }
});

function database(){
  if(!databasePromise){
    databasePromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open('spoolhouse.personal',1);
      req.onupgradeneeded=()=>{
        req.result.createObjectStore('labels',{keyPath:'id'});
        req.result.createObjectStore('audio');
      };
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    }).catch(error=>{databasePromise=null;throw error});
  }
  return databasePromise;
}
async function readStore(store,method,...args){
  const db=await database();
  return new Promise((resolve,reject)=>{
    const request=db.transaction(store).objectStore(store)[method](...args);
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
}
function readLocalFile(id){return readStore('audio','get',id)}
async function writeTape(record,blob,remove=false){
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['labels','audio'],'readwrite');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('Could not save tape'));
    const labels=tx.objectStore('labels'),audioStore=tx.objectStore('audio');
    if(remove){labels.delete(record.id);audioStore.delete(record.id)}
    else if(blob){labels.add(record);audioStore.add(blob,record.id)}
    else{
      const existing=labels.get(record.id);
      existing.onsuccess=()=>{if(existing.result)labels.put(record);else tx.abort()};
    }
  });
}
function showCollection(which){
  collection=which;const personal=which==='personal', count=tracks.length-featuredCount;
  $('featured-tab').setAttribute('aria-pressed',!personal);$('personal-tab').setAttribute('aria-pressed',personal);
  $('personal-count').textContent=count;$('shelf').hidden=personal;$('personal-shelf').hidden=!personal;
  $('empty-library').hidden=!personal||count>0;
}
$('featured-tab').onclick=()=>showCollection('featured');$('personal-tab').onclick=()=>showCollection('personal');
let refreshVersion=0;
async function syncShelf(){
  const version=++refreshVersion;
  const records=await readStore('labels','getAll');
  if(version!==refreshVersion)return;
  records.sort((a,b)=>b.created-a.created||a.id.localeCompare(b.id));
  const active=current===null?null:tracks[current];
  tracks.splice(featuredCount,Infinity,...records);rows.splice(featuredCount);$('personal-shelf').replaceChildren();Cassette.clearCache();
  records.forEach((t,i)=>appendRow(t,featuredCount+i));
  if(active?.id){
    const newIndex=tracks.findIndex(t=>t.id===active.id);
    if(newIndex<0){clearDeck()}
    else{current=newIndex;deck.setAttribute('aria-label',tracks[current].title+' cassette');Cassette.draw(deck,current,angle)}
  }
  updateRows();showCollection(collection);window.Turntable?.refresh();window.CDPlayer?.refresh();
}
const changes=typeof BroadcastChannel==='function'?new BroadcastChannel('spoolhouse.shelf'):null;
if(changes)changes.onmessage=()=>syncShelf().catch(showStorageError);
function showStorageError(){$('library-message').textContent='Personal tape storage is unavailable in this browser.'}
syncShelf().catch(showStorageError);

for(const [index,[name,hex]] of swatches.entries()){
  const button=document.createElement('button');button.type='button';button.className='swatch';button.title=name;
  button.setAttribute('aria-label',name+' label');button.style.setProperty('--swatch',hex);button.append(document.createElement('i'));
  button.onclick=()=>{color=index;previewLabel()};$('label-colors').append(button);
}
function previewLabel(){
  const track={id:'preview',color,title:$('tape-title').value.trim()||'Your tape',artist:$('tape-artist').value.trim()};
  Cassette.draw($('label-preview'),featuredCount,0,track);
  [...$('label-colors').children].forEach((button,i)=>button.setAttribute('aria-pressed',i===color));
}
function openEditor(track=null){
  if(busy)return;form.reset();editing=track;file=null;color=track?.color??0;
  $('editor-heading').textContent=track?'Edit tape':'Make a tape';$('remove-tape').hidden=!track;$('remove-tape').textContent='Remove tape';
  $('drop-zone').hidden=Boolean(track);$('file-name').textContent='Choose an audio file';
  $('tape-title').value=track?.title||'';$('tape-artist').value=track?.artist||'';
  $('save-tape').textContent=track?'Save label':'Save tape';$('form-error').textContent='';
  previewLabel();editor.showModal();
}
$('add-tape').onclick=$('empty-add').onclick=()=>openEditor();
$('close-editor').onclick=()=>{if(!busy)editor.close()};
editor.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
$('tape-title').oninput=$('tape-artist').oninput=previewLabel;
function pickFile(selected){
  if(!selected||busy)return;
  const previousDefault=file?.name.replace(/\.[^.]+$/,'');
  file=selected;$('file-name').textContent=selected.name;
  if(!$('tape-title').value.trim()||$('tape-title').value===previousDefault?.slice(0,72)){
    $('tape-title').value=selected.name.replace(/\.[^.]+$/,'').slice(0,72);
  }
  $('form-error').textContent='';previewLabel();
}
$('audio-file').onchange=e=>pickFile(e.target.files[0]);
const drop=$('drop-zone');
drop.ondragover=e=>{e.preventDefault();drop.classList.add('dragging')};
drop.ondragleave=()=>drop.classList.remove('dragging');
drop.ondrop=e=>{e.preventDefault();drop.classList.remove('dragging');pickFile(e.dataTransfer.files[0])};

function lockForm(locked){
  busy=locked;
  for(const input of form.querySelectorAll('button,input'))input.disabled=locked;
  form.setAttribute('aria-busy',locked);
}
form.onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  const title=$('tape-title').value.trim(), artist=$('tape-artist').value.trim();
  if(!editing&&!file){$('form-error').textContent='Choose an audio file first.';$('audio-file').focus();return}
  if(!title){$('form-error').textContent='Give your tape a label.';$('tape-title').focus();return}
  lockForm(true);$('save-tape').textContent='Saving…';$('form-error').textContent='';
  try{
    const original=editing, record=original?{...original}:{id:crypto.randomUUID(),created:Date.now(),...await inspectAudio(file)};
    Object.assign(record,{title,artist,color});
    await writeTape(record,original?null:file);await syncShelf();changes?.postMessage('changed');
    showCollection('personal');editor.close();
    if(!original)await loadTape(tracks.findIndex(t=>t.id===record.id),true);
    $('library-message').textContent=original?'Tape label updated.':'Tape saved on this device.';
  }catch(error){
    $('form-error').textContent=error.name==='QuotaExceededError'?'There is not enough storage. Remove a personal tape or choose a smaller file.':
      error.name==='Error'?error.message:'Could not save this tape. Check available browser storage and try again.';
  }finally{lockForm(false);$('save-tape').textContent=editing?'Save label':'Save tape'}
};
$('remove-tape').onclick=async()=>{
  if(!editing||busy)return;
  if($('remove-tape').textContent==='Remove tape'){$('remove-tape').textContent='Confirm removal';return}
  lockForm(true);
  try{await writeTape(editing,null,true);await syncShelf();changes?.postMessage('changed');editor.close();$('library-message').textContent='Tape removed from this device.'}
  catch{$('form-error').textContent='Could not remove this tape. Try again.'}
  finally{lockForm(false)}
};
