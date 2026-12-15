'use strict';
(() => {
  const room=document.createElement('section');room.id='artist';room.className='artist-room';room.setAttribute('aria-label','Featured artist');
  room.innerHTML=`<div class="artist-eyebrow"><span>02 / Behind the music</span><button id="open-artist-studio" class="artist-studio-button">Artist studio ↗</button></div>
    <div id="artist-preview" class="preview-banner" hidden>Preview · These changes are not published.<button id="exit-artist-preview">Exit preview</button></div>
    <div class="artist-about"><div id="artist-photo-slot"></div><div class="artist-copy"><p class="artist-location" id="artist-location"></p><h2 id="artist-name"></h2><p class="artist-tagline" id="artist-tagline"></p><div class="artist-bio" id="artist-bio"></div><nav class="artist-links" id="artist-links" aria-label="Artist links"></nav></div></div>
    <div class="artist-dates"><div class="artist-dates-heading"><h2>On the calendar<span style="color:var(--accent)">.</span></h2><div class="artist-filter" role="group" aria-label="Filter artist events"><button data-filter="all" aria-pressed="true">All dates</button><button data-filter="show" aria-pressed="false">Shows</button><button data-filter="release" aria-pressed="false">Releases</button></div></div>
    <div class="artist-schedule"><div class="show-calendar"><div class="calendar-heading"><button id="calendar-prev" aria-label="Previous month">‹</button><strong id="calendar-month"></strong><button id="calendar-next" aria-label="Next month">›</button></div><div id="calendar-grid" class="calendar-grid" role="group" aria-label="Artist event calendar"></div><p class="calendar-legend"><span>●</span> Show or release · Dates in <span id="calendar-zone"></span></p></div><div id="artist-events" class="event-list" aria-live="polite"></div></div></div>
    <p id="artist-state" role="status"></p><div class="artist-footer"><b>Spoolhouse.</b><span>Independent music. A little closer.</span></div>`;
  document.querySelector('main').after(room);
  const dialog=document.createElement('dialog');dialog.id='artist-editor';dialog.setAttribute('aria-labelledby','artist-editor-heading');
  dialog.innerHTML=`<div class="dialog-heading"><h2 id="artist-editor-heading">Artist studio</h2><button id="close-artist-editor" class="secondary" aria-label="Close artist studio">×</button></div>
    <p class="artist-editor-intro">Give the music a home. Tell your story, share your links, and keep listeners up to date.</p><div id="artist-access"></div>
    <form id="artist-form" hidden><div class="artist-editor-tabs" role="tablist" aria-label="Artist editor"><button type="button" id="tab-profile" role="tab" aria-selected="true" aria-controls="editor-profile">About & links</button><button type="button" id="tab-events" role="tab" aria-selected="false" aria-controls="editor-events">Shows & releases</button></div>
    <div id="editor-profile" role="tabpanel" aria-labelledby="tab-profile"><div class="artist-fields">
      <div class="field"><label for="edit-artist-name">Artist / band name</label><input id="edit-artist-name" maxlength="100" required></div><div class="field"><label for="edit-artist-location">Based in <small>optional</small></label><input id="edit-artist-location" maxlength="100" placeholder="City, state or country"></div>
      <div class="field wide"><label for="edit-artist-tagline">Tagline</label><input id="edit-artist-tagline" maxlength="180" placeholder="A line that sounds like you"></div>
      <div class="field wide"><label for="edit-artist-bio">About the artist</label><textarea id="edit-artist-bio" maxlength="6000" placeholder="Your story, your sound, your latest record…"></textarea></div>
      <div class="field"><label for="edit-artist-photo">Artist photo URL</label><input id="edit-artist-photo" maxlength="2000" placeholder="https://…"><small>Use an HTTPS image URL or upload a photo.</small></div><div class="field"><label for="edit-artist-upload">Upload a photo</label><input id="edit-artist-upload" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG, or WebP · up to 6 MB</small></div>
      <div class="field wide"><label for="edit-artist-zone">Calendar time zone</label><input id="edit-artist-zone" list="artist-timezones" required maxlength="80"><datalist id="artist-timezones"><option value="America/New_York"><option value="America/Chicago"><option value="America/Denver"><option value="America/Los_Angeles"><option value="Europe/London"><option value="Europe/Berlin"><option value="Australia/Sydney"><option value="Etc/UTC"></datalist><small>Show times are displayed in this time zone.</small></div></div>
      <h3 class="artist-editor-section">Find the artist</h3><p class="editor-hint">Add streaming, merch, a website, or social links. Up to 8 links.</p><div id="editor-links"></div><button id="add-artist-link" type="button" class="secondary">＋ Add link</button></div>
    <div id="editor-events" role="tabpanel" aria-labelledby="tab-events" hidden><p class="editor-hint">Add a show or release with its date, details, and an optional ticket or purchase link. Past events stay saved; listeners see upcoming dates. Up to 40 events.</p><div id="editor-event-list"></div><button id="add-artist-event" type="button" class="secondary">＋ Add show or release</button></div>
    <p id="artist-form-error" role="alert"></p><div class="editor-actions"><p>Publishing updates the page for everyone.</p><button type="button" id="preview-artist" class="secondary">Preview</button><button type="submit" id="publish-artist" class="action-button">Publish changes</button></div></form>`;
  document.body.append(dialog);document.getElementById('artist-form').noValidate=true;
  let profile=null,published=null,revision=null,canEdit=false,signedIn=false,preview=false,saving=false;
  let filter='all',selectedDay=null,month=new Date().getMonth(),year=new Date().getFullYear();
  const byId=id=>document.getElementById(id);
  const text=(id,value)=>{byId(id).textContent=value||'';};
  const node=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n;};
  const clone=value=>JSON.parse(JSON.stringify(value));
  const escapeICS=value=>String(value||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
  function today(){
    const parts=new Intl.DateTimeFormat('en-US',{timeZone:profile?.timeZone||'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const get=type=>parts.find(p=>p.type===type)?.value;return `${get('year')}-${get('month')}-${get('day')}`;
  }
  function monthDate(day){return `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;}
  function link(label,url,cls){const a=node('a',cls,label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
  function renderArtist(){
    if(!profile)return;
    text('artist-name',profile.name);text('artist-tagline',profile.tagline);text('artist-bio',profile.bio);text('artist-location',profile.location?`BASED IN ${profile.location.toUpperCase()}`:'FEATURED ARTIST');
    const slot=byId('artist-photo-slot');slot.replaceChildren();
    if(profile.imageUrl){const img=node('img','artist-photo');img.src=profile.imageUrl;img.alt=profile.name;img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>{slot.replaceChildren(node('div','artist-photo placeholder','S.'));};slot.append(img);}
    else slot.append(node('div','artist-photo placeholder','S.'));
    byId('artist-links').replaceChildren(...profile.links.map(l=>link(l.label,l.url,'artist-link')));
    byId('artist-preview').hidden=!preview;
    renderDates();
  }
  function filteredEvents(){return profile.events.filter(e=>(filter==='all'||filter===e.type));}
  function renderDates(){
    if(!profile)return;
    const grid=byId('calendar-grid');grid.replaceChildren();
    text('calendar-month',new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,month,1))));
    text('calendar-zone',profile.timeZone.replaceAll('_',' '));
    for(const weekday of ['S','M','T','W','T','F','S'])grid.append(node('span','weekday',weekday));
    for(let i=0;i<new Date(Date.UTC(year,month,1)).getUTCDay();i++)grid.append(node('span'));
    const events=filteredEvents(),now=today();
    for(let day=1;day<=new Date(Date.UTC(year,month+1,0)).getUTCDate();day++){
      const date=monthDate(day),matches=events.filter(e=>e.date===date);
      const cell=node(matches.length?'button':'span','calendar-day'+(date===now?' today':'')+(matches.length?' has-events':''),String(day));
      if(date===now)cell.setAttribute('aria-current','date');
      if(matches.length){cell.setAttribute('aria-label',`${date}: ${matches.map(e=>e.title).join(', ')}`);cell.setAttribute('aria-pressed',selectedDay===date);cell.onclick=()=>{selectedDay=selectedDay===date?null:date;renderDates();};}
      grid.append(cell);
    }
    const list=byId('artist-events');list.replaceChildren();
    const items=events.filter(e=>selectedDay?e.date===selectedDay:e.date>=now).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    if(selectedDay){const clear=node('button','show-all-dates','← Back to upcoming dates');clear.onclick=()=>{selectedDay=null;renderDates();};list.append(clear);}
    if(!items.length){const empty=node('div','event-empty');empty.append(node('h3','',filter==='release'?'The next chapter is coming.':filter==='show'?'See you at the next show.':'Stay in the loop.'));empty.append(node('p','',selectedDay?'No events match this date and filter.':'No '+(filter==='show'?'shows':filter==='release'?'releases':'dates')+' announced yet. Check back for the next show or release.'));list.append(empty);}
    for(const event of items){
      const card=node('article','event-card'),date=node('div','event-date');
      const d=new Date(event.date+'T12:00:00Z');
      date.append(node('span','',d.toLocaleDateString('en-US',{month:'short',timeZone:'UTC'})),node('strong','',String(d.getUTCDate())),node('span','',String(d.getUTCFullYear())));
      const content=node('div');content.append(node('span','event-kind',event.type==='show'?'Live show':'New release'),node('h3','',event.title));
      const details=[event.venue,event.location];
      if(event.time){const [h,m]=event.time.split(':').map(Number);details.push(`${h%12||12}:${String(m).padStart(2,'0')} ${h>=12?'PM':'AM'} · ${profile.timeZone.replaceAll('_',' ')}`);}
      if(details.filter(Boolean).length)content.append(node('p','event-detail',details.filter(Boolean).join(' · ')));
      if(event.description)content.append(node('p','event-description',event.description));
      const actions=node('div','event-actions');
      if(event.url)actions.append(link(event.linkLabel||(event.type==='show'?'Get tickets':'View release'),event.url,'event-link'));
      const calendar=node('button','calendar-download','＋ Add to calendar');calendar.onclick=()=>downloadEvent(event);actions.append(calendar);
      card.append(date,content,actions);list.append(card);
    }
  }
  function downloadEvent(event){
    const date=event.date.replaceAll('-','');
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Spoolhouse//Artist Calendar//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT',`UID:${event.id}@spoolhouse`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}`];
    if(event.time)lines.push(`DTSTART;TZID=${profile.timeZone}:${date}T${event.time.replace(':','')}00`);
    else lines.push(`DTSTART;VALUE=DATE:${date}`);
    lines.push(`SUMMARY:${escapeICS(event.title+' — '+profile.name)}`,`LOCATION:${escapeICS([event.venue,event.location].filter(Boolean).join(', '))}`,`DESCRIPTION:${escapeICS([event.description,event.url].filter(Boolean).join('\n'))}`);
    if(event.url)lines.push(`URL:${event.url}`);
    lines.push('END:VEVENT','END:VCALENDAR');
    // Fold UTF-8 lines to RFC 5545's 75-octet limit without splitting a codepoint.
    const folded=lines.map(line=>{let result='',part='',bytes=0;for(const ch of line){const size=new TextEncoder().encode(ch).length;if(bytes+size>74){result+=part+'\r\n ';part='';bytes=1;}part+=ch;bytes+=size;}return result+part;}).join('\r\n')+'\r\n';
    const url=URL.createObjectURL(new Blob([folded],{type:'text/calendar;charset=utf-8'}));
    const a=node('a');a.href=url;a.download=`${event.title.replace(/[^a-zA-Z0-9]+/g,'-')}.ics`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  room.querySelectorAll('[data-filter]').forEach(button=>button.onclick=()=>{filter=button.dataset.filter;selectedDay=null;room.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b===button));renderDates();});
  function changeMonth(delta){const d=new Date(Date.UTC(year,month+delta,1));year=d.getUTCFullYear();month=d.getUTCMonth();selectedDay=null;renderDates();}
  byId('calendar-prev').onclick=()=>changeMonth(-1);byId('calendar-next').onclick=()=>changeMonth(1);
  function editorTab(events){byId('tab-profile').setAttribute('aria-selected',!events);byId('tab-events').setAttribute('aria-selected',events);byId('editor-profile').hidden=events;byId('editor-events').hidden=!events;}
  byId('tab-profile').onclick=()=>editorTab(false);byId('tab-events').onclick=()=>editorTab(true);
  for(const [id,dir] of [['tab-profile',true],['tab-events',false]])byId(id).onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();editorTab(dir);byId(dir?'tab-events':'tab-profile').focus();}};
  function editorLink(data={label:'',url:''}){
    const wrap=node('div','editor-link');
    const label=node('input');label.placeholder='Link label';label.maxLength=60;label.value=data.label;label.setAttribute('aria-label','Artist link label');label.required=true;
    const url=node('input');url.type='url';url.placeholder='https://…';url.maxLength=2000;url.value=data.url;url.setAttribute('aria-label','Artist link URL');url.required=true;
    const remove=node('button','editor-remove','×');remove.type='button';remove.setAttribute('aria-label','Remove artist link');remove.onclick=()=>wrap.remove();wrap.append(label,url,remove);byId('editor-links').append(wrap);
  }
  byId('add-artist-link').onclick=()=>{if(byId('editor-links').children.length>=8){text('artist-form-error','You can add up to 8 artist links.');return;}editorLink();};
  function editorEvent(event={id:crypto.randomUUID(),type:'show',title:'',date:'',time:'',venue:'',location:'',description:'',url:'',linkLabel:''}){
    const wrap=node('details','editor-event');wrap.open=true;wrap.dataset.id=event.id;
    const summary=node('summary','',event.title||'New show or release');wrap.append(summary);
    const fields=node('div','artist-fields');
    function field(name,label,type='text',max=160){
      const box=node('div','field'+(name==='description'?' wide':''));const id='event-'+event.id+'-'+name;
      const l=node('label','',label);l.htmlFor=id;
      const input=node(name==='description'?'textarea':'input');input.id=id;input.dataset.field=name;
      if(input.tagName==='INPUT')input.type=type;input.maxLength=max;input.value=event[name]||'';
      input.required=['title','date'].includes(name);box.append(l,input);fields.append(box);return input;
    }
    const kindBox=node('div','field'),kind=node('select');kind.dataset.field='type';kind.id='event-'+event.id+'-type';const label=node('label','','Event type');label.htmlFor=kind.id;
    for(const [value,title] of [['show','Live show'],['release','Music release']]){const opt=node('option','',title);opt.value=value;kind.append(opt);}kind.value=event.type;kindBox.append(label,kind);fields.append(kindBox);
    const title=field('title','Event / release title');title.oninput=()=>{summary.textContent=title.value||'New show or release';};
    field('date','Date','date',10);field('time','Time · optional','time',5);field('venue','Venue / release format');field('location','City / location · optional');field('description','Details · optional','text',1000);field('url','Ticket / purchase link · optional','url',2000);field('linkLabel','Link button text · optional','text',60);
    wrap.append(fields);const remove=node('button','editor-remove','Remove this event');remove.type='button';remove.onclick=()=>wrap.remove();wrap.append(remove);byId('editor-event-list').append(wrap);
  }
  byId('add-artist-event').onclick=()=>{if(byId('editor-event-list').children.length>=40){text('artist-form-error','You can add up to 40 shows and releases.');return;}editorEvent();};
  function fillEditor(){
    for(const [field,id] of [['name','name'],['tagline','tagline'],['location','location'],['bio','bio'],['imageUrl','photo'],['timeZone','zone']])byId('edit-artist-'+id).value=profile[field]||'';
    byId('editor-links').replaceChildren();profile.links.forEach(editorLink);byId('editor-event-list').replaceChildren();profile.events.forEach(editorEvent);
    text('artist-form-error','');editorTab(false);
  }
  function readEditor(){
    const result={links:[],events:[]};
    for(const [field,id] of [['name','name'],['tagline','tagline'],['location','location'],['bio','bio'],['imageUrl','photo'],['timeZone','zone']])result[field]=byId('edit-artist-'+id).value.trim();
    for(const row of byId('editor-links').children){const inputs=row.querySelectorAll('input');result.links.push({label:inputs[0].value.trim(),url:inputs[1].value.trim()});}
    for(const row of byId('editor-event-list').children){const event={id:row.dataset.id};row.querySelectorAll('[data-field]').forEach(input=>{event[input.dataset.field]=input.value.trim();});result.events.push(event);}
    return result;
  }
  async function validatedEditor(){
    // The same validation rules run in the browser for preview and on the server for publishing.
    const {validateProfile}=await import('/artist-validation.js');
    return validateProfile(readEditor());
  }
  async function reloadProfile(){
    const response=window.room?Response.json({profile:window.room}):await fetch('/api/artist',{cache:'no-store'});const data=await response.json();
    if(!response.ok)throw new Error(data.error||'Could not load artist details.');
    published=data.profile;profile=clone(published);revision=data.revision;canEdit=data.canEdit;signedIn=data.signedIn;
    const d=today();year=Number(d.slice(0,4));month=Number(d.slice(5,7))-1;renderArtist();
  }
  async function openStudio(){
    dialog.showModal();byId('artist-form').hidden=true;text('artist-access','Loading artist studio…');
    try{
      if(!profile)await reloadProfile();
      const access=byId('artist-access');access.replaceChildren();
      if(!canEdit){
        access.append(node('p','',signedIn?'Explore the editor and preview your ideas. Publishing is reserved for this site’s owner.':'Explore the editor and preview your ideas. Sign in as the site owner to publish.'));
        const sign=node('a','artist-sign-in',signedIn?'Switch account':'Sign in to artist studio');sign.target='_top';sign.href=signedIn?'/signout-with-chatgpt?return_to=%2F%3Fstudio%3Dartist%23artist':'/signin-with-chatgpt?return_to=%2F%3Fstudio%3Dartist%23artist';access.append(sign);
        access.append(node('p','editor-hint','Previews are visible only to you. Listeners can read the published page and use ticket links without signing in.'));
      }
      if(!window.room&&!document.body.dataset.portable&&new URLSearchParams(location.search).get('studio')==='artist'){try{const draft=JSON.parse(localStorage.getItem('spoolhouse.artistDraft'));if(draft)profile=draft;}catch{}}
      byId('artist-form').hidden=false;fillEditor();
      byId('publish-artist').textContent=canEdit?'Publish changes':signedIn?'Owner sign-in required':'Sign in to publish';
      byId('edit-artist-upload').disabled=!canEdit;
    }catch(error){text('artist-access',error.message);}
  }
  byId('open-artist-studio').onclick=()=>{if(canEdit)openStudio();else location.assign('/studio')};
  byId('close-artist-editor').onclick=()=>{if(!saving)dialog.close();};
  dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault();});
  byId('preview-artist').onclick=async()=>{
    try{profile=await validatedEditor();preview=true;renderArtist();dialog.close();room.scrollIntoView({behavior:motion.matches?'instant':'smooth',block:'start'});}catch(error){text('artist-form-error',error.message);}
  };
  byId('exit-artist-preview').onclick=()=>{preview=false;profile=clone(published);renderArtist();};
  byId('edit-artist-upload').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    if(file.size>6*1024*1024){text('artist-form-error','Choose a photo under 6 MB.');return;}
    saving=true;byId('publish-artist').disabled=byId('preview-artist').disabled=true;text('artist-form-error','Uploading photo…');
    try{const response=await fetch('/api/artist/image',{method:'POST',headers:{'content-type':file.type},body:file});const data=await response.json();if(!response.ok)throw new Error(data.error);byId('edit-artist-photo').value=data.url;text('artist-form-error','Photo uploaded. Publish changes to display it.');}
    catch(error){text('artist-form-error',error.message||'Photo upload failed.');}
    finally{saving=false;byId('publish-artist').disabled=byId('preview-artist').disabled=false;}
  };
  byId('artist-form').onsubmit=async e=>{
    e.preventDefault();if(saving)return;
    if(!canEdit){
      try{const draft=await validatedEditor();localStorage.setItem('spoolhouse.artistDraft',JSON.stringify(draft));location.href=signedIn?'/signout-with-chatgpt?return_to=%2F%3Fstudio%3Dartist%23artist':'/signin-with-chatgpt?return_to=%2F%3Fstudio%3Dartist%23artist';}catch(error){text('artist-form-error',error.message);}
      return;
    }
    saving=true;byId('publish-artist').disabled=byId('preview-artist').disabled=true;text('artist-form-error','Publishing artist details…');
    try{
      const next=await validatedEditor();
      const response=await fetch('/api/artist',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({profile:next,revision})});const data=await response.json();
      if(!response.ok)throw new Error(data.error||'Publishing failed. Your edits are still here.');
      published=data.profile;profile=clone(published);revision=data.revision;preview=false;try{localStorage.removeItem('spoolhouse.artistDraft');}catch{}renderArtist();text('artist-state','Artist page published. Everyone can see your latest details.');dialog.close();
    }catch(error){text('artist-form-error',error.message||'Could not publish artist details. Your edits are still here.');}
    finally{saving=false;byId('publish-artist').disabled=byId('preview-artist').disabled=false;}
  };
  reloadProfile().then(()=>{if(!window.room&&!document.body.dataset.portable&&new URLSearchParams(location.search).get('studio')==='artist')openStudio();}).catch(error=>{
    text('artist-name','Artist listening room');text('artist-tagline','The music keeps playing.');text('artist-state',error.message+' Refresh to try again.');
  });
})();
