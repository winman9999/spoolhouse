export const defaultProfile = {
  name:'It’s a Massacre!', tagline:'Eleven recordings. One listening room.', location:'',
  bio:'Welcome to the It’s a Massacre! listening room. Explore the recordings, load a cassette, or put a record on the turntable and make it your own.',
  imageUrl:'/surfaces/massacre/live.webp', timeZone:'America/New_York', links:[], events:[]
};
function text(value, max, label, required=false) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error(`Check ${label}.`);
  return value.trim();
}
export function safeURL(value, image=false) {
  if (!value) return '';
  if(image && /^\/(surfaces\/[a-zA-Z0-9/_.-]+|api\/artist\/image\?id=[a-f0-9-]+)$/.test(value)) return value;
  const url=new URL(value);
  if(url.protocol!=='https:' || url.username || url.password) throw new Error('Links must start with https://.');
  return url.href;
}
export function validateProfile(input) {
  if(!input || typeof input!=='object')throw new Error('Artist details are missing.');
  const p={
    name:text(input.name,100,'artist name',true),tagline:text(input.tagline,180,'tagline'),location:text(input.location,100,'location'),
    bio:text(input.bio,6000,'about text'),imageUrl:safeURL(text(input.imageUrl,2000,'image URL'),true),timeZone:text(input.timeZone,80,'time zone',true),links:[],events:[]
  };
  try {new Intl.DateTimeFormat('en',{timeZone:p.timeZone}).format(new Date());}catch{throw new Error('Choose a valid time zone, such as America/New_York.');}
  if(!Array.isArray(input.links) || input.links.length>8)throw new Error('Add up to 8 artist links.');
  p.links=input.links.map(l=>({label:text(l.label,60,'link label',true),url:safeURL(text(l.url,2000,'link URL',true))}));
  if(!Array.isArray(input.events) || input.events.length>40)throw new Error('Add up to 40 shows and releases.');
  const ids=new Set();
  p.events=input.events.map(e=>{
    const id=text(e.id,80,'event ID',true);
    if(!/^[a-zA-Z0-9-]+$/.test(id)||ids.has(id))throw new Error('Event IDs must be unique.');ids.add(id);
    if(!['show','release'].includes(e.type))throw new Error('Choose show or release.');
    const date=text(e.date,10,'event date',true);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw new Error('Choose a valid event date.');
    const time=text(e.time,5,'event time');
    if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw new Error('Choose a valid event time.');
    return {id,type:e.type,title:text(e.title,160,'event title',true),date,time,venue:text(e.venue,160,'venue'),location:text(e.location,160,'event location'),description:text(e.description,1000,'event description'),url:safeURL(text(e.url,2000,'ticket or release URL')),linkLabel:text(e.linkLabel,60,'button text')};
  }).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  return p;
}
