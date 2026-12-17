/* HOLLOW — game logic: player, story, combat, audio, flashbacks. */
(() => {
const G=window.G, M=G.M, PI=Math.PI, $=id=>document.getElementById(id), LINES=window.LINES;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,k)=>a+(b-a)*k, rand=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0];

/* ================= renderer / scene ================= */
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5)); renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.15; renderer.outputEncoding=THREE.sRGBEncoding;
$('game').appendChild(renderer.domElement);
const scene=new THREE.Scene(); scene.fog=new THREE.FogExp2('#06080c',.045);
const camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.04,400); camera.rotation.order='YXZ'; scene.add(camera);
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()});
G.buildWorld(scene);
const hemi=new THREE.HemisphereLight('#3a4a66','#0a0806',.32); scene.add(hemi);
const moonL=new THREE.DirectionalLight('#8aa0c8',.35); moonL.position.set(-40,60,-30); scene.add(moonL);
const flash=new THREE.SpotLight('#ffe8c8',2.4,34,.43,.5,1.3); flash.castShadow=true; flash.shadow.mapSize.set(1024,1024); flash.shadow.camera.near=.3; flash.shadow.camera.far=34; flash.shadow.bias=-.0008;
camera.add(flash); flash.position.set(.2,-.18,.05); const ftarget=new THREE.Object3D(); ftarget.position.set(0,-.25,-6); camera.add(ftarget); flash.target=ftarget;
const PL=[0,1,2].map(()=>{const l=new THREE.PointLight('#ffb060',0,14,2);scene.add(l);return l});
const carL=new THREE.SpotLight('#fff0d0',0,40,.5,.5,1.2); carL.position.set(.7,.8,63.9); carL.target.position.set(2.5,.5,50); scene.add(carL,carL.target);

/* ================= audio (synth) ================= */
const A={c:null,
 init(){ if(this.c){this.c.resume&&this.c.resume();return} try{ const c=new(window.AudioContext||window.webkitAudioContext)(); this.c=c; this.m=c.createGain(); this.m.gain.value=.9; this.m.connect(c.destination);
  const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0); for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1; this.nb=b;
  // wind layer
  const n=c.createBufferSource(); n.buffer=b; n.loop=true; const bp=c.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=380; bp.Q.value=.6; this.windG=c.createGain(); this.windG.gain.value=0; n.connect(bp); bp.connect(this.windG); this.windG.connect(this.m); n.start();
  const lfo=c.createOscillator(); lfo.frequency.value=.08; const lg=c.createGain(); lg.gain.value=220; lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
  // drone
  const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=170; this.droneG=c.createGain(); this.droneG.gain.value=0; f.connect(this.droneG); this.droneG.connect(this.m);
  [55,55.5,82.4,41.2].forEach(fr=>{const o=c.createOscillator();o.type='sawtooth';o.frequency.value=fr;o.connect(f);o.start()});
  // hell layer
  const hf=c.createBiquadFilter(); hf.type='lowpass'; hf.frequency.value=420; this.hellG=c.createGain(); this.hellG.gain.value=0; hf.connect(this.hellG); this.hellG.connect(this.m);
  [36.7,37.3,73.9,110.8,146.3].forEach(fr=>{const o=c.createOscillator();o.type='sawtooth';o.frequency.value=fr;o.connect(hf);o.start()});
  const hl=c.createOscillator(); hl.frequency.value=.35; const hlg=c.createGain(); hlg.gain.value=200; hl.connect(hlg); hlg.connect(hf.frequency); hl.start();
 }catch(e){this.c=null} },
 amb(kind){ if(!this.c)return; const t=this.c.currentTime, s=(g,v)=>g.gain.setTargetAtTime(v,t,1.2);
  if(kind==='real'){s(this.windG,.05);s(this.droneG,.035);s(this.hellG,0)} else if(kind==='other'){s(this.windG,.02);s(this.droneG,.02);s(this.hellG,.05)} else if(kind==='dawn'){s(this.windG,.03);s(this.droneG,0);s(this.hellG,0)} else {s(this.windG,0);s(this.droneG,0);s(this.hellG,0)} },
 tone(type,f0,f1,dur,vol,filt,delay=0){const c=this.c;if(!c)return;const t=c.currentTime+delay,o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(f1,1),t+dur);const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);let n=o;if(filt){const fl=c.createBiquadFilter();fl.type=filt[0];fl.frequency.value=filt[1];fl.Q.value=filt[2]||1;o.connect(fl);n=fl}n.connect(g);g.connect(this.m);o.start(t);o.stop(t+dur+.05)},
 nz(dur,vol,type,freq,q,delay=0,f1){const c=this.c;if(!c)return;const t=c.currentTime+delay,s=c.createBufferSource();s.buffer=this.nb;const f=c.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(freq,t);if(f1)f.frequency.exponentialRampToValueAtTime(f1,t+dur);f.Q.value=q||1;const g=c.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f);f.connect(g);g.connect(this.m);s.start(t,Math.random());s.stop(t+dur+.05)},
 step(wood){this.nz(.09,wood?.09:.06,wood?'bandpass':'lowpass',wood?260:700,wood?2:1)},
 beat(){this.tone('sine',72,40,.18,.5);this.tone('sine',62,34,.2,.34,null,.17)},
 sting(){[311,330,466,494,698,740].forEach(f=>this.tone('sawtooth',f,f*.96,2.4,.04,['lowpass',2600]));this.nz(1.8,.3,'bandpass',1700,.5)},
 whisper(){this.nz(1.6,.12,'bandpass',3200,5)},
 creak(){this.tone('sawtooth',80,150,1.3,.06,['bandpass',650,9])},
 slam(){this.tone('sine',90,30,.5,.8);this.nz(.4,.5,'lowpass',500)},
 swing(){this.nz(.22,.25,'bandpass',600,2,0,2400)},
 thud(){this.tone('sine',110,40,.2,.6);this.nz(.15,.3,'lowpass',900)},
 pistol(){this.nz(.25,.9,'lowpass',2400);this.tone('square',160,40,.18,.4,['lowpass',600]);this.nz(.9,.12,'lowpass',500,1,.05)},
 shotgun(){this.nz(.5,1.1,'lowpass',1800);this.tone('sine',90,28,.45,.9);this.nz(1.2,.2,'lowpass',400,1,.06);this.nz(.08,.3,'highpass',2000,1,.45);this.nz(.08,.3,'highpass',1600,1,.6)},
 click(){this.tone('square',1800,1700,.03,.08)},
 reload(){this.nz(.06,.25,'highpass',1500);this.nz(.06,.3,'highpass',1200,1,.5)},
 screech(){const f=rand(500,800);this.tone('sawtooth',f,f*1.8,.5,.12,['bandpass',1800,4]);this.tone('sawtooth',f*1.5,f*.7,.7,.08,['bandpass',2600,6])},
 growl(){this.tone('sawtooth',70,45,1.2,.25,['lowpass',300]);this.nz(1,.15,'lowpass',250)},
 die(){this.tone('sawtooth',300,60,1.2,.15,['bandpass',800,2]);this.nz(1.2,.2,'lowpass',600)},
 teleport(){this.nz(2.4,.5,'bandpass',200,1,0,4000);this.tone('sawtooth',40,400,2.2,.2,['lowpass',1200])},
 pickup(){this.tone('sine',660,660,.12,.15);this.tone('sine',990,990,.25,.12,null,.08)},
 hurt(){this.nz(.25,.4,'lowpass',600)},
 musicbox(){const n=[659,784,880,784,659,587,523,587,659,523];n.forEach((f,i)=>{this.tone('triangle',f,f*.998,1.4,.08,null,i*.42);this.tone('sine',f*2,f*2,.6,.025,null,i*.42)})},
 crow(){this.tone('sawtooth',900,500,.25,.06,['bandpass',1400,3]);this.tone('sawtooth',850,480,.3,.05,['bandpass',1400,3],.35)},
 knock(){[0,.3,.6].forEach(d=>{this.tone('sine',100,50,.15,.5,null,d);this.nz(.1,.3,'lowpass',400,1,d)})}
};

/* ================= voice ================= */
const VO={cur:null,q:[]}; let named=false;
const subEl=$('sub'); let subTimer=0;
function showSub(who,text,dur){ subEl.innerHTML=`<b>${who}</b>`; subEl.appendChild(document.createTextNode(text)); subEl.style.opacity=1; subTimer=dur||0; }
function hideSub(){ subEl.style.opacity=0; }
function say(key){ return new Promise(res=>{ VO.q.push({key,res}); if(!VO.cur)nextVO(); }); }
function sayNow(key){ VO.q.forEach(i=>i.res()); VO.q=[]; if(VO.cur){const c=VO.cur;VO.cur=null;c.a.onended=null;c.a.pause();c.res()} return say(key); }
function nextVO(){ const it=VO.q.shift(); if(!it){VO.cur=null;return}
  const [who,text]=LINES[it.key]; showSub(who==='M'?(named?'Mara':'A voice'):'Elias',text);
  const a=new Audio('vo/'+it.key+'.mp3'); a.volume=1; VO.cur={a,res:it.res}; let done=false;
  const fin=()=>{ if(done)return; done=true; if(VO.cur&&VO.cur.a===a){VO.cur=null; hideSub();} it.res(); setTimeout(()=>{if(!VO.cur)nextVO()},350); };
  a.onended=fin; a.onerror=()=>setTimeout(fin,text.length*60+900); const p=a.play(); if(p)p.catch(()=>setTimeout(fin,text.length*60+900)); }
function grunt(){ const a=new Audio('vo/hurt.mp3'); a.volume=.8; a.play().catch(()=>{}); }
function stopVO(){ VO.q.forEach(i=>i.res()); VO.q=[]; if(VO.cur){VO.cur.a.pause();VO.cur.res();VO.cur=null} hideSub(); }

/* ================= state ================= */
let mode='title', paused=false, dimName='real', S={}, runTok=0, gt=0;
const P={pos:new THREE.Vector3(),yaw:0,pitch:0,hp:100,stam:1,bob:0,light:true,tired:false,stepT:0,hurtT:0,shake:0,lock:false};
const W={cur:null,has:{poker:false,pistol:false,shotgun:false},ammo:{pistol:[0,0],shotgun:[0,0]},cd:0,rel:0,anim:0,kick:0};
const keys={}; let sens=1.4, noLock=false, locked=false;
const waiters=[]; function until(fn){return new Promise(res=>waiters.push({fn,res}))}
function wait(s){const end=gt+s;return until(()=>gt>=end)}
let checkpoint=null;

/* ================= dimensions ================= */
const CFG={
 real:{bg:'#05070b',fog:['#06080c',.045],hemi:['#3a4a66','#0a0806',.32],moon:.35,amb:'real',pts:[['#ffb060',1.3,[.95,2.2,8.9],14],['#ff6a20',1.4,[-10.6,.7,4],8],['#ffb060',.9,[9.6,1.45,-5.5],9]]},
 o1:{bg:'#120203',fog:['#1c0404',.05],hemi:['#a03020','#100000',.55],moon:0,amb:'other',pts:[['#ff2010',2.2,[0,7,-10],34],['#ff3010',1.6,[-12,4,8],24],['#ff3010',1.6,[12,4,8],24]]},
 o2:{bg:'#0a0306',fog:['#14060a',.038],hemi:['#6a2040','#050008',.5],moon:.25,amb:'other',pts:[['#ff1a10',2,[0,8,-18],34],['#7050ff',1.3,[-15,5,5],26],['#ff1a10',1.3,[15,5,5],26]]},
 o3:{bg:'#020101',fog:['#060404',.032],hemi:['#706060','#000000',.38],moon:0,amb:'other',pts:[['#ffffff',1.1,[0,13,-6],40],['#ff2010',1.6,[-15,3,-10],26],['#ff2010',1.6,[15,3,-10],26]]},
 dawn:{bg:'#7a6a72',fog:['#8a7c84',.028],hemi:['#e0c8d0','#403030',1.0],moon:.6,amb:'dawn',pts:[]}
};
let cols=[];
function setDim(name,spawn){
  dimName=name; const d=G.dims[name==='dawn'?'real':name], c=CFG[name];
  Object.values(G.dims).forEach(x=>x.group.visible=false); d.group.visible=true; cols=d.col;
  scene.background=new THREE.Color(c.bg); scene.fog.color.set(c.fog[0]); scene.fog.density=c.fog[1];
  hemi.color.set(c.hemi[0]); hemi.groundColor.set(c.hemi[1]); hemi.intensity=c.hemi[2]; moonL.intensity=c.moon; moonL.color.set(name==='dawn'?'#ffd0b0':'#8aa0c8');
  PL.forEach((l,i)=>{ const p=c.pts[i]; if(p){l.color.set(p[0]);l.intensity=p[1];l.position.set(...p[2]);l.distance=p[3];l.userData.base=p[1]}else{l.intensity=0;l.userData.base=0} });
  carL.intensity=name==='real'?2.2:0; G.obj.porchBulb.visible=name==='real';
  if(spawn){ P.pos.set(spawn.x,0,spawn.z); P.yaw=spawn.yaw||0; P.pitch=0; }
  A.amb(c.amb); clearEnemies(); clearPickups();
}

/* ================= collision ================= */
function collide(pos,r){ for(let k=0;k<2;k++)for(const c of cols){ if(!c.on)continue; const cx=clamp(pos.x,c.x0,c.x1), cz=clamp(pos.z,c.z0,c.z1); let dx=pos.x-cx, dz=pos.z-cz; const d2=dx*dx+dz*dz;
  if(d2<r*r){ if(d2<1e-6){ const l=pos.x-c.x0,rr=c.x1-pos.x,t=pos.z-c.z0,b=c.z1-pos.z,m=Math.min(l,rr,t,b); if(m===l)pos.x=c.x0-r;else if(m===rr)pos.x=c.x1+r;else if(m===t)pos.z=c.z0-r;else pos.z=c.z1+r; } else { const d=Math.sqrt(d2); pos.x=cx+dx/d*r; pos.z=cz+dz/d*r; } } } }
function rayWall(o,d,max){ let best=max; for(const c of cols){ if(!c.on)continue; let t0=-1e9,t1=1e9;
  for(const [oo,dd,a,b] of [[o.x,d.x,c.x0,c.x1],[o.z,d.z,c.z0,c.z1]]){ if(Math.abs(dd)<1e-8){ if(oo<a||oo>b){t0=1e9;break} } else { let ta=(a-oo)/dd, tb=(b-oo)/dd; if(ta>tb)[ta,tb]=[tb,ta]; t0=Math.max(t0,ta); t1=Math.min(t1,tb); } }
  if(t0<=t1&&t0>0&&t0<best){ const y=o.y+d.y*t0; if(y>0&&y<10)best=t0; } } return best; }

/* ================= interactables ================= */
const items=[];
function item(dim,x,y,z,r,label,act,cond){ items.push({dim,pos:new THREE.Vector3(x,y,z),r,label,act,cond}); }
const fwd=()=>new THREE.Vector3(-Math.sin(P.yaw)*Math.cos(P.pitch),Math.sin(P.pitch),-Math.cos(P.yaw)*Math.cos(P.pitch));
function nearItem(){ const eye=new THREE.Vector3(P.pos.x,1.6,P.pos.z), f=fwd(); let best=null,bs=-1;
  for(const it of items){ if(it.dim!==dimName)continue; if(it.cond&&!it.cond())continue; const v=it.pos.clone().sub(eye), d=v.length(); if(d>it.r)continue; const dot=v.normalize().dot(f); const sc=dot-d*.05; if((dot>.55||d<1)&&sc>bs){bs=sc;best=it} } return best; }

/* ================= UI helpers ================= */
let objText=''; function objective(t){ objText=t; const o=$('obj'); o.style.opacity=0; setTimeout(()=>{o.textContent=t;o.style.opacity=t?1:0},600); }
function picked(t){ const d=document.createElement('div'); d.textContent=t; $('pick').appendChild(d); setTimeout(()=>d.remove(),3100); A.pickup(); }
function fadeOut(ms=1200){ const f=$('fade'); f.style.transition=`opacity ${ms}ms`; f.style.opacity=1; return new Promise(r=>setTimeout(r,ms)); }
function fadeIn(ms=1500){ const f=$('fade'); f.style.transition=`opacity ${ms}ms`; f.style.opacity=0; return new Promise(r=>setTimeout(r,ms)); }
function whiteFlash(){ const w=$('flashw'); w.style.transition='none'; w.style.opacity=.9; requestAnimationFrame(()=>{w.style.transition='opacity 1.4s';w.style.opacity=0}); }
let flickerT=0; const flick=s=>{flickerT=Math.max(flickerT,s)};
let note=null;
function openNote(title,body,vo){ note={}; $('ntitle').textContent=title; $('nbody').textContent=body; $('note').style.display='flex'; mode='note'; if(vo)say(vo); }
function closeNote(){ $('note').style.display='none'; note=null; mode='play'; }
let pad=null;
function openPad(code,ok){ pad={code,ok,e:''}; mode='pad'; $('pad').style.display='flex'; $('pscr').textContent='____'; $('pscr').style.color='#8cff7a'; if(document.exitPointerLock)document.exitPointerLock(); }
function padKey(k){ if(!pad)return; A.click(); if(k==='⌫')pad.e=pad.e.slice(0,-1); else if(k==='OK'){ if(pad.e===pad.code){ const f=pad.ok; closePad(); f(); } else { pad.e=''; $('pscr').style.color='#e04030'; $('pscr').textContent='WRONG'; A.tone('square',110,104,.5,.12,['lowpass',900]); sayNow('wrong'); setTimeout(()=>{if(pad){$('pscr').style.color='#8cff7a';$('pscr').textContent='____'}},900); return; } } else if(pad.e.length<4)pad.e+=k; $('pscr').textContent=(pad.e+'____').slice(0,4); }
function closePad(){ pad=null; $('pad').style.display='none'; mode='play'; lockPointer(); }
$('pkeys').innerHTML=['1','2','3','4','5','6','7','8','9','⌫','0','OK'].map(k=>`<button data-k="${k}">${k}</button>`).join('');
$('pkeys').addEventListener('click',e=>{const k=e.target.dataset&&e.target.dataset.k;if(k)padKey(k)});
$('note').addEventListener('click',()=>{if(mode==='note'){closeNote();lockPointer()}});

/* ================= ghosts & cat ================= */
const ghost=G.makeGhost(); scene.add(ghost.group); ghost.group.visible=false; let ghostTarget=0;
function showGhost(x,z,ry,pose,op=.32){ ghost.group.position.set(x,0,z); ghost.group.rotation.y=ry; ghost.group.visible=true; ghost.pose=pose; ghostTarget=op; ghost.group.scale.set(1,pose==='sit'?.78:1,1); }
const hideGhost=()=>{ghostTarget=0};
const cat=G.makeCat(); scene.add(cat.group); cat.group.visible=false; const catS={dim:null,to:null,spd:0};
function catAt(dim,x,z,ry){ catS.dim=dim; cat.group.position.set(x,0,z); cat.group.rotation.y=ry; cat.group.visible=true; catS.to=null; }
function catRun(x,z,spd=3.5){ catS.to=new THREE.Vector3(x,0,z); catS.spd=spd; }

/* ================= weapons / view models ================= */
const vm=new THREE.Group(); camera.add(vm);
const VMS={poker:G.makeGunModel('poker'),pistol:G.makeGunModel('pistol'),shotgun:G.makeGunModel('shotgun')};
VMS.poker.position.set(.32,-.3,-.35); VMS.poker.rotation.set(.9,-.15,0); VMS.pistol.position.set(.22,-.2,-.42); VMS.shotgun.position.set(.2,-.22,-.35);
Object.values(VMS).forEach(m=>{m.visible=false;m.userData.base=m.position.clone();m.userData.rot=m.rotation.clone();m.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.fog=false}});vm.add(m)});
const muzzle=new THREE.Mesh(new THREE.PlaneGeometry(.22,.22),new THREE.MeshBasicMaterial({color:'#ffd090',transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false})); vm.add(muzzle);
const DEF_W={poker:{name:'Fire poker'},pistol:{name:'Pistol',mag:8,rel:1.3,cd:.24},shotgun:{name:'Shotgun',mag:4,rel:2.1,cd:.85}};
function equip(w){ if(!W.has[w]||W.cur===w)return; W.cur=w; Object.entries(VMS).forEach(([k,m])=>m.visible=k===w); W.anim=-1; W.rel=0; updHud(); }
function give(w){ W.has[w]=true; if(w==='pistol')W.ammo.pistol=[8,24]; if(w==='shotgun')W.ammo.shotgun=[4,8]; equip(w); updHud(); }
function updHud(){ const w=W.cur; $('wname').textContent=w?DEF_W[w].name:'Bare hands'; $('ammo').textContent=w&&w!=='poker'?`${W.ammo[w][0]} / ${W.ammo[w][1]}`+(W.rel>0?'  reloading':''):''; $('wkeys').textContent=['poker','pistol','shotgun'].map((k,i)=>W.has[k]?`${i+1} ${k}`:'').filter(Boolean).join(' · '); $('hp').querySelector('i').style.width=Math.max(0,P.hp)+'%'; }
function attack(){ if(!W.cur||W.cd>0||W.rel>0||mode!=='play')return; const w=W.cur;
  if(w==='poker'){ W.cd=.6; W.anim=1; A.swing(); setTimeout(()=>{ const f=fwd(); f.y=0; f.normalize(); let hit=false; for(const e of enemies){ if(e.dead)continue; const v=new THREE.Vector3(e.g.position.x-P.pos.x,0,e.g.position.z-P.pos.z), d=v.length(); if(d<2.4+e.def.r*.5&&v.normalize().dot(f)>.55){ damage(e,38,e.g.position.clone().setY(1.2)); e.kb=f.clone().multiplyScalar(4); hit=true; } } if(hit){A.thud();P.shake=.15} },130); return; }
  const am=W.ammo[w]; if(am[0]<=0){ A.click(); W.cd=.25; if(am[1]>0)reload(); return; }
  am[0]--; W.cd=DEF_W[w].cd; W.kick=1; muzzle.material.opacity=1; muzzle.position.copy(VMS[w].position).add(new THREE.Vector3(0,.04,w==='pistol'?-.25:-.78)); muzzle.rotation.z=Math.random()*3; hemi.intensity+=.6;
  if(w==='pistol'){ A.pistol(); shoot(0,34,60); } else { A.shotgun(); for(let i=0;i<9;i++)shoot(.085,15,30); P.shake=.25; }
  updHud(); if(am[0]===0&&am[1]>0)setTimeout(reload,300); }
function reload(){ const w=W.cur; if(!w||w==='poker'||W.rel>0)return; const am=W.ammo[w], need=DEF_W[w].mag-am[0]; if(need<=0||am[1]<=0)return; W.rel=DEF_W[w].rel; A.reload(); updHud(); }
function shoot(spread,dmg,range){ const o=camera.getWorldPosition(new THREE.Vector3()), d=fwd(); if(spread){ d.x+=rand(-spread,spread); d.y+=rand(-spread,spread)*.7; d.z+=rand(-spread,spread); d.normalize(); }
  const tw=rayWall(o,d,range); let best=null,bt=tw,mult=1;
  for(const e of enemies){ if(e.dead||e.state==='rise'&&e.rise<.5)continue; for(const [hy,hr,m] of e.def.hit){ const c=new THREE.Vector3(e.g.position.x,e.g.position.y+hy*e.sc,e.g.position.z), L=c.sub(o), tca=L.dot(d); if(tca<0)continue; const d2=L.lengthSq()-tca*tca, r2=(hr*e.sc)**2; if(d2>r2)continue; const t=tca-Math.sqrt(r2-d2); if(t<bt){bt=t;best=e;mult=m} } }
  const p=o.clone().add(d.clone().multiplyScalar(bt));
  if(best){ const fall=spread?clamp(1.4-bt/12,.35,1.2):1; damage(best,dmg*mult*fall,p); best.kb=new THREE.Vector3(d.x,0,d.z).multiplyScalar(spread?1.2:.6); } else if(bt<range) burst(p,'spark',5);
}

/* ================= particles ================= */
const parts=[]; const pGeo=new THREE.BoxGeometry(.05,.05,.05), pMat={blood:new THREE.MeshBasicMaterial({color:'#5a0606'}),spark:new THREE.MeshBasicMaterial({color:'#ffb060'}),ash:new THREE.MeshBasicMaterial({color:'#2a2020'})};
function burst(pos,kind,n){ for(let i=0;i<n;i++){ let p=parts.find(q=>!q.on); if(!p){ if(parts.length>160)return; p={m:new THREE.Mesh(pGeo,pMat.blood),on:false}; scene.add(p.m); parts.push(p); } p.on=true; p.m.material=pMat[kind]; p.m.visible=true; p.m.position.copy(pos); p.v=new THREE.Vector3(rand(-2,2),rand(.5,3.5),rand(-2,2)); p.life=kind==='spark'?.35:rand(.6,1.1); p.m.scale.setScalar(kind==='ash'?rand(1,3):rand(.6,1.6)); } }
function updParts(dt){ for(const p of parts){ if(!p.on)continue; p.life-=dt; p.v.y-=9*dt; p.m.position.addScaledVector(p.v,dt); if(p.m.position.y<.02){p.m.position.y=.02;p.v.set(0,0,0)} if(p.life<=0){p.on=false;p.m.visible=false} } }

/* ================= pickups ================= */
const pickups=[];
function spawnPickup(kind,x,z){ const col={ammo:'#c8a040',shells:'#c84030',med:'#e8e8e0'}[kind]; const m=new THREE.Mesh(G.boxGeo(.28,.18,.2),new THREE.MeshStandardMaterial({color:col,emissive:new THREE.Color(col),emissiveIntensity:.35})); m.position.set(x,.25,z); scene.add(m); pickups.push({kind,m}); }
function clearPickups(){ pickups.forEach(p=>scene.remove(p.m)); pickups.length=0; }
function updPickups(dt){ for(let i=pickups.length-1;i>=0;i--){ const p=pickups[i]; p.m.rotation.y+=dt*1.5; p.m.position.y=.25+Math.sin(gt*3+i)*.05; if(Math.hypot(p.m.position.x-P.pos.x,p.m.position.z-P.pos.z)<1.1){
  if(p.kind==='ammo'){ if(!W.has.pistol)continue; W.ammo.pistol[1]+=8; picked('Pistol rounds'); } else if(p.kind==='shells'){ if(!W.has.shotgun)continue; W.ammo.shotgun[1]+=4; picked('Shotgun shells'); } else { if(P.hp>=100)continue; P.hp=Math.min(100,P.hp+35); picked('Bandages'); }
  scene.remove(p.m); pickups.splice(i,1); updHud(); } } }

/* ================= enemies ================= */
const EDEF={
 hollow:{hp:75,spd:2.3,dmg:12,reach:1.7,cd:1.3,r:.45,hit:[[1.25,.42,1],[2.05,.2,2]],wind:.45},
 crawler:{hp:40,spd:4.3,dmg:8,reach:1.35,cd:.9,r:.45,hit:[[.45,.5,1],[.55,.22,2]],wind:.3},
 brute:{hp:320,spd:1.8,dmg:26,reach:2.3,cd:1.8,r:.85,hit:[[1.5,.85,1],[2.45,.28,1.8]],wind:.7},
 mourner:{hp:1200,spd:2.5,dmg:22,reach:2.5,cd:1.5,r:.8,hit:[[1.9,.9,1],[3.45,.34,2]],wind:.55}
};
const enemies=[]; let boss=null;
const eyeG=new THREE.SphereGeometry(.03,6,6);
function mkEnemy(type){ const g=new THREE.Group(), mat=M.flesh.clone(), P2={};
  const part=(geo,x,y,z,par=g,m=mat)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;par.add(o);return o};
  const piv=(x,y,z,par=g)=>{const p=new THREE.Group();p.position.set(x,y,z);par.add(p);return p};
  const claws=(par,y)=>{for(let i=-1;i<=1;i++){const c=part(new THREE.ConeGeometry(.015,.18,4),i*.03,y,.02,par,M.bone);c.rotation.x=PI}};
  if(type==='hollow'){
    P2.legL=piv(-.13,1,0); part(new THREE.CylinderGeometry(.055,.035,1,6),0,-.5,0,P2.legL); P2.legR=piv(.13,1,0); part(new THREE.CylinderGeometry(.055,.035,1,6),0,-.5,0,P2.legR);
    P2.body=piv(0,1,0); part(new THREE.CylinderGeometry(.21,.12,.85,8),0,.42,0,P2.body); for(let i=0;i<3;i++){const t=part(new THREE.TorusGeometry(.17-i*.02,.012,4,10,PI),0,.35+i*.13,.02,P2.body,M.bone);t.rotation.y=-PI/2;}
    P2.head=piv(0,.92,.05,P2.body); const h=part(new THREE.SphereGeometry(.16,10,8),0,.1,0,P2.head); h.scale.set(.82,1.4,.95); part(eyeG,-.055,.15,.13,P2.head,M.eye); part(eyeG,.055,.15,.13,P2.head,M.eye); const mo=part(new THREE.SphereGeometry(.06,8,6),0,-.04,.12,P2.head,M.black); mo.scale.set(.8,1.6,.5);
    [-1,1].forEach(s=>{ const a=piv(s*.27,.78,0,P2.body); part(new THREE.CylinderGeometry(.035,.024,1.25,6),0,-.62,0,a); claws(a,-1.3); P2[s<0?'armL':'armR']=a; });
  } else if(type==='crawler'){
    P2.body=piv(0,.45,0); const b=part(new THREE.SphereGeometry(.3,10,8),0,0,0,P2.body); b.scale.set(1,.65,1.7);
    P2.head=piv(0,.05,.5,P2.body); const h=part(new THREE.SphereGeometry(.17,10,8),0,0,0,P2.head); h.scale.set(1,.85,1.1); const mo=part(new THREE.SphereGeometry(.1,8,6),0,-.04,.15,P2.head,M.black); mo.scale.set(1,1.3,.4);
    [[-.06,.06],[.06,.06],[-.1,.02],[.1,.02]].forEach(([x,y])=>part(eyeG,x,y,.15,P2.head,M.eye));
    P2.legs=[]; [[-1,.35],[1,.35],[-1,-.15],[1,-.15],[-1,-.45],[1,-.45]].forEach(([s,z])=>{ const l=piv(s*.22,0,z,P2.body); const m=part(new THREE.CylinderGeometry(.03,.02,.75,5),s*.28,-.18,0,l); m.rotation.z=s*1.1; P2.legs.push(l); });
  } else if(type==='brute'){
    P2.legL=piv(-.35,1.05,0); part(new THREE.CylinderGeometry(.2,.14,1.05,8),0,-.52,0,P2.legL); P2.legR=piv(.35,1.05,0); part(new THREE.CylinderGeometry(.2,.14,1.05,8),0,-.52,0,P2.legR);
    P2.body=piv(0,1.05,0); const b=part(new THREE.SphereGeometry(.75,12,10),0,.55,0,P2.body); b.scale.set(1.15,1.05,.85);
    for(let i=0;i<5;i++){const s=part(new THREE.ConeGeometry(.08,.5,5),(i-2)*.22,.9+Math.abs(i-2)*-.08,-.55,P2.body,M.bone);s.rotation.x=-.9}
    P2.head=piv(0,1.25,.25,P2.body); part(new THREE.SphereGeometry(.24,10,8),0,0,0,P2.head); part(eyeG,-.08,.05,.2,P2.head,M.eye); part(eyeG,.08,.05,.2,P2.head,M.eye); const jaw=part(G.boxGeo(.3,.12,.2),0,-.16,.12,P2.head,M.bone);
    [-1,1].forEach(s=>{ const a=piv(s*.85,1.0,0,P2.body); part(new THREE.CylinderGeometry(.17,.13,1.5,8),0,-.72,0,a); const f=part(new THREE.SphereGeometry(.2,8,6),0,-1.5,0,a); claws(a,-1.68); P2[s<0?'armL':'armR']=a; });
  } else if(type==='mourner'){
    P2.body=piv(0,0,0); const cl=part(new THREE.ConeGeometry(.95,3.1,12,1,true),0,1.55,0,P2.body); cl.material=mat; for(let i=0;i<8;i++){const tt=part(G.boxGeo(.18,.9,.02),Math.cos(i)*.8,.35,Math.sin(i)*.8,P2.body);tt.rotation.y=-i;}
    part(new THREE.SphereGeometry(.42,10,8),0,3.05,0,P2.body).scale.set(1.3,.6,1);
    P2.head=piv(0,3.45,.06,P2.body); const mk=part(new THREE.SphereGeometry(.3,14,10),0,0,0,P2.head,M.bone); mk.scale.set(.85,1.2,.75);
    [-.1,.1].forEach(x=>{part(new THREE.SphereGeometry(.06,8,6),x,.07,.2,P2.head,M.black);part(eyeG,x,.07,.24,P2.head,M.eye)}); const cr=part(G.boxGeo(.01,.25,.01),.05,.12,.23,P2.head,M.black); cr.rotation.z=.3; part(G.boxGeo(.12,.02,.02),0,-.15,.22,P2.head,M.black);
    [-1,1].forEach(s=>{ const a=piv(s*.55,3.0,0,P2.body); part(new THREE.CylinderGeometry(.05,.03,2.1,6),0,-1.05,0,a); for(let i=-1;i<=1;i++){const c=part(new THREE.ConeGeometry(.02,.4,4),i*.05,-2.25,.03,a,M.bone);c.rotation.x=PI} P2[s<0?'armL':'armR']=a; });
  }
  g.traverse(o=>{if(o.isMesh&&o.material===M.flesh)o.material=mat}); return {g,mat,P:P2}; }
function spawnEnemy(type,x,z){ const def=EDEF[type], m=mkEnemy(type), e={type,def,g:m.g,mat:m.mat,P:m.P,hp:def.hp*(diff),max:def.hp*diff,state:'rise',rise:0,cd:.5,at:0,dead:false,t:Math.random()*10,kb:new THREE.Vector3(),stun:0,flash:0,sc:1,tp:8,sm:10};
  e.g.position.set(x,-2.5,z); scene.add(e.g); enemies.push(e); burst(new THREE.Vector3(x,.1,z),'ash',12); if(type==='mourner'){boss=e;$('boss').style.display='block';} if(Math.random()<.5)A.screech(); return e; }
let diff=1;
function clearEnemies(){ enemies.forEach(e=>scene.remove(e.g)); enemies.length=0; boss=null; $('boss').style.display='none'; }
const alive=()=>enemies.filter(e=>!e.dead).length;
function damage(e,d,pos){ if(e.dead)return; e.hp-=d; e.flash=1; e.stun=e.type==='brute'||e.type==='mourner'?.05:.18; burst(pos,'blood',e.type==='crawler'?6:9); if(Math.random()<.4)A.screech();
  if(e.hp<=0){ e.dead=true; e.state='dead'; e.dt=0; A.die(); burst(pos,'blood',18); const r=Math.random(), x=e.g.position.x, z=e.g.position.z;
    if(e.type==='brute'){spawnPickup('med',x,z);spawnPickup(W.has.shotgun?'shells':'ammo',x+.5,z)} else if(r<.38&&W.has.pistol)spawnPickup('ammo',x,z); else if(r<.55&&W.has.shotgun)spawnPickup('shells',x,z); else if(r<.66)spawnPickup('med',x,z);
    if(e===boss){$('boss').style.display='none'} } if(boss)$('boss').querySelector('i').style.width=Math.max(0,boss.hp/boss.max*100)+'%'; }
function updEnemies(dt){ for(let i=enemies.length-1;i>=0;i--){ const e=enemies[i], g=e.g, d=e.def; e.t+=dt; e.cd-=dt; e.flash=Math.max(0,e.flash-dt*5); e.mat.emissive.setRGB(e.flash*.6,0,0);
  if(e.state==='dead'){ e.dt+=dt; g.rotation.x=lerp(g.rotation.x,-1.4,dt*4); if(e.dt>1.2)g.position.y-=dt*.8; if(e.dt>3){scene.remove(g);enemies.splice(i,1)} continue; }
  const dx=P.pos.x-g.position.x, dz=P.pos.z-g.position.z, dist=Math.hypot(dx,dz); const face=Math.atan2(dx,dz);
  if(e.state==='rise'){ e.rise+=dt/1.3; g.position.y=lerp(-2.5,0,Math.min(1,e.rise)); g.rotation.y=face; if(e.rise>=1){e.state='chase';g.position.y=0} continue; }
  let dy=face-g.rotation.y; while(dy>PI)dy-=PI*2; while(dy<-PI)dy+=PI*2; g.rotation.y+=dy*Math.min(1,dt*8);
  if(e.kb.lengthSq()>.01){ g.position.addScaledVector(e.kb,dt); e.kb.multiplyScalar(Math.pow(.02,dt)); }
  e.stun-=dt;
  if(e.type==='mourner')bossAI(e,dt,dist);
  if(e.state==='chase'&&e.stun<=0){ if(dist>d.reach*.8){ const sp=d.spd*(e.type==='mourner'&&e.hp<e.max*.5?1.35:1); let mx=dx/dist, mz=dz/dist; if(e.type==='crawler'){const s=Math.sin(e.t*3)*.6;const tx=mx;mx=mx-mz*s;mz=mz+tx*s;const l=Math.hypot(mx,mz);mx/=l;mz/=l} g.position.x+=mx*sp*dt; g.position.z+=mz*sp*dt; }
    if(dist<d.reach&&e.cd<=0&&P.hp>0){e.state='attack';e.at=0;e.hd=false;if(e.type!=='crawler')A.growl()} }
  else if(e.state==='attack'){ e.at+=dt; if(e.at>d.wind&&!e.hd){ e.hd=true; if(dist<d.reach+.45)hurt(d.dmg); } if(e.at>d.wind+.45){e.state='chase';e.cd=d.cd} }
  for(const o of enemies){ if(o===e||o.dead)continue; const ox=g.position.x-o.g.position.x, oz=g.position.z-o.g.position.z, od=Math.hypot(ox,oz), mn=d.r+o.def.r; if(od<mn&&od>.001){ g.position.x+=ox/od*(mn-od)*.5; g.position.z+=oz/od*(mn-od)*.5; } }
  collide(g.position,d.r*.8);
  // animation
  const wk=e.t*(e.type==='crawler'?14:e.type==='brute'?4:6), atk=e.state==='attack'?Math.sin(Math.min(1,e.at/(d.wind+.2))*PI):0;
  if(e.P.legL){e.P.legL.rotation.x=Math.sin(wk)*.5;e.P.legR.rotation.x=-Math.sin(wk)*.5}
  if(e.P.legs)e.P.legs.forEach((l,k)=>l.rotation.x=Math.sin(wk+k*1.7)*.5);
  if(e.P.armL){ e.P.armL.rotation.x=-.2+Math.sin(wk+PI)*.25-atk*1.9; e.P.armR.rotation.x=-.2+Math.sin(wk)*.25-atk*1.9; }
  if(e.P.body&&e.type==='hollow')e.P.body.rotation.x=.25+atk*.3;
  if(e.P.head){ e.P.head.rotation.z=Math.sin(e.t*13)*.05+(Math.random()<.02?rand(-.5,.5):0); }
  if(e.type==='mourner')g.position.y=.15+Math.sin(e.t*1.5)*.12;
  if(e.type==='crawler'&&atk>0)e.P.body.position.z=atk*.4;
} }
function bossAI(e,dt,dist){ e.sm-=dt; e.tp-=dt;
  if(e.sm<=0){ e.sm=e.hp<e.max*.5?9:12; A.sting(); flick(.6); const sp=G.dims.o3.spawns; for(let k=0;k<(e.hp<e.max*.5?3:2);k++){const s=pick(sp);spawnEnemy(e.hp<e.max*.5&&k===0?'hollow':'crawler',s[0],s[1])} }
  if(e.tp<=0&&dist>5){ e.tp=rand(6,9); flick(.5); A.whisper(); const f=fwd(); let nx=P.pos.x-f.x*4.5, nz=P.pos.z-f.z*4.5; nx=clamp(nx,-22,22); nz=clamp(nz,-22,22); e.g.position.set(nx,0,nz); burst(e.g.position.clone().setY(1),'ash',20); } }
function hurt(d){ if(P.hp<=0||mode!=='play')return; P.hp-=d; P.shake=.35; $('hurt').style.opacity=.9; A.hurt(); if(P.hurtT<=0){grunt();P.hurtT=3} updHud(); if(P.hp<=0)die(); }

/* ================= death / checkpoint ================= */
function snap(){ checkpoint={S:JSON.parse(JSON.stringify(S)),has:{...W.has},ammo:JSON.parse(JSON.stringify(W.ammo)),cur:W.cur,dim:dimName}; }
function die(){ mode='dead'; runTok++; waiters.length=0; stopVO(); say('death'); A.sting(); if(document.exitPointerLock)document.exitPointerLock(); setTimeout(()=>{$('dead').style.display='flex'},1400); }
$('retry').onclick=()=>{ $('dead').style.display='none'; S=JSON.parse(JSON.stringify(checkpoint.S)); W.has={...checkpoint.has}; W.ammo=JSON.parse(JSON.stringify(checkpoint.ammo)); W.cur=null; equip(checkpoint.cur||'poker'); P.hp=100; updHud(); lockPointer(); enterOther(checkpoint.dim,true); };

/* ================= save ================= */
function save(where){ try{ localStorage.setItem('hollow.save',JSON.stringify({S,has:W.has,ammo:W.ammo,cur:W.cur,where,pos:[P.pos.x,P.pos.z,P.yaw]})) }catch(e){} }
function loadSave(){ try{ return JSON.parse(localStorage.getItem('hollow.save')) }catch(e){ return null } }
const saved=loadSave(); if(saved)$('cont').style.display='block';

/* ================= world state sync ================= */
function setDoor(dr,open,instant){ dr.open=open; dr.target=open?dr.openAng:0; dr.col.on=!open; if(instant)dr.pivot.rotation.y=dr.target; if(!instant&&open)A.creak(); }
function sync(){ const o=G.obj; if(S.gate){o.gate.open=true;o.gate.col.on=false;o.gate.t=1}
  setDoor(o.frontDoor,!!S.doorOpen,true); setDoor(o.backDoor,!!S.backOpen,true); setDoor(o.studyDoor,!!S.studyOpen,true);
  o.poker.visible=!W.has.poker; o.cutters.visible=!S.cutters; o.chain.visible=!S.backOpen; o.mirrorSheet.visible=!S.o1in; o.mound.scale.y=S.key?.08:.22;
  o.o1pistol.visible=false; o.o2shotgun.visible=false; o.padLed.material.color.set(S.studyOpen?'#4f4':'#f22'); }

/* ================= story: interactables ================= */
function realItems(){
  item('real',0,1.2,30,3,()=>'Open the gate',()=>{ S.gate=true; G.obj.gate.open=true; G.obj.gate.col.on=false; A.creak(); say('gate'); objective('Get inside the house'); },()=>!S.gate);
  item('real',2.9,1.2,28.2,2.2,'Check the mailbox',()=>{ S.letter=true; openNote('A folded note','Spare key is where we buried him.\nUnder the old oak.\n\nDon\'t be angry.\n\n— M.','letter'); objective('Look under the old oak'); });
  item('real',0,1.3,8.3,2.4,()=>S.key?'Unlock the door':'Open the door',()=>{ if(S.key){ S.doorOpen=true; setDoor(G.obj.frontDoor,true); objective('Search the house'); } else { say('door_locked'); if(!S.letter)objective('Find another way in'); } },()=>!S.doorOpen);
  item('real',-12.4,.8,15.5,2.4,()=>S.letter?'Dig at the grave':'Look at the gravestone',async()=>{ if(!S.letter){ say('grave'); return; } S.key=true; G.obj.mound.scale.y=.08; A.nz(.6,.3,'lowpass',500); A.nz(.6,.3,'lowpass',500,1,.7); picked('Rusted key'); await say('grave'); say('key'); objective('Open the front door'); S.winPending=true; },()=>!S.key);
  item('real',2.7,1,4,2.6,'Look up the stairs',()=>say('stairs'));
  item('real',-11,1,5.5,2,'Take the fire poker',()=>{ give('poker'); G.obj.poker.visible=false; picked('Fire poker'); say('poker'); });
  item('real',-11,1.8,4.2,2,'Look at the photograph',()=>{ say('photo'); },()=>W.has.poker||true);
  item('real',4.2,1.6,1.2,2,'Read the calendar',()=>{ S.calendar=true; say('calendar'); if(S.o1done)objective('Open the study. The keypad wants four digits'); });
  item('real',-3.6,1.3,-6,2.4,()=>'Pull the sheet off the mirror',async()=>{ if(!W.has.poker){ say('notyet'); return; } S.o1in=true; G.obj.mirrorSheet.visible=false; A.nz(.5,.3,'highpass',1500); await sayNow('pull'); enterOther('o1'); },()=>!S.o1in);
  item('real',3.86,1.4,-2.7,2,'Use the keypad',()=>{ openPad('0412',()=>{ S.studyOpen=true; setDoor(G.obj.studyDoor,true); G.obj.padLed.material.color.set('#4f4'); say('study'); objective('Search the study'); save('real'); }); },()=>!S.studyOpen);
  item('real',3.9,1.3,-4,1.8,'Open the door',()=>{ A.knock(); say('keypad'); },()=>!S.studyOpen);
  item('real',8.7,.85,-5.2,2,'Read the diary',()=>{ S.diary=true; openNote('Diary, last page','Some days you look at me like a stranger.\nI keep the light on anyway.\n\nIf you find this, come to the garden.\nI\'ll be where you pushed me.','diary'); });
  item('real',6.2,.3,-1.4,2,'Take the bolt cutters',()=>{ S.cutters=true; G.obj.cutters.visible=false; picked('Bolt cutters'); say('cutters'); objective('Cut the chain on the back door'); },()=>!S.cutters);
  item('real',5,.9,-7.2,2,'Wind the music box',async()=>{ if(!S.o1done||!W.has.pistol){ say('notyet'); return; } A.musicbox(); await sayNow('musicbox'); await new Promise(r=>setTimeout(r,800)); enterOther('o2'); },()=>!S.o2done);
  item('real',0,1.2,-8.1,2.4,()=>S.cutters?'Cut the chain':'Open the back door',()=>{ if(!S.cutters){ say('stuck'); objective('Something could cut that chain'); return; } S.backOpen=true; G.obj.chain.visible=false; A.nz(.15,.6,'highpass',2000); setDoor(G.obj.backDoor,true); objective(S.o2done?'Go to the well':'The garden. Something waits out there'); },()=>!S.backOpen);
  item('real',0,1,-25,3,'Look into the well',async()=>{ if(!S.o2done||!W.has.shotgun){ say('notyet'); objective('Not ready. Find what the music box hides'); return; } await sayNow('well'); enterOther('o3'); });
  item('real',1.3,1,66,3,'Look at the car',()=>say('stuck'));
  // other side items
  item('o1',0,1.2,-14,2.2,'Take the pistol',()=>{ G.obj.o1pistol.visible=false; give('pistol'); picked('Pistol'); S.gotPistol=true; say('pistol'); },()=>G.obj.o1pistol.visible);
  item('o2',0,1,-18,2.4,'Take the shotgun',()=>{ G.obj.o2shotgun.visible=false; give('shotgun'); picked('Shotgun'); S.gotShotgun=true; say('shotgun'); },()=>G.obj.o2shotgun.visible);
  item('o1',0,1.3,18.5,2.6,'Step through the light',()=>leaveOther('o1'),()=>G.obj.o1portal.visible);
  item('o2',0,1.3,22,2.6,'Step through the light',()=>leaveOther('o2'),()=>G.obj.o2portal.visible);
}
realItems();
function triggers(dt){ if(dimName!=='real'||mode!=='play')return; const x=P.pos.x,z=P.pos.z;
  if(!S.t_road&&z<56){ S.t_road=true; say('road'); A.crow(); }
  if(!S.t_cat&&z<33){ S.t_cat=true; catAt('real',5.2,19.6,-1.2); setTimeout(()=>{ say('cat'); catRun(-12.4,16.4,3); },1500); }
  if(S.t_cat&&!S.t_catGone&&catS.dim==='real'&&!catS.to&&Math.hypot(x+12.4,z-16.4)<4.5){ S.t_catGone=true; catRun(-22,8,5); }
  if(S.winPending&&z>11&&fwd().z<-.55){ S.winPending=false; const f=G.obj.winFigure; f.visible=true; A.sting(); flick(1.2); setTimeout(()=>say('window'),900); setTimeout(()=>{f.visible=false},2300); }
  if(S.doorOpen&&!S.t_enter&&z<6.5&&Math.abs(x)<4){ S.t_enter=true; say('enter'); setTimeout(()=>{ if(P.pos.z<7.5){ setDoor(G.obj.frontDoor,false,false); A.slam(); flick(.8); setTimeout(()=>setDoor(G.obj.frontDoor,true),2500); } },4200); save('real'); }
  if(!S.t_kitchen&&S.t_enter&&x>4.6&&z>0&&z<8){ S.t_kitchen=true; showGhost(7.6,3.25,0,'sit',.3); A.whisper(); say('mugs').then(()=>setTimeout(hideGhost,1200)); }
  if(!S.t_mirror&&S.t_enter&&z<-2&&Math.abs(x)<4){ S.t_mirror=true; say('mirror'); setTimeout(()=>{ showGhost(0,-7.3,0,'stand',.22); say('echo_m').then(()=>hideGhost()); },3500); objective('Pull the sheet off the mirror'); }
  if(!S.t_upstairs&&S.t_enter&&gt>0&&Math.random()<dt*.02&&x<0&&z>0){ S.t_upstairs=true; A.knock(); }
  if(S.backOpen&&!S.t_garden&&z<-9){ S.t_garden=true; say('garden'); A.crow(); }
  if(S.t_garden&&!S.t_swing&&Math.hypot(x-7,z+18)<6){ S.t_swing=true; showGhost(7,-18,PI,'sit',.35); ghost.swing=true; say('swing_m').then(()=>say('swing')).then(()=>{hideGhost();ghost.swing=false}); }
  if(S.o2done&&S.backOpen&&!S.t_catWell&&z<-12){ S.t_catWell=true; catAt('real',1.8,-23.4,-2.2); }
}

/* ================= other-side scripts ================= */
async function enterOther(name,retry){ runTok++; const tok=runTok, ok=()=>tok===runTok; waiters.length=0;
  if(!retry){ mode='trans'; A.teleport(); whiteFlash(); flick(1); await fadeOut(900); }
  else await fadeOut(300);
  setDim(name,G.dims[name].spawn); sync(); if(!retry)snap(); P.hp=100; updHud(); if(!W.cur&&W.has.poker)equip('poker'); mode='play'; fadeIn(1400); catS.dim=null; cat.group.visible=false; hideGhost();
  const ws=(list)=>{ const sp=[...G.dims[name].spawns].sort(()=>Math.random()-.5); list.forEach(([t,n])=>{for(let i=0;i<n;i++){const s=sp.pop()||pick(G.dims[name].spawns);setTimeout(()=>{if(ok())spawnEnemy(t,s[0]+rand(-1,1),s[1]+rand(-1,1))},i*500+Math.random()*400)}}); };
  const cleared=async()=>{ await wait(1.5); await until(()=>alive()===0&&enemies.every(e=>e.dead)); };
  if(name==='o1'){ G.obj.o1portal.visible=false; G.obj.o1pistol.visible=!S.gotPistol; objective('Survive');
    await wait(1); if(!ok())return; say('other1'); await wait(4); if(!ok())return; A.growl(); ws([['hollow',3]]); await wait(1.5); say('enemy'); await cleared(); if(!ok())return;
    if(!S.gotPistol){ G.obj.o1pistol.visible=true; PL[0].position.set(0,3,-14); objective('Something glints on the pedestal'); await until(()=>S.gotPistol); if(!ok())return; spawnPickup('ammo',-3,-12); spawnPickup('ammo',3,-12); }
    objective('Survive'); await wait(2.5); A.sting(); ws([['crawler',3],['hollow',2]]); await cleared(); if(!ok())return; await wait(1); ws([['hollow',2],['crawler',2]]); await cleared(); if(!ok())return;
    say('clear'); G.obj.o1portal.visible=true; objective('Step through the light'); }
  if(name==='o2'){ G.obj.o2portal.visible=false; G.obj.o2shotgun.visible=false; objective('Survive'); spawnPickup('ammo',-4,12); spawnPickup('med',4,12);
    await wait(1); if(!ok())return; say('other2'); await wait(4); if(!ok())return; ws([['crawler',4],['hollow',2]]); await cleared(); if(!ok())return;
    spawnPickup('ammo',-6,0); spawnPickup('ammo',6,0); await wait(1.5); ws([['hollow',3],['crawler',3]]); await cleared(); if(!ok())return;
    if(!S.gotShotgun){ G.obj.o2shotgun.visible=true; PL[0].position.set(0,3,-18); objective('Something lies on the stone altar'); await until(()=>S.gotShotgun); if(!ok())return; }
    spawnPickup('shells',-2,-15); spawnPickup('shells',2,-15); objective('Survive'); await wait(2.5); A.growl(); A.sting(); ws([['brute',1],['crawler',3]]); await cleared(); if(!ok())return;
    say('clear'); G.obj.o2portal.visible=true; objective('Step through the light'); }
  if(name==='o3'){ $('boss').querySelector('i').style.width='100%'; objective(''); spawnPickup('ammo',-5,12); spawnPickup('shells',5,12); spawnPickup('med',0,10);
    await wait(1.5); if(!ok())return; say('boss'); await wait(3); if(!ok())return; A.sting(); flick(1); spawnEnemy('mourner',0,-12); ws([['hollow',2]]);
    const sup=async()=>{ while(ok()&&boss&&!boss.dead){ await wait(16); if(!ok())return; const s=pick(G.dims.o3.spawns); spawnPickup(pick(['ammo','shells','shells','med']),s[0]*.6,s[1]*.6); } }; sup();
    await until(()=>boss&&boss.dead); if(!ok())return; enemies.forEach(e=>{if(!e.dead){e.hp=0;damage(e,1,e.g.position.clone().setY(1))}}); await wait(2.5); if(!ok())return; say('clear'); await wait(3); if(!ok())return; ending(); }
}
async function leaveOther(name){ mode='trans'; A.teleport(); whiteFlash(); await fadeOut(900);
  if(name==='o1'){ S.o1done=true; setDim('real',{x:-2.6,z:-6,yaw:PI/2*-1}); objective(S.calendar?'Open the study. The keypad wants four digits':'Find a way into the locked study'); }
  if(name==='o2'){ S.o2done=true; setDim('real',{x:5.4,z:-6.2,yaw:PI}); objective(S.backOpen?'Go to the well':'Cut the chain on the back door'); }
  sync(); mode='play'; fadeIn(1500); P.hp=100; updHud(); save('real'); setTimeout(()=>say('back'),1200); }
async function ending(){ mode='cine'; runTok++; await fadeOut(1800); $('hud').style.display='none'; setDim('dawn',{x:5.2,z:-12.5,yaw:0}); sync(); G.obj.chain.visible=false;
  P.yaw=Math.atan2(-(7-5.2),-(-18+12.5)); P.yaw=Math.atan2(-(7-5.2),(12.5-18)*-1)*-1; lookAt(7,1.1,-18);
  showGhost(7,-18,PI,'sit',.42); ghost.swing=true; catAt('real',8.6,-16.4,-2.4); Object.values(VMS).forEach(m=>m.visible=false);
  await fadeIn(2500); await say('end1'); named=true; await say('end2'); await say('end3'); await new Promise(r=>setTimeout(r,1500)); hideGhost(); await new Promise(r=>setTimeout(r,1600)); await fadeOut(2500);
  try{localStorage.removeItem('hollow.save')}catch(e){} mode='end'; if(document.exitPointerLock)document.exitPointerLock(); $('end').style.display='flex'; A.amb('none'); }
function lookAt(x,y,z){ const dx=x-P.pos.x, dz=z-P.pos.z; P.yaw=Math.atan2(-dx,-dz); P.pitch=Math.atan2(y-1.6,Math.hypot(dx,dz)); }

/* ================= flashback intro (painted 2D panels) ================= */
const fb=$('fb'), fx=fb.getContext('2d'); const FW=1280,FH=720;
function rain(g,t,a=.2,n=200){g.strokeStyle=`rgba(200,210,220,${a})`;g.lineWidth=1;g.beginPath();for(let i=0;i<n;i++){const x=(i*97.3+t*40)%1400-60,y=(i*53.1+t*700)%800-60;g.moveTo(x,y);g.lineTo(x-6,y+24)}g.stroke()}
function tree(g,x,y,len,ang,d){if(!d)return;const x2=x+Math.cos(ang)*len,y2=y+Math.sin(ang)*len;g.lineWidth=d*1.5;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();tree(g,x2,y2,len*.72,ang-.42,d-1);tree(g,x2,y2,len*.68,ang+.36,d-1)}
const FBA=[
 (g,t)=>{ let gr=g.createLinearGradient(0,0,0,FH);gr.addColorStop(0,'#f3dcb0');gr.addColorStop(1,'#6a4a2c');g.fillStyle=gr;g.fillRect(0,0,FW,FH);
   g.fillStyle='#3c4a5c';g.fillRect(90,70,380,330);rain(g,t,.3,80);g.strokeStyle='#4a3020';g.lineWidth=14;g.strokeRect(90,70,380,330);g.beginPath();g.moveTo(280,70);g.lineTo(280,400);g.moveTo(90,235);g.lineTo(470,235);g.stroke();
   g.fillStyle='#3a2416';g.fillRect(0,470,FW,250);g.fillStyle='rgba(255,230,180,.08)';g.fillRect(0,470,FW,8);
   [[560,1],[820,0]].forEach(([x,k])=>{g.fillStyle=k?'#e8e0d4':'#b8423a';g.fillRect(x,380,110,120);g.beginPath();g.ellipse(x+55,380,55,14,0,0,7);g.fill();g.fillStyle='#2a1408';g.beginPath();g.ellipse(x+55,382,46,10,0,0,7);g.fill();g.strokeStyle=k?'#e8e0d4':'#b8423a';g.lineWidth=12;g.beginPath();g.arc(x+120,440,26,-1.2,1.2);g.stroke();
     g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=3;for(let s=0;s<3;s++){g.beginPath();const sx=x+30+s*25;g.moveTo(sx,370);for(let y=0;y<120;y+=10)g.lineTo(sx+Math.sin(t*2+y*.08+s)*10,370-y);g.stroke()}});
   g.strokeStyle='#d8b060';g.lineWidth=3;g.beginPath();g.ellipse(730,520,13,6,.2,0,7);g.stroke(); },
 (g,t)=>{ g.fillStyle='#04060a';g.fillRect(0,0,FW,FH); const gr=g.createLinearGradient(0,300,0,FH);gr.addColorStop(0,'rgba(255,240,200,0)');gr.addColorStop(1,'rgba(255,240,200,.45)');g.fillStyle=gr;g.beginPath();g.moveTo(560,330);g.lineTo(720,330);g.lineTo(1150,560);g.lineTo(130,560);g.closePath();g.fill();
   g.strokeStyle='#3a3e44';for(let i=0;i<8;i++){const p=((t*.6+i/8)%1);const sc=.2+p*2.4;const xl=640-(140+p*700);tree(g,xl,330+p*230,60*sc,-1.6,6);tree(g,1280-xl,330+p*230,60*sc,-1.55,6)}
   rain(g,t,.15,160); g.fillStyle='#000';g.beginPath();g.moveTo(0,0);g.lineTo(FW,0);g.lineTo(FW,90);g.quadraticCurveTo(640,40,0,90);g.closePath();g.fill();g.fillRect(0,560,FW,160);g.fillRect(0,0,70,FH);g.fillRect(FW-70,0,70,FH);
   g.fillStyle='rgba(60,200,120,.5)';g.fillRect(500,600,90,6);g.fillRect(690,600,90,6);
   g.fillStyle='#07080a';g.beginPath();g.moveTo(1010,560);g.quadraticCurveTo(1000,380,1090,340);g.quadraticCurveTo(1170,330,1190,420);g.quadraticCurveTo(1230,470,1220,560);g.closePath();g.fill();
   g.fillStyle='#0b0c0e';g.beginPath();g.moveTo(1085,345);g.quadraticCurveTo(1050,420,1070,520);g.lineTo(1120,520);g.quadraticCurveTo(1110,420,1135,350);g.closePath();g.fill(); },
 (g,t)=>{ g.fillStyle='#f4efe6';g.fillRect(0,0,FW,FH); const gr=g.createRadialGradient(640,330,20,640,330,520);gr.addColorStop(0,'#fff');gr.addColorStop(1,'#a89a8a');g.fillStyle=gr;g.fillRect(0,0,FW,FH);
   g.fillStyle='#6a5a4c';g.fillRect(470,120,340,520);g.fillStyle='#fffaf0';g.fillRect(500,150,280,490);
   g.fillStyle=`rgba(20,16,14,${.75+Math.sin(t*9)*.1})`;g.beginPath();g.ellipse(640,300,34,42,0,0,7);g.fill();g.beginPath();g.moveTo(600,300);g.quadraticCurveTo(590,420,612,440);g.lineTo(668,440);g.quadraticCurveTo(690,420,680,300);g.closePath();g.fill();g.beginPath();g.moveTo(610,350);g.quadraticCurveTo(560,520,575,640);g.lineTo(705,640);g.quadraticCurveTo(720,520,670,350);g.closePath();g.fill();
   g.fillStyle='rgba(255,250,220,.9)';g.beginPath();g.arc(870,170,16,0,7);g.fill(); g.fillStyle='rgba(255,255,255,.4)';g.fillRect(0,0,FW,FH); },
 (g,t)=>{ g.fillStyle='#030303';g.fillRect(0,0,FW,FH); const gr=g.createRadialGradient(400,420,10,400,420,500);gr.addColorStop(0,'rgba(255,245,220,.8)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,FW,FH);
   g.fillStyle='#120c08';g.fillRect(820,0,170,FH); g.fillStyle='rgba(255,200,120,.9)';g.beginPath();g.arc(1130,300,4,0,7);g.fill();
   g.strokeStyle='rgba(235,240,245,.75)';g.lineWidth=1.5;const cx=720,cy=360;for(let i=0;i<22;i++){let x=cx,y=cy,a=i/22*PI*2;g.beginPath();g.moveTo(x,y);for(let k=0;k<7;k++){a+=Math.sin(i*7+k)*.3;x+=Math.cos(a)*60;y+=Math.sin(a)*60;g.lineTo(x,y)}g.stroke()}
   for(let i=0;i<5;i++){g.beginPath();g.arc(cx,cy,40+i*70,0,7);g.stroke()} if(Math.sin(t*12)>.6){g.fillStyle='rgba(160,0,0,.25)';g.fillRect(0,0,FW,FH)} },
 (g,t)=>{ let gr=g.createLinearGradient(0,0,0,FH);gr.addColorStop(0,'#07090d');gr.addColorStop(1,'#1a1c20');g.fillStyle=gr;g.fillRect(0,0,FW,FH);
   g.fillStyle='#030405';g.fillRect(380,300,520,280);g.beginPath();g.moveTo(340,305);g.lineTo(640,170);g.lineTo(940,305);g.closePath();g.fill();
   [[440,360],[560,360],[700,360],[820,360],[440,460],[820,460]].forEach(([x,y],i)=>{g.fillStyle=i===2?'rgba(255,180,90,.55)':'#0b0d10';g.fillRect(x,y,50,62)});
   const pg=g.createRadialGradient(640,520,4,640,520,90);pg.addColorStop(0,'rgba(255,200,120,.8)');pg.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=pg;g.fillRect(540,420,200,200);
   g.strokeStyle='#020203';for(let i=0;i<9;i++){tree(g,60+i*40,FH,70,-1.6+((i%3)-1)*.08,6);tree(g,FW-60-i*42,FH,70,-1.55,6)}
   for(let i=0;i<4;i++){g.fillStyle=`rgba(150,160,170,${.05+i*.02})`;g.fillRect(0,520+i*40+Math.sin(t*.4+i)*10,FW,50)} }
];
async function flashbacks(){ mode='intro'; fb.style.display='block'; $('skip').style.display='block'; $('title').style.display='none'; A.amb('real');
  let skip=false; const sk=e=>{ if(e.code==='Escape'){skip=true;stopVO()} else if(e.code==='Space'){stopVO()} }; addEventListener('keydown',sk);
  let cur=0,t0=performance.now(),flashA=0,run=true;
  const draw=()=>{ if(!run)return; const t=(performance.now()-t0)/1000; fx.save(); const k=1+t*.01; fx.translate(FW/2,FH/2); fx.scale(k,k); fx.translate(-FW/2,-FH/2); FBA[cur](fx,t); fx.restore(); fx.fillStyle='rgba(120,90,50,.12)'; fx.fillRect(0,0,FW,FH);
    fx.fillStyle='rgba(255,255,255,.08)';for(let i=0;i<220;i++)fx.fillRect(Math.random()*FW,Math.random()*FH,1.5,1.5); if(Math.random()<.04){fx.fillStyle='rgba(255,255,255,.18)';fx.fillRect(0,0,FW,FH)}
    const vg=fx.createRadialGradient(FW/2,FH/2,200,FW/2,FH/2,760);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.85)');fx.fillStyle=vg;fx.fillRect(0,0,FW,FH);
    if(flashA>0){fx.fillStyle=`rgba(255,255,255,${flashA})`;fx.fillRect(0,0,FW,FH);flashA=Math.max(0,flashA-.04)} requestAnimationFrame(draw); };
  $('fade').style.transition='opacity 1.5s'; $('fade').style.opacity=0; draw();
  for(let i=0;i<5&&!skip;i++){ cur=i; t0=performance.now(); flashA=.9; A.whisper(); if(i===3){A.slam();A.nz(1.5,.5,'highpass',1200)} await Promise.race([say('f'+(i+1)),until(()=>skip)]); await Promise.race([new Promise(r=>setTimeout(r,900)),until(()=>skip)]); }
  removeEventListener('keydown',sk); stopVO(); await fadeOut(1200); run=false; fb.style.display='none'; $('skip').style.display='none'; startReal(true); }

/* ================= start / continue ================= */
function startReal(fresh){ $('title').style.display='none'; $('hud').style.display='block'; setDim('real',G.dims.real.spawn); sync(); mode='play'; renderer.domElement.style.filter='blur(6px)';
  let b=6; const un=setInterval(()=>{b-=.15;renderer.domElement.style.filter=b>0?`blur(${b}px)`:'';if(b<=0)clearInterval(un)},60);
  fadeIn(3500); updHud(); if(fresh){ setTimeout(()=>say('wake'),1800); setTimeout(()=>objective('Follow the light through the trees'),5000); } }
function contGame(){ const s=saved; S=s.S||{}; W.has=s.has; W.ammo=s.ammo; W.cur=null; if(s.cur)equip(s.cur); A.init(); lockPointer(); $('title').style.display='none'; $('hud').style.display='block';
  setDim('real',{x:s.pos[0],z:s.pos[1],yaw:s.pos[2]}); sync(); mode='play'; fadeIn(1500); updHud(); objective(S.o2done?'Go to the well':S.o1done?(S.studyOpen?'Search the study':'Find a way into the locked study'):'Search the house'); }
$('begin').onclick=()=>{ A.init(); lockPointer(); S={}; flashbacks(); };
$('cont').onclick=contGame;
$('again').onclick=()=>location.reload();
['sens','sens2'].forEach(id=>$(id).addEventListener('input',e=>{sens=+e.target.value;$('sens').value=$('sens2').value=sens}));
$('resume').onclick=()=>{ paused=false; $('pause').style.display='none'; lockPointer(); };

/* ================= input ================= */
function lockPointer(){ const c=renderer.domElement; if(noLock||!c.requestPointerLock)return; try{ const p=c.requestPointerLock(); if(p&&p.catch)p.catch(()=>{noLock=true;hint()}); }catch(e){noLock=true;hint()} }
function hint(){ const h=$('hint'); h.textContent='Mouse capture is blocked here. Move the mouse to look, or turn with the arrow keys.'; h.style.display='block'; setTimeout(()=>h.style.display='none',7000); }
document.addEventListener('pointerlockerror',()=>{noLock=true;hint()});
document.addEventListener('pointerlockchange',()=>{ locked=document.pointerLockElement===renderer.domElement; if(!locked&&mode==='play'&&!noLock&&!paused){ paused=true; $('pause').style.display='flex'; } });
document.addEventListener('mousemove',e=>{ if(mode!=='play'||paused)return; if(!locked&&!noLock)return; P.yaw-=e.movementX*.0011*sens; P.pitch=clamp(P.pitch-e.movementY*.0011*sens,-1.45,1.45); });
renderer.domElement.addEventListener('mousedown',e=>{ if(mode!=='play')return; if(!locked&&!noLock){lockPointer();return} if(e.button===0)attack(); });
addEventListener('keydown',e=>{ keys[e.code]=true; if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(mode==='note'){ if(['KeyE','Escape','Enter','Space'].includes(e.code))closeNote(); return; }
  if(mode==='pad'){ if(e.code==='Escape')closePad(); else if(e.code==='Backspace')padKey('⌫'); else if(e.code==='Enter')padKey('OK'); else if(/^\d$/.test(e.key))padKey(e.key); return; }
  if(mode!=='play')return;
  if(e.code==='Escape'&&noLock){ paused=!paused; $('pause').style.display=paused?'flex':'none'; }
  if(paused)return;
  if(e.code==='KeyE'){ const it=nearItem(); if(it)it.act(); }
  if(e.code==='KeyF'){ P.light=!P.light; A.click(); }
  if(e.code==='KeyR')reload();
  if(e.code==='Digit1')equip('poker'); if(e.code==='Digit2')equip('pistol'); if(e.code==='Digit3')equip('shotgun');
  if(e.code==='KeyQ'){ const o=['poker','pistol','shotgun'].filter(k=>W.has[k]); if(o.length)equip(o[(o.indexOf(W.cur)+1)%o.length]); }
});
addEventListener('keyup',e=>{keys[e.code]=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
addEventListener('wheel',e=>{ if(mode!=='play')return; const o=['poker','pistol','shotgun'].filter(k=>W.has[k]); if(o.length>1)equip(o[(o.indexOf(W.cur)+(e.deltaY>0?1:o.length-1))%o.length]); });

/* ================= main update ================= */
const promptEl=$('prompt');
function update(dt){
  gt+=dt; for(let i=waiters.length-1;i>=0;i--){ if(waiters[i].fn()){ const w=waiters[i]; waiters.splice(i,1); w.res(); } }
  // movement
  const f=new THREE.Vector3(-Math.sin(P.yaw),0,-Math.cos(P.yaw)), r=new THREE.Vector3(Math.cos(P.yaw),0,-Math.sin(P.yaw));
  let mx=0,mz=0; if(keys.KeyW)mz++; if(keys.KeyS)mz--; if(keys.KeyD)mx++; if(keys.KeyA)mx--;
  if(noLock){ if(keys.ArrowLeft)P.yaw+=dt*2; if(keys.ArrowRight)P.yaw-=dt*2; if(keys.ArrowUp)P.pitch=Math.min(1.4,P.pitch+dt*1.5); if(keys.ArrowDown)P.pitch=Math.max(-1.4,P.pitch-dt*1.5); } else { if(keys.ArrowUp)mz++; if(keys.ArrowDown)mz--; if(keys.ArrowLeft)P.yaw+=dt*2; if(keys.ArrowRight)P.yaw-=dt*2; }
  const moving=mx||mz; if(P.stam<=0)P.tired=true; if(P.tired&&P.stam>.35)P.tired=false;
  const run=(keys.ShiftLeft||keys.ShiftRight)&&moving&&!P.tired&&mz>0; const sp=run?5.6:3.0;
  if(moving){ const v=f.clone().multiplyScalar(mz).add(r.clone().multiplyScalar(mx)).normalize().multiplyScalar(sp*dt); P.pos.add(v); P.bob+=dt*(run?11:7.5); P.stepT-=dt; if(P.stepT<=0){ const inH=dimName==='real'&&Math.abs(P.pos.x)<12&&Math.abs(P.pos.z)<8; A.step(inH||dimName==='o1'); P.stepT=run?.32:.5; } }
  P.stam=run?Math.max(0,P.stam-dt*.2):Math.min(1,P.stam+dt*.15);
  collide(P.pos,.32);
  if(dimName==='real'){ P.pos.x=clamp(P.pos.x,-110,110); P.pos.z=clamp(P.pos.z,-110,110); }
  // camera
  P.shake=Math.max(0,P.shake-dt); P.hurtT-=dt;
  const bob=moving?Math.sin(P.bob)*.045:0, sh=P.shake*.08;
  camera.position.set(P.pos.x+rand(-sh,sh),1.62+bob+rand(-sh,sh),P.pos.z); camera.rotation.set(P.pitch,P.yaw,moving?Math.sin(P.bob*.5)*.008:0);
  // flashlight
  flickerT=Math.max(0,flickerT-dt); const fl=flickerT>0?(Math.random()<.5?0:rand(.2,1)):1; flash.intensity=P.light?2.4*fl:0;
  PL.forEach(l=>{ l.intensity=(l.userData.base||0)*(dimName==='real'?(.85+Math.sin(gt*7+l.id)*.08+(Math.random()<.01?-.6:0)):(.7+Math.sin(gt*3+l.id)*.3))*(flickerT>0?fl:1); });
  hemi.intensity=lerp(hemi.intensity,CFG[dimName].hemi[2],dt*12);
  // weapons
  W.cd-=dt; if(W.rel>0){ W.rel-=dt; if(W.rel<=0){ const w=W.cur, am=W.ammo[w], n=Math.min(DEF_W[w].mag-am[0],am[1]); am[0]+=n; am[1]-=n; updHud(); } }
  if(W.cur){ const m=VMS[W.cur], b=m.userData.base, ro=m.userData.rot; W.kick=Math.max(0,W.kick-dt*7); W.anim=W.anim<0?Math.min(0,W.anim+dt*3):Math.max(0,W.anim-dt*3.2);
    const sw=W.cur==='poker'&&W.anim>0?Math.sin((1-W.anim)*PI):0, eq=W.anim<0?-W.anim:0, rl=W.rel>0?Math.sin(clamp(W.rel/DEF_W[W.cur].rel,0,1)*PI):0;
    m.position.set(b.x+(moving?Math.cos(P.bob*.5)*.012:0)-sw*.25, b.y+(moving?Math.abs(Math.sin(P.bob*.5))*.012:0)-eq*.3-rl*.15+W.kick*.03, b.z+W.kick*.07);
    m.rotation.set(ro.x-sw*1.6+W.kick*.25+rl*.6, ro.y+sw*.9, ro.z-sw*.4); }
  muzzle.material.opacity=Math.max(0,muzzle.material.opacity-dt*18);
  if(fwd&&mode==='play'&&keys.Mouse0)attack();
  updEnemies(dt); updParts(dt); updPickups(dt); triggers(dt);
  // heartbeat by nearest enemy
  let nd=99; enemies.forEach(e=>{ if(!e.dead)nd=Math.min(nd,Math.hypot(e.g.position.x-P.pos.x,e.g.position.z-P.pos.z)); }); P.hb=(P.hb||0)-dt; if(nd<12&&P.hb<=0){A.beat();P.hb=lerp(.4,1.2,nd/12)}
  if(P.hp<35&&P.hb<=0){A.beat();P.hb=.7}
  $('hurt').style.opacity=Math.max(0,(+$('hurt').style.opacity||0)-dt*1.5)+(P.hp<35?.25+Math.sin(gt*4)*.1:0);
  // ambience
  P.amb=(P.amb||8)-dt; if(P.amb<=0){ P.amb=rand(10,22); if(dimName==='real'){ pick([()=>A.crow(),()=>A.whisper(),()=>A.creak(),()=>flick(.3)])(); } else { A.whisper(); if(Math.random()<.4)A.growl(); } }
  // prompt
  const it=mode==='play'?nearItem():null; if(it){ const lab=typeof it.label==='function'?it.label():it.label; promptEl.innerHTML=`<kbd>E</kbd>`; promptEl.appendChild(document.createTextNode(lab)); promptEl.style.opacity=1; } else promptEl.style.opacity=0;
}
function animWorld(dt){ const o=G.obj;
  o.doors.forEach(d=>{ d.pivot.rotation.y=lerp(d.pivot.rotation.y,d.target,Math.min(1,dt*3)); });
  if(o.gate.open){ o.gate.t=Math.min(1,o.gate.t+dt*.7); o.gate.L.rotation.y=1.3*o.gate.t; o.gate.R.rotation.y=-1.3*o.gate.t; }
  o.swing.rotation.x=Math.sin(gt*1.3)*(ghost.swing?.45:.06);
  if(ghost.group.visible){ ghost.mat.opacity=lerp(ghost.mat.opacity,ghostTarget*(.85+Math.sin(gt*20)*.15),dt*2.5); if(ghostTarget===0&&ghost.mat.opacity<.01)ghost.group.visible=false;
    if(ghost.swing){ const a=o.swing.rotation.x; ghost.group.position.set(7,3.1-Math.cos(a)*2.5-.35,-18+Math.sin(a)*2.5); ghost.group.rotation.set(0,PI,0); } }
  if(dimName==='o1'&&o.o1float)o.o1float.forEach(f=>{ f.m.rotation.x+=f.s*dt; f.m.rotation.y+=f.s*.7*dt; f.m.position.y+=Math.sin(gt+f.b)*.004; });
  if(o.o1pistol.visible)o.o1pistol.rotation.y+=dt; if(o.o2shotgun.visible)o.o2shotgun.rotation.y+=dt*.8;
  [o.o1portal,o.o2portal].forEach(p=>{ if(p.visible)p.userData.plane.material.opacity=.7+Math.sin(gt*4)*.2; });
  if(catS.to){ const g=cat.group, v=catS.to.clone().sub(g.position); const d=v.length(); if(d<.1){catS.to=null; if(Math.hypot(g.position.x+22,g.position.z-8)<1)g.visible=false;} else { v.normalize(); g.position.addScaledVector(v,Math.min(d,catS.spd*dt)); g.rotation.y=Math.atan2(v.x,v.z); g.position.y=Math.abs(Math.sin(gt*14))*.05; } }
  cat.tail.rotation.z=Math.sin(gt*2)*.4; if(catS.dim&&catS.dim!==dimName)cat.group.visible=false;
  o.porchBulb.material.color.setScalar(PL[0].intensity>.5?1:.3);
}
/* grain overlay */
const gc=$('grain'), gx=gc.getContext('2d'), gimg=gx.createImageData(256,256);
function grain(){ const d=gimg.data; for(let i=0;i<d.length;i+=4){const v=Math.random()*255;d[i]=d[i+1]=d[i+2]=v;d[i+3]=255} gx.putImageData(gimg,0,0); }
/* title camera */
let last=performance.now(), gframe=0;
function loop(now){ const dt=Math.min(.05,(now-last)/1000); last=now; gframe++; if(gframe%3===0)grain();
  if(mode==='title'){ const t=now/1000; camera.position.set(Math.sin(t*.05)*10+4,2.2,26+Math.cos(t*.05)*2); camera.lookAt(0,3.4,0); flash.intensity=0; animWorld(dt); renderer.render(scene,camera); }
  else if(mode==='play'&&!paused){ update(dt); animWorld(dt); renderer.render(scene,camera); }
  else if(mode==='cine'){ gt+=dt; for(let i=waiters.length-1;i>=0;i--){if(waiters[i].fn()){const w=waiters[i];waiters.splice(i,1);w.res()}} camera.position.set(P.pos.x,1.62,P.pos.z); camera.rotation.set(P.pitch,P.yaw,0); flash.intensity=0; animWorld(dt); renderer.render(scene,camera); }
  else if(mode==='trans'||mode==='dead'||mode==='note'||mode==='pad'){ gt+=mode==='trans'?dt:0; animWorld(dt); renderer.render(scene,camera); }
  else if(mode==='intro'){ gt+=dt; for(let i=waiters.length-1;i>=0;i--){if(waiters[i].fn()){const w=waiters[i];waiters.splice(i,1);w.res()}} }
  requestAnimationFrame(loop); }
setDim('real',null); sync(); $('loading').textContent=''; $('fade').style.opacity=0;
requestAnimationFrame(loop);
if(location.hash==='#debug')window.__h={P,S:()=>S,setS:o=>Object.assign(S,o),W,give,enterOther,leaveOther,setDim,sync,enemies,spawnEnemy,G,mode:()=>mode,setMode:m=>mode=m,startReal,ending,camera,items,nearItem,attack,W};
})();
