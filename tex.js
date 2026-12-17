/* Procedural textures + materials for HOLLOW. Everything is drawn in code. */
(() => {
const G = window.G = window.G || {};
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
G.rng = rng;
function cnv(w,h,f,seed=1){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');f(g,w,h,rng(seed));return c}
function noise(g,w,h,r,n,a,col='0,0,0'){for(let i=0;i<n;i++){g.fillStyle=`rgba(${col},${r()*a})`;g.fillRect(r()*w,r()*h,1+r()*3,1+r()*3)}}
function blot(g,w,h,r,n,rgb,a,maxR){for(let i=0;i<n;i++){const x=r()*w,y=r()*h,rad=10+r()*maxR,gr=g.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,`rgba(${rgb},${a*r()})`);gr.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=gr;g.fillRect(x-rad,y-rad,rad*2,rad*2)}}
function drips(g,w,h,r,n,rgb,a){for(let i=0;i<n;i++){const x=r()*w,y=r()*h*.3,l=40+r()*h*.7,gr=g.createLinearGradient(0,y,0,y+l);gr.addColorStop(0,`rgba(${rgb},${a})`);gr.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=gr;g.fillRect(x,y,1+r()*3,l)}}

const C = {
 wallpaper: cnv(512,512,(g,w,h,r)=>{g.fillStyle='#4a4536';g.fillRect(0,0,w,h);
  for(let x=0;x<w;x+=64){g.fillStyle='rgba(0,0,0,.08)';g.fillRect(x,0,32,h)}
  g.fillStyle='rgba(30,26,18,.35)';for(let y=32;y<h;y+=96)for(let x=32;x<w;x+=64){const yy=y+((x/64)%2)*48;g.beginPath();g.ellipse(x,yy,10,18,0,0,7);g.fill();g.beginPath();g.ellipse(x-12,yy+6,6,10,-.6,0,7);g.fill();g.beginPath();g.ellipse(x+12,yy+6,6,10,.6,0,7);g.fill()}
  blot(g,w,h,r,18,'40,30,10',.5,120);drips(g,w,h,r,40,'30,22,10',.45);noise(g,w,h,r,6000,.15);
  g.fillStyle='rgba(20,18,14,.6)';g.fillRect(0,h-40,w,40)},3),
 bloodpaper: cnv(512,512,(g,w,h,r)=>{g.fillStyle='#3a0d0b';g.fillRect(0,0,w,h);
  g.strokeStyle='rgba(120,10,10,.7)';for(let i=0;i<40;i++){let x=r()*w,y=r()*h;g.lineWidth=1+r()*4;g.beginPath();g.moveTo(x,y);for(let k=0;k<12;k++){x+=(r()-.5)*60;y+=(r()-.5)*60;g.lineTo(x,y)}g.stroke()}
  blot(g,w,h,r,30,'10,0,0',.8,140);blot(g,w,h,r,12,'160,20,10',.35,80);drips(g,w,h,r,60,'90,5,5',.8);noise(g,w,h,r,8000,.25)},5),
 wood: cnv(512,512,(g,w,h,r)=>{for(let y=0;y<h;y+=32){const b=40+r()*18|0;g.fillStyle=`rgb(${b+14},${b},${b-12})`;g.fillRect(0,y,w,32);for(let k=0;k<30;k++){g.strokeStyle=`rgba(0,0,0,${r()*.15})`;g.beginPath();const yy=y+r()*32;g.moveTo(0,yy);g.bezierCurveTo(w*.3,yy+r()*4-2,w*.6,yy+r()*4-2,w,yy);g.stroke()}g.fillStyle='rgba(0,0,0,.6)';g.fillRect(0,y,w,2);let x=r()*w;g.fillRect(x,y,2,32)}
  blot(g,w,h,r,10,'0,0,0',.5,90);noise(g,w,h,r,5000,.2)},7),
 siding: cnv(512,512,(g,w,h,r)=>{g.fillStyle='#55544e';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=28){g.fillStyle='rgba(0,0,0,.35)';g.fillRect(0,y+24,w,4);g.fillStyle='rgba(255,255,255,.05)';g.fillRect(0,y,w,3)}
  for(let i=0;i<60;i++){g.fillStyle=`rgba(40,32,24,${.3+r()*.5})`;g.fillRect(r()*w,r()*h,8+r()*60,4+r()*14)}
  blot(g,w,h,r,16,'20,30,15',.6,120);drips(g,w,h,r,50,'25,20,15',.5);noise(g,w,h,r,6000,.2)},11),
 roof: cnv(256,256,(g,w,h,r)=>{g.fillStyle='#1d1c1d';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=20)for(let x=-(y/20%2)*16;x<w;x+=32){const v=20+r()*20|0;g.fillStyle=`rgb(${v},${v},${v+3})`;g.fillRect(x+1,y+1,30,18)}blot(g,w,h,r,10,'30,40,20',.5,60)},13),
 grass: cnv(512,512,(g,w,h,r)=>{g.fillStyle='#1c1f14';g.fillRect(0,0,w,h);blot(g,w,h,r,60,'40,32,18',.7,80);blot(g,w,h,r,40,'30,45,20',.5,60);for(let i=0;i<9000;i++){g.strokeStyle=`rgba(${60+r()*50|0},${60+r()*40|0},${30+r()*20|0},${r()*.5})`;const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*4,y-3-r()*6);g.stroke()}},17),
 gravel: cnv(256,256,(g,w,h,r)=>{g.fillStyle='#3a3631';g.fillRect(0,0,w,h);for(let i=0;i<2500;i++){const v=40+r()*60|0;g.fillStyle=`rgb(${v},${v-4},${v-8})`;g.beginPath();g.ellipse(r()*w,r()*h,1+r()*3,1+r()*2,r()*3,0,7);g.fill()}blot(g,w,h,r,10,'0,0,0',.4,50)},19),
 dirt: cnv(256,256,(g,w,h,r)=>{g.fillStyle='#2b2318';g.fillRect(0,0,w,h);blot(g,w,h,r,30,'15,10,5',.6,60);noise(g,w,h,r,5000,.3,'70,60,45')},23),
 bark: cnv(128,256,(g,w,h,r)=>{g.fillStyle='#231d18';g.fillRect(0,0,w,h);for(let i=0;i<70;i++){g.strokeStyle=`rgba(0,0,0,${.3+r()*.5})`;g.lineWidth=1+r()*3;const x=r()*w;g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+(r()-.5)*20,h*.3,x+(r()-.5)*20,h*.7,x,h);g.stroke()}noise(g,w,h,r,2000,.3,'90,80,70')},29),
 stone: cnv(256,256,(g,w,h,r)=>{g.fillStyle='#4a4844';g.fillRect(0,0,w,h);blot(g,w,h,r,30,'20,20,20',.5,50);blot(g,w,h,r,15,'40,55,30',.4,40);noise(g,w,h,r,6000,.25)},31),
 brick: cnv(256,256,(g,w,h,r)=>{g.fillStyle='#1b1512';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=32)for(let x=-(y/32%2)*32;x<w;x+=64){const v=r()*30|0;g.fillStyle=`rgb(${70+v},${42+v/2|0},${34})`;g.fillRect(x+2,y+2,60,28)}blot(g,w,h,r,12,'0,0,0',.6,50)},37),
 rug: cnv(256,256,(g,w,h,r)=>{g.fillStyle='#3d0f0e';g.fillRect(0,0,w,h);g.strokeStyle='#6a4a20';g.lineWidth=8;g.strokeRect(14,14,w-28,h-28);g.lineWidth=3;g.strokeRect(34,34,w-68,h-68);g.fillStyle='#2a2a50';for(let i=0;i<5;i++)for(let j=0;j<5;j++){g.beginPath();g.ellipse(64+i*32,64+j*32,8,12,0,0,7);g.fill()}blot(g,w,h,r,8,'0,0,0',.6,60);noise(g,w,h,r,3000,.3)},41),
 plaster: cnv(256,256,(g,w,h,r)=>{g.fillStyle='#2c2a26';g.fillRect(0,0,w,h);blot(g,w,h,r,20,'40,30,15',.6,70);noise(g,w,h,r,4000,.2)},43),
 ash: cnv(512,512,(g,w,h,r)=>{g.fillStyle='#1a1717';g.fillRect(0,0,w,h);blot(g,w,h,r,50,'60,50,48',.5,90);blot(g,w,h,r,20,'80,10,10',.3,60);noise(g,w,h,r,9000,.3,'140,130,120')},47),
 fence: cnv(128,256,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='#141210';for(let x=6;x<w;x+=21){g.fillRect(x,14,5,h-14);g.beginPath();g.moveTo(x-4,18);g.lineTo(x+2.5,0);g.lineTo(x+9,18);g.fill()}g.fillRect(0,40,w,6);g.fillRect(0,h-40,w,6)},0),
 rust: cnv(512,512,(g,w,h,r)=>{g.fillStyle='#3a1e10';g.fillRect(0,0,w,h);blot(g,w,h,r,80,'110,50,18',.6,90);blot(g,w,h,r,50,'40,20,10',.7,70);blot(g,w,h,r,25,'20,12,8',.8,50);
  for(let i=0;i<120;i++){const x=r()*w,y=r()*h*.4,l=60+r()*h*.6,gr=g.createLinearGradient(0,y,0,y+l);gr.addColorStop(0,'rgba(90,35,10,.55)');gr.addColorStop(1,'rgba(90,35,10,0)');g.fillStyle=gr;g.fillRect(x,y,1+r()*4,l)}
  for(let i=0;i<40;i++){g.fillStyle=`rgba(70,60,50,${r()*.5})`;g.beginPath();g.ellipse(r()*w,r()*h,4+r()*30,3+r()*20,r()*3,0,7);g.fill()} noise(g,w,h,r,12000,.35,'150,80,40'); noise(g,w,h,r,8000,.4)},67),
 grate: cnv(256,256,(g,w,h,r)=>{g.clearRect(0,0,w,h);g.fillStyle='#4a2a18';for(let i=0;i<=8;i++){g.fillRect(i*32-3,0,6,h);g.fillRect(0,i*32-3,w,6)}g.globalCompositeOperation='source-atop';blot(g,w,h,r,40,'20,10,5',.8,40);blot(g,w,h,r,30,'120,60,20',.5,30);noise(g,w,h,r,5000,.4)},71),
 chain: cnv(256,256,(g,w,h)=>{g.clearRect(0,0,w,h);g.strokeStyle='#5a4a3c';g.lineWidth=3;for(let i=-8;i<16;i++){g.beginPath();g.moveTo(i*32,0);g.lineTo(i*32+h,h);g.stroke();g.beginPath();g.moveTo(i*32+h,0);g.lineTo(i*32,h);g.stroke()}},0),
 calendar: cnv(256,320,(g,w,h)=>{g.fillStyle='#d8d0bc';g.fillRect(0,0,w,h);g.fillStyle='#7a1a14';g.fillRect(0,0,w,60);g.fillStyle='#f0e8d8';g.font='bold 36px Georgia';g.textAlign='center';g.fillText('APRIL',w/2,44);g.fillStyle='#333';g.font='18px Georgia';for(let d=1;d<=30;d++){const c=(d+2)%7,rw=(d+2)/7|0;g.fillText(d,22+c*35,100+rw*40)}g.strokeStyle='#b01810';g.lineWidth=4;const c=(12+2)%7,rw=(12+2)/7|0;g.beginPath();g.ellipse(22+c*35,94+rw*40,18,16,0,0,7);g.stroke();g.fillStyle='#b01810';g.font='italic 17px Georgia';g.fillText('she comes home',w/2,h-18)},0),
 photo: cnv(128,160,(g,w,h,r)=>{g.fillStyle='#bfb29a';g.fillRect(0,0,w,h);g.fillStyle='#5a5246';g.fillRect(10,10,w-20,h-40);g.fillStyle='#2a241e';g.beginPath();g.ellipse(44,70,16,22,0,0,7);g.fill();g.fillRect(26,90,36,40);g.beginPath();g.ellipse(84,66,15,20,0,0,7);g.fill();g.fillRect(70,86,32,44);g.fillStyle='#1a1512';g.fillRect(30,50,28,14);
  g.strokeStyle='#e8e0d0';g.lineWidth=2;for(let i=0;i<26;i++){g.beginPath();g.moveTo(70+r()*28,48+r()*10);g.lineTo(70+r()*28,76+r()*12);g.stroke()}g.fillStyle='#3a2a20';g.font='italic 12px Georgia';g.fillText('us, before',30,h-14)},53),
 sheet: cnv(128,128,(g,w,h,r)=>{g.fillStyle='#b9b2a2';g.fillRect(0,0,w,h);for(let i=0;i<30;i++){g.strokeStyle=`rgba(0,0,0,${r()*.12})`;g.lineWidth=2+r()*6;const x=r()*w;g.beginPath();g.moveTo(x,0);g.lineTo(x+(r()-.5)*30,h);g.stroke()}blot(g,w,h,r,6,'80,60,30',.4,40)},59),
 water: cnv(256,256,(g,w,h,r)=>{g.fillStyle='#050708';g.fillRect(0,0,w,h);for(let i=0;i<80;i++){g.strokeStyle=`rgba(120,20,20,${r()*.15})`;g.beginPath();g.ellipse(r()*w,r()*h,5+r()*30,2+r()*8,0,0,7);g.stroke()}},61),
};
G.canv = C;

/* Box with UVs scaled to real-world size so textures tile instead of stretching */
G.boxGeo = function(w,h,d,s=2){const geo=new THREE.BoxGeometry(w,h,d),uv=geo.attributes.uv,dims=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let f=0;f<6;f++)for(let v=0;v<4;v++){const i=f*4+v;uv.setXY(i,uv.getX(i)*dims[f][0]/s,uv.getY(i)*dims[f][1]/s)}uv.needsUpdate=true;return geo};
G.planeGeo = function(w,h,s=2){const geo=new THREE.PlaneGeometry(w,h),uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/s,uv.getY(i)*h/s);uv.needsUpdate=true;return geo};
const texCache={};
G.tex = n => {if(!texCache[n]){const t=new THREE.CanvasTexture(C[n]);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.encoding=THREE.sRGBEncoding;texCache[n]=t}return texCache[n]};
const S=(o)=>new THREE.MeshStandardMaterial(o);
G.M = {
 wall:S({map:G.tex('wallpaper'),roughness:.95}),
 blood:S({map:G.tex('bloodpaper'),roughness:.6,emissive:new THREE.Color('#200000'),emissiveMap:G.tex('bloodpaper'),emissiveIntensity:.6}),
 wood:S({map:G.tex('wood'),roughness:.8}),
 darkwood:S({map:G.tex('wood'),color:'#6a5a50',roughness:.7}),
 siding:S({map:G.tex('siding'),roughness:1}),
 roof:S({map:G.tex('roof'),roughness:1}),
 grass:S({map:G.tex('grass'),roughness:1}),
 gravel:S({map:G.tex('gravel'),roughness:1}),
 dirt:S({map:G.tex('dirt'),roughness:1}),
 bark:S({map:G.tex('bark'),roughness:1}),
 stone:S({map:G.tex('stone'),roughness:1}),
 brick:S({map:G.tex('brick'),roughness:1}),
 rug:S({map:G.tex('rug'),roughness:1}),
 plaster:S({map:G.tex('plaster'),roughness:1}),
 ash:S({map:G.tex('ash'),roughness:1}),
 sheet:S({map:G.tex('sheet'),roughness:1,side:THREE.DoubleSide}),
 metal:S({color:'#2a2a2c',metalness:.7,roughness:.45}),
 iron:S({color:'#151413',metalness:.6,roughness:.6}),
 fence:S({map:G.tex('fence'),transparent:true,alphaTest:.5,side:THREE.DoubleSide,roughness:.8}),
 glass:S({color:'#22303a',transparent:true,opacity:.18,roughness:.1,metalness:.5,depthWrite:false,side:THREE.DoubleSide}),
 window:S({color:'#0c1218',emissive:new THREE.Color('#0a1824'),emissiveIntensity:.3,roughness:.2,metalness:.4}),
 litwin:S({color:'#3a2a10',emissive:new THREE.Color('#ffb060'),emissiveIntensity:.35}),
 water:S({map:G.tex('water'),color:'#0a0c0e',roughness:.08,metalness:.9}),
 cloth:S({color:'#3a3632',roughness:1}),
 ceramic:S({color:'#cfc8b8',roughness:.4}),
 paper:S({color:'#cdbfa2',roughness:1}),
 calendar:S({map:G.tex('calendar'),roughness:1}),
 photo:S({map:G.tex('photo'),roughness:.6}),
 flesh:S({color:'#0a0707',roughness:.55,metalness:.1}),
 bone:S({color:'#d8d2c4',roughness:.6}),
 eye:new THREE.MeshBasicMaterial({color:'#ff2a1a'}),
 cateye:new THREE.MeshBasicMaterial({color:'#9dff6a'}),
 rust:S({map:G.tex('rust'),roughness:.85,metalness:.35}),
 grate:S({map:G.tex('grate'),transparent:true,alphaTest:.4,side:THREE.DoubleSide,roughness:.8,metalness:.4}),
 chain:S({map:G.tex('chain'),transparent:true,alphaTest:.4,side:THREE.DoubleSide,roughness:.7,metalness:.5}),
 ghost:new THREE.MeshBasicMaterial({color:'#cfe4ff',transparent:true,opacity:.0,blending:THREE.AdditiveBlending,depthWrite:false}),
 portal:new THREE.MeshBasicMaterial({color:'#fff4e0',transparent:true,opacity:.85,side:THREE.DoubleSide}),
 ember:new THREE.MeshBasicMaterial({color:'#ff5a1a'}),
 moon:new THREE.MeshBasicMaterial({color:'#dfe6ee',fog:false}),
 redmoon:new THREE.MeshBasicMaterial({color:'#b01208',fog:false}),
 glow:new THREE.MeshBasicMaterial({color:'#ffd9a0'}),
 black:new THREE.MeshBasicMaterial({color:'#000'}),
};
})();
