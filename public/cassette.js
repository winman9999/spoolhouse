// The shell and paper stay still while the two keyed hubs turn with the transport.
const Cassette = (() => {
  const colors = [
    ['#252828','#151818','#e9dbb4','#d26b37','#e59948','#b64b37'],
    ['#c1ae8e','#8d7c66','#e8dcc5','#6e978a','#527665','#9db5a2'],
    ['#33343a','#171a1e','#d4d8cd','#597c99','#344e6c','#a5b4bd'],
    ['#baaba3','#86756f','#efdfcf','#b87580','#965966','#ceaaa6'],
    ['#3c3834','#211f1d','#e7dcb9','#b69950','#8b7039','#dfc583'],
    ['#535052','#2f2f32','#ded8df','#9985a1','#75667d','#b6a8bf']
  ];
  const shells = [];
  const bandArt = {};
  const bandArtReady = Promise.all(['skulls','wings'].map(async name=>{
    const image=new Image();
    image.src='surfaces/massacre/'+name+'.webp';
    try{await image.decode();bandArt[name]=image}catch{}
  }));
  function box(c,x,y,w,h,r,fill,stroke) {
    c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.stroke()}
  }
  function circle(c,x,y,r,fill,stroke) {
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.stroke()}
  }
  function gradient(c,y,h,...stops) {
    const g=c.createLinearGradient(0,y,0,y+h);stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
  }
  function label(c,str,x,y,font,color,align='left') {
    c.font=font;c.fillStyle=color;c.textAlign=align;c.fillText(str,x,y);c.textAlign='left';
  }
  function shell(i,track,preview) {
    if(!preview && shells[i])return shells[i];
    const el=document.createElement('canvas');el.width=640;el.height=392;
    const c=el.getContext('2d'), palette=colors[track.color ?? i % colors.length];
    const skin=document.body.dataset.skin || 'original';
    const styles={
      massacre:['#363235','#100e11','#e1dac7','#922b33','#171317','#b5aca2'],
      millennium:['#afbfdc','#6f80a8','#e8f3fb','#6a9ae4','#9c8adb','#7fdad8'],
      voltage:['#392237','#150f19','#f4e3cb','#ce2f76','#26202c','#e8b954'],
      basement:['#625d4c','#2f322c','#d5cdb3','#697058','#813d37','#5d584c'],
      playtime:['#a584ce','#7352a5','#fff2d0','#f99c44','#e76892','#6bcdb8']
    };
    const [body,base,paper]=styles[skin] || palette;
    const [a,b,d]=(track.id || !styles[skin] ? palette : styles[skin]).slice(3);
    box(c,7,8,626,374,21,'#10110f');box(c,7,4,626,373,20,gradient(c,2,373,body,base,body),'#64635d');
    c.lineWidth=2;box(c,12,10,616,360,17,null,'#ffffff1e');box(c,17,15,606,350,15,null,'#00000055');
    // Moulded ribs and stamped guides in the shell.
    for(let y=28;y<340;y+=6){box(c,19,y,602,1,0,'#ffffff09');box(c,20,y+1,600,1,0,'#00000018')}
    box(c,32,28,576,256,17,'#111310','#ffffff43');box(c,37,32,566,246,13,paper);
    c.save();c.beginPath();c.roundRect(37,32,566,246,13);c.clip();
    for(let k=0;k<4;k++){box(c,104,62+k*19,470,1,0,'#68706955')}
    box(c,37,153,566,30,0,a);box(c,37,184,566,24,0,b);box(c,37,209,566,17,0,d);
    box(c,37,227,566,5,0,a);
    if(skin==='massacre'){
      const art=!track.id && i===5?bandArt.wings:bandArt.skulls;
      if(art){
        c.drawImage(art,0,0,art.width,art.height,37,103,566,143);
        box(c,37,103,566,38,0,'#0d0c0be5');
      }
      box(c,37,136,566,6,0,a);
      box(c,37,234,566,7,0,a);
    } else if(skin==='millennium'){
      for(let k=0;k<5;k++){c.beginPath();c.ellipse(475,190,145+k*10,22+k*3,-.22,0,Math.PI*2);c.strokeStyle='#ffffffaa';c.stroke()}
    } else if(skin==='voltage'){
      for(let k=0;k<9;k++){const x=42+k*76;c.beginPath();c.moveTo(x,152);c.lineTo(x+30,152);c.lineTo(x+4,183);c.lineTo(x+25,183);c.lineTo(x-14,229);c.lineTo(x+1,193);c.lineTo(x-16,193);c.closePath();c.fillStyle='#22202b';c.fill()}
    } else if(skin==='basement'){
      for(let k=0;k<28;k++){c.fillStyle=k%3?'#dbd8b174':'#191d16aa';c.fillRect(38+k*22,153,3,74)}
    } else if(skin==='playtime'){
      for(let k=0;k<20;k++){circle(c,46+k*30,164+42*(k%2),6,'#fff0ca')}
    }
    c.restore();
    box(c,53,46,40,42,3,'#292c26');label(c,'A',73,77,'bold 31px Arial',paper,'center');
    c.save();c.translate(111,85);c.rotate(-.025);
    c.font=skin==='massacre'?'bold 32px Georgia':skin==='millennium'?'italic bold 32px Arial':skin==='voltage'?'italic 900 31px Arial':skin==='basement'?'bold 29px monospace':skin==='playtime'?'bold 32px Arial':'italic bold 35px "Tape Script", Georgia,serif';
    c.fillStyle='#242b2c';c.fillText(skin==='massacre'?track.title.toUpperCase():track.title,0,0,462);c.restore();
    const creditInk=skin==='massacre'?'#f2ece1':'#31352d';
    const credit=skin==='massacre' && !track.id?'IT’S A MASSACRE!':'S P O O L H O U S E';
    c.font='bold 13px Arial';c.fillStyle=creditInk;c.fillText(track.artist || credit,54,126,350);
    label(c,'MIXTAPE  /  '+String(i+1).padStart(2,'0'),582,126,'bold 11px monospace',creditInk,'right');
    box(c,120,140,400,94,42,'#a89e83','#272b25');box(c,124,143,392,86,42,gradient(c,140,89,'#0b0e0b','#36392e','#0c0e0b'));
    box(c,233,158,174,55,8,gradient(c,158,55,'#141510','#65533c','#28251e'),'#a39d88');
    for(const x of [209,435]){c.save();c.beginPath();c.roundRect(236,161,168,49,5);c.clip();circle(c,x,185,x===209?75:50,'#352d22');for(let r=29;r<76;r+=3){circle(c,x,185,r,null,'#7c6c4e50')}c.restore()}
    label(c,'NORMAL BIAS  •  120 μs EQ',55,259,'bold 11px monospace','#414238');
    label(c,'TYPE I',582,260,'bold 15px Arial','#33392e','right');
    // Raised head-access panel and the capstan openings.
    c.beginPath();c.moveTo(88,373);c.lineTo(112,308);c.quadraticCurveTo(115,299,127,299);c.lineTo(515,299);c.quadraticCurveTo(524,299,528,309);c.lineTo(553,373);c.closePath();c.fillStyle=gradient(c,296,77,body,base);c.fill();c.strokeStyle='#ffffff40';c.stroke();
    for(let y=310;y<365;y+=5)box(c,135,y,369,1,0,'#ffffff06');
    for(const [x,y,r] of [[145,349,12],[236,354,8],[406,354,8],[494,349,12]]){circle(c,x,y,r+2,'#77776b');circle(c,x,y,r,'#11130f');circle(c,x,y+2,r-2,'#25251f')}
    for(const [x,y] of [[24,23],[616,23],[26,352],[614,352],[320,290]]){
      circle(c,x,y,7,'#0b0c0a');circle(c,x,y-1,5.5,gradient(c,y-5,10,'#b5b09b','#515347','#989887'));
      c.save();c.translate(x,y);c.rotate(.58);box(c,-3.7,-.9,7.4,1.8,0,'#24241f');box(c,-.9,-3.7,1.8,7.4,0,'#24241f');c.restore();
    }
    let seed=514+i;function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
    for(let n=0;n<12000;n++){const x=20+rand()*600,y=19+rand()*342;c.fillStyle=n%2?'#ffffff0b':'#0000000e';c.fillRect(x,y,rand()*1.8+.5,1)}
    if(!preview)shells[i]=el;return el;
  }
  function draw(canvas,i,angle=0,previewTrack=null) {
    const c=canvas.getContext('2d');c.save();c.scale(canvas.width/640,canvas.height/392);c.clearRect(0,0,640,392);c.drawImage(shell(i,previewTrack || tracks[i],Boolean(previewTrack)),0,0);
    for(const x of [171,469]){
      c.save();c.translate(x,186);circle(c,0,0,38,'#10110e','#6b6b5e');circle(c,0,0,31,'#d3cfb9','#f1ebd3');c.rotate(angle);
      circle(c,0,0,22,'#1a1d19');for(let n=0;n<6;n++){c.rotate(Math.PI/3);box(c,-5,-25,10,11,1,'#d6d2bd')}
      circle(c,0,0,10,'#343730');circle(c,0,0,5,'#171915');c.restore()
    }
    c.restore()
  }
  return {draw,bandArtReady,clearCache:()=>shells.length=0};
})();
