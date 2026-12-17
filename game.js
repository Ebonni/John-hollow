/* HOLLOW — game logic: player, story, combat, audio, flashbacks. */
(() => {
const G=window.G, M=G.M, PI=Math.PI, $=id=>document.getElementById(id), LINES=window.LINES;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,k)=>a+(b-a)*k, rand=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0];

/* ================= renderer / scene ================= */
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.25)); renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.NoToneMapping; renderer.outputEncoding=THREE.LinearEncoding;
$('game').appendChild(renderer.domElement);
const scene=new THREE.Scene(); scene.fog=new THREE.FogExp2('#06080c',.06);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.04,400); camera.rotation.order='YXZ'; scene.add(camera);
// post-processing: tone map, chromatic aberration, desaturation, vignette, blood edges, grain
const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
const postU={t:{value:rt.texture},time:{value:0},ca:{value:.6},grain:{value:.07},hurt:{value:0},fear:{value:0},exposure:{value:1.15},res:{value:new THREE.Vector2(1,1)},flash:{value:0},tint:{value:new THREE.Vector3(1,1,1)},desat:{value:.25}};
const postM=new THREE.ShaderMaterial({uniforms:postU,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`uniform sampler2D t;uniform float time,ca,grain,hurt,fear,exposure,flash,desat;uniform vec3 tint;uniform vec2 res;varying vec2 v;
 vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){vec2 uv=v,d=uv-.5;float r2=dot(d,d);uv+=d*r2*.06*fear;float k=(ca+fear*1.5)*(.002+r2*.035);
  vec3 c=vec3(texture2D(t,uv+d*k).r,texture2D(t,uv).g,texture2D(t,uv-d*k).b)*exposure;c=aces(c);
  float l=dot(c,vec3(.299,.587,.114));c=mix(c,vec3(l),clamp(desat+fear*.4+hurt*.4,0.,.9));c*=tint;
  float vg=smoothstep(.95,.18,length(d*vec2(1.15,1.)));c*=mix(.18,1.,vg);
  float edge=clamp((1.-vg)*1.6+h(floor(uv*vec2(40.,24.))+floor(time*2.))*.25*(1.-vg),0.,1.);c=mix(c,vec3(.22,0.,0.)+c*vec3(.4,0.,0.),clamp(hurt*edge,0.,.92));
  c=pow(c,vec3(1./2.2));c+=(h(uv*res+fract(time*7.)*100.)-.5)*grain;c+=flash;
  gl_FragColor=vec4(c,1.);}`});
const postScene=new THREE.Scene(), postCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),postM));
function sizeAll(){ renderer.setSize(innerWidth,innerHeight); const pr=renderer.getPixelRatio(); rt.setSize(innerWidth*pr,innerHeight*pr); postU.res.value.set(innerWidth,innerHeight); camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize',sizeAll); sizeAll();
function draw(){ renderer.setRenderTarget(rt); renderer.render(scene,camera); renderer.setRenderTarget(null); renderer.render(postScene,postCam); }
G.buildWorld(scene);
const hemi=new THREE.HemisphereLight('#3a4a66','#0a0806',.12); scene.add(hemi);
const moonL=new THREE.DirectionalLight('#8aa0c8',.18); moonL.position.set(-40,60,-30); scene.add(moonL);
// narrow flashlight + fake volumetric beam
const flash=new THREE.SpotLight('#ffe8c8',2.8,28,.3,.55,1.3); flash.castShadow=true; flash.shadow.mapSize.set(1024,1024); flash.shadow.camera.near=.3; flash.shadow.camera.far=28; flash.shadow.bias=-.0008;
camera.add(flash); flash.position.set(.2,-.18,.05); const ftarget=new THREE.Object3D(); ftarget.position.set(0,-.2,-6); camera.add(ftarget); flash.target=ftarget;
const beamTex=(()=>{const c=document.createElement('canvas');c.width=4;c.height=128;const g=c.getContext('2d'),gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,'#fff');gr.addColorStop(.35,'#555');gr.addColorStop(1,'#000');g.fillStyle=gr;g.fillRect(0,0,4,128);return new THREE.CanvasTexture(c)})();
const beam=new THREE.Mesh(new THREE.ConeGeometry(2.6,9,24,1,true),new THREE.MeshBasicMaterial({map:beamTex,transparent:true,opacity:.05,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
beam.geometry.translate(0,-4.5,0); beam.rotation.x=-PI/2+.03; beam.position.set(.2,-.18,.05); camera.add(beam);
const PL=[0,1,2].map(()=>{const l=new THREE.PointLight('#ffb060',0,14,2);scene.add(l);return l});
const carL=new THREE.SpotLight('#fff0d0',0,40,.5,.5,1.2); carL.position.set(.7,.8,63.9); carL.target.position.set(2.5,.5,50); scene.add(carL,carL.target);
/* ================= audio (synth, positional) ================= */
const A={c:null,loops:{},
 init(){ if(this.c){this.c.resume&&this.c.resume();return} try{ const c=new(window.AudioContext||window.webkitAudioContext)(); this.c=c; this.m=c.createGain(); this.m.gain.value=.9; this.m.connect(c.destination); this.amb=c.createGain(); this.amb.connect(this.m);
  const b=c.createBuffer(1,c.sampleRate*3,c.sampleRate),d=b.getChannelData(0); for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1; this.nb=b;
  const noiseLayer=(type,f,q,g0)=>{ const n=c.createBufferSource(); n.buffer=b; n.loop=true; const fl=c.createBiquadFilter(); fl.type=type; fl.frequency.value=f; fl.Q.value=q; const g=c.createGain(); g.gain.value=g0; n.connect(fl); fl.connect(g); g.connect(this.amb); n.start(); return {g,fl}; };
  const w=noiseLayer('bandpass',380,.6,0); this.windG=w.g; const lfo=c.createOscillator(); lfo.frequency.value=.07; const lg=c.createGain(); lg.gain.value=230; lfo.connect(lg); lg.connect(w.fl.frequency); lfo.start();
  this.rainG=noiseLayer('highpass',2200,.5,0).g; this.roofG=noiseLayer('lowpass',700,.7,0).g;
  const oscLayer=(freqs,type,cut)=>{ const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=cut; const g=c.createGain(); g.gain.value=0; f.connect(g); g.connect(this.amb); freqs.forEach(fr=>{const o=c.createOscillator();o.type=type;o.frequency.value=fr;o.connect(f);o.start()}); return {g,f}; };
  this.droneG=oscLayer([55,55.5,82.4,41.2],'sawtooth',170).g; const hl=oscLayer([36.7,37.3,73.9,110.8,146.3],'sawtooth',420); this.hellG=hl.g; const hlf=c.createOscillator(); hlf.frequency.value=.3; const hfg=c.createGain(); hfg.gain.value=220; hlf.connect(hfg); hfg.connect(hl.f.frequency); hlf.start();
  this.subG=oscLayer([31,33.2,46],'sine',200).g; this.humG=oscLayer([50,100],'sine',300).g;
 }catch(e){this.c=null} },
 set(g,v,tc=1.2){ if(this.c)g.gain.setTargetAtTime(v,this.c.currentTime,tc); },
 mix(o){ if(!this.c)return; for(const k of['windG','rainG','roofG','droneG','hellG','subG','humG'])this.set(this[k],o[k]||0); },
 silence(sec){ if(!this.c)return; const t=this.c.currentTime; this.amb.gain.cancelScheduledValues(t); this.amb.gain.setTargetAtTime(.015,t,.12); this.amb.gain.setTargetAtTime(1,t+sec,1.4); },
 listen(cam){ const l=this.c&&this.c.listener; if(!l)return; const p=cam.getWorldPosition(new THREE.Vector3()), f=new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion);
  if(l.positionX){ l.positionX.value=p.x; l.positionY.value=p.y; l.positionZ.value=p.z; l.forwardX.value=f.x; l.forwardY.value=f.y; l.forwardZ.value=f.z; l.upX.value=0; l.upY.value=1; l.upZ.value=0; } else { l.setPosition(p.x,p.y,p.z); l.setOrientation(f.x,f.y,f.z,0,1,0); } },
 pan(x,y,z,ref=2){ const c=this.c; if(!c)return null; const p=c.createPanner(); p.panningModel='HRTF'; p.distanceModel='inverse'; p.refDistance=ref; p.rolloffFactor=1.3; p.maxDistance=80; if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z}else p.setPosition(x,y,z); p.connect(this.m); return p; },
 at(x,y,z,fn,ref){ const p=this.pan(x,y,z,ref); if(p)fn(p); },
 tone(type,f0,f1,dur,vol,filt,delay=0,out){const c=this.c;if(!c)return;const t=c.currentTime+delay,o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(f1,1),t+dur);const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);let n=o;if(filt){const fl=c.createBiquadFilter();fl.type=filt[0];fl.frequency.value=filt[1];fl.Q.value=filt[2]||1;o.connect(fl);n=fl}n.connect(g);g.connect(out||this.m);o.start(t);o.stop(t+dur+.05)},
 nz(dur,vol,type,freq,q,delay=0,f1,out,att=0){const c=this.c;if(!c)return;const t=c.currentTime+delay,s=c.createBufferSource();s.buffer=this.nb;const f=c.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(freq,t);if(f1)f.frequency.exponentialRampToValueAtTime(f1,t+dur);f.Q.value=q||1;const g=c.createGain();if(att){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+att)}else g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f);f.connect(g);g.connect(out||this.m);s.start(t,Math.random()*2);s.stop(t+dur+.05)},
 step(surf){ if(surf==='wood'){this.nz(.09,.1,'bandpass',230,2);if(Math.random()<.12)this.tone('sawtooth',90,120,.5,.03,['bandpass',500,8],.05)} else if(surf==='gravel'){this.nz(.12,.1,'bandpass',1800,.8);this.nz(.08,.06,'highpass',3500,1,.03)} else if(surf==='water'){this.nz(.18,.1,'bandpass',900,1,0,2500)} else this.nz(.1,.07,'lowpass',650) },
 beat(){this.tone('sine',72,40,.18,.55);this.tone('sine',62,34,.2,.38,null,.17)},
 breath(fast){ const d=fast?.35:.7; this.nz(d,.05,'bandpass',900,1.2,0,1300,null,d*.5); this.nz(d*1.2,.045,'bandpass',700,1.2,d+.05,500,null,.05); },
 breathAt(x,y,z){ this.at(x,y,z,p=>{ this.nz(.9,.4,'bandpass',800,1.5,0,1200,p,.45); this.nz(1.1,.35,'bandpass',600,1.5,1,450,p,.08); },1); },
 sting(){[311,330,466,494,698,740].forEach(f=>this.tone('sawtooth',f,f*.96,2.4,.04,['lowpass',2600]));this.nz(1.8,.3,'bandpass',1700,.5);this.tone('sine',40,30,2,.5)},
 whisper(out){this.nz(1.6,.15,'bandpass',3200,5,0,null,out,.3)},
 creak(out){this.tone('sawtooth',80,150,1.3,.07,['bandpass',650,9],0,out)},
 door(out){ this.tone('sawtooth',110,190,1.1,.08,['bandpass',900,12],0,out); this.tone('sawtooth',160,95,.9,.06,['bandpass',1300,14],.5,out); this.nz(.08,.3,'highpass',1800,1,0,null,out); },
 gate(out){ const o=out||this.m; [0,.45,.9].forEach((d,i)=>this.tone('sawtooth',420+i*90,620+i*60,.7,.06,['bandpass',1600+i*300,18],d,o)); this.tone('sawtooth',700,380,1.4,.05,['bandpass',2400,22],.3,o); this.nz(.15,.5,'bandpass',2500,3,0,null,o); this.tone('square',180,60,.25,.25,['lowpass',800],1.7,o); this.nz(.1,.4,'highpass',2000,1,1.7,null,o); },
 slam(out){this.tone('sine',90,30,.5,.9,null,0,out);this.nz(.4,.6,'lowpass',500,1,0,null,out)},
 knock(out,n=3){for(let i=0;i<n;i++){const d=i*.32;this.tone('sine',105,50,.15,.7,null,d,out);this.nz(.1,.45,'lowpass',450,1,d,null,out)}},
 footsAbove(x,z){ this.at(x,6,z,p=>{ for(let i=0;i<6;i++){ this.tone('sine',70,40,.2,.8,null,i*.55,p); this.nz(.15,.4,'lowpass',300,1,i*.55,null,p); } this.creak(p); }); },
 pipes(x,y,z){ this.at(x,y,z,p=>{ for(let i=0;i<9;i++)this.tone('square',300+Math.random()*80,250,.06,.12,['bandpass',1400,6],i*.07+Math.random()*.03,p); this.tone('sawtooth',60,58,1.2,.06,['lowpass',200],0,p); }); },
 scrape(x,y,z){ this.at(x,y,z,p=>{ this.nz(2.4,.35,'bandpass',2600,18,0,1700,p,.4); this.tone('sawtooth',180,165,2.2,.05,['bandpass',2200,25],0,p); }); },
 scream(x,y,z){ this.at(x,y,z,p=>{ const f=rand(500,700); this.tone('sawtooth',f,f*1.6,1.6,.08,['bandpass',1500,4],0,p); this.tone('sawtooth',f*1.3,f*.6,1.8,.06,['bandpass',2200,5],.1,p); },8); },
 owl(x,y,z){ this.at(x,y,z,p=>{ [[0,.35],[.5,.25],[.8,.6]].forEach(([d,l])=>{ this.tone('sine',390,370,l,.25,null,d,p); }); },6); },
 thunder(){ this.nz(4,.6,'lowpass',140,1,0,60,null,.3); this.nz(1.5,.3,'lowpass',400,1,.1); },
 tick(out,hi){ this.nz(.03,.25,'bandpass',hi?3200:2500,8,0,null,out); },
 crackle(out){ for(let i=0;i<4;i++)this.nz(.02,.2,'highpass',2500,1,Math.random()*.4,null,out); this.nz(.4,.05,'lowpass',300,1,0,null,out); },
 ring(out){ const loop=()=>{ for(let k=0;k<2;k++){ this.tone('sine',440,440,.4,.12,null,k*.5,out); this.tone('sine',480,480,.4,.12,null,k*.5,out); this.tone('square',20,20,.4,.05,['bandpass',1200,2],k*.5,out); } }; loop(); const id=setInterval(loop,3000); return ()=>clearInterval(id); },
 staticLoop(out){ const c=this.c; if(!c)return()=>{}; const s=c.createBufferSource(); s.buffer=this.nb; s.loop=true; const f=c.createBiquadFilter(); f.type='highpass'; f.frequency.value=1200; const g=c.createGain(); g.gain.value=.35; s.connect(f); f.connect(g); g.connect(out||this.m); s.start(); return ()=>{ g.gain.setTargetAtTime(0,c.currentTime,.05); setTimeout(()=>s.stop(),400); }; },
 dial(){ this.tone('sine',425,425,2.5,.08); },
 radioOn(){ const c=this.c; if(!c||this.radioG)return; const s=c.createBufferSource(); s.buffer=this.nb; s.loop=true; const f=c.createBiquadFilter(); f.type='bandpass'; f.frequency.value=2200; f.Q.value=.7; this.radioG=c.createGain(); this.radioG.gain.value=0; s.connect(f); f.connect(this.radioG); this.radioG.connect(this.m); s.start(); },
 radio(v){ if(this.radioG)this.radioG.gain.setTargetAtTime(v*(.6+Math.random()*.8),this.c.currentTime,.05); },
 swing(){this.nz(.22,.25,'bandpass',600,2,0,2400)},
 thud(){this.tone('sine',110,40,.2,.6);this.nz(.15,.3,'lowpass',900)},
 pistol(){this.nz(.25,.9,'lowpass',2400);this.tone('square',160,40,.18,.4,['lowpass',600]);this.nz(.9,.12,'lowpass',500,1,.05)},
 shotgun(){this.nz(.5,1.1,'lowpass',1800);this.tone('sine',90,28,.45,.9);this.nz(1.2,.2,'lowpass',400,1,.06);this.nz(.08,.3,'highpass',2000,1,.45);this.nz(.08,.3,'highpass',1600,1,.6)},
 click(){this.tone('square',1800,1700,.03,.08)},
 reload(){this.nz(.06,.25,'highpass',1500);this.nz(.06,.3,'highpass',1200,1,.5)},
 screech(out){const f=rand(500,800);this.tone('sawtooth',f,f*1.8,.5,.12,['bandpass',1800,4],0,out);this.tone('sawtooth',f*1.5,f*.7,.7,.08,['bandpass',2600,6],0,out)},
 growl(out){this.tone('sawtooth',70,45,1.2,.25,['lowpass',300],0,out);this.nz(1,.15,'lowpass',250,1,0,null,out)},
 croak(out){const n=28+(Math.random()*18|0);for(let i=0;i<n;i++)this.nz(.03,.2*(1-i/n*.6),'bandpass',900+Math.random()*500,6,i*.028,null,out);this.tone('sawtooth',48,42,n*.028,.07,['bandpass',300,3],0,out)},
 moan(out){const f=rand(160,230);this.tone('sawtooth',f,f*.72,2.2,.08,['bandpass',700,5],0,out);this.tone('sawtooth',f*1.01,f*.7,2.2,.06,['bandpass',1100,6],0,out);this.nz(2,.05,'bandpass',2400,4,0,null,out)},
 tickE(){this.nz(.05,.35,'highpass',2500);this.nz(.04,.25,'highpass',3000,1,.06)},
 die(){this.tone('sawtooth',300,60,1.2,.15,['bandpass',800,2]);this.nz(1.2,.2,'lowpass',600)},
 teleport(){this.nz(2.4,.5,'bandpass',200,1,0,4000);this.tone('sawtooth',40,400,2.2,.2,['lowpass',1200])},
 pickup(){this.tone('sine',660,660,.12,.12);this.tone('sine',990,990,.25,.09,null,.08)},
 hurt(){this.nz(.25,.4,'lowpass',600)},
 musicbox(){const n=[659,784,880,784,659,587,523,587,659,523];n.forEach((f,i)=>{this.tone('triangle',f,f*.998,1.4,.08,null,i*.42);this.tone('sine',f*2,f*2,.6,.025,null,i*.42)})},
 tinnitus(){ this.tone('sine',4200,4100,6,.035); this.tone('sine',60,40,3,.4); },
 crow(out){this.tone('sawtooth',900,500,.25,.07,['bandpass',1400,3],0,out);this.tone('sawtooth',850,480,.3,.06,['bandpass',1400,3],.35,out)}
};
// enemy sounds come from the enemy's position
const ES=(e,fn)=>A.at(e.g.position.x,1.5,e.g.position.z,p=>fn(p),3);
/* ================= voice ================= */
const VO={cur:null,q:[]}; let named=false;
const subEl=$('sub'); let subTimer=0;
function showSub(who,text,dur){ subEl.innerHTML=`<b>${who}</b>`; subEl.appendChild(document.createTextNode(text)); subEl.style.opacity=1; subTimer=dur||0; }
function hideSub(){ subEl.style.opacity=0; }
function say(key){ return new Promise(res=>{ VO.q.push({key,res}); if(!VO.cur)nextVO(); }); }
function sayNow(key){ VO.q.forEach(i=>i.res()); VO.q=[]; if(VO.cur){const c=VO.cur;VO.cur=null;c.a.onended=null;c.a.pause();c.res()} return say(key); }
function nextVO(){ const it=VO.q.shift(); if(!it){VO.cur=null;return}
  const [who,text,st]=LINES[it.key]; showSub(who==='M'?(named?'Mara':'A voice'):'Elias',text);
  const breathOnly=SET.voice==='breath'&&who==='E', minEnd=performance.now()+(breathOnly?text.length*62+900:0);
  const a=new Audio(breathOnly?'vo/_'+(st||'n')+'.mp3':'vo/'+it.key+'.mp3'); a.volume=1; VO.cur={a,res:it.res}; let done=false;
  const fin=()=>{ if(done)return; const wait=minEnd-performance.now(); if(wait>0){ setTimeout(fin,wait); return; } done=true; if(VO.cur&&VO.cur.a===a){VO.cur=null; hideSub();} it.res(); setTimeout(()=>{if(!VO.cur)nextVO()},350); };
  a.onended=fin; a.onerror=()=>setTimeout(fin,text.length*60+900); const p=a.play(); if(p)p.catch(()=>setTimeout(fin,text.length*60+900)); }
function grunt(){ const a=new Audio('vo/hurt.mp3'); a.volume=.8; a.play().catch(()=>{}); }
function stopVO(){ VO.q.forEach(i=>i.res()); VO.q=[]; if(VO.cur){VO.cur.a.pause();VO.cur.res();VO.cur=null} hideSub(); }

/* ================= state ================= */
let mode='title', paused=false, dimName='real', S={}, runTok=0, gt=0;
const P={pos:new THREE.Vector3(),y:0,vy:0,vel:new THREE.Vector3(),fear:0,yaw:0,pitch:0,hp:100,stam:1,bob:0,light:true,tired:false,stepT:0,hurtT:0,shake:0,lock:false};
const W={cur:null,has:{poker:false,pistol:false,shotgun:false},ammo:{pistol:[0,0],shotgun:[0,0]},cd:0,rel:0,anim:0,kick:0};
const keys={}; let sens=1.4, noLock=false, locked=false;
const waiters=[]; function until(fn){return new Promise(res=>waiters.push({fn,res}))}
function wait(s){const end=gt+s;return until(()=>gt>=end)}
let checkpoint=null;

/* ================= dimensions ================= */
const CFG={
 apt:{grade:[[1,.96,.9],.2],bg:'#000',fog:['#04050a',.07],hemi:['#203048','#080604',.15],moon:0,mix:{rainG:.045,humG:.02,droneG:.012},pts:[['#ffb070',2,[-3.4,1.45,2.4],8],['#8aaaff',0,[-1.5,.9,-2.1],6],['#ffd8a0',1.1,[-9.5,2.3,0],7]]},
 real:{grade:[[.9,1.0,.86],.4],bg:'#060706',fog:['#151815',.075],hemi:['#2a3a58','#060504',.09],moon:.12,mix:{windG:.06,droneG:.03,subG:.02,rainG:.012},pts:[['#ffb060',1.5,[.95,2.2,8.9],13],['#ff6a20',1.3,[-10.6,.7,4],8],['#ffc890',1.1,[0,2.65,-4.5],7]]},
 o1:{grade:[[1.15,.8,.66],.3],bg:'#0c0102',fog:['#160303',.06],hemi:['#902818','#080000',.13],moon:0,mix:{hellG:.055,subG:.05,droneG:.01},pts:[['#ff2010',1.3,[0,7,-10],30],['#ff3010',.8,[-12,4,8],18],['#ff3010',.8,[12,4,8],18]]},
 o2:{grade:[[1.1,.82,.72],.3],bg:'#070205',fog:['#0f050a',.045],hemi:['#5a1838','#030005',.14],moon:.15,mix:{hellG:.045,subG:.05,windG:.03},pts:[['#ff1a10',1.3,[0,8,-18],30],['#7050ff',.8,[-15,5,5],20],['#ff1a10',.8,[15,5,5],20]]},
 o3:{grade:[[1.12,.8,.7],.35],bg:'#010101',fog:['#050404',.038],hemi:['#605050','#000000',.12],moon:0,mix:{hellG:.06,subG:.07},pts:[['#ffffff',1.1,[0,13,-6],40],['#ff2010',1.6,[-15,3,-10],26],['#ff2010',1.6,[15,3,-10],26]]},
 dawn:{grade:[[1,.96,.95],.15],bg:'#7a6a72',fog:['#8a7c84',.028],hemi:['#e0c8d0','#403030',1.0],moon:.6,mix:{windG:.03},pts:[]}
};
let cols=[];
function setDim(name,spawn){
  dimName=name; const d=G.dims[name==='dawn'?'real':name], c=CFG[name];
  Object.values(G.dims).forEach(x=>x.group.visible=false); d.group.visible=true; cols=d.col;
  scene.background=new THREE.Color(c.bg); scene.fog.color.set(c.fog[0]); scene.fog.density=c.fog[1];
  hemi.color.set(c.hemi[0]); hemi.groundColor.set(c.hemi[1]); hemi.intensity=c.hemi[2]; moonL.intensity=c.moon; moonL.color.set(name==='dawn'?'#ffd0b0':'#8aa0c8');
  PL.forEach((l,i)=>{ const p=c.pts[i]; if(p){l.color.set(p[0]);l.intensity=p[1];l.position.set(...p[2]);l.distance=p[3];l.userData.base=p[1]}else{l.intensity=0;l.userData.base=0} });
  if(c.grade){ postU.tint.value.set(...c.grade[0]); postU.desat.value=c.grade[1]; }
  carL.intensity=name==='real'?2.2:0; G.obj.porchBulb.visible=name==='real';
  if(spawn){ P.pos.set(spawn.x,0,spawn.z); P.y=spawn.y||0; P.vy=0; P.yaw=spawn.yaw||0; P.pitch=0; P.vel.set(0,0,0); }
  A.mix(c.mix); clearEnemies(); clearPickups(); shadowFig.visible=false;
}
const inHouse=()=>dimName==='real'&&P.pos.x>-15&&P.pos.x<19&&P.pos.z>-16&&P.pos.z<10&&(P.pos.z>-10||P.y<-1);
/* ================= collision ================= */
function groundY(x,z,cy){ const d=G.dims[dimName==='dawn'?'real':dimName], sf=d&&d.surf; if(!sf||!sf.length)return 0; const inH=x>-15&&x<19&&z>-10&&z<10; let best=-99; for(const s of sf){ if(x<s.x0||x>s.x1||z<s.z0||z>s.z1)continue; if(s.out&&inH)continue; let y; if(s.ramp){const R=s.ramp; const t=clamp(((R.axis==='z'?z:x)-R.a)/(R.b-R.a),0,1); y=lerp(R.ya,R.yb,t);} else y=s.y; if(y<=cy+.6&&y>best)best=y; } return best===-99?cy:best; }
function collide(pos,r,py){ if(py==null)py=P.y; for(let k=0;k<2;k++)for(const c of cols){ if(!c.on)continue; if(c.y1!=null&&(c.y1<py+.3||c.y0>py+1.7))continue; const cx=clamp(pos.x,c.x0,c.x1), cz=clamp(pos.z,c.z0,c.z1); let dx=pos.x-cx, dz=pos.z-cz; const d2=dx*dx+dz*dz;
  if(d2<r*r){ if(d2<1e-6){ const l=pos.x-c.x0,rr=c.x1-pos.x,t=pos.z-c.z0,b=c.z1-pos.z,m=Math.min(l,rr,t,b); if(m===l)pos.x=c.x0-r;else if(m===rr)pos.x=c.x1+r;else if(m===t)pos.z=c.z0-r;else pos.z=c.z1+r; } else { const d=Math.sqrt(d2); pos.x=cx+dx/d*r; pos.z=cz+dz/d*r; } } } }
function rayWall(o,d,max){ let best=max; for(const c of cols){ if(!c.on)continue; let t0=-1e9,t1=1e9;
  for(const [oo,dd,a,b] of [[o.x,d.x,c.x0,c.x1],[o.z,d.z,c.z0,c.z1]]){ if(Math.abs(dd)<1e-8){ if(oo<a||oo>b){t0=1e9;break} } else { let ta=(a-oo)/dd, tb=(b-oo)/dd; if(ta>tb)[ta,tb]=[tb,ta]; t0=Math.max(t0,ta); t1=Math.min(t1,tb); } }
  if(t0<=t1&&t0>0&&t0<best){ const y=o.y+d.y*t0; if(y>(c.y0!=null?c.y0:-50)&&y<(c.y1!=null?c.y1:50))best=t0; } } return best; }

/* ================= interactables ================= */
const items=[];
function item(dim,x,y,z,r,label,act,cond){ items.push({dim,pos:new THREE.Vector3(x,y,z),r,label,act,cond}); }
const fwd=()=>new THREE.Vector3(-Math.sin(P.yaw)*Math.cos(P.pitch),Math.sin(P.pitch),-Math.cos(P.yaw)*Math.cos(P.pitch));
function nearItem(){ const eye=new THREE.Vector3(P.pos.x,P.y+1.6,P.pos.z), f=fwd(); let best=null,bs=-1;
  for(const it of items){ if(it.dim!==dimName)continue; if(it.cond&&!it.cond())continue; const v=it.pos.clone().sub(eye), d=v.length(); if(d>it.r)continue; const dot=v.normalize().dot(f); const sc=dot-d*.05; if((dot>.55||d<1)&&sc>bs){bs=sc;best=it} } return best; }

/* ================= UI helpers ================= */
let objText='', objFade=0, ammoFade=0; function objective(t){ objText=t; const o=$('obj'); o.style.opacity=0; setTimeout(()=>{o.textContent=t;o.style.opacity=t?1:0;objFade=7},600); }
function showObjective(){ if(!objText)return; const o=$('obj'); o.textContent=objText; o.style.opacity=1; objFade=4; }
function picked(t){ const d=document.createElement('div'); d.textContent=t; $('pick').appendChild(d); setTimeout(()=>d.remove(),3100); A.pickup(); }
function fadeOut(ms=1200){ const f=$('fade'); f.style.transition=`opacity ${ms}ms`; f.style.opacity=1; return new Promise(r=>setTimeout(r,ms)); }
function fadeIn(ms=1500){ const f=$('fade'); f.style.transition=`opacity ${ms}ms`; f.style.opacity=0; return new Promise(r=>setTimeout(r,ms)); }
function whiteFlash(){ const w=$('flashw'); w.style.transition='none'; w.style.opacity=.9; requestAnimationFrame(()=>{w.style.transition='opacity 1.4s';w.style.opacity=0}); }
let flickerT=0; const flick=s=>{flickerT=Math.max(flickerT,s)};
let note=null;
function openNote(title,body,vo,onClose){ note={onClose}; $('note').classList.toggle('hand',/M\.\s*$/.test(body)||/her/.test(title)); $('ntitle').textContent=title; $('nbody').textContent=body; $('note').style.display='flex'; mode='note'; if(vo)say(vo); }
function closeNote(){ $('note').style.display='none'; const cb=note&&note.onClose; note=null; mode='play'; stopVO(); if(cb)cb(); }
let pad=null;
function openPad(code,ok){ pad={code,ok,e:''}; mode='pad'; $('pad').style.display='flex'; $('pscr').textContent='____'; $('pscr').style.color='#8cff7a'; if(document.exitPointerLock)document.exitPointerLock(); }
function padKey(k){ if(!pad)return; A.click(); if(k==='⌫')pad.e=pad.e.slice(0,-1); else if(k==='OK'){ if(pad.e===pad.code){ const f=pad.ok; closePad(); f(); } else { pad.e=''; $('pscr').style.color='#e04030'; $('pscr').textContent='WRONG'; A.tone('square',110,104,.5,.12,['lowpass',900]); sayNow('wrong'); setTimeout(()=>{if(pad){$('pscr').style.color='#8cff7a';$('pscr').textContent='____'}},900); return; } } else if(pad.e.length<4)pad.e+=k; $('pscr').textContent=(pad.e+'____').slice(0,4); }
function closePad(){ pad=null; $('pad').style.display='none'; mode='play'; lockPointer(); }
$('pkeys').innerHTML=['1','2','3','4','5','6','7','8','9','⌫','0','OK'].map(k=>`<button data-k="${k}">${k}</button>`).join('');
$('pkeys').addEventListener('click',e=>{const k=e.target.dataset&&e.target.dataset.k;if(k)padKey(k)});
$('note').addEventListener('click',()=>{if(mode==='note'){closeNote();lockPointer()}});

/* ================= ghosts & cat ================= */
const ghost=G.makeGhost(); scene.add(ghost.group); ghost.group.visible=false; let ghostTarget=0;
function showGhost(x,z,ry,pose,op=.32,y=0){ ghost.group.position.set(x,y,z); ghost.group.rotation.y=ry; ghost.group.visible=true; ghost.pose=pose; ghostTarget=op; ghost.group.scale.set(1,pose==='sit'?.78:1,1); }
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
function updHud(){ const w=W.cur; $('wname').textContent=w?DEF_W[w].name:''; $('ammo').textContent=w&&w!=='poker'?`${W.ammo[w][0]} / ${W.ammo[w][1]}`+(W.rel>0?'  reloading':''):''; $('wkeys').textContent=['poker','pistol','shotgun'].map((k,i)=>W.has[k]?`${i+1} ${k}`:'').filter(Boolean).join(' · '); ammoFade=2.5; }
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
function spawnPickup(kind,x,z,y=0){ const col={ammo:'#c8a040',shells:'#c84030',med:'#e8e8e0'}[kind]; const m=new THREE.Mesh(G.boxGeo(.28,.18,.2),new THREE.MeshStandardMaterial({color:col,emissive:new THREE.Color(col),emissiveIntensity:.35})); m.position.set(x,y+.25,z); m.userData.y=y; scene.add(m); const pk={kind,m}; pickups.push(pk); return pk; }
function clearPickups(){ pickups.forEach(p=>scene.remove(p.m)); pickups.length=0; }
function updPickups(dt){ for(let i=pickups.length-1;i>=0;i--){ const p=pickups[i]; p.m.rotation.y+=dt*1.5; p.m.position.y=(p.m.userData.y||0)+.25+Math.sin(gt*3+i)*.05; if(Math.hypot(p.m.position.x-P.pos.x,p.m.position.z-P.pos.z)<1.1&&Math.abs((p.m.userData.y||0)-P.y)<1.2){
  if(p.kind==='ammo'){ if(!W.has.pistol)continue; W.ammo.pistol[1]+=8; picked('Pistol rounds'); } else if(p.kind==='shells'){ if(!W.has.shotgun)continue; W.ammo.shotgun[1]+=4; picked('Shotgun shells'); } else { if(P.hp>=100)continue; P.hp=Math.min(100,P.hp+35); picked('Bandages'); }
  if(p.idx!=null){S.taken=S.taken||{};S.taken[p.idx]=1} scene.remove(p.m); pickups.splice(i,1); updHud(); } } }

/* ================= enemies ================= */
const EDEF={
 hollow:{hp:75,spd:2.0,dmg:12,reach:1.6,cd:1.3,r:.4,hit:[[1.2,.4,1],[1.72,.2,2]],wind:.45},
 crawler:{hp:45,spd:4.2,dmg:9,reach:1.5,cd:.9,r:.5,hit:[[.6,.5,1],[.45,.2,2]],wind:.3},
 brute:{hp:340,spd:1.8,dmg:28,reach:2.4,cd:1.8,r:.9,hit:[[1.6,.95,1],[1.85,.25,1.8]],wind:.7},
 mourner:{hp:1200,spd:2.5,dmg:22,reach:2.5,cd:1.5,r:.8,hit:[[1.9,.9,1],[3.45,.34,2]],wind:.55}
};
const enemies=[]; let boss=null;
/* ---- creature construction: wet pale skin, eyeless faces, wrong anatomy ---- */
const NZ=(x,y,z)=>Math.sin(x*7.1+y*3.3)*Math.sin(y*5.7+z*2.1+1.3)*Math.sin(z*6.3+x*4.9+.7);
function lumpy(geo,amt,f=1){ geo.computeVertexNormals(); const p=geo.attributes.position,n=geo.attributes.normal; for(let i=0;i<p.count;i++){ const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=NZ(x*f*4,y*f*4,z*f*4)*amt+NZ(x*f*11,y*f*11,z*f*11)*amt*.4; p.setXYZ(i,x+n.getX(i)*k,y+n.getY(i)*k,z+n.getZ(i)*k); } geo.computeVertexNormals(); return geo; }
function skinCanvas(base,seed){ const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d'), r=G.rng(seed); g.fillStyle=base; g.fillRect(0,0,256,256);
  for(let i=0;i<46;i++){ const x=r()*256,y=r()*256,rad=8+r()*50,col=['80,55,85','100,110,70','120,50,45','60,40,40'][i%4],gr=g.createRadialGradient(x,y,0,x,y,rad); gr.addColorStop(0,`rgba(${col},${.25+r()*.3})`); gr.addColorStop(1,`rgba(${col},0)`); g.fillStyle=gr; g.fillRect(x-rad,y-rad,rad*2,rad*2); }
  for(let i=0;i<34;i++){ let x=r()*256,y=r()*256; g.strokeStyle=`rgba(40,40,80,${.25+r()*.35})`; g.lineWidth=.6+r(); g.beginPath(); g.moveTo(x,y); for(let k=0;k<14;k++){ x+=(r()-.5)*16; y+=(r()-.5)*16; g.lineTo(x,y); } g.stroke(); }
  for(let i=0;i<2500;i++){ g.fillStyle=`rgba(30,20,15,${r()*.25})`; g.fillRect(r()*256,r()*256,1,1); }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.encoding=THREE.sRGBEncoding; return t; }
const SKIN={pale:skinCanvas('#c4c0b8',3),sick:skinCanvas('#b0ab98',9),dead:skinCanvas('#8f8a86',15)};
const skinMat=k=>new THREE.MeshStandardMaterial({map:SKIN[k],bumpMap:SKIN[k],bumpScale:.025,roughness:.24,metalness:.05,color:'#ffffff'});
const MM={mouth:new THREE.MeshStandardMaterial({color:'#0a0101',roughness:.2}),gore:new THREE.MeshStandardMaterial({color:'#3a0404',roughness:.15,metalness:.2}),hair:new THREE.MeshStandardMaterial({color:'#050505',roughness:.5,side:THREE.DoubleSide}),milk:new THREE.MeshBasicMaterial({color:'#d9d8c8'}),burlap:new THREE.MeshStandardMaterial({color:'#5e5038',roughness:1,bumpMap:G.tex('grass'),bumpScale:.03}),blade:new THREE.MeshStandardMaterial({color:'#3a2a26',metalness:.8,roughness:.35})};
const UC=new THREE.CylinderGeometry(1,1,1,7,1); UC.translate(0,.5,0);
function seg(m,a,b,r0){ const v=b.clone().sub(a), L=v.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()); m.scale.set(r0,L,r0); }
function mkEnemy(type){ if(G.models&&G.models[MFILE[type]]&&THREE.SkeletonUtils)return mkGLB(type); const g=new THREE.Group(), mat=skinMat(type==='brute'?'sick':type==='mourner'?'dead':'pale'), P2={};
  const part=(geo,x,y,z,par=g,m=mat)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;par.add(o);return o};
  const piv=(x,y,z,par=g)=>{const p=new THREE.Group();p.position.set(x,y,z);par.add(p);return p};
  const fingers=(par,n,len,spread)=>{ for(let i=0;i<n;i++){ const f=part(new THREE.CylinderGeometry(.007,.004,len,5),0,0,0,par); f.geometry.translate(0,-len/2,0); f.rotation.set(.25,0,(i-(n-1)/2)*spread); const c=part(new THREE.ConeGeometry(.007,.04,4),0,-len,0,f,MM.mouth); c.rotation.x=PI; } };
  const face=(par,y,z,s,open)=>{ [-1,1].forEach(k=>{ const so=part(new THREE.SphereGeometry(.03*s,8,6),k*.045*s,y+.05*s,z,par,MM.mouth); so.scale.z=.35; const tr=part(new THREE.BoxGeometry(.008*s,.13*s,.006),k*.045*s,y-.02*s,z+.004,par,MM.gore); }); const mo=part(new THREE.SphereGeometry(.05*s,10,8),0,y-.1*s,z,par,MM.mouth); mo.scale.set(.6,open?2.6:1.4,.35); for(let i=0;i<10;i++){ const a=i/10*PI*2, tt=part(new THREE.ConeGeometry(.006*s,.03*s,4),Math.cos(a)*.028*s,y-.1*s+Math.sin(a)*.1*s*(open?1.2:.6),z+.01,par,M.bone); tt.rotation.z=a+PI/2; } };
  if(type==='hollow'){ // gaunt, too-tall, digitigrade, head bent 90°, eyeless, torn vertical mouth
    const hip=piv(0,1.22,0); P2.hip=hip; part(lumpy(new THREE.SphereGeometry(.13,10,8),.015),0,0,0,hip).scale.set(1.1,.7,.8);
    [-1,1].forEach(s=>{ const th=piv(s*.12,0,0,hip); part(lumpy(new THREE.CylinderGeometry(.07,.045,.62,8,5),.012),0,-.31,0,th); const kn=piv(0,-.62,0,th); part(lumpy(new THREE.CylinderGeometry(.045,.028,.68,7,5),.01),0,-.34,0,kn); part(new THREE.BoxGeometry(.06,.025,.24),0,-.68,.07,kn); P2[s<0?'thL':'thR']=th; P2[s<0?'knL':'knR']=kn; });
    const torso=piv(0,.05,0,hip); P2.body=torso;
    const tg=new THREE.LatheGeometry([[.09,0],[.14,.08],[.11,.22],[.18,.33],[.25,.46],[.27,.6],[.25,.7],[.1,.8]].map(([r,y])=>new THREE.Vector2(r,y)),18,0); lumpy(tg,.02,1.5); part(tg,0,0,0,torso).scale.set(1,1,.62); [-1,1].forEach(k=>part(lumpy(new THREE.SphereGeometry(.09,10,8),.01),k*.24,.7,0,torso).scale.set(1,.8,.9));
    for(let i=0;i<5;i++){ const rb=part(new THREE.TorusGeometry(.2-Math.abs(i-2)*.02,.011,4,14,PI*.9),0,.36+i*.07,.01,torso); rb.rotation.set(PI/2,0,PI*.05); rb.scale.set(1,.68,1); }
    for(let i=0;i<9;i++)part(new THREE.SphereGeometry(.022,6,5),0,.1+i*.075,-.13,torso);
    const neck=piv(0,.76,.03,torso); P2.neck=neck; part(lumpy(new THREE.CylinderGeometry(.03,.042,.32,7,4),.006),0,.16,0,neck);
    const head=piv(0,.32,0,neck); P2.head=head; const hm=part(lumpy(new THREE.SphereGeometry(.14,16,12),.012,2),0,.1,0,head); hm.scale.set(.85,1.4,.95); face(head,.06,.126,1.15,true);
    for(let i=0;i<46;i++){ const a=rand(-PI,PI), front=Math.abs(a)<.9, gap=front&&Math.abs(a)<.25; if(gap)continue; const L2=rand(.5,.85); const h=part(new THREE.BoxGeometry(.012,L2,.004),Math.sin(a)*.12,.26,Math.cos(a)*.12,head,MM.hair); h.geometry.translate(0,-L2/2,0); h.rotation.set(Math.cos(a)*.12,a,-Math.sin(a)*.1); }
    [-1,1].forEach(s=>{ const sh=piv(s*.2,.66,0,torso); part(lumpy(new THREE.CylinderGeometry(.04,.03,.74,7,4),.008),0,-.37,0,sh); const el=piv(0,-.74,0,sh); part(lumpy(new THREE.CylinderGeometry(.03,.02,.86,7,4),.006),0,-.43,0,el); const hd=piv(0,-.86,0,el); part(new THREE.BoxGeometry(.06,.08,.025),0,-.03,0,hd); const fh=piv(0,-.06,0,hd); fingers(fh,4,.3,.18); P2[s<0?'shL':'shR']=sh; P2[s<0?'elL':'elR']=el; });
  } else if(type==='crawler'){ // backbent spider-walk: belly up, head hanging upside down, hair to the floor
    const root=piv(0,0,0); P2.body=root;
    const tp=piv(0,.84,-.36,root); tp.rotation.x=PI/2-.12; const tg=new THREE.LatheGeometry([[.09,0],[.14,.08],[.17,.25],[.23,.42],[.25,.55],[.2,.66],[.09,.74]].map(([r,y])=>new THREE.Vector2(r,y)),18); lumpy(tg,.018,1.5); const tm=part(tg,0,0,0,tp); tm.scale.set(.8,1,.5); tm.rotation.y=PI; [-1,1].forEach(k=>{const br=part(new THREE.SphereGeometry(.07,8,6),k*.1,.52,-.13,tp);br.scale.set(1,.8,.6)});
    for(let i=0;i<4;i++){ const rb=part(new THREE.TorusGeometry(.16,.01,4,12,PI*.9),0,.34+i*.07,0,tp); rb.rotation.set(PI/2,0,PI+PI*.05); rb.scale.set(1,.62,1); }
    const nk=piv(0,.82,.36,root); P2.neck=nk; part(new THREE.CylinderGeometry(.032,.036,.24,7),0,-.12,0,nk);
    const hd=piv(0,-.3,.02,nk); P2.head=hd; hd.rotation.z=PI; const hm=part(lumpy(new THREE.SphereGeometry(.13,16,12),.01,2),0,.02,0,hd); hm.scale.set(.85,1.3,.95);
    const mo=part(new THREE.SphereGeometry(.05,10,8),0,-.07,.095,hd,MM.mouth); mo.scale.set(.85,1.9,.4); for(let i=0;i<10;i++){const a=i/10*PI*2,t=part(new THREE.ConeGeometry(.005,.03,4),Math.cos(a)*.04,-.07+Math.sin(a)*.085,.1,hd,M.bone);t.rotation.z=a+PI/2}
    [-.042,.042].forEach(x=>{ part(new THREE.SphereGeometry(.022,8,6),x,.06,.098,hd,MM.milk); });
    P2.hair=[]; for(let i=0;i<70;i++){ const a=Math.random()*PI*2, rr=.05+Math.random()*.08; const L2=.4+Math.random()*.25; const h=part(new THREE.BoxGeometry(.012,L2,.004),0,0,0,root,MM.hair); h.geometry.translate(0,-L2/2,0); h.position.set(Math.cos(a)*rr,.38,.38+Math.sin(a)*rr); h.rotation.y=a; P2.hair.push(h); }
    P2.limbs=[]; const L=(sx,sy,sz,fx,fz,ph,arm)=>{ const a=part(UC,0,0,0,root), b=part(UC,0,0,0,root); P2.limbs.push({a,b,s:new THREE.Vector3(sx,sy,sz),fx,fz,ph,arm}); };
    L(-.2,.8,.32,-.34,.78,0,1); L(.2,.8,.32,.34,.78,.5,1); L(-.14,.84,-.38,-.3,-.88,.5,0); L(.14,.84,-.38,.3,-.88,0,0);
  } else if(type==='brute'){ // bloated stitched mass, sack head, faces under the skin, cleaver
    [-1,1].forEach(s=>{ const l=piv(s*.34,.85,0); part(lumpy(new THREE.CylinderGeometry(.2,.16,.85,9,5),.03),0,-.42,0,l); P2[s<0?'thL':'thR']=l; });
    const body=piv(0,.85,0); P2.body=body; const bg=lumpy(new THREE.SphereGeometry(.75,22,18),.09,.8); part(bg,0,.7,0,body).scale.set(1.25,1.15,1);
    for(let i=0;i<4;i++){ const sl=piv(rand(-.4,.4),.4+i*.3,.68,body); sl.rotation.z=rand(-.6,.6); for(let k=0;k<7;k++){ const st=part(new THREE.BoxGeometry(.012,.07,.012),(k-3)*.05,0,0,sl,MM.mouth); st.rotation.z=.8; } part(new THREE.BoxGeometry(.38,.008,.01),0,0,0,sl,MM.gore); }
    [[-.38,.95,.62],[.25,.55,.7],[.05,1.25,.62]].forEach(([x,y,z])=>{ const f=piv(x,y,z,body); part(new THREE.SphereGeometry(.12,10,8),0,0,0,f).scale.set(.9,1.1,.45); face(f,.02,.05,.8,true); });
    const head=piv(0,1.55,.22,body); P2.head=head; const hs=part(lumpy(new THREE.SphereGeometry(.27,14,12),.03),0,.1,0,head,MM.burlap); hs.scale.set(1,1.2,1); const cord=part(new THREE.TorusGeometry(.17,.022,5,14),0,-.12,0,head,MM.burlap); cord.rotation.x=PI/2;
    [-.09,.09].forEach(x=>{ [.7,-.7].forEach(a=>{ const st=part(new THREE.BoxGeometry(.012,.11,.012),x,.17,.26,head,MM.gore); st.rotation.z=a; }); }); const sm=part(new THREE.BoxGeometry(.2,.012,.012),0,-.02,.27,head,MM.gore); for(let k=0;k<6;k++)part(new THREE.BoxGeometry(.008,.05,.012),-.08+k*.032,-.02,.27,head,MM.mouth);
    const ar=piv(.95,1.3,0,body); P2.shR=ar; part(lumpy(new THREE.CylinderGeometry(.2,.16,.75,9,5),.03),0,-.37,0,ar); const fa=piv(0,-.75,0,ar); P2.elR=fa; part(lumpy(new THREE.CylinderGeometry(.16,.13,.7,9,5),.025),0,-.35,0,fa); const cl=part(new THREE.BoxGeometry(.04,.62,.36),0,-.95,.12,fa,MM.blade); part(new THREE.BoxGeometry(.045,.25,.2),0,-.85,.2,fa,MM.gore);
    const al=piv(-.85,1.25,.2,body); P2.shL=al; part(new THREE.CylinderGeometry(.04,.03,.9,6),0,-.45,0,al); const hl=piv(0,-.9,0,al); fingers(hl,5,.25,.22);
    for(let i=0;i<4;i++){ const hk=piv(-.45+i*.3,1.35,-.7,body); for(let k=0;k<9;k++){ const ln=part(new THREE.TorusGeometry(.035,.009,4,8),0,.08+k*.09,0,hk,M.iron); ln.rotation.y=k%2?PI/2:0; } const hook=part(new THREE.TorusGeometry(.06,.012,4,10,PI*1.3),0,0,.02,hk,M.iron); }
  } else if(type==='mourner'){ // towering veiled thing, cracked mask, many arms reaching from under the cloak
    const body=piv(0,0,0); P2.body=body; const cm=new THREE.MeshStandardMaterial({color:'#070606',roughness:.9,side:THREE.DoubleSide});
    const cl=part(new THREE.ConeGeometry(1,3.2,16,6,true),0,1.6,0,body,cm); lumpy(cl.geometry,.06,.7); for(let i=0;i<14;i++){ const tt=part(new THREE.BoxGeometry(.16,.7+Math.random()*.6,.01),Math.cos(i*.45)*.88,.25,Math.sin(i*.45)*.88,body,cm); tt.rotation.y=-i*.45; }
    part(new THREE.SphereGeometry(.45,12,8),0,3.1,0,body,cm).scale.set(1.3,.55,1);
    const neck=piv(0,3.2,.05,body); P2.neck=neck; part(new THREE.CylinderGeometry(.06,.08,.5,8),0,.25,0,neck);
    const head=piv(0,.55,0,neck); P2.head=head; const mk=part(lumpy(new THREE.SphereGeometry(.3,18,14),.008,2),0,0,0,head,M.bone); mk.scale.set(.82,1.25,.72);
    [-.1,.1].forEach(x=>{ const h=part(new THREE.SphereGeometry(.055,10,8),x,.08,.2,head,MM.mouth); h.scale.z=.4; part(new THREE.BoxGeometry(.012,.22,.006),x,-.07,.215,head,MM.gore); });
    const mo=part(new THREE.SphereGeometry(.05,10,8),0,-.16,.2,head,MM.mouth); mo.scale.set(1.3,.5,.3); const cr=part(new THREE.BoxGeometry(.006,.38,.006),.04,.02,.225,head,MM.mouth); cr.rotation.z=.25;
    const veil=part(new THREE.ConeGeometry(.42,1.4,12,1,true),0,-.25,-.06,head,MM.hair); veil.position.y=-.05; veil.scale.z=.8;
    P2.arms=[]; for(let i=0;i<7;i++){ const a=i/7*PI*1.2-PI*.6, sh=piv(Math.sin(a)*.55,1.6+Math.random()*.9,Math.cos(a)*.45,body); part(new THREE.CylinderGeometry(.03,.02,1.3,6),0,-.65,0,sh); const hd=piv(0,-1.3,0,sh); fingers(hd,4,.32,.2); sh.rotation.set(-.9,a*.3,0); P2.arms.push(sh); }
    [-1,1].forEach(s=>{ const sh=piv(s*.6,3.0,0,body); part(new THREE.CylinderGeometry(.045,.03,2.2,7),0,-1.1,0,sh); const hd=piv(0,-2.2,0,sh); fingers(hd,4,.5,.16); P2[s<0?'shL':'shR']=sh; });
  }
  return {g,mat,P:P2}; }

/* ---- Blender models: skinned clones + procedural bone animation ---- */
const _q=new THREE.Quaternion(), _e=new THREE.Euler();
function mkGLB(type){ const g=new THREE.Group(), m=THREE.SkeletonUtils.clone(G.models[MFILE[type]]); g.add(m); const bones={}, mats=[];
  m.traverse(o=>{ if(o.isBone){ bones[o.name]=o; o.userData.rest=o.quaternion.clone(); } if(o.isMesh){ o.frustumCulled=false; o.castShadow=true; o.material=o.material.clone(); if(!o.material.emissive)o.material.emissive=new THREE.Color(0); mats.push(o.material); } });
  return {g,mat:{emissive:{setRGB:(r,gg,b)=>mats.forEach(x=>x.emissive.setRGB(r,gg,b))}},P:{bones}}; }
function setB(B,n,x,y,z){ const b=B[n]; if(!b)return; b.quaternion.copy(b.userData.rest).multiply(_q.setFromEuler(_e.set(x,y,z))); }
function animGLB(e,T,atk){ const B=e.P.bones, jit=()=>Math.random()<.08?rand(-.6,.6):0;
  if(e.type==='hollow'){ const w=T*1.0*PI*2, s=Math.sin(w), cv=Math.random()<.12?rand(-.5,.5):0; setB(B,'thighL',s*.4,0,0); setB(B,'thighR',-s*.4,0,0); setB(B,'shinL',-Math.max(0,Math.cos(w))*.5,0,0); setB(B,'shinR',-Math.max(0,-Math.cos(w))*.5,0,0); setB(B,'spine',cv*.4,0,s*.08+cv); setB(B,'chest',.1+atk*.7+cv*.5,0,cv); setB(B,'head',jit()*.5,jit(),.4+Math.sin(T*.7)*.3+jit()); setB(B,'upperarmL',cv*.3,0,0); setB(B,'upperarmR',-cv*.3,0,0); return; }
  if(e.type==='hollow_old'){ const w=T*1.1*PI*2, s=Math.sin(w); setB(B,'thighL',s*.45,0,0); setB(B,'thighR',-s*.45,0,0); setB(B,'shinL',-Math.max(0,Math.cos(w))*.6,0,0); setB(B,'shinR',-Math.max(0,-Math.cos(w))*.6,0,0);
    setB(B,'chest',.15+atk*.3,0,Math.sin(w)*.06); setB(B,'neck',0,0,jit()*.4); setB(B,'head',jit()*.3,jit(),.55+Math.sin(T*.7)*.2+jit());
    setB(B,'upperarmL',-s*.25-atk*2.2,0,0); setB(B,'upperarmR',s*.25-atk*2.2,0,0); setB(B,'forearmL',-atk*.5,0,0); setB(B,'forearmR',-atk*.5,0,0); }
  else if(e.type==='crawler'){ const w=T*2.2*PI*2; [['upperarmL',0],['thighR',0],['upperarmR',PI],['thighL',PI]].forEach(([n,ph])=>setB(B,n,Math.sin(w+ph)*.45,0,0));
    ['shinL','shinR','forearmL','forearmR','fore2L','fore2R'].forEach((n,i)=>setB(B,n,Math.max(0,Math.sin(w+i*1.7))*.4,0,0)); setB(B,'head',jit()*.5,Math.sin(T*.9)*.5+jit(),0); setB(B,'neck',atk*.6,0,0); }
  else if(e.type==='brute'){ const w=T*.7*PI*2, s=Math.sin(w); setB(B,'thighL',s*.32,0,0); setB(B,'thighR',-s*.32,0,0); setB(B,'shinL',-Math.max(0,Math.cos(w))*.4,0,0); setB(B,'shinR',-Math.max(0,-Math.cos(w))*.4,0,0);
    setB(B,'chest',atk*.25,0,s*.08); setB(B,'head',jit()*.3,0,.35+jit()*.4); setB(B,'upperarmR',-.2-atk*2.6+s*.1,0,0); setB(B,'forearmR',-.4+atk*.9,0,0); setB(B,'upperarmL',Math.sin(T*3)*.2,0,0); }
  else if(e.type==='mourner'){ e.g.position.y=(e.y0||0)+.18+Math.sin(T*1.5)*.12; setB(B,'head',jit()*.4,Math.sin(T*.23)*.9,Math.sin(T*.6)*.5+jit()*.5); setB(B,'neck',-atk*.5,0,0);
    setB(B,'upperarmL',-.3-atk*1.8+Math.sin(T)*.2,0,0); setB(B,'upperarmR',-.3-atk*1.8-Math.sin(T)*.2,0,0); setB(B,'chest',atk*.3,0,Math.sin(T*.8)*.05); } }
function spawnEnemy(type,x,z,y0,home){ const def=EDEF[type], m=mkEnemy(type), e={y0:y0||0,home:home||null,type,def,g:m.g,mat:m.mat,P:m.P,hp:def.hp*(diff),max:def.hp*diff,state:'rise',rise:0,cd:.5,at:0,dead:false,t:Math.random()*10,kb:new THREE.Vector3(),stun:0,flash:0,sc:1,tp:8,sm:10};
  e.g.position.set(x,(y0||0)-2.5,z); scene.add(e.g); enemies.push(e); burst(new THREE.Vector3(x,.1,z),'ash',12); if(type==='mourner'){boss=e;$('boss').style.display='block';} if(Math.random()<.5)ES(e,p=>A.screech(p)); return e; }
let diff=1;
function clearEnemies(){ enemies.forEach(e=>scene.remove(e.g)); enemies.length=0; boss=null; $('boss').style.display='none'; }
const alive=()=>enemies.filter(e=>!e.dead).length;
function damage(e,d,pos){ if(e.dead)return; e.hp-=d; e.flash=1; e.stun=e.type==='brute'||e.type==='mourner'?.05:.18; burst(pos,'blood',e.type==='crawler'?6:9); if(Math.random()<.4)ES(e,p=>A.screech(p));
  if(e.hp<=0){ e.dead=true; e.state='dead'; e.dt=0; A.die(); burst(pos,'blood',18); const r=Math.random(), x=e.g.position.x, z=e.g.position.z, py=e.g.position.y; if(e.tag){S.killed=S.killed||{};S.killed[e.tag]=1}
    if(e.type==='brute'){spawnPickup('med',x,z,py);spawnPickup(W.has.shotgun?'shells':'ammo',x+.5,z,py)} else if(r<.3&&W.has.pistol)spawnPickup('ammo',x,z,py); else if(r<.42&&W.has.shotgun)spawnPickup('shells',x,z,py); else if(r<.5)spawnPickup('med',x,z,py);
    if(e===boss){$('boss').style.display='none'} } if(boss)$('boss').querySelector('i').style.width=Math.max(0,boss.hp/boss.max*100)+'%'; }
function updEnemies(dt){ for(let i=enemies.length-1;i>=0;i--){ const e=enemies[i], g=e.g, d=e.def; e.t+=dt; e.cd-=dt; e.flash=Math.max(0,e.flash-dt*5); e.mat.emissive.setRGB(e.flash*.6,0,0);
  if(e.state==='dead'){ e.dt+=dt; g.rotation.x=lerp(g.rotation.x,-1.4,dt*4); if(e.dt>1.2)g.position.y-=dt*.8; if(e.dt>3){scene.remove(g);enemies.splice(i,1)} continue; }
  const dx=P.pos.x-g.position.x, dz=P.pos.z-g.position.z, dist=Math.hypot(dx,dz); const face=Math.atan2(dx,dz);
  if(e.state==='rise'){ e.rise+=dt/1.3; g.position.y=lerp((e.y0||0)-2.5,e.y0||0,Math.min(1,e.rise)); g.rotation.y=face; if(e.rise>=1){e.state='chase';g.position.y=e.y0||0} continue; }
  let tdx=dx,tdz=dz,tdist=dist; if(e.home){ const sameF=Math.abs(P.y-g.position.y)<1.6, seen=sameF&&dist<13&&rayWall(new THREE.Vector3(g.position.x,g.position.y+1.5,g.position.z),new THREE.Vector3(dx/dist,0,dz/dist),dist)>=dist-.3; if(seen)e.aggro=4; e.aggro=(e.aggro||0)-dt; if(e.aggro<=0||!sameF){ tdx=e.home.x+Math.sin(e.t*.3)*2-g.position.x; tdz=e.home.z+Math.cos(e.t*.27)*2-g.position.z; tdist=Math.hypot(tdx,tdz)||1; } }
  let dy=face-g.rotation.y; while(dy>PI)dy-=PI*2; while(dy<-PI)dy+=PI*2; g.rotation.y+=dy*Math.min(1,dt*8);
  if(e.kb.lengthSq()>.01){ g.position.addScaledVector(e.kb,dt); e.kb.multiplyScalar(Math.pow(.02,dt)); }
  e.stun-=dt;
  if(e.type==='mourner')bossAI(e,dt,dist);
  if(e.state==='chase'&&e.stun<=0){ const homing=e.home&&(e.aggro||0)<=0; if(tdist>(homing?.6:d.reach*.8)){ const sp=d.spd*(e.type==='mourner'&&e.hp<e.max*.5?1.35:1)*(homing?.45:1); let mx=tdx/tdist, mz=tdz/tdist; if(e.type==='crawler'){const s=Math.sin(e.t*3)*.6;const tx=mx;mx=mx-mz*s;mz=mz+tx*s;const l=Math.hypot(mx,mz);mx/=l;mz/=l} g.position.x+=mx*sp*dt; g.position.z+=mz*sp*dt; }
    if(dist<d.reach&&Math.abs(P.y-g.position.y)<1.4&&e.cd<=0&&P.hp>0){e.state='attack';e.at=0;e.hd=false;if(e.type!=='crawler')ES(e,p=>A.growl(p))} }
  else if(e.state==='attack'){ e.at+=dt; if(e.at>d.wind&&!e.hd){ e.hd=true; if(dist<d.reach+.45)hurt(d.dmg); } if(e.at>d.wind+.45){e.state='chase';e.cd=d.cd} }
  for(const o of enemies){ if(o===e||o.dead)continue; const ox=g.position.x-o.g.position.x, oz=g.position.z-o.g.position.z, od=Math.hypot(ox,oz), mn=d.r+o.def.r; if(od<mn&&od>.001){ g.position.x+=ox/od*(mn-od)*.5; g.position.z+=oz/od*(mn-od)*.5; } }
  collide(g.position,d.r*.8,g.position.y); if(e.y0!=null&&e.state!=='dead')g.position.y=groundY(g.position.x,g.position.z,g.position.y);
  // animation: poses update in stop-motion steps (uncanny), position stays smooth
  const atk=e.state==='attack'?Math.sin(Math.min(1,e.at/(d.wind+.2))*PI):0;
  e.snd=(e.snd==null?rand(1,4):e.snd)-dt; if(e.snd<=0&&dist<20){ e.snd=rand(3,7); ES(e,p=>{ if(e.type==='hollow')A.moan(p); else if(e.type==='brute')A.growl(p); else A.croak(p); }); }
  if(e.type==='hollow'&&e.state==='chase'){ e.bt=(e.bt==null?rand(2,4):e.bt)-dt; if(e.bt<=0&&dist>3.2){ e.bt=rand(2.5,5); g.position.x+=dx/dist*1.4; g.position.z+=dz/dist*1.4; A.tickE(); } }
  const fps=e.type==='mourner'?12:e.type==='brute'?10:8; if(e.t-(e.lp||0)<1/fps&&!atk)continue; e.lp=e.t;
  if(e.P.bones){ animGLB(e,e.t,atk); continue; }
  const T=e.t, Pp=e.P, wk=T*(e.type==='crawler'?2.2:e.type==='brute'?.7:1.1)*PI*2, jit=()=>Math.random()<.08?rand(-.6,.6):0;
  if(e.type==='hollow'){ Pp.body.rotation.x=.55+Math.sin(wk*2)*.04+atk*.35; Pp.body.rotation.z=Math.sin(wk)*.06;
    Pp.thL.rotation.x=-.35+Math.sin(wk)*.45; Pp.thR.rotation.x=-.35-Math.sin(wk)*.45; Pp.knL.rotation.x=.75+Math.max(0,Math.cos(wk))*.5; Pp.knR.rotation.x=.75+Math.max(0,-Math.cos(wk))*.5;
    Pp.neck.rotation.x=-.5+atk*.4; Pp.head.rotation.z=.38+Math.sin(T*.7)*.18+jit(); Pp.head.rotation.y=jit();
    Pp.shL.rotation.x=-.55+Math.sin(wk+PI)*.25-atk*2.1; Pp.shR.rotation.x=-.55+Math.sin(wk)*.25-atk*2.1; Pp.shL.rotation.z=-.12; Pp.shR.rotation.z=.12; Pp.elL.rotation.x=-.3-atk*.6; Pp.elR.rotation.x=-.3-atk*.6; }
  else if(e.type==='crawler'){ const sh=e.state==='attack'?atk*.35:0; Pp.body.position.z=sh; Pp.head.rotation.y=Math.sin(T*.9)*.5+jit(); Pp.head.rotation.x=jit()*.5;
    Pp.limbs.forEach(l=>{ const c=((T*2.4+l.ph)%1+1)%1, fwdZ=lerp(-.16,.16,c<.5?c*2:2-c*2), lift=c<.5?Math.sin(c*2*PI)*.14:0, foot=new THREE.Vector3(l.fx,lift,l.fz+fwdZ+(l.arm?sh*1.4:0)), s=l.s.clone(); if(l.arm)s.z+=sh;
      const mid=s.clone().add(foot).multiplyScalar(.5); mid.x+=Math.sign(l.fx)*.18; mid.y+=l.arm?.12:.32; seg(l.a,s,mid,l.arm?.042:.055); seg(l.b,mid,foot,l.arm?.032:.042); });
    Pp.hair.forEach((h,i)=>{ h.rotation.x=Math.sin(T*3+i)*.12; h.rotation.z=Math.sin(T*2.3+i*1.7)*.1; }); }
  else if(e.type==='brute'){ Pp.body.rotation.z=Math.sin(wk)*.08; Pp.body.rotation.x=.12+atk*.2; Pp.thL.rotation.x=Math.sin(wk)*.35; Pp.thR.rotation.x=-Math.sin(wk)*.35; Pp.head.rotation.z=.35+Math.sin(T*.5)*.1+jit()*.4;
    Pp.shR.rotation.x=-.25-atk*2.6+Math.sin(wk)*.12; Pp.elR.rotation.x=-.5+atk*.9; Pp.shL.rotation.x=Math.sin(T*3)*.2; Pp.shL.rotation.z=-.2; }
  else if(e.type==='mourner'){ g.position.y=.18+Math.sin(T*1.5)*.12; Pp.neck.position.y=3.2+atk*.6+Math.max(0,Math.sin(T*.4))*.25; Pp.head.rotation.z=Math.sin(T*.6)*.5+jit()*.5; Pp.head.rotation.y=Math.sin(T*.23)*.9;
    Pp.arms.forEach((a,i)=>{ a.rotation.x=-.9+Math.sin(T*2+i)*.35-atk*.5+jit()*.3; }); Pp.shL.rotation.x=-.3-atk*1.7+Math.sin(T)*.2; Pp.shR.rotation.x=-.3-atk*1.7-Math.sin(T)*.2; }
} }
function bossAI(e,dt,dist){ e.sm-=dt; e.tp-=dt;
  if(e.sm<=0){ e.sm=e.hp<e.max*.5?9:12; A.sting(); flick(.6); const sp=G.dims.o3.spawns; for(let k=0;k<(e.hp<e.max*.5?3:2);k++){const s=pick(sp);spawnEnemy(e.hp<e.max*.5&&k===0?'hollow':'crawler',s[0],s[1])} }
  if(e.tp<=0&&dist>5){ e.tp=rand(6,9); flick(.5); A.whisper(); const f=fwd(); let nx=P.pos.x-f.x*4.5, nz=P.pos.z-f.z*4.5; nx=clamp(nx,-22,22); nz=clamp(nz,-22,22); e.g.position.set(nx,0,nz); burst(e.g.position.clone().setY(1),'ash',20); } }
function hurt(d){ if(P.hp<=0||mode!=='play')return; P.hp-=d; P.shake=.35; P.dmgFx=1; A.hurt(); if(P.hurtT<=0){grunt();P.hurtT=3} updHud(); if(P.hp<=0)die(); }

/* ================= death / checkpoint ================= */
function snap(){ checkpoint={S:JSON.parse(JSON.stringify(S)),has:{...W.has},ammo:JSON.parse(JSON.stringify(W.ammo)),cur:W.cur,dim:dimName,inv:[...INV],notes:[...NOTES],pos:{x:P.pos.x,z:P.pos.z,y:P.y,yaw:P.yaw}}; }
function die(){ mode='dead'; runTok++; waiters.length=0; stopVO(); say('death'); A.sting(); if(document.exitPointerLock)document.exitPointerLock(); setTimeout(()=>{$('dead').style.display='flex'},1400); }
$('retry').onclick=()=>{ $('dead').style.display='none'; S=JSON.parse(JSON.stringify(checkpoint.S)); W.has={...checkpoint.has}; W.ammo=JSON.parse(JSON.stringify(checkpoint.ammo)); INV=[...checkpoint.inv]; NOTES.length=0; NOTES.push(...checkpoint.notes); W.cur=null; equip(checkpoint.cur||'poker'); P.hp=100; updHud(); lockPointer(); if(checkpoint.dim==='real'){ runTok++; setDim('real',checkpoint.pos); sync(); houseThreats(); mode='play'; fadeIn(1200); } else enterOther(checkpoint.dim,true); };

/* ================= save ================= */
function save(where){ snap(); try{ localStorage.setItem('hollow.save',JSON.stringify({S,has:W.has,ammo:W.ammo,cur:W.cur,where,pos:[P.pos.x,P.pos.z,P.yaw,P.y],inv:INV,notes:NOTES,hp:P.hp})) }catch(e){} }
function loadSave(){ try{ return JSON.parse(localStorage.getItem('hollow.save')) }catch(e){ return null } }
const saved=loadSave(); if(saved)$('cont').style.display='block';

/* ================= world state sync ================= */
function setDoor(dr,open,instant){ dr.open=open; dr.target=open?dr.openAng:0; dr.col.on=!open; if(instant)dr.pivot.rotation.y=dr.target; if(!instant&&open)A.creak(); }
function sync(){ const o=G.obj; S.doors=S.doors||{}; if(S.gate){o.gate.open=true;o.gate.col.on=false;o.gate.t=1}
  Object.entries(o.doorsById).forEach(([id,d])=>setDoor(d,!!S.doors[id],true)); if(o.aptDoor)setDoor(o.aptDoor,!!S.aptDoor,true);
  o.poker.visible=!W.has.poker; o.cutters.visible=!S.cutters&&!INV.includes('cutters')&&!S.backOpen; o.chain.visible=!S.backOpen; o.mirrorSheet.visible=!S.o1in; o.wellCrank.visible=false;
  o.portraits.forEach(p=>p.rotation.z=S.t_port?PI:0); o.bookSlots.forEach((b,i)=>{ b.visible=!!S.books; if(S.books)b.material.color.set(['#7a1a14','#1a2a5a','#1e4a22','#111'][i]); });
  if(S.clock){ o.clockH.rotation.z=-(2+50/60)/12*PI*2; o.clockM.rotation.z=-50/60*PI*2; } o.lever.rotation.z=S.power?-.6:.6; G.lamps.forEach(l=>{ if(l.f===-1){ l.base=S.power?.7:0; l.color=S.power?'#ffb070':'#ff3020'; } });
  Object.entries(DOCMESH).forEach(([id,m])=>{ const r=!!(S.docs&&S.docs[id]); m.visible=!r; m.userData.g.visible=!r; }); o.o1pistol.visible=false; o.o2shotgun.visible=false; o.padLed.material.color.set(S.doors.g_study?'#4f4':'#f22'); }

/* ================= story: interactables ================= */
const shadowFig=(()=>{ const g=new THREE.Group(), m=new THREE.MeshBasicMaterial({color:'#000',fog:true}); const h=new THREE.Mesh(new THREE.SphereGeometry(.15,10,8),m); h.scale.y=1.3; h.position.y=1.72; g.add(h); const b=new THREE.Mesh(new THREE.CylinderGeometry(.16,.24,1.5,8),m); b.position.y=.95; g.add(b); [-1,1].forEach(s=>{const a=new THREE.Mesh(new THREE.CylinderGeometry(.035,.03,.95,6),m);a.position.set(s*.2,1.05,0);g.add(a)}); g.visible=false; scene.add(g); return g; })();
let stopRing=null, stopStatic=null, tvOn=false;
const tvCanvas=document.createElement('canvas'); tvCanvas.width=64; tvCanvas.height=40; const tvCtx=tvCanvas.getContext('2d'), tvTex=new THREE.CanvasTexture(tvCanvas);
/* ---------- inventory ---------- */
const ITEMS={radio:['Pocket radio','Old, battered. It crackles with static whenever something is close.'],spare:['Spare key','Rusted. It was in the angel\'s hands, exactly where she said.'],brass:['Brass key','Taken from inside the grandfather clock. The tag reads "Library".'],moth:['Moth key','A small iron key shaped like a moth. It was inside the piano.'],cellar:['Cellar key','Heavy and cold. It was in her jewelry box, under the ring.'],ring:['Wedding ring','Hers. The inside is engraved: "Come home. Always."'],cutters:['Bolt cutters','For the chain on the back door.'],sheet:['Sheet music','"Mara\'s lullaby". The first notes read E G A G E. The last two are smudged away.'],
 book_red:['Red book','A red book. The spine is blank.'],book_blue:['Blue book','A blue book, swollen with damp.'],book_green:['Green book','A green book with pressed flowers inside.'],book_black:['Black book','A black book. It is very heavy for its size.'],photo:['Developed photograph','The car, at night. She is in the passenger seat. My hands are on the wheel.'],crank:['Well crank','An iron crank handle. It fits the winch on the well.']};
let INV=[]; const NOTES=[];
const has=id=>INV.includes(id); function gain(id){ if(!has(id)){ INV.push(id); picked(ITEMS[id][0]); } } function lose(id){ INV=INV.filter(i=>i!==id); }
function toast(t){ const d=document.createElement('div'); d.textContent=t; $('pick').appendChild(d); setTimeout(()=>d.remove(),3100); }
function remember(title,body){ if(!NOTES.some(n=>n[0]===title))NOTES.push([title,body]); }
/* ---------- puzzle / inventory / map panels ---------- */
function panel(html,setup){ mode='puz'; const p=$('puz'); p.innerHTML='<div class="pbox">'+html+'<p class="pfoot">Esc to step back</p></div>'; p.style.display='flex'; if(document.exitPointerLock)document.exitPointerLock(); if(setup)setup(p); }
let pianoFn=null; function closePanel(){ pianoFn=null; $('puz').style.display='none'; mode='play'; lockPointer(); }
$('puz').addEventListener('click',e=>{ if(e.target.id==='puz')closePanel(); });
function openInv(){ const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  panel(`<h3>Inventory</h3><div class="inv">${INV.length?INV.map(id=>`<button data-i="${id}">${esc(ITEMS[id][0])}</button>`).join(''):'<p>Empty pockets.</p>'}</div><p id="idesc" class="idesc">${objText?'Goal: '+esc(objText):''}</p><h3>Notes</h3><div class="inv">${NOTES.map((n,i)=>`<button data-n="${i}">${esc(n[0])}</button>`).join('')||'<p>Nothing yet.</p>'}</div>`,
  p=>p.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b)return; if(b.dataset.i){ $('idesc').textContent=ITEMS[b.dataset.i][1]; } if(b.dataset.n!=null){ const n=NOTES[+b.dataset.n]; $('puz').style.display='none'; openNote(n[0],n[1]); } })); }
function openMap(){ const f=P.y>2?1:P.y<-1.5?-1:0, rooms=G.mansion.rooms.filter(r=>r.f===f||(f===-1&&r.id==='cellar'));
  panel(`<h3>${['Basement','Ground floor','Upper floor'][f+1]}</h3><canvas id="mapc" width="680" height="440" style="width:100%;max-width:680px;background:#0b0a09"></canvas><p class="idesc">Red: locked. Unvisited rooms are blank. M or Esc to close.</p>`,()=>{
   const c=$('mapc'), g=c.getContext('2d'), sx=x=>(x+17)*17, sz=z=>(12-z)*17+30; g.font='13px "Special Elite",monospace';
   rooms.forEach(r=>{ const v=S.vis&&S.vis[r.id]; g.fillStyle=v?'#3a2f28':'#141210'; g.strokeStyle=v?'#bfae96':'#3a3530'; g.lineWidth=2; g.fillRect(sx(r.x0),sz(r.z1),(r.x1-r.x0)*17,(r.z1-r.z0)*17); g.strokeRect(sx(r.x0),sz(r.z1),(r.x1-r.x0)*17,(r.z1-r.z0)*17); if(v){ g.fillStyle='#e8dccb'; g.fillText(r.name,sx(r.x0)+6,sz(r.z1)+18); } });
   G.mansion.doors.forEach(d=>{ const dy=d.y===4?1:d.y===-4?-1:0; if(dy!==f)return; const st=G.obj.doorsById[d.id], open=!d.lock||(st&&st.open)||(S.doors&&S.doors[d.id]); g.fillStyle=open?'#6a9a6a':'#c03020'; if(d.ax==='z')g.fillRect(sx(d.x)-12,sz(d.z)-3,24,6); else g.fillRect(sx(d.x)-3,sz(d.z)-12,6,24); });
   if(dimName==='real'){ g.save(); g.translate(sx(P.pos.x),sz(P.pos.z)); g.rotate(-P.yaw+PI); g.fillStyle='#ffd070'; g.beginPath(); g.moveTo(0,-9); g.lineTo(6,7); g.lineTo(-6,7); g.closePath(); g.fill(); g.restore(); } }); }
function clockPuzzle(){ let h=12,m=0; const draw=()=>{ $('cv').textContent=`${h}:${String(m).padStart(2,'0')}`; G.obj.clockH.rotation.z=-((h%12)+m/60)/12*PI*2; G.obj.clockM.rotation.z=-m/60*PI*2; };
  panel(`<h3>The grandfather clock</h3><p class="idesc">The hands are loose. The pendulum is still.</p><div class="big" id="cv"></div><div class="row"><button data-a="h-">Hour −</button><button data-a="h+">Hour +</button><button data-a="m-">Minute −</button><button data-a="m+">Minute +</button></div><div class="row"><button data-a="ok" class="go">Let it chime</button></div>`,p=>{ draw(); p.addEventListener('click',e=>{ const a=e.target.dataset&&e.target.dataset.a; if(!a)return; A.click(); if(a==='h+')h=h%12+1; if(a==='h-')h=h===1?12:h-1; if(a==='m+')m=(m+5)%60; if(a==='m-')m=(m+55)%60; draw();
   if(a==='ok'){ if(h===2&&m===50){ closePanel(); S.clock=true; [0,.6,1.2].forEach(d=>A.tone('sine',220,220,2,.15,null,d)); setTimeout(()=>{ A.nz(.2,.4,'highpass',1800); gain('brass'); say('brass'); objective('The brass key: the library door in the living room'); },1800); } else { A.tone('square',90,60,.3,.15,['lowpass',400]); toast('Nothing happens. The hands slip back.'); } } }); }); }
function bookPuzzle(){ const have=['book_red','book_blue','book_green','book_black'].filter(has); let order=[]; const nm={book_red:'Red',book_blue:'Blue',book_green:'Green',book_black:'Black'}, col={book_red:'#7a1a14',book_blue:'#1a2a5a',book_green:'#1e4a22',book_black:'#111'};
  const draw=()=>{ $('slots').innerHTML=[0,1,2,3].map(i=>`<span class="slot" style="background:${order[i]?col[order[i]]:'transparent'}">${order[i]?nm[order[i]]:''}</span>`).join(''); G.obj.bookSlots.forEach((b,i)=>{ b.visible=!!order[i]; if(order[i])b.material.color.set(col[order[i]]); }); };
  panel(`<h3>The empty shelf</h3><p class="idesc">A brass plate: "First the red she wouldn't wear. Then the sea we swam in. Then the garden she kept alive. Last, the night you left."</p><div class="row" id="slots"></div><div class="row">${have.map(b=>`<button data-b="${b}">${nm[b]} book</button>`).join('')||'<em>You have no books to place.</em>'}</div><div class="row"><button data-b="reset">Take them back</button></div>`,p=>{ draw(); p.addEventListener('click',e=>{ const b=e.target.dataset&&e.target.dataset.b; if(!b)return; A.thud(); if(b==='reset'){order=[];draw();return} if(order.includes(b)||order.length>=4)return; order.push(b); draw();
   if(order.length===4){ if(order.join()==='book_red,book_blue,book_green,book_black'){ setTimeout(()=>{ closePanel(); S.books=true; ['book_red','book_blue','book_green','book_black'].forEach(lose); A.nz(1.2,.4,'lowpass',300); A.creak(); gain('sheet'); remember('Sheet music: "Mara\'s lullaby"','E   G   A   G   E   ▒   ▒\n\nThe last two notes are smudged, as if someone wiped them with a thumb.'); say('books_done'); objective('The piano in the living room'); },700); } else { toast('The shelf does not move.'); setTimeout(()=>{order=[];draw();},900); } } }); }); }
function pianoPuzzle(){ let seq=[]; const N={C:262,D:294,E:330,F:349,G:392,A:440,B:494};
  panel(`<h3>The piano</h3><p class="idesc">${has('sheet')?'Sheet music on the stand: E G A G E ▒ ▒':'There is no sheet music on the stand.'}</p><div class="row keys">${Object.keys(N).map((k,i)=>`<button data-k="${k}">${k}<small>${i+1}</small></button>`).join('')}</div><p class="idesc" id="pl"></p>`,p=>{
   const play=k=>{ A.tone('triangle',N[k],N[k]*.999,1.6,.14); A.tone('sine',N[k]*2,N[k]*2,.8,.04); seq.push(k); seq=seq.slice(-7); $('pl').textContent=seq.join('  ');
     if(seq.join('')==='EGAGEDC'){ setTimeout(()=>{ closePanel(); S.piano=true; A.nz(.3,.4,'lowpass',600); A.thud(); gain('moth'); say('piano_ok'); objective('The moth key: the locked bedroom upstairs'); },900); } };
   p.addEventListener('click',e=>{ const k=e.target.closest('button'); if(k&&k.dataset.k)play(k.dataset.k); }); pianoFn=play; }); }
function jewelPuzzle(){ const SY=['Moon','Bird','Star','Rose','Key','Eye']; let v=[3,4,5];
  const draw=()=>{ $('dials').innerHTML=v.map((x,i)=>`<button data-d="${i}" class="dial">${SY[x]}</button>`).join(''); };
  panel(`<h3>Her jewelry box</h3><p class="idesc">Three brass dials, each engraved with pictures.</p><div class="row" id="dials"></div><div class="row"><button data-d="ok" class="go">Open</button></div>`,p=>{ draw(); p.addEventListener('click',e=>{ const d=e.target.dataset&&e.target.dataset.d; if(d==null)return; A.click(); if(d==='ok'){ if(v.join()==='0,1,2'){ closePanel(); S.jewel=true; A.musicbox(); gain('ring'); gain('cellar'); say('jewel_ok'); objective('The cellar door, in the pantry'); } else { A.tone('square',90,60,.2,.12,['lowpass',400]); toast('The lid will not lift.'); } return; } v[+d]=(v[+d]+1)%6; draw(); }); }); }
function trayPuzzle(){ let seq=[]; const T={dev:'Developer',stop:'Stop bath',fix:'Fixer'};
  panel(`<h3>The darkroom</h3><p class="idesc">One undeveloped print, three trays. A card is pinned above them in her handwriting: "Remember, love: it develops, then it stops, then it stays forever."</p><div class="row">${Object.keys(T).map(k=>`<button data-t="${k}">${T[k]}</button>`).join('')}</div><p class="idesc" id="ts"></p>`,p=>p.addEventListener('click',e=>{ const t=e.target.dataset&&e.target.dataset.t; if(!t)return; A.nz(.4,.15,'bandpass',900,1); seq.push(t); $('ts').textContent=seq.map(x=>T[x]).join(' → ');
   if(seq.length===3){ if(seq.join()==='dev,stop,fix'){ setTimeout(()=>{ closePanel(); S.photo=true; gain('photo'); A.silence(6); A.sting(); flick(1); say('develop').then(()=>{ gain('crank'); say('crank'); objective('The back garden. The well'); }); },600); } else { toast('The print turns black. You find another undeveloped sheet.'); seq=[]; setTimeout(()=>$('ts').textContent='',800); } } })); }
/* ---------- doors ---------- */
const LOCKMSG={brass:'Locked. A brass keyhole.',moth:'Locked. The keyhole is shaped like a moth.',cellar:'Locked. A heavy iron lock.',power:'An electric lock. There is no power.',chain:'Chained shut from this side.',spare:'Locked.',keypad:'A keypad. Four digits.'};
function openDoor(id,silent){ const d=G.obj.doorsById[id]; if(!d)return; S.doors=S.doors||{}; S.doors[id]=true; setDoor(d,true); if(!silent)A.door(A.pan(d.def.x,d.def.y+1.2,d.def.z)); }
function doorItems(){ G.mansion.doors.forEach(d=>{ if(d.kind!=='door')return; item('real',d.x,d.y+1.2,d.z,1.9,()=>d.lock==='chain'?(has('cutters')?'Cut the chain':'Open the back door'):d.lock==='keypad'?'Use the keypad':'Open the door',()=>{
   const st=G.obj.doorsById[d.id];
   if(!d.lock||(S.doors&&S.doors[d.id]))return openDoor(d.id);
   if(d.lock==='spare'){ if(has('spare')){ lose('spare'); openDoor('front'); S.doorOpen=true; objective('Search the house'); } else { A.at(0,1.3,10,p=>A.tone('square',140,90,.15,.2,['lowpass',600],0,p)); say('door_locked'); if(!S.letter)objective('Find another way in. The mailbox, maybe'); } return; }
   if(d.lock==='chain'){ if(has('cutters')){ S.backOpen=true; lose('cutters'); G.obj.chain.visible=false; A.nz(.15,.6,'highpass',2000); openDoor('back'); objective('The garden. The well'); } else { say('stuck'); toast(LOCKMSG.chain); } return; }
   if(d.lock==='jammed'){ if(P.pos.x<-5){ openDoor(d.id); toast('You kick the jammed door open. A shortcut to the back hall.'); A.slam(); } else { say('jammed'); } return; }
   if(d.lock==='keypad'){ openPad('0412',()=>{ openDoor(d.id); G.obj.padLed.material.color.set('#4f4'); say('study'); objective('Search the study'); }); return; }
   if(d.lock==='power'){ if(S.power)openDoor(d.id); else { A.tone('square',300,280,.2,.12,['bandpass',1500,4]); toast(LOCKMSG.power); } return; }
   if(has(d.lock)){ openDoor(d.id); toast('Used the '+ITEMS[d.lock][0].toLowerCase()+'.'); if(d.lock==='brass')say('library'); if(d.lock==='moth'){ lose('moth'); setTimeout(()=>say('ourroom'),900); } if(d.lock==='cellar'){ lose('cellar'); setTimeout(()=>say('dark_base'),1200); } return; }
   A.at(d.x,d.y+1.2,d.z,p=>A.tone('square',140,90,.15,.2,['lowpass',600],0,p)); toast(LOCKMSG[d.lock]||'Locked.'); say('locked');
  },()=>{ const st=G.obj.doorsById[d.id]; return !st.open; }); }); }
function realItems(){
  /* --- apartment --- */
  item('apt',.45,.8,.35,2.2,'Answer the phone',async()=>{ if(stopRing){stopRing();stopRing=null} S.answered=true; A.click(); await sayNow('phone'); let st=A.staticLoop(A.pan(.45,.9,.35,1)); await wait(1.2); A.silence(4); await say('call_m'); st(); named=true; A.dial(); flick(2); PL[0].userData.base=0; await wait(1.5); await say('call_after'); PL[0].userData.base=2; aptNext('tv'); },()=>S.ringing&&!S.answered);
  item('apt',-1.5,.9,-2.6,2.4,'Turn off the TV',()=>{ tvOn=false; G.obj.tv.material=new THREE.MeshBasicMaterial({color:'#000'}); PL[1].userData.base=0; if(stopStatic){stopStatic();stopStatic=null} A.click(); aptNext('knock'); },()=>tvOn);
  item('apt',6.6,1,-.6,1.8,'Look in the sink',()=>say('mugs_apt'));
  item('apt',-3.6,1,-2.3,1.8,()=>S.frame?'Look at the photo':'Turn the frame over',()=>{ S.frame=true; G.obj.aptFrame.rotation.x=-1.2; G.obj.aptFrame.position.y=1.0; say('frame'); });
  item('apt',-2,1.2,2.9,1.8,'Open the bedroom door',()=>say('bedroom'));
  item('apt',-7,1.2,0,2.2,'Open the front door',()=>{ S.aptDoor=true; setDoor(G.obj.aptDoor,true); A.door(A.pan(-7,1.2,0)); G.obj.letter.visible=true; flick(.8); setTimeout(()=>say('nobody'),1200); objective('Pick up the letter'); },()=>S.knocked&&!S.aptDoor);
  item('apt',-7.7,.3,.2,2,'Pick up the letter',()=>{ G.obj.letter.visible=false; S.letterRead=true; const body='Eli,\n\nI left the porch light on.\nI\'ll keep it on until you come home.\n\nYou know the way.\n\n— M.'; remember('Her letter',body); openNote('A letter, no stamp',body,'door_letter',async()=>{ await wait(.6); await say('recognize'); objective('Take the car keys'); setTimeout(()=>A.at(-2,1.2,2.9,p=>A.knock(p,2)),9000); }); },()=>S.aptDoor&&!S.letterRead);
  item('apt',-5.4,1.25,-.9,1.8,'Take the car keys',async()=>{ G.obj.carKeys.visible=false; picked('Car keys'); mode='trans'; await sayNow('keys'); await fadeOut(1500); A.mix({}); flashbacks([1,2,3,4],['f2','f3','f4','f5'],()=>startReal(true)); },()=>S.letterRead&&G.obj.carKeys.visible);
  /* --- grounds --- */
  item('real',0,1.2,32,3,()=>'Open the gate',()=>{ S.gate=true; G.obj.gate.open=true; G.obj.gate.col.on=false; A.gate(A.pan(0,1.2,32)); setTimeout(()=>say('gate'),1800); objective('Get inside the house'); },()=>!S.gate);
  item('real',3,1.2,30.2,2.2,'Check the mailbox',()=>{ S.letter=true; A.creak(A.pan(3,1.2,30.2)); const b='Spare key\'s with the angel.\n\nDon\'t be angry.\n\n— M.'; remember('Note in the mailbox',b); openNote('A folded note, in her handwriting',b,'letter'); objective('The angel on the fountain'); },()=>!S.letter);
  item('real',8,1.8,21,3,'Search the angel\'s hands',async()=>{ S.key=true; A.nz(.3,.3,'highpass',2500); gain('spare'); await say('angel'); objective('Open the front door'); S.winPending=true; },()=>S.letter&&!S.key);
  item('real',1.3,1,70,3,()=>has('radio')?'Look at the car':'Take the pocket radio from the car',()=>{ if(!has('radio')){ gain('radio'); A.radioOn(); toast('The radio hisses when something is near.'); } else say('stuck'); });
  doorItems();
  /* --- ground floor --- */
  item('real',-14,1,7.6,2,'Take the fire poker',()=>{ give('poker'); G.obj.poker.visible=false; picked('Fire poker'); say('poker'); if(!S.o1in)objective('The covered mirror in the back hall'); },()=>!W.has.poker);
  item('real',-14,1.8,6.3,2,'Look at the photograph',()=>say('photo'));
  item('real',-10,.7,3.4,2,'Pick up the blue book',()=>{ gain('book_blue'); S.bk_b=true; },()=>!S.bk_b);
  item('real',-9.4,1.1,9,2.2,'Sit at the piano',()=>{ if(!has('sheet')&&!S.piano){ say('piano_no'); } pianoPuzzle(); },()=>!S.piano);
  item('real',4.4,1.6,8.6,2.2,'Look at the grandfather clock',()=>{ if(!S.clockSeen){ S.clockSeen=true; say('clock'); } clockPuzzle(); },()=>!S.clock);
  item('real',12,.9,6,2,'Pick up the green book',()=>{ gain('book_green'); S.bk_g=true; },()=>!S.bk_g);
  item('real',-9.8,.9,-4.5,2,'Pick up the red book',()=>{ gain('book_red'); S.bk_r=true; },()=>!S.bk_r);
  item('real',-5.4,1.2,-1.6,2.2,'Examine the empty shelf',()=>bookPuzzle(),()=>!S.books);
  item('real',-14.75,1.9,-4.3,2,'Read the plaque',()=>{ const b='First the red she wouldn\'t wear.\nThen the sea we swam in.\nThen the garden she kept alive.\nLast, the night you left.'; remember('Library plaque',b); openNote('A brass plaque',b); });
  item('real',5.2,1.6,-2.5,2,'Read the calendar',()=>{ S.calendar=true; remember('Kitchen calendar','April. The 12th is circled in red.\n"She comes home."'); say('calendar'); objective('The locked study upstairs. Four digits'); });
  item('real',14.7,1.7,-1,2,'Read the note on the fridge',()=>{ const b='Eli —\nI made two cups again.\nOld habit.\nThe clock in the hall stopped the night you left. I never wound it. I couldn\'t.\n— M.'; remember('Note on the fridge',b); openNote('A note, in her handwriting',b); });
  item('real',-4.6,1.3,-2.6,2.4,'Pull the sheet off the mirror',async()=>{ if(!W.has.poker){ say('notyet'); objective('Find something to defend yourself with'); return; } S.o1in=true; G.obj.mirrorSheet.visible=false; A.nz(.5,.3,'highpass',1500); A.silence(3); await sayNow('pull'); enterOther('o1'); },()=>!S.o1in);
  /* --- upstairs --- */
  item('real',-3,4.3,-7,2,'Pick up the black book',()=>{ gain('book_black'); S.bk_k=true; },()=>!S.bk_k);
  item('real',9.7,4.85,5,2,'Read the diary',()=>{ const b='Some days you look at me like a stranger.\nI keep the light on anyway.\n\nThe doctor says it wasn\'t anyone\'s fault. You don\'t believe him. I can see it.\n\nIf you find this, come to the garden.\nI\'ll be where you pushed me.'; remember('Her diary, last page',b); openNote('Her diary, last page',b,'diary'); });
  item('real',6.2,4.9,8.8,2,'Wind the music box',async()=>{ A.musicbox(); S.heardBox=true; const ns='E · G · A · G · E · D · C'.split(' · '); for(let i=0;i<ns.length;i++){ setTimeout(()=>showSub('♪',ns.slice(0,i+1).join('  ')),i*420); } setTimeout(()=>{ hideSub(); if(!S.mb){ S.mb=true; say('musicbox'); } },4600); });
  item('real',14.4,5.1,-4,2,'Turn on the hot tap',()=>{ S.steam=true; A.nz(6,.12,'highpass',1500,1,0,null,null,1); toast('Steam rises from the sink...'); setTimeout(()=>say('steam'),5500); },()=>!S.steam);
  item('real',12.5,4.8,-8.6,2.4,'Reach into the black water',async()=>{ if(!S.o1done||!W.has.pistol){ say('notyet'); return; } A.silence(6); A.nz(1.5,.3,'lowpass',500); await sayNow('tub'); enterOther('o2'); },()=>!S.o2done);
  item('real',-6,4.9,-9.4,2,'Open the jewelry box',()=>jewelPuzzle(),()=>!S.jewel);
  item('real',-10,6,9.6,3,'Look at the mural',()=>{ S.mural=true; say('nursery'); setTimeout(()=>{ showGhost(-12,7.5,PI,'stand',.25,4); say('nursery_m').then(()=>hideGhost()); },4500); },()=>!S.mural);
  /* --- basement --- */
  item('real',14.6,-2.5,-8,2,'Pull the power lever',()=>{ S.power=true; G.obj.lever.rotation.z=-.6; A.tone('sawtooth',60,120,2,.2,['lowpass',300]); A.slam(); flick(1.5); G.lamps.forEach(l=>{ if(l.f===-1){l.base=.7;l.color='#ffb070'} }); setTimeout(()=>say('power'),1500); objective('The darkroom door'); },()=>!S.power);
  item('real',6.4,-3.6,-14.6,2,'Take the bolt cutters',()=>{ gain('cutters'); G.obj.cutters.visible=false; say('cutters'); },()=>!has('cutters')&&!S.backOpen&&G.obj.cutters.visible);
  item('real',10,-3.1,-4,2.4,'Use the developing trays',()=>trayPuzzle(),()=>!S.photo);
  /* --- garden --- */
  item('real',0,1,-28,3,'Look into the well',async()=>{ if(!has('crank')){ say('notyet'); toast('The winch has no handle.'); return; } if(!S.o2done||!W.has.shotgun){ say('notyet'); objective('Not ready. Something upstairs still waits'); return; } G.obj.wellCrank.visible=true; A.creak(); A.silence(5); await sayNow('well'); enterOther('o3'); });
  /* --- save points (tape recorders) --- */
  G.obj.saves.forEach(sv=>item('real',sv.x,sv.y+1,sv.z,2,'Record on the tape recorder (save)',()=>{ save('real'); A.click(); A.tone('sine',880,880,.15,.08); toast('Progress saved.'); if(!S.saveSaid){ S.saveSaid=true; say('save'); } }));
  /* --- other side --- */
  item('o1',0,1.2,-14,2.2,'Take the pistol',()=>{ G.obj.o1pistol.visible=false; give('pistol'); picked('Pistol'); S.gotPistol=true; say('pistol'); },()=>G.obj.o1pistol.visible);
  item('o2',0,1,-18,2.4,'Take the shotgun',()=>{ G.obj.o2shotgun.visible=false; give('shotgun'); picked('Shotgun'); S.gotShotgun=true; say('shotgun'); },()=>G.obj.o2shotgun.visible);
  item('o1',0,1.3,18.5,2.6,'Step through the light',()=>leaveOther('o1'),()=>G.obj.o1portal.visible);
  item('o2',0,1.3,22,2.6,'Step through the light',()=>leaveOther('o2'),()=>G.obj.o2portal.visible);
}
realItems();
/* ================= lore documents ================= */
const DOCS=[
 ['edda_letter','A letter from Edda',-14.2,1.6,5.2,"Mara, my darling,\n\nThe house is yours now. Keep the porch light on, the way I always did. People in these woods walk at night when they are grieving, and a light tells them where the road is.\n\nOne thing more. Do not sit by the well when you are sad. It listens. It keeps what you give it, and it is never full.\n\nAll my love,\nMormor Edda"],
 ['discharge','Hospital discharge summary',9.5,.8,-3.2,"Patient: Mara Vane, 31\nAdmitted: April 3\n\nIntrauterine fetal death confirmed at 34 weeks. Induction of labour. Delivered stillborn female, 2.1 kg.\nParents named her Lily.\n\nPatient stable. Grief counselling offered and declined.\nDischarge: April 12. Husband to collect."],
 ['police','Police report (excerpt)',10.4,4.85,5.2,"Incident 0412-03: single-vehicle collision, Ashgrove Road, 03:08.\nVehicle left the road at a bend and struck a pine.\n\nDriver: VANE, Elias, 38. Conscious at scene. Blood alcohol 0.9 per mille. Unable to state where he was driving.\nPassenger: VANE, Mara, 31. Pronounced dead at scene.\n\nDriver repeatedly asked officers to \"turn the porch light off so she stops waiting.\"",'police'],
 ['clipping','Newspaper clipping',14.5,1.05,6.6,"LOCAL WOMAN DIES IN CRASH NEAR ASHGROVE\n\nMara Vane, illustrator of the children's book Goodnight Little Star, died early Tuesday when the car her husband was driving left Ashgrove Road. Neighbours describe the couple as private. The Vanes had recently lost a child.\n\nElias Vane was released from hospital Thursday. He has been charged."],
 ['halvorsen','Dr. Halvorsen, session notes',12,4.05,2,"Patient: E.V. Session 14.\n\nPatient again reports a telephone call at exactly 03:00 most nights. A woman's voice. He insists it is his late wife.\nPhone records show no incoming calls. They do show outgoing calls, from his phone, to the landline at Ashgrove, at 02:59.\n\nHe does not remember making them.\n\nRecommend: inpatient care. Patient declined. Patient asked if I believe in places that remember.",'halvorsen'],
 ['unsent','A letter, never sent',-12.5,4.6,-7.5,"Mara,\n\nI keep writing \"I'm sorry\" and it keeps looking like a word someone else invented.\n\nI was the one driving. I know that. Everyone keeps telling me it was the drink, or the road, or the grief, like they're handing me things to hide behind. I don't want them.\n\nI want the night back. I want to stay in the kitchen with you and the two cups and say nothing at all.\n\nE."],
 ['sketch','Mara\'s sketchbook',-8,4.05,7,"Page after page of the same small girl in a yellow raincoat. In some she has a lantern. In some she is waving from the porch.\n\nThe last page shows the girl at the edge of a well, looking down. Underneath, in pencil:\n\"No. Not this one. I don't want this ending.\""],
 ['edda61','Edda\'s journal, 1961',-10.4,.82,-4.4,"Papa says the house was built here because of the well, not the other way around. The old people called the hollow in the woods \"Saknaden\", the missing. You go down to it when you cannot stop missing someone.\n\nMother went down after the boy died. She came back up and set the table for four for the rest of her life."],
 ['edda74','Edda\'s journal, 1974',12,-3.95,-14,"Arvid from the farm went to the well every night after the fire took his wife.\nThis morning he came back.\n\nHe did not have a face anymore. Just smooth skin where it used to be, and a mouth that would not stop opening.\n\nThe hollow does that. It takes what you will not let go of, and then it takes the rest.\nI have nailed the well shut."],
 ['receipt','A crumpled receipt',16,.05,-2,"ASHGROVE FUEL & GROCERY\nApril 11, 22:14\n\n1 × vodka 0.7 l\n1 × cigarettes\n1 × milk\n\nCash.",'receipt'],
 ['names','A list of names',-12,4.9,7.3,"Astrid\nIngrid\nLily\nLily\nMaja\n\nLily is circled. Twice. Next to it, in Elias's handwriting: \"She's a Lily. Look at her.\"",'names'],
 ['journal','Elias\'s journal',2,.05,-8,"Day 40-something.\nThe phone rang again at three. She said the light was on.\n\nI drove out tonight. I got as far as the bend. There's a new pine there, a young one, growing next to the one with the scar in the bark.\n\nI sat in the car until it was light. I didn't go up to the house. I'm not ready to see if she's there.\nI'm not ready to see if she isn't."],
 ['edda83','Edda\'s journal, last entry',-3,4.05,-3,"I am old now and the well is open again. Somebody pulled out my nails.\n\nIf anyone reads this: the hollow is not cruel. It only gives you what you hold. Hold grief, and it gives you grief, in shapes.\n\nThe way out is the same as the way in. You have to let go of the rope."],
 ['invite','Wedding invitation',-6.4,4.85,-9.3,"Mara Holm & Elias Vane\nrequest the pleasure of your company\nat Ashgrove, on the twelfth of April\n\nOn the back, in her handwriting: \"No red dress. I don't care what Mamma says.\""],
 ['mara_last','A letter in the darkroom',11.2,-3.2,-4.2,"Eli,\n\nI'm developing the photos from the lake. You look happy in them. I'd forgotten you could.\n\nWhen Lily died I thought we'd go down together. I'm scared one of us will go down alone and not come up.\n\nWhatever happens, I'm not angry. I need you to hear that, even if you can't hear it yet.\n\nM."],
 ['pills','Prescription bag',14.4,4.9,-3.4,"Pharmacy bag. Prescribed to: VANE, Elias.\nZopiclone 7.5 mg. Take one at bedtime. Do not combine with alcohol.\n\nThe bag is still stapled shut."],
];
function placeDocs(){ const grp=G.dims.real.group, pm=new THREE.MeshStandardMaterial({color:'#d8ccb0',roughness:1});
  DOCS.forEach(([id,title,x,y,z,body,vo])=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(.26,.34),pm); m.rotation.x=-PI/2; m.rotation.z=Math.random()*1.2-.6; m.position.set(x,y+.012,z); grp.add(m);
   const glint=new THREE.Mesh(new THREE.SphereGeometry(.012,6,6),new THREE.MeshBasicMaterial({color:'#fff4d8'})); glint.position.set(x+.1,y+.03,z+.12); grp.add(glint); m.userData.g=glint; DOCMESH[id]=m;
   item('real',x,y+.3,z,2,'Read: '+title,()=>{ S.docs=S.docs||{}; const first=!S.docs[id]; S.docs[id]=1; m.visible=false; glint.visible=false; remember(title,body); openNote(title,body,first?vo:null,()=>{ const n=Object.keys(S.docs).length; if(first&&n===8)say('docs_half'); if(first&&n===DOCS.length){ S.allDocs=true; say('docs_all'); toast('Every memory found.'); } }); },()=>!(S.docs&&S.docs[id])); }); }
const DOCMESH={}; placeDocs();
/* ---------- house threats (after each trip to the other side) ---------- */
function houseThreats(){ if(dimName!=='real')return; clearEnemies();
  if(S.o1done){ [['hollow',-1,0,-7,{x:0,z:-6}],['hollow',10,0,6,{x:10,z:6}],['crawler',-10,0,-6,{x:-10,z:-6}]].forEach(([t,x,y,z,h],i)=>{ if(!(S.killed||{})['a'+i]){ const e=spawnEnemy(t,x,z,y,h); e.tag='a'+i; e.state='chase'; e.g.position.y=y; } }); }
  if(S.o2done){ [['hollow',0,4,-6,{x:0,z:-6}],['crawler',-10,4,-4,{x:-10,z:-4}],['crawler',10,-4,-11,{x:10,z:-11}],['brute',10,-4,-12,{x:10,z:-12}]].forEach(([t,x,y,z,h],i)=>{ if(!(S.killed||{})['b'+i]){ const e=spawnEnemy(t,x,z,y,h); e.tag='b'+i; e.state='chase'; e.g.position.y=y; } }); }
  else if(S.jewel){ [['crawler',10,-4,-12,{x:10,z:-12}],['crawler',8,-4,-9,{x:8,z:-9}]].forEach(([t,x,y,z,h],i)=>{ if(!(S.killed||{})['c'+i]){ const e=spawnEnemy(t,x,z,y,h); e.tag='c'+i; e.state='chase'; e.g.position.y=y; } }); }
  [[-12,0,8.6,'ammo'],[13,0,-9,'med'],[0,4,-1.5,'ammo'],[-14,4,-9,'shells'],[13,4,9,'med'],[17,-4,-15,'ammo'],[6,-4,-7,'shells'],[-7,0,-9,'shells']].forEach(([x,y,z,k],i)=>{ if(!(S.taken||{})[i]){ const p=spawnPickup(k,x,z,y); p.idx=i; } }); }
/* apartment beats */
async function aptNext(step){ const tok=runTok, ok=()=>tok===runTok;
  if(step==='tv'){ await wait(5); if(!ok())return; A.silence(2.5); await wait(2.2); if(!ok())return; tvOn=true; G.obj.tv.material=new THREE.MeshBasicMaterial({map:tvTex}); PL[1].userData.base=.9; stopStatic=A.staticLoop(A.pan(-1.5,.9,-2.6,1.5)); flick(.6); await wait(1); say('tv'); objective('Turn off the TV'); }
  if(step==='knock'){ await wait(4); if(!ok())return; A.silence(3); await wait(2.5); if(!ok())return; A.at(-7,1.3,0,p=>A.knock(p,3)); await wait(1.4); S.knocked=true; await say('knock'); objective('Answer the door'); await wait(6); if(ok()&&!S.aptDoor)A.at(-7,1.3,0,p=>A.knock(p,4)); }
}
/* ---------- triggers + fake-outs ---------- */
let scareCD=20, figT=0;
function looking(x,z,deg){ const v=new THREE.Vector2(x-P.pos.x,z-P.pos.z).normalize(), f=new THREE.Vector2(-Math.sin(P.yaw),-Math.cos(P.yaw)); return v.dot(f)>Math.cos(deg*PI/180); }
function curRoom(){ if(dimName!=='real')return null; for(const r of G.mansion.rooms){ if(P.pos.x>r.x0&&P.pos.x<r.x1&&P.pos.z>r.z0&&P.pos.z<r.z1){ if(r.ramp||Math.abs(P.y-r.y)<1.8||(r.id==='foyer'&&P.y<5))return r; } } return null; }
function triggers(dt){ if(mode!=='play')return; const x=P.pos.x,z=P.pos.z;
  if(dimName==='apt'){ if(!S.t_wake){ S.t_wake=true; (async()=>{ await wait(2.5); say('apt_wake'); await wait(5); if(dimName!=='apt')return; S.ringing=true; stopRing=A.ring(A.pan(.45,.9,.35,1.5)); objective('Answer the phone'); })(); } return; }
  if(dimName!=='real')return;
  const rm=curRoom(); if(rm){ S.vis=S.vis||{}; if(!S.vis[rm.id]){ S.vis[rm.id]=1; const n=$('room'); n.textContent=rm.name; n.style.opacity=1; setTimeout(()=>n.style.opacity=0,2600); } }
  if(!S.t_road&&z<60){ S.t_road=true; say('road'); A.at(-20,8,44,p=>A.crow(p)); }
  if(!S.t_cat&&z<36){ S.t_cat=true; catAt('real',5.2,21.6,-1.2); setTimeout(()=>say('cat'),1500); }
  if(S.t_cat&&!S.t_catGone&&catS.dim==='real'&&!catS.to&&Math.hypot(x-5.2,z-21.6)<6){ S.t_catGone=true; catRun(-26,10,5); }
  if(S.winPending&&z>13&&looking(-8.5,10,25)){ S.winPending=false; A.silence(3); setTimeout(()=>{ const f=G.obj.winFigure; f.visible=true; A.sting(); flick(1.2); setTimeout(()=>say('window'),900); setTimeout(()=>{f.visible=false},2300); },1400); }
  if(S.doorOpen&&!S.t_enter&&z<8.5&&z>0&&Math.abs(x)<4.5&&P.y<1){ S.t_enter=true; say('enter'); setTimeout(()=>{ if(P.pos.z<9&&dimName==='real'){ A.silence(2); setTimeout(()=>{ setDoor(G.obj.frontDoor,false,false); A.slam(A.pan(0,1.3,10)); flick(.8); setTimeout(()=>setDoor(G.obj.frontDoor,true),2500); },1200); } },4200); objective('Search the house'); }
  if(!S.t_kitchen&&S.t_enter&&rm&&rm.id==='kitchen'){ S.t_kitchen=true; showGhost(9.5,-4.45,0,'sit',.3); A.whisper(A.pan(9.5,1.2,-4.4)); say('mugs').then(()=>setTimeout(hideGhost,1200)); }
  if(!S.t_mirror&&S.t_enter&&rm&&rm.id==='hall'){ S.t_mirror=true; say('mirror'); setTimeout(()=>{ showGhost(0,-9.2,0,'stand',.22); say('echo_m').then(()=>hideGhost()); },3500); if(!W.has.poker)objective('Find something to defend yourself with'); else objective('Pull the sheet off the mirror'); }
  if(!S.t_upstairs&&P.y>3.5){ S.t_upstairs=true; setTimeout(()=>A.at(-10,4.5,-5,p=>A.slam(p)),2500); }
  if(!S.t_cellar&&P.y<-3){ S.t_cellar=true; A.silence(3); }
  if(S.o1done&&!S.e_din&&rm&&rm.id==='dining'){ S.e_din=true; A.silence(6); showGhost(10,4.4,0,'stand',.3); say('echo_din_m').then(()=>say('echo_din_e')).then(()=>{ A.at(10,1,6,p=>A.slam(p)); flick(.6); hideGhost(); }); }
  if(S.o2done&&!S.e_stairs&&rm&&rm.id==='foyer'&&P.y<1){ S.e_stairs=true; A.silence(5); showGhost(-1,1.2,PI,'stand',.3,4); say('echo_stairs_m').then(()=>hideGhost()); }
  if(S.photo&&!S.e_door&&rm&&rm.id==='foyer'&&P.y<1){ S.e_door=true; A.silence(8); say('echo_door_e').then(()=>{ showGhost(0,8.6,0,'stand',.32); return say('echo_door_m'); }).then(()=>{ setDoor(G.obj.frontDoor,false,false); A.slam(A.pan(0,1.3,10)); flick(1); hideGhost(); setTimeout(()=>setDoor(G.obj.frontDoor,true),3000); }); }
  if(S.backOpen&&!S.t_garden&&z<-11&&P.y>-1){ S.t_garden=true; say('garden'); A.at(10,6,-22,p=>A.crow(p)); }
  if(S.t_garden&&!S.t_swing&&Math.hypot(x-8,z+20)<6&&P.y>-1){ S.t_swing=true; showGhost(8,-20,PI,'sit',.35); ghost.swing=true; say('swing_m').then(()=>say('swing')).then(()=>{hideGhost();ghost.swing=false}); }
  if(S.photo&&S.backOpen&&!S.t_catWell&&z<-14&&P.y>-1){ S.t_catWell=true; catAt('real',1.8,-26.4,-2.2); }
  if(S.t_dining&&!S.t_chairs&&!(rm&&rm.id==='dining')&&!looking(10,6,60)){ S.t_chairs=true; G.obj.diningChairs.forEach(c=>{ c.rotation.y=Math.atan2(5-c.position.x,6-c.position.z); }); }
  if(!S.t_dining&&rm&&rm.id==='dining')S.t_dining=true;
  if(S.t_chairs&&!S.t_chairs2&&rm&&rm.id==='dining'){ S.t_chairs2=true; A.creak(A.pan(10,1,6)); }
  if(S.o1done&&!S.t_port&&!(rm&&rm.id==='hall')){ S.t_port=true; G.obj.portraits.forEach(p=>p.rotation.z=PI); }
  if(S.jewel&&!S.t_rock&&rm&&rm.id==='nursery'){ S.t_rock=true; G.obj.rocker.userData.rock=true; A.creak(A.pan(-7,4.5,4)); }
}
function fakeouts(dt){ if(mode!=='play'||dimName!=='real')return; scareCD-=dt;
  if(shadowFig.visible){ figT-=dt; const v=new THREE.Vector2(shadowFig.position.x-P.pos.x,shadowFig.position.z-P.pos.z); if(looking(shadowFig.position.x,shadowFig.position.z,32)||figT<=0||v.length()<3){ shadowFig.visible=false; if(figT>0)A.whisper(A.pan(shadowFig.position.x,shadowFig.position.y+1.6,shadowFig.position.z)); } }
  if(scareCD>0||!S.t_road)return; scareCD=rand(24,42); const r=Math.random();
  if(r<.32){ const side=Math.random()<.5?1:-1, ang=P.yaw+side*rand(55,68)*PI/180, d=rand(5,9), fx=P.pos.x-Math.sin(ang)*d, fz=P.pos.z-Math.cos(ang)*d, o=new THREE.Vector3(P.pos.x,P.y+1.5,P.pos.z), dir=new THREE.Vector3(fx-P.pos.x,0,fz-P.pos.z).normalize();
    if(rayWall(o,dir,d)>=d-.3&&Math.abs(groundY(fx,fz,P.y)-P.y)<.3){ shadowFig.position.set(fx,P.y,fz); shadowFig.rotation.y=Math.atan2(P.pos.x-fx,P.pos.z-fz); shadowFig.visible=true; figT=3.5; } }
  else if(r<.5&&inHouse()&&P.y<2) A.footsAbove(P.pos.x+rand(-3,3),P.pos.z+rand(-3,3));
  else if(r<.62&&inHouse()) A.pipes(P.pos.x+rand(-4,4),P.y+2.5,P.pos.z+rand(-4,4));
  else if(r<.75){ const a=P.yaw+PI+rand(-.3,.3); A.breathAt(P.pos.x-Math.sin(a)*1.2,P.y+1.6,P.pos.z-Math.cos(a)*1.2); }
  else if(r<.87){ A.at(P.pos.x+rand(-15,15),P.y+1.5,P.pos.z+rand(-15,15),p=>A.slam(p)); }
  else { flick(1.5); LAMPOFF=4; }
}
/* ---------- lamps: three real lights follow you through the house ---------- */
let LAMPOFF=0, lampT=0;
function updLamps(dt){ if(dimName!=='real')return; LAMPOFF=Math.max(0,LAMPOFF-dt); lampT-=dt; if(lampT>0)return; lampT=.25;
  const L=G.lamps.filter(l=>l.base>0&&Math.abs(l.y-(P.y+1.5))<5).sort((a,b)=>Math.hypot(a.x-P.pos.x,a.z-P.pos.z)-Math.hypot(b.x-P.pos.x,b.z-P.pos.z)).slice(0,3);
  PL.forEach((pl,i)=>{ const l=L[i]; if(l){ pl.position.set(l.x,l.y,l.z); pl.color.set(l.color); pl.distance=l.fire?8:l.porch?13:9; pl.userData.base=LAMPOFF>0&&!l.porch?0:l.base; pl.userData.flk=l.flick; } else pl.userData.base=0; });
  G.lamps.forEach(l=>{ if(l.bulb)l.bulb.material.color.setScalar(l.base>0&&LAMPOFF<=0?.9:.06); }); }
/* ambience */
let ambT={};
function ambience(dt){ const due=(k,a,b)=>{ ambT[k]=(ambT[k]==null?rand(a,b):ambT[k])-dt; if(ambT[k]<=0){ambT[k]=rand(a,b);return true} return false; };
  if(dimName==='apt'){ if(due('tick',1,1))A.at(6.95,1.6,0,p=>A.tick(p,(gt|0)%2)); if(due('thunder',25,50)){ A.thunder(); postU.flash.value=.25; } return; }
  if(dimName==='real'){ const ih=inHouse(); A.mix(ih?(P.y<-1?{droneG:.04,subG:.05,humG:.03}:{windG:.02,roofG:.03,droneG:.035,subG:.03}):CFG.real.mix);
    if(ih&&due('tick',1,1)){ const c=G.obj.clockPos; A.at(c.x,c.y,c.z,p=>A.tick(p,(gt|0)%2),1.2); }
    if(ih&&Math.hypot(P.pos.x+14,P.pos.z-6)<9&&P.y<1&&due('fire',.5,1.2))A.at(-14,.5,6,p=>A.crackle(p),1);
    if(!ih&&due('owl',14,30)){ const a=rand(0,PI*2); A.owl(P.pos.x+Math.cos(a)*25,9,P.pos.z+Math.sin(a)*25); }
    if(!ih&&due('crow',18,40)){ const a=rand(0,PI*2); A.at(P.pos.x+Math.cos(a)*20,10,P.pos.z+Math.sin(a)*20,p=>A.crow(p)); }
    if(due('branch',8,18)){ const a=rand(0,PI*2); A.at(P.pos.x+Math.cos(a)*12,P.y+4,P.pos.z+Math.sin(a)*12,p=>A.creak(p)); }
    if(due('thunder',40,90)&&P.y>-1){ A.thunder(); postU.flash.value=ih?.08:.3; hemi.intensity+=1.5; }
    return; }
  if(due('scrape',6,14)){ const a=rand(0,PI*2); A.scrape(P.pos.x+Math.cos(a)*14,2,P.pos.z+Math.sin(a)*14); }
  if(due('scream',15,30)){ const a=rand(0,PI*2); A.scream(P.pos.x+Math.cos(a)*30,4,P.pos.z+Math.sin(a)*30); }
  if(due('behind',18,35)){ const a=P.yaw+PI; A.breathAt(P.pos.x-Math.sin(a)*1.3,1.6,P.pos.z-Math.cos(a)*1.3); }
}
/* ================= other-side scripts ================= */
async function enterOther(name,retry){ runTok++; const tok=runTok, ok=()=>tok===runTok; waiters.length=0;
  if(!retry){ mode='trans'; A.teleport(); whiteFlash(); flick(1); await fadeOut(900); }
  else await fadeOut(300);
  setDim(name,G.dims[name].spawn); sync(); if(!retry)snap(); P.hp=100; updHud(); if(!W.cur&&W.has.poker)equip('poker'); mode='play'; fadeIn(1400); catS.dim=null; cat.group.visible=false; hideGhost();
  const ws=(list)=>{ A.silence(1.6); const sp=[...G.dims[name].spawns].sort(()=>Math.random()-.5); list.forEach(([t,n])=>{for(let i=0;i<n;i++){const s=sp.pop()||pick(G.dims[name].spawns);setTimeout(()=>{if(ok())spawnEnemy(t,s[0]+rand(-1,1),s[1]+rand(-1,1))},1600+i*500+Math.random()*400)}}); };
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
function goal(){ const d=S.doors||{}; if(!W.has.poker)return 'Find something to defend yourself with'; if(!S.o1done)return 'The covered mirror in the back hall'; if(!d.g_study)return 'The locked study upstairs. Four digits'; if(!S.o2done)return 'Something waits under the black water upstairs'; if(!S.clock)return 'The grandfather clock in the foyer'; if(!S.books)return 'The library. Four books, one empty shelf'; if(!S.piano)return 'The piano in the living room'; if(!S.jewel)return 'The master bedroom upstairs'; if(!S.power)return 'The cellar'; if(!S.photo)return 'The darkroom'; if(!S.backOpen)return 'Cut the chain on the back door'; return 'The well in the back garden'; }
async function leaveOther(name){ mode='trans'; A.teleport(); whiteFlash(); await fadeOut(900);
  if(name==='o1'){ S.o1done=true; setDim('real',{x:-3.4,z:-2.6,yaw:-PI/2}); }
  if(name==='o2'){ S.o2done=true; setDim('real',{x:10.5,z:-6.5,y:4,yaw:PI/2}); }
  sync(); houseThreats(); objective(goal()); setTimeout(()=>{ if(name==='o1')say('house_changed'); },7500); mode='play'; A.silence(6); A.tinnitus(); P.daze=1; fadeIn(4000); P.hp=100; updHud(); save('real'); setTimeout(()=>say('back'),3200); }
async function ending(){ mode='cine'; runTok++; await fadeOut(1800); $('hud').style.display='none'; setDim('dawn',{x:6,z:-14.5,yaw:0}); sync(); G.obj.chain.visible=false;
  P.yaw=Math.atan2(-(7-5.2),-(-18+12.5)); P.yaw=Math.atan2(-(7-5.2),(12.5-18)*-1)*-1; lookAt(8,1.1,-20);
  showGhost(8,-20,PI,'sit',.42); ghost.swing=true; catAt('real',9.6,-18.4,-2.4); Object.values(VMS).forEach(m=>m.visible=false);
  await fadeIn(2500); await say('end1'); named=true; await say('end2'); await say('end3'); if(S.allDocs)await say('docs_all'); await say('choice');
  const pickEnd=await new Promise(res=>{ if(document.exitPointerLock)document.exitPointerLock(); const p=$('puz'); p.innerHTML='<div class="pbox"><h3>What do you do?</h3><div class="row"><button data-e="A" class="go">Let her go</button><button data-e="B">Keep coming back</button></div></div>'; p.style.display='flex'; p.onclick=e=>{ const v=e.target.dataset&&e.target.dataset.e; if(v){ p.style.display='none'; p.onclick=null; res(v); } }; });
  if(pickEnd==='A'){ await say('endA_m'); hideGhost(); await say('endA_e'); } else { await say('endB_e'); await say('endB_m'); A.at(P.pos.x,1,P.pos.z+3,p=>A.ring(p)); }
  await new Promise(r=>setTimeout(r,1800)); hideGhost(); await fadeOut(2500);
  try{localStorage.removeItem('hollow.save')}catch(e){} mode='end'; if(document.exitPointerLock)document.exitPointerLock();
  $('endTitle').textContent=pickEnd==='A'?'Ending: Dawn':'Ending: The Light Stays On'; $('endNote').textContent=(S.allDocs?'Every memory found. ':'Memories found: '+Object.keys(S.docs||{}).length+' of '+DOCS.length+'. ')+(pickEnd==='A'?'He let go of the rope.':'Somewhere, a phone is ringing.'); $('end').style.display='flex'; A.mix({}); }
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
async function flashbacks(panels,lines,after){ mode='intro'; $('prompt').style.opacity=0; fb.style.display='block'; $('skip').style.display='block'; $('title').style.display='none'; $('hud').style.display='none';
  let skip=false; const sk=e=>{ if(e.code==='Escape'){skip=true;stopVO()} else if(e.code==='Space'){stopVO()} }; addEventListener('keydown',sk);
  let cur=panels[0],t0=performance.now(),flashA=0,run=true;
  const drawFB=()=>{ if(!run)return; const t=(performance.now()-t0)/1000; fx.save(); const k=1+t*.01; fx.translate(FW/2,FH/2); fx.scale(k,k); fx.translate(-FW/2,-FH/2); FBA[cur](fx,t); fx.restore(); fx.fillStyle='rgba(120,90,50,.12)'; fx.fillRect(0,0,FW,FH);
    fx.fillStyle='rgba(255,255,255,.08)';for(let i=0;i<220;i++)fx.fillRect(Math.random()*FW,Math.random()*FH,1.5,1.5); if(Math.random()<.04){fx.fillStyle='rgba(255,255,255,.18)';fx.fillRect(0,0,FW,FH)}
    const vg=fx.createRadialGradient(FW/2,FH/2,200,FW/2,FH/2,760);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.85)');fx.fillStyle=vg;fx.fillRect(0,0,FW,FH);
    if(flashA>0){fx.fillStyle=`rgba(255,255,255,${flashA})`;fx.fillRect(0,0,FW,FH);flashA=Math.max(0,flashA-.04)} requestAnimationFrame(drawFB); };
  $('fade').style.transition='opacity 1.5s'; $('fade').style.opacity=0; drawFB();
  for(let i=0;i<panels.length&&!skip;i++){ cur=panels[i]; t0=performance.now(); flashA=.9; A.whisper(); if(panels[i]===3){A.slam();A.nz(1.5,.5,'highpass',1200);A.thunder()} if(panels[i]===1)A.mix({rainG:.05,humG:.03}); await Promise.race([say(lines[i]),until(()=>skip)]); await Promise.race([new Promise(r=>setTimeout(r,900)),until(()=>skip)]); }
  removeEventListener('keydown',sk); stopVO(); await fadeOut(1200); run=false; fb.style.display='none'; $('skip').style.display='none'; after(); }
/* ================= start / continue ================= */
function startApt(){ runTok++; S={}; $('title').style.display='none'; $('hud').style.display='block'; setDim('apt',G.dims.apt.spawn); sync(); P.light=false; mode='play'; fadeIn(3500); updHud(); setTimeout(()=>controlsCard(),4000); }
function startReal(fresh){ runTok++; $('title').style.display='none'; $('hud').style.display='block'; setDim('real',G.dims.real.spawn); sync(); snap(); P.light=true; mode='play';
  let b=1; const un=setInterval(()=>{b-=.02;postU.fear.value=Math.max(0,b);if(b<=0)clearInterval(un)},60);
  fadeIn(3500); updHud(); if(fresh){ setTimeout(()=>say('wake'),1800); setTimeout(()=>objective('Follow the light through the trees'),5000); } }
function contGame(){ const s=saved; S=s.S||{}; named=true; W.has=s.has; W.ammo=s.ammo; W.cur=null; if(s.cur)equip(s.cur); A.init(); lockPointer(); $('title').style.display='none'; $('hud').style.display='block';
  INV=s.inv||[]; if(INV.includes('radio'))A.radioOn(); NOTES.length=0; NOTES.push(...(s.notes||[])); setDim('real',{x:s.pos[0],z:s.pos[1],yaw:s.pos[2],y:s.pos[3]||0}); sync(); houseThreats(); snap(); P.hp=s.hp||100; P.light=true; mode='play'; fadeIn(1500); updHud(); objective(goal()); }
function controlsCard(){ const h=$('hint'); h.innerHTML='WASD move · Mouse look · Shift run · E interact · F flashlight · I inventory · M map · Tab goal'; h.style.display='block'; setTimeout(()=>h.style.display='none',9000); }
$('begin').onclick=()=>{ A.init(); lockPointer(); startApt(); };
$('cont').onclick=contGame;
$('again').onclick=()=>location.reload();
const SET={sens:1,inv:false,fov:62,bob:true,voice:'full'}; try{Object.assign(SET,JSON.parse(localStorage.getItem('hollow.set')||'{}'))}catch(e){}
function applySet(){ sens=SET.sens; camera.fov=SET.fov; camera.updateProjectionMatrix(); document.querySelectorAll('[data-set]').forEach(el=>{ const k=el.dataset.set; if(el.type==='checkbox')el.checked=!!SET[k]; else el.value=SET[k]; }); try{localStorage.setItem('hollow.set',JSON.stringify(SET))}catch(e){} }
document.querySelectorAll('[data-set]').forEach(el=>el.addEventListener('input',()=>{ const k=el.dataset.set; SET[k]=el.type==='checkbox'?el.checked:el.tagName==='SELECT'?el.value:+el.value; applySet(); }));
applySet();
$('resume').onclick=()=>{ paused=false; $('pause').style.display='none'; lockPointer(); };
/* ================= input ================= */
function lockPointer(){ const c=renderer.domElement; if(noLock||!c.requestPointerLock)return; try{ const p=c.requestPointerLock(); if(p&&p.catch)p.catch(()=>{noLock=true;hint()}); }catch(e){noLock=true;hint()} }
function hint(){ const h=$('hint'); h.textContent='Mouse capture is blocked here. Push the mouse toward a screen edge to keep turning, or use the arrow keys.'; h.style.display='block'; setTimeout(()=>h.style.display='none',8000); }
document.addEventListener('pointerlockerror',()=>{noLock=true;hint()});
document.addEventListener('pointerlockchange',()=>{ locked=document.pointerLockElement===renderer.domElement; if(!locked&&mode==='play'&&!noLock&&!paused){ paused=true; $('pause').style.display='flex'; } });
let mouseX=.5; const look={x:0,y:0};
document.addEventListener('mousemove',e=>{ mouseX=e.clientX/innerWidth; if(mode!=='play'||paused)return; if(!locked&&!noLock)return; look.x+=e.movementX; look.y+=e.movementY; });
renderer.domElement.addEventListener('mousedown',e=>{ if(mode!=='play')return; if(!locked&&!noLock){lockPointer();return} if(e.button===0){keys.Mouse0=true;attack()} });
addEventListener('mouseup',e=>{ if(e.button===0)keys.Mouse0=false; });
addEventListener('keydown',e=>{ keys[e.code]=true; if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault();
  if(mode==='note'){ if(['KeyE','Escape','Enter','Space'].includes(e.code))closeNote(); return; }
  if(mode==='puz'){ if(e.code==='Escape'||e.code==='KeyI'||e.code==='KeyM')closePanel(); else if(pianoFn&&/^Digit[1-7]$/.test(e.code))pianoFn('CDEFGAB'[+e.code.slice(5)-1]); return; }
  if(mode==='pad'){ if(e.code==='Escape')closePad(); else if(e.code==='Backspace')padKey('⌫'); else if(e.code==='Enter')padKey('OK'); else if(/^\d$/.test(e.key))padKey(e.key); return; }
  if(mode!=='play')return;
  if(e.code==='Escape'&&noLock){ paused=!paused; $('pause').style.display=paused?'flex':'none'; }
  if(paused)return;
  if(e.code==='KeyE'||e.code==='Space'){ const it=nearItem(); if(it)it.act(); }
  if(e.code==='KeyF'){ P.light=!P.light; A.click(); }
  if(e.code==='Tab'){ objective(goal()); showObjective(); }
  if(e.code==='KeyI'){ openInv(); }
  if(e.code==='KeyM'){ if(dimName==='real')openMap(); else toast('There is no map of this place.'); }
  if(e.code==='KeyR')reload();
  if(e.code==='Digit1')equip('poker'); if(e.code==='Digit2')equip('pistol'); if(e.code==='Digit3')equip('shotgun');
  if(e.code==='KeyQ'){ const o=['poker','pistol','shotgun'].filter(k=>W.has[k]); if(o.length)equip(o[(o.indexOf(W.cur)+1)%o.length]); }
});
addEventListener('keyup',e=>{keys[e.code]=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
addEventListener('wheel',e=>{ if(mode!=='play')return; const o=['poker','pistol','shotgun'].filter(k=>W.has[k]); if(o.length>1)equip(o[(o.indexOf(W.cur)+(e.deltaY>0?1:o.length-1))%o.length]); });
/* ================= main update ================= */
const promptEl=$('prompt');
function fearLevel(){ let f=0; enemies.forEach(e=>{ if(!e.dead){ const d=Math.hypot(e.g.position.x-P.pos.x,e.g.position.z-P.pos.z); f=Math.max(f,clamp(1-d/14,0,1)); } }); if(dimName.startsWith('o'))f=Math.max(f,.25); if(shadowFig.visible)f=Math.max(f,.35); return f; }
function update(dt){
  gt+=dt; for(let i=waiters.length-1;i>=0;i--){ if(waiters[i].fn()){ const w=waiters[i]; waiters.splice(i,1); w.res(); } }
  // look (mouse delta applied with gentle smoothing; edge-turn fallback)
  const lx=look.x*.0016*sens, ly=look.y*.0016*sens*(SET.inv?-1:1); look.x=look.y=0; P.yaw-=lx; P.pitch=clamp(P.pitch-ly,-1.4,1.4);
  if(noLock){ if(mouseX<.06)P.yaw+=dt*1.6*(1-mouseX/.06); if(mouseX>.94)P.yaw-=dt*1.6*((mouseX-.94)/.06); }
  if(keys.ArrowLeft)P.yaw+=dt*1.8; if(keys.ArrowRight)P.yaw-=dt*1.8; if(noLock){ if(keys.ArrowUp)P.pitch=Math.min(1.4,P.pitch+dt*1.4); if(keys.ArrowDown)P.pitch=Math.max(-1.4,P.pitch-dt*1.4); }
  // movement with inertia; limp when hurt
  const f=new THREE.Vector3(-Math.sin(P.yaw),0,-Math.cos(P.yaw)), r=new THREE.Vector3(Math.cos(P.yaw),0,-Math.sin(P.yaw));
  let mx=0,mz=0; if(keys.KeyW||(!noLock&&keys.ArrowUp))mz++; if(keys.KeyS||(!noLock&&keys.ArrowDown))mz--; if(keys.KeyD)mx++; if(keys.KeyA)mx--;
  const moving=!!(mx||mz); if(P.stam<=0)P.tired=true; if(P.tired&&P.stam>.35)P.tired=false;
  const hurtK=P.hp<35?.72:1, run=(keys.ShiftLeft||keys.ShiftRight)&&moving&&!P.tired&&mz>0&&dimName!=='apt', sp=(run?5.4:2.9)*hurtK;
  const tv=moving?f.clone().multiplyScalar(mz).add(r.clone().multiplyScalar(mx)).normalize().multiplyScalar(sp):new THREE.Vector3();
  P.vel.lerp(tv,Math.min(1,dt*(moving?9:12))); P.pos.addScaledVector(P.vel,dt); const spd=P.vel.length();
  if(spd>.3){ P.bob+=dt*spd*2.5*(P.hp<35?.8:1); P.stepT-=dt*spd/2.9; if(P.stepT<=0){ const surf=dimName==='o2'?'water':(inHouse()||dimName==='apt'||dimName==='o1')?'wood':(dimName==='real'&&Math.abs(P.pos.x)<1.5&&P.pos.z>8&&P.pos.z<31)?'gravel':'soft'; A.step(surf); P.stepT=.52; } }
  P.stam=run?Math.max(0,P.stam-dt*.2):Math.min(1,P.stam+dt*.14);
  collide(P.pos,.32); if(dimName==='real'){ P.pos.x=clamp(P.pos.x,-115,115); P.pos.z=clamp(P.pos.z,-115,115); }
  { const gy=groundY(P.pos.x,P.pos.z,P.y); if(gy>=P.y-.02){ P.y=lerp(P.y,gy,Math.min(1,dt*14)); P.vy=0; } else { P.vy-=18*dt; P.y=Math.max(gy,P.y+P.vy*dt); if(P.y===gy&&P.vy<-9){ hurt(10); A.thud(); } if(P.y===gy)P.vy=0; } }
  // camera
  P.shake=Math.max(0,P.shake-dt); P.hurtT-=dt; const fear=fearLevel(); P.fear=lerp(P.fear||0,fear,dt*2);
  const bobA=SET.bob?.035:.01, bob=Math.sin(P.bob)*bobA*Math.min(1,spd/2.9), sh=P.shake*.08, limp=P.hp<35?Math.sin(P.bob*.5)*.04:0;
  camera.position.set(P.pos.x+rand(-sh,sh),P.y+1.62+bob+rand(-sh,sh)-Math.abs(limp)*.5,P.pos.z); camera.rotation.set(P.pitch,P.yaw,(SET.bob?Math.sin(P.bob*.5)*.006:0)+limp*.6);
  // lights
  flickerT=Math.max(0,flickerT-dt); const fl=flickerT>0?(Math.random()<.5?0:rand(.2,1)):1; flash.intensity=P.light?2.8*fl:0; beam.visible=P.light&&fl>.1; beam.material.opacity=(dimName==='apt'?.02:.05)*fl;
  PL.forEach((l,i)=>{ const base=l.userData.base||0; let k=dimName.startsWith('o')?(.7+Math.sin(gt*3+i)*.3):(.9+Math.sin(gt*7+i)*.06); if(dimName==='real'&&l.userData.flk&&Math.random()<.04)k=rand(0,.4); if(dimName==='apt'&&i===2&&Math.random()<.06)k=0; if(dimName==='apt'&&i===1&&tvOn)k=rand(.4,1.2); l.intensity=base*k*(flickerT>0?fl:1); });
  hemi.intensity=lerp(hemi.intensity,CFG[dimName].hemi[2],dt*6); postU.flash.value=Math.max(0,postU.flash.value-dt*1.5);
  // weapons (hands tremble with fear)
  W.cd-=dt; if(W.rel>0){ W.rel-=dt; if(W.rel<=0){ const w=W.cur, am=W.ammo[w], n=Math.min(DEF_W[w].mag-am[0],am[1]); am[0]+=n; am[1]-=n; updHud(); } }
  if(W.cur){ const m=VMS[W.cur], b=m.userData.base, ro=m.userData.rot; W.kick=Math.max(0,W.kick-dt*7); W.anim=W.anim<0?Math.min(0,W.anim+dt*3):Math.max(0,W.anim-dt*3.2);
    const sw=W.cur==='poker'&&W.anim>0?Math.sin((1-W.anim)*PI):0, eq=W.anim<0?-W.anim:0, rl=W.rel>0?Math.sin(clamp(W.rel/DEF_W[W.cur].rel,0,1)*PI):0, tr=(P.fear*.006+(P.hp<35?.006:0));
    m.position.set(b.x+Math.cos(P.bob*.5)*.012*Math.min(1,spd/3)-sw*.25+rand(-tr,tr), b.y+Math.abs(Math.sin(P.bob*.5))*.012*Math.min(1,spd/3)-eq*.3-rl*.15+W.kick*.03+rand(-tr,tr), b.z+W.kick*.07);
    m.rotation.set(ro.x-sw*1.6+W.kick*.25+rl*.6, ro.y+sw*.9, ro.z-sw*.4); }
  muzzle.material.opacity=Math.max(0,muzzle.material.opacity-dt*18);
  if(keys.Mouse0&&W.cur&&W.cur!=='poker'&&W.cur==='pistol'&&false)attack();
  updEnemies(dt); updParts(dt); updPickups(dt); triggers(dt); fakeouts(dt); ambience(dt); updLamps(dt); updBodyMirrors(dt,spd);
  // body: heartbeat + breathing instead of a health bar
  { let nd=99; enemies.forEach(e=>{ if(!e.dead)nd=Math.min(nd,Math.hypot(e.g.position.x-P.pos.x,e.g.position.z-P.pos.z)+Math.abs(e.g.position.y-P.y)*2); }); A.radio(INV.includes('radio')?clamp(1-nd/16,0,1)*.22:0); }
  P.hb=(P.hb||0)-dt; if((P.fear>.3||P.hp<50)&&P.hb<=0){ A.beat(); P.hb=lerp(1.2,.38,Math.max(P.fear,1-P.hp/100)); }
  P.br=(P.br||2)-dt; if((P.fear>.45||P.hp<40||P.stam<.3)&&P.br<=0){ const fast=P.fear>.6||P.hp<30; A.breath(fast); P.br=fast?.9:1.6; }
  P.dmgFx=Math.max(0,(P.dmgFx||0)-dt*1.2); postU.hurt.value=Math.max(P.dmgFx,(1-P.hp/100)*.85+(P.hp<35?Math.sin(gt*3)*.08:0)); P.daze=Math.max(0,(P.daze||0)-dt*.12); postU.fear.value=Math.max(P.fear*.8,P.daze*1.6); postU.time.value=gt;
  P.hp=Math.min(100,P.hp+(P.hp<100&&P.fear<.1?dt*1.2:0));
  // prompt
  const it=mode==='play'?nearItem():null; if(it){ const lab=typeof it.label==='function'?it.label():it.label; promptEl.innerHTML='<kbd>E</kbd>'; promptEl.appendChild(document.createTextNode(lab)); promptEl.style.opacity=1; } else promptEl.style.opacity=0;
  objFade-=dt; if(objFade<=0)$('obj').style.opacity=0; ammoFade-=dt; $('wpn').style.opacity=ammoFade>0?1:0; $('cross').style.opacity=W.cur&&W.cur!=='poker'?.7:0;
  A.listen(camera);
}
function animWorld(dt){ const o=G.obj;
  o.doors.forEach(d=>{ d.pivot.rotation.y=lerp(d.pivot.rotation.y,d.target,Math.min(1,dt*3)); });
  if(o.gate.open){ o.gate.t=Math.min(1,o.gate.t+dt*.45); const e=1-Math.pow(1-o.gate.t,2); o.gate.L.rotation.y=1.3*e; o.gate.R.rotation.y=-1.3*e; }
  o.swing.rotation.x=Math.sin(gt*1.3)*(ghost.swing?.45:.06); if(o.pendulum)o.pendulum.rotation.z=Math.sin(gt*PI)*.18;
  if(o.aptRain)o.aptRain.material.map.offset.y-=dt*.4; if(o.steam)o.steam.material.opacity=lerp(o.steam.material.opacity,S.steam?.85:0,dt*.25); if(o.rocker&&o.rocker.userData.rock)o.rocker.rotation.x=Math.sin(gt*1.6)*.12; if(o.mobile)o.mobile.rotation.y+=dt*.2;
  if(tvOn&&(gframe%2===0)){ const d=tvCtx.createImageData(64,40); for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255} tvCtx.putImageData(d,0,0); tvTex.needsUpdate=true; }
  if(o.bulbs)o.bulbs.forEach((b,i)=>b.material.color.setScalar(i===1?clamp(PL[2].intensity/1.1,.08,1):.85)); if(o.corBulb)o.corBulb.material.color.setScalar(clamp(PL[2].intensity,.05,1));
  if(ghost.group.visible){ ghost.mat.opacity=lerp(ghost.mat.opacity,ghostTarget*(.85+Math.sin(gt*20)*.15),dt*2.5); if(ghostTarget===0&&ghost.mat.opacity<.01)ghost.group.visible=false;
    if(ghost.swing){ const a=o.swing.rotation.x; ghost.group.position.set(8,3.1-Math.cos(a)*2.5-.35,-20+Math.sin(a)*2.5); ghost.group.rotation.set(0,PI,0); } }
  if(dimName==='o1'&&o.o1float)o.o1float.forEach(f=>{ f.m.rotation.x+=f.s*dt; f.m.rotation.y+=f.s*.7*dt; f.m.position.y+=Math.sin(gt+f.b)*.004; });
  if(o.o1pistol.visible)o.o1pistol.rotation.y+=dt; if(o.o2shotgun.visible)o.o2shotgun.rotation.y+=dt*.8;
  [o.o1portal,o.o2portal].forEach(p=>{ if(p.visible)p.userData.plane.material.opacity=.7+Math.sin(gt*4)*.2; });
  if(catS.to){ const g=cat.group, v=catS.to.clone().sub(g.position); const d=v.length(); if(d<.1){catS.to=null; if(Math.hypot(g.position.x+22,g.position.z-8)<1)g.visible=false;} else { v.normalize(); g.position.addScaledVector(v,Math.min(d,catS.spd*dt)); g.rotation.y=Math.atan2(v.x,v.z); g.position.y=Math.abs(Math.sin(gt*14))*.05; } }
  cat.tail.rotation.z=Math.sin(gt*2)*.4; if(catS.dim&&catS.dim!==dimName)cat.group.visible=false;
  o.porchBulb.material.color.setScalar(PL[0].intensity>.5?1:.3);
}
let last=performance.now(), gframe=0;
function loop(now){ const dt=Math.min(.05,(now-last)/1000); last=now; gframe++; postU.time.value+=dt;
  if(mode==='title'){ const t=now/1000; camera.position.set(Math.sin(t*.05)*10+4,2.2,26+Math.cos(t*.05)*2); camera.lookAt(0,3.4,0); flash.intensity=0; beam.visible=false; animWorld(dt); postU.hurt.value=0; postU.fear.value=.15; draw(); }
  else if(mode==='play'&&!paused){ update(dt); animWorld(dt); draw(); }
  else if(mode==='cine'){ gt+=dt; for(let i=waiters.length-1;i>=0;i--){if(waiters[i].fn()){const w=waiters[i];waiters.splice(i,1);w.res()}} camera.position.set(P.pos.x,P.y+1.62,P.pos.z); camera.rotation.set(P.pitch,P.yaw,0); flash.intensity=0; beam.visible=false; postU.hurt.value=0; postU.fear.value=0; animWorld(dt); draw(); }
  else if(mode==='trans'||mode==='dead'||mode==='note'||mode==='pad'||mode==='puz'){ gt+=(mode==='trans'||mode==='note')?dt:0; if(mode==='note'||mode==='trans')for(let i=waiters.length-1;i>=0;i--){if(waiters[i].fn()){const w=waiters[i];waiters.splice(i,1);w.res()}} animWorld(dt); draw(); }
  else if(mode==='intro'){ gt+=dt; for(let i=waiters.length-1;i>=0;i--){if(waiters[i].fn()){const w=waiters[i];waiters.splice(i,1);w.res()}} }
  requestAnimationFrame(loop); }

/* ================= Blender models, mirrors, Elias's body ================= */
G.models={}; const MODEL_LIST=['swaddled','shroud','driver','bride','elias','pistol','shotgun','poker','cat','chair','armchair']; const MFILE={hollow:'swaddled',crawler:'shroud',brute:'driver',mourner:'bride'};
const MIRRORS=[]; let eliasBody=null, eliasB={};
function onModels(){ const M2=G.models;
  ['poker','pistol','shotgun'].forEach(k=>{ if(!M2[k])return; const vm=VMS[k]; while(vm.children.length)vm.remove(vm.children[0]); const c=M2[k].clone(); c.traverse(o=>{ if(o.isMesh){ o.material=o.material.clone(); o.material.fog=false; o.castShadow=false; } }); vm.add(c); });
  [['pistol',G.obj.o1pistol],['shotgun',G.obj.o2shotgun]].forEach(([k,o])=>{ if(!M2[k])return; while(o.children.length)o.remove(o.children[0]); o.add(M2[k].clone()); });
  if(M2.cat){ while(cat.group.children.length)cat.group.remove(cat.group.children[0]); cat.group.add(M2.cat.clone()); cat.tail=new THREE.Object3D(); }
  if(M2.chair)G.obj.diningChairs.forEach(ch=>{ ch.children.forEach(c=>c.visible=false); ch.add(M2.chair.clone()); });
  if(M2.armchair)[[-12.5,8,.8],[-7,7.5,-.9]].forEach(([x,z,ry])=>{ const a=M2.armchair.clone(); a.position.set(x,0,z); a.rotation.y=ry; G.dims.real.group.add(a); });
  if(M2.elias&&THREE.SkeletonUtils){ eliasBody=THREE.SkeletonUtils.clone(M2.elias); eliasBody.traverse(o=>{ o.layers.set(1); if(o.isBone){eliasB[o.name]=o;o.userData.rest=o.quaternion.clone();} if(o.isMesh)o.frustumCulled=false; }); scene.add(eliasBody); }
  if(THREE.Reflector){ [[-4.77,1.25,-2.6,PI/2,1.2,2.2,0],[14.8,5.8,-4,-PI/2,1.1,1,4],[-6,5.35,-9.61,0,1,1.1,4]].forEach(([x,y,z,ry,w,h,f])=>{ const m=new THREE.Reflector(new THREE.PlaneGeometry(w,h),{textureWidth:512,textureHeight:Math.round(512*h/w),color:0x9a9a9a,clipBias:.003}); m.position.set(x,y,z); m.rotation.y=ry; m.userData.f=f; G.dims.real.group.add(m); MIRRORS.push(m); }); } }
function updBodyMirrors(dt,spd){ MIRRORS.forEach(m=>{ m.visible=dimName==='real'&&Math.abs(P.y-m.userData.f)<2&&Math.hypot(m.position.x-P.pos.x,m.position.z-P.pos.z)<9; });
  if(!eliasBody)return; eliasBody.visible=dimName!=='intro'; eliasBody.position.set(P.pos.x,P.y,P.pos.z); eliasBody.rotation.y=P.yaw+PI;
  const w=P.bob*.5, k=Math.min(1,spd/3); setB(eliasB,'thighL',Math.sin(w)*.5*k,0,0); setB(eliasB,'thighR',-Math.sin(w)*.5*k,0,0); setB(eliasB,'shinL',-Math.max(0,Math.cos(w))*.6*k,0,0); setB(eliasB,'shinR',-Math.max(0,-Math.cos(w))*.6*k,0,0);
  setB(eliasB,'upperarmR',-Math.sin(w)*.35*k,0,0); setB(eliasB,'upperarmL',-1.1,0,.15); setB(eliasB,'forearmL',-.5,0,0); setB(eliasB,'head',-P.pitch*.6,0,0); }
(function loadModels(){ if(!THREE.GLTFLoader)return; const L=new THREE.GLTFLoader(); let n=0; const b=$('begin'), c=$('cont'); b.disabled=true; c.disabled=true;
  const done=()=>{ n++; $('loading').textContent=n<MODEL_LIST.length?`Loading models ${n} / ${MODEL_LIST.length}`:''; if(n===MODEL_LIST.length){ b.disabled=false; c.disabled=false; onModels(); } };
  MODEL_LIST.forEach(nm=>L.load('models/'+nm+'.json',g=>{ g.scene.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.receiveShadow=true; } }); G.models[nm]=g.scene; done(); },undefined,()=>done())); })();
setDim('real',null); sync();  $('fade').style.opacity=0;
requestAnimationFrame(loop);
if(location.hash==='#debug')window.__h={P,S:()=>S,setS:o=>Object.assign(S,o),W,give,enterOther,leaveOther,setDim,sync,enemies,spawnEnemy,G,mode:()=>mode,setMode:m=>mode=m,startReal,startApt,ending,camera,items,nearItem,attack,postU,A,inv:()=>INV,gain,clockPuzzle,bookPuzzle,pianoPuzzle,jewelPuzzle,trayPuzzle,goal,houseThreats,openMap,openInv};
})();
