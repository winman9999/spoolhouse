(()=>{
  const p=window.room;
  const add=(parent,tag,label,cls)=>{const n=document.createElement(tag);n.textContent=label;n.className=cls||'';parent.append(n);return n};
  const link=(parent,label,url)=>{if(!url)return;const a=add(parent,'a',label,'artist-link');a.href=url;if(url.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer'}return a};
  const press=p.epk,main=document.querySelector('main'),room=document.querySelector('#artist');
  document.querySelector('#open-artist-studio').hidden=true;
  document.querySelector('.artist-eyebrow span').textContent=press?'Electronic press kit':'About the artist';
  const url=p.preview?'/preview':'/a/'+p.slug;
  const top=document.createElement('section');top.className='room-intro';main.before(top);
  const heading=add(top,'div','');
  add(heading,'span',[p.preview?'Private preview':'',press?'Press kit':'Artist website',p.genre,p.location].filter(Boolean).join(' / '),'stamp');
  add(heading,'h1',p.name);
  const nav=add(top,'nav','','artist-links');
  link(nav,press?'Listening room':'Press kit',press?url:url+(p.preview?'?epk':'/epk'));
  if(p.slug==='its-a-massacre')link(nav,'Full collection','/');
  if(p.booking)link(nav,'Booking','mailto:'+p.booking);
  if(!press&&p.events.length)link(nav,'Dates',location.pathname+'#dates');
  if(press){document.body.classList.add('epk');const b=add(nav,'button','Print / PDF','artist-link');b.onclick=()=>window.print()}
  const extras=document.createElement('div');extras.className='resources';
  if(p.quote){const q=add(extras,'blockquote','“'+p.quote+'”');if(p.credit)add(q,'cite',p.credit)}
  const links=add(extras,'div','','artist-links');
  if(p.booking)link(links,p.booking,'mailto:'+p.booking);
  link(links,'Press assets',p.press);link(links,'Live video',p.video);link(links,'Tech rider',p.rider);
  if(p.imageUrl)link(links,'Download photo',p.imageUrl).download=p.slug+'-press';
  if(press&&tracks.length){
    const list=add(extras,'section','','press-audio');add(list,'h2','Selected recordings');
    for(const t of tracks){const r=add(list,'div','');add(r,'strong',t.title);const a=add(r,'audio','');a.controls=true;a.preload='none';a.src=t.src;a.onplay=()=>list.querySelectorAll('audio').forEach(other=>{if(other!==a)other.pause()})}
  }
  const dates=room.querySelector('.artist-dates');dates.before(extras);dates.id='dates';dates.hidden=!p.events.length;
  if(!p.imageUrl)room.classList.add('no-photo');
  if(press||!tracks.length){main.hidden=true;document.querySelector('#sound').hidden=true}
  if(p.preview)document.querySelector('.studio-link').textContent='Back to editor';
})();
