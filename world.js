/* World building: the real house & grounds, and three "other side" dimensions. */
(() => {
const G = window.G, M = G.M;
G.obj = {}; G.dims = {};
let D = null;
const PI = Math.PI;
function Dim(name){ return { name, group:new THREE.Group(), col:[], spawn:{x:0,z:0,yaw:0} }; }
function add(m){ D.group.add(m); return m; }
function aabb(x,z,w,d,ry=0){ if(Math.abs(Math.sin(ry))>.7){const t=w;w=d;d=t;} return {x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,on:true}; }
function colBox(x,z,w,d,ry=0){ const c=aabb(x,z,w,d,ry); D.col.push(c); return c; }
function box(x,y,z,w,h,d,mat,o={}){ const m=new THREE.Mesh(G.boxGeo(w,h,d,o.s||2),mat); m.position.set(x,y+h/2,z); if(o.ry)m.rotation.y=o.ry; m.castShadow=o.cast!==false; m.receiveShadow=true; (o.parent||D.group).add(m); if(o.col!==false && !o.parent) m.userData.col=colBox(x,z,w,d,o.ry||0); return m; }
function cyl(x,y,z,rt,rb,h,mat,o={}){ const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,o.seg||10,1,!!o.open),mat); m.position.set(x,y+h/2,z); m.castShadow=o.cast!==false; m.receiveShadow=true; (o.parent||D.group).add(m); if(o.col) colBox(x,z,rb*2,rb*2); return m; }
function flat(x,y,z,w,d,mat,s=2){ const m=new THREE.Mesh(G.planeGeo(w,d,s),mat); m.rotation.x=-PI/2; m.position.set(x,y,z); m.receiveShadow=true; add(m); return m; }
function vplane(x,y,z,w,h,mat,ry=0,s=2){ const m=new THREE.Mesh(G.planeGeo(w,h,s),mat); m.position.set(x,y,z); m.rotation.y=ry; add(m); return m; }
const wallX=(z,x0,x1,h,mat,t=.2)=>box((x0+x1)/2,0,z,x1-x0,h,t,mat);
const wallZ=(x,z0,z1,h,mat,t=.2)=>box(x,0,(z0+z1)/2,t,h,z1-z0,mat);

/* ---- reusable models ---- */
const treeParts = (()=>{ const P=[]; const mk=(geo,m)=>P.push({geo,m});
  const tr=new THREE.CylinderGeometry(.1,.38,10,7); tr.translate(0,5,0); mk(tr,new THREE.Matrix4());
  const br=new THREE.CylinderGeometry(.03,.12,3.6,5); br.translate(0,1.8,0);
  [[4.2,.8,0],[5.6,-.9,1.7],[7,.7,3.4],[8.2,-.6,4.8],[3.2,-1.1,2.6]].forEach(([y,rz,ry])=>{ const m=new THREE.Matrix4().compose(new THREE.Vector3(0,y,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,ry,rz)),new THREE.Vector3(1,1,1)); mk(br,m); });
  return P; })();
function forest(list, flip=false, mat=M.bark){ // list of [x,z,yaw,scale,y]
  treeParts.forEach(p=>{ const im=new THREE.InstancedMesh(p.geo,mat,list.length); im.castShadow=false; im.receiveShadow=false;
    const m=new THREE.Matrix4(), q=new THREE.Quaternion();
    list.forEach(([x,z,yaw,s,y=0],i)=>{ q.setFromEuler(new THREE.Euler(flip?PI:0,yaw,0)); m.compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(s,s,s)); m.multiply(p.m); im.setMatrixAt(i,m); });
    add(im); }); }
function chair(x,z,ry,parent){ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry; const o={col:false,parent:g};
  box(0,.45,0,.5,.06,.5,M.darkwood,o); [[-.21,-.21],[.21,-.21],[-.21,.21],[.21,.21]].forEach(([a,b])=>box(a,0,b,.05,.45,.05,M.darkwood,o)); box(0,.51,-.22,.5,.6,.05,M.darkwood,o);
  (parent||D.group).add(g); return g; }
function table(x,z,w,d,ry=0,mat=M.darkwood){ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry; const o={col:false,parent:g};
  box(0,.74,0,w,.06,d,mat,o); [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>box(a*(w/2-.08),0,b*(d/2-.08),.07,.74,.07,mat,o)); add(g); colBox(x,z,w,d,ry); return g; }
G.makeGhost = function(){ // translucent woman, face never seen clearly
  const mat=M.ghost.clone(), g=new THREE.Group(), s=(geo,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m};
  s(new THREE.SphereGeometry(.11,12,10),0,1.56,0);
  const hair=s(new THREE.SphereGeometry(.13,12,10),0,1.45,-.05); hair.scale.set(1.05,2.1,.8);
  s(new THREE.CylinderGeometry(.04,.05,.12,8),0,1.42,0);
  s(new THREE.CylinderGeometry(.12,.16,.5,10),0,1.15,0);
  s(new THREE.ConeGeometry(.42,1.05,14,1,true),0,.52,0);
  const aL=s(new THREE.CylinderGeometry(.03,.025,.6,6),-.19,1.08,0), aR=s(new THREE.CylinderGeometry(.03,.025,.6,6),.19,1.08,0);
  aL.rotation.z=.12; aR.rotation.z=-.12;
  return { group:g, mat, armL:aL, armR:aR };
};
G.makeCat = function(){ const g=new THREE.Group(), m=new THREE.MeshStandardMaterial({color:'#0d0c0f',roughness:.6});
  const s=(geo,x,y,z,sx=1,sy=1,sz=1)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;g.add(o);return o};
  s(new THREE.SphereGeometry(.16,12,10),0,.22,0,1,1,1.9);
  s(new THREE.SphereGeometry(.1,12,10),0,.36,.3);
  const ear=new THREE.ConeGeometry(.04,.09,4); s(ear,-.05,.46,.3); s(ear,.05,.46,.3);
  [[-.07,.18],[.07,.18],[-.07,-.18],[.07,-.18]].forEach(([x,z])=>s(new THREE.CylinderGeometry(.022,.02,.16,5),x,.08,z));
  const tail=s(new THREE.CylinderGeometry(.018,.025,.42,6),0,.42,-.34); tail.rotation.x=-.5;
  const e=new THREE.SphereGeometry(.018,6,6); [-.04,.04].forEach(x=>{const o=new THREE.Mesh(e,M.cateye);o.position.set(x,.38,.39);g.add(o)});
  return { group:g, tail };
};

/* =================== THE REAL WORLD =================== */
function buildReal(){
  D = Dim('real'); G.dims.real = D;
  const HH=3.6, r=G.rng(99);
  const ground=new THREE.Mesh(G.planeGeo(280,280,5),M.grass); ground.rotation.x=-PI/2; ground.receiveShadow=true; add(ground);
  flat(0,.01,76,4.6,92,M.dirt,3); flat(0,.012,19.5,2.6,21,M.gravel); flat(0,.012,-16,2.2,16,M.gravel); flat(0,.02,0,24,16,M.wood,2.4);

  /* --- house shell --- */
  const ext=(x,z,w,d,y=0,h=7.6)=>box(x,y,z,w,h,d,M.siding);
  ext(-6.4,8.15,11.2,.3); ext(6.4,8.15,11.2,.3); box(0,2.5,8.15,1.6,5.1,.3,M.siding,{col:false});
  ext(-6.4,-8.15,11.2,.3); ext(6.4,-8.15,11.2,.3); box(0,2.5,-8.15,1.6,5.1,.3,M.siding,{col:false});
  ext(-12.15,0,.3,16.6); ext(12.15,0,.3,16.6);
  const line=(x,z,w,d)=>box(x,0,z,w,HH,d,M.wall,{col:false,cast:false});
  line(-6.4,7.98,11.2,.04); line(6.4,7.98,11.2,.04); line(-6.4,-7.98,11.2,.04); line(6.4,-7.98,11.2,.04); line(-11.98,0,.04,16); line(11.98,0,.04,16);
  box(0,2.5,7.98,1.6,HH-2.5,.04,M.wall,{col:false}); box(0,2.5,-7.98,1.6,HH-2.5,.04,M.wall,{col:false});
  // interior walls
  wallX(0,-12,-1.3,HH,M.wall); wallX(0,1.3,12,HH,M.wall); box(0,2.6,0,2.6,HH-2.6,.2,M.wall,{col:false});
  wallZ(-4,0,3,HH,M.wall); wallZ(-4,5,8,HH,M.wall); box(-4,2.5,4,.2,HH-2.5,2,M.wall,{col:false});
  wallZ(4,0,3,HH,M.wall); wallZ(4,5,8,HH,M.wall); box(4,2.5,4,.2,HH-2.5,2,M.wall,{col:false});
  wallZ(-4,-8,-3.5,HH,M.wall); wallZ(-4,-1.5,0,HH,M.wall); box(-4,2.5,-2.5,.2,HH-2.5,2,M.wall,{col:false});
  wallZ(4,-8,-5,HH,M.wall); wallZ(4,-3,0,HH,M.wall); box(4,2.5,-4,.2,HH-2.5,2,M.wall,{col:false});
  const ceil=new THREE.Mesh(G.planeGeo(24,16,3),M.plaster); ceil.rotation.x=PI/2; ceil.position.set(0,HH,0); add(ceil);
  // roof + chimney
  const roof=new THREE.Mesh(new THREE.ConeGeometry(1,4.4,4),M.roof); roof.rotation.y=PI/4; roof.scale.set(13.2*Math.SQRT2,1,9.2*Math.SQRT2); roof.position.set(0,7.6+2.2,0); add(roof);
  box(-8,6,-3,1.2,6.5,1.2,M.brick,{col:false}); box(8,0,-8.6,1.4,9,1,M.brick,{col:false});
  // windows (exterior)
  const winE=(x,y,z,ry,mat=M.window)=>{ const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry; const o={col:false,parent:g};
    box(0,0,0,1.5,1.8,.05,mat,o); box(0,-.1,.04,1.75,.12,.12,M.darkwood,o); box(0,1.8,.04,1.75,.12,.12,M.darkwood,o); box(-.82,0,.04,.1,1.8,.1,M.darkwood,o); box(.82,0,.04,.1,1.8,.1,M.darkwood,o); box(0,0,.04,.06,1.8,.06,M.darkwood,o); box(0,.85,.04,1.5,.06,.06,M.darkwood,o); add(g); return g; };
  [-7,7].forEach(x=>{ winE(x,1,8.32,0); winE(x,1,-8.32,PI); });
  winE(-7,4.4,8.32,0); winE(7,4.4,8.32,0); G.obj.upWin=winE(0,4.4,8.32,0,M.litwin.clone());
  [-4,4].forEach(z=>{ winE(-12.32,1,z,-PI/2); winE(12.32,1,z,PI/2); winE(-12.32,4.4,z,-PI/2); winE(12.32,4.4,z,PI/2); });
  // window silhouette (scare)
  const fig=new THREE.Group(); const fm=new THREE.MeshBasicMaterial({color:'#000'});
  const fh=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),fm); fh.position.set(0,1.45,0); fig.add(fh);
  const fb=new THREE.Mesh(new THREE.CylinderGeometry(.18,.3,1.3,8),fm); fb.position.set(0,.7,0); fig.add(fb);
  fig.position.set(.3,4.2,8.25); fig.visible=false; add(fig); G.obj.winFigure=fig;
  // interior windows
  const winI=(x,z,ry)=>{ const g=new THREE.Group(); g.position.set(x,1,z); g.rotation.y=ry; const o={col:false,parent:g}; box(0,0,0,1.5,1.8,.03,M.window,o); box(0,0,.03,.06,1.8,.05,M.darkwood,o); box(0,.85,.03,1.5,.06,.05,M.darkwood,o); box(0,-.1,.04,1.8,.1,.2,M.darkwood,o); add(g); };
  winI(-7,7.94,PI); winI(7,7.94,PI); winI(-8,-7.94,0); winI(8,-7.94,0);

  /* --- doors --- */
  function door(hx,hz,width,axis,openAng,colX,colZ,colW,colD,mat=M.darkwood){ const p=new THREE.Group(); p.position.set(hx,0,hz);
    const panel=axis==='x'?box(width/2,0,0,width,2.5,.08,mat,{col:false,parent:p}):box(0,0,width/2,.08,2.5,width,mat,{col:false,parent:p});
    const k=axis==='x'?box(width-.15,1.05,.07,.06,.06,.06,M.metal,{col:false,parent:p}):box(.07,1.05,width-.15,.06,.06,.06,M.metal,{col:false,parent:p});
    add(p); return { pivot:p, col:colBox(colX,colZ,colW,colD), open:false, target:0, openAng }; }
  G.obj.frontDoor=door(-.8,8.15,1.6,'x',1.6,0,8.15,1.6,.3);
  G.obj.backDoor=door(-.8,-8.15,1.6,'x',-1.6,0,-8.15,1.6,.3);
  G.obj.studyDoor=door(4,-5,2,'z',1.5,4,-4,.3,2);
  G.obj.doors=[G.obj.frontDoor,G.obj.backDoor,G.obj.studyDoor];
  const chain=new THREE.Group(); for(let i=0;i<9;i++){const t=new THREE.Mesh(new THREE.TorusGeometry(.05,.012,5,10),M.iron);t.position.set(-.7+i*.17,1.15+Math.sin(i)*.05,-8.0);t.rotation.y=i%2?PI/2:0;chain.add(t)} const lock=new THREE.Mesh(G.boxGeo(.12,.15,.06),M.iron);lock.position.set(0,1.05,-7.98);chain.add(lock); add(chain); G.obj.chain=chain;
  // keypad by study
  box(3.86,1.3,-2.7,.05,.22,.16,M.metal,{col:false}); const led=new THREE.Mesh(new THREE.SphereGeometry(.015,6,6),new THREE.MeshBasicMaterial({color:'#ff2a1a'})); led.position.set(3.82,1.48,-2.7); add(led); G.obj.padLed=led;

  /* --- foyer --- */
  for(let i=0;i<11;i++){ if(i>7&&i!==9)continue; box(2.7,0,6.1-i*.42,2.2,(i+1)*.3,.42,M.darkwood,{col:false}); }
  colBox(2.7,3.8,2.3,5.2); box(1.55,0,3.8,.08,1,5,M.darkwood,{col:false});
  for(let i=0;i<14;i++)box(1.2+r()*2.8,0,.8+r()*1.5,.2+r()*.6,.1+r()*.3,.2+r()*.5,M.darkwood,{col:false,ry:r()*3});
  const ch=new THREE.Group(); ch.position.set(-.8,0,3.4); ch.rotation.z=.4; const ring=new THREE.Mesh(new THREE.TorusGeometry(.6,.04,6,20),M.metal); ring.rotation.x=PI/2; ring.position.y=.25; ch.add(ring);
  for(let i=0;i<10;i++){const c=new THREE.Mesh(new THREE.OctahedronGeometry(.06),M.glass);c.position.set(Math.cos(i)*.6,.15,Math.sin(i)*.6);ch.add(c)} add(ch); colBox(-.8,3.4,1.2,1.2);
  cyl(-3.2,0,7.2,.03,.03,1.9,M.darkwood); const coat=cyl(-3.2,.7,7.3,.18,.28,1.1,M.cloth); coat.material=new THREE.MeshStandardMaterial({color:'#4a1414',roughness:1});
  box(-2,0,1,1.6,.02,2.2,M.rug,{col:false,cast:false});

  { const ck=new THREE.Group(); ck.position.set(-3.65,0,1.1); ck.rotation.y=PI/2; const o={col:false,parent:ck}; box(0,0,0,.55,2.2,.38,M.darkwood,o); box(0,1.55,.2,.36,.36,.02,M.ceramic,o); const pend=new THREE.Group(); pend.position.set(0,1.3,.2); const rod=new THREE.Mesh(G.boxGeo(.015,.7,.01),M.metal); rod.position.y=-.35; pend.add(rod); const bob=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.02,12),M.metal); bob.rotation.x=PI/2; bob.position.y=-.72; pend.add(bob); ck.add(pend); add(ck); colBox(-3.65,1.1,.4,.6); G.obj.pendulum=pend; G.obj.clockPos=new THREE.Vector3(-3.65,1.5,1.1); }
  G.obj.bulbs=[]; [[0,4.5],[0,-4.5],[8,-4]].forEach(([x,z])=>{ cyl(x,2.9,z,.006,.006,.7,M.cloth,{cast:false}); const b=new THREE.Mesh(new THREE.SphereGeometry(.06,8,6),M.glow.clone()); b.position.set(x,2.85,z); add(b); G.obj.bulbs.push(b); });
  /* --- living room --- */
  box(-11.55,0,4,.9,1.45,2.6,M.stone); box(-11.1,0,4,.05,.9,1.2,M.black,{col:false}); box(-11.4,1.45,4,1.3,.12,2.9,M.darkwood,{col:false}); box(-11.85,1.57,4,.3,2,1.4,M.brick,{col:false});
  for(let i=0;i<7;i++){const e=new THREE.Mesh(G.boxGeo(.12,.06,.1),M.ember);e.position.set(-11.2+r()*.15,.05,3.6+r()*.8);add(e)}
  const ph=vplane(-11.0,1.82,4.2,.32,.4,M.photo,PI/2,.32); ph.rotation.z=.05; G.obj.photo=ph; box(-11.04,1.57,4.2,.06,.48,.4,M.darkwood,{col:false}).position.x=-11.06;
  const poker=new THREE.Group(); const pk=cyl(0,0,0,.014,.016,1.05,M.iron,{parent:poker}); const hook=box(.04,.98,0,.08,.02,.02,M.iron,{col:false,parent:poker}); poker.position.set(-11.05,0,5.55); poker.rotation.z=-.25; add(poker); G.obj.poker=poker;
  box(-7.5,0,1.6,2.8,.5,1,M.sheet,{}); box(-7.5,.5,1.2,2.8,.55,.25,M.sheet,{col:false}); box(-6.3,.5,1.7,.35,.25,.6,M.sheet,{col:false});
  [[-9.5,5.5,.8],[-6,5.8,-.9]].forEach(([x,z,ry])=>{ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry; const o={col:false,parent:g}; box(0,0,0,.9,.45,.9,M.cloth,o); box(0,.45,-.38,.9,.7,.15,M.cloth,o); box(-.4,.45,0,.12,.3,.9,M.cloth,o); box(.4,.45,0,.12,.3,.9,M.cloth,o); add(g); colBox(x,z,.9,.9); });
  flat(-7.6,.025,4,4,3,M.rug,4); box(-4.35,0,6.8,.5,2.2,1.6,M.darkwood);
  for(let i=0;i<12;i++)box(-4.45,.3+(i%4)*.5,6.2+(i/4|0)*.45,.25,.35,.08+r()*.08,new THREE.MeshStandardMaterial({color:['#3a1a14','#1a2a24','#2a2418'][i%3]}),{col:false});

  /* --- kitchen --- */
  box(11.4,0,4.2,1.1,.92,6.4,M.darkwood); box(11.4,.92,4.2,1.15,.05,6.45,M.stone,{col:false}); box(11.4,.85,2.4,.7,.1,.9,M.metal,{col:false});
  box(11.3,0,.6,1,2,.9,M.ceramic); box(11.6,2.1,4.2,.6,.8,6,M.darkwood,{col:false});
  const kt=table(7.6,4.2,1.7,.95); chair(7.6,3.3,0); chair(7.6,5.1,PI);
  G.obj.mugs=[]; [[7.3,4.1],[7.9,4.3]].forEach(([x,z])=>{ const m=cyl(x,.77,z,.045,.04,.1,M.ceramic); G.obj.mugs.push(m); });
  vplane(4.12,1.65,1.2,.5,.62,M.calendar,PI/2,.5); G.obj.calendarPos=new THREE.Vector3(4.2,1.6,1.2);
  flat(8,.022,4,7.6,7.6,M.stone,1.2);

  /* --- dining (chairs face the walls) --- */
  table(-8,-4,4.2,1.3); G.obj.diningChairs=[[-9.6,-4.9],[-8,-4.9],[-6.4,-4.9],[-9.6,-3.1],[-8,-3.1],[-6.4,-3.1]].map(([x,z])=>chair(x,z<-4?z-.35:z+.35,z<-4?PI:0));
  cyl(-8,.77,-4,.05,.08,.3,M.metal); for(let i=-1;i<=1;i++)cyl(-8+i*.15,1.07,-4,.02,.02,.18,M.ceramic,{cast:false});
  for(let i=0;i<6;i++)cyl(-9.5+i*.6,.77,-4+((i%2)?.35:-.35),.15,.15,.015,M.ceramic,{cast:false});

  /* --- hall: the covered mirror --- */
  box(-3.84,0,-6,.1,2.5,1.4,M.darkwood,{col:false}); const mir=box(-3.78,.15,-6,.02,2.2,1.2,new THREE.MeshStandardMaterial({color:'#0a0d10',metalness:1,roughness:.05}),{col:false});
  const sheet=new THREE.Group(); box(0,0,0,.12,2.6,1.55,M.sheet,{col:false,parent:sheet}); box(.08,0,.0,.1,.6,1.6,M.sheet,{col:false,parent:sheet}); sheet.position.set(-3.7,0,-6); add(sheet); G.obj.mirrorSheet=sheet;
  box(-3.6,0,-6,.6,.3,1.6,M.darkwood).visible=false;
  G.obj.portraits=[[3.88,-1.6,-PI/2],[-3.88,-.7,PI/2],[3.88,-6.6,-PI/2]].map(([x,z,ry])=>vplane(x,1.7,z,.5,.6,M.photo,ry,.5));
  flat(0,.024,-4,2,7,M.rug,4);

  /* --- study --- */
  table(9,-5.2,2,1); cyl(9.6,.77,-5.5,.08,.12,.05,M.metal); cyl(9.6,.82,-5.5,.015,.015,.45,M.metal); cyl(9.6,1.25,-5.5,.2,.12,.22,new THREE.MeshStandardMaterial({color:'#8a6a3a',emissive:new THREE.Color('#ffb060'),emissiveIntensity:.25}),{cast:false});
  chair(9,-4.4,PI); const diary=box(8.7,.77,-5.2,.32,.05,.24,new THREE.MeshStandardMaterial({color:'#4a1612',roughness:.8}),{col:false}); G.obj.diary=diary;
  const cut=new THREE.Group(); box(0,0,0,.7,.04,.05,M.metal,{col:false,parent:cut}); box(-.25,0,.08,.4,.05,.04,new THREE.MeshStandardMaterial({color:'#8a1a12'}),{col:false,parent:cut}); box(-.25,0,-.08,.4,.05,.04,new THREE.MeshStandardMaterial({color:'#8a1a12'}),{col:false,parent:cut}); cut.position.set(6.2,.02,-1.4); cut.rotation.y=.6; add(cut); G.obj.cutters=cut;
  table(5,-7.2,.7,.6); const mbox=box(5,.77,-7.2,.26,.14,.18,new THREE.MeshStandardMaterial({color:'#5a3a20',roughness:.5}),{col:false}); box(5,.91,-7.27,.26,.02,.18,M.metal,{col:false}); G.obj.musicBox=mbox;
  for(let k=0;k<2;k++){ box(11.65,0,-6+k*3,.6,2.6,2.2,M.darkwood); for(let i=0;i<14;i++)box(11.4,.25+(i%5)*.5,-6.8+k*3+(i/5|0)*.7,.25,.36,.12,new THREE.MeshStandardMaterial({color:['#3a1a14','#1a2a24','#2a2418','#40382a'][i%4]}),{col:false}); }
  flat(8,.024,-4,6,6,M.rug,4);

  /* --- porch --- */
  box(0,0,9.5,6.2,.1,2.6,M.wood,{col:false,cast:false}); [-2.9,2.9].forEach(x=>box(x,0,10.6,.18,2.9,.18,M.darkwood)); box(0,2.9,9.5,6.6,.14,2.9,M.roof,{col:false});
  const pl=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),M.glow); pl.position.set(.95,2.3,8.38); add(pl); G.obj.porchBulb=pl;

  /* --- front garden --- */
  const fz=19; cyl(7,0,fz,2.2,2.3,.6,M.stone,{col:true,seg:20}); cyl(7,.6,fz,2.05,2.05,.02,M.dirt,{seg:20,cast:false}); cyl(7,0,fz,.32,.4,1.6,M.stone);
  const angel=new THREE.Group(); angel.position.set(7,1.6,fz); angel.rotation.y=-.6; const sm=M.stone, o={col:false,parent:angel};
  const ab=new THREE.Mesh(new THREE.ConeGeometry(.32,1.3,10),sm); ab.position.y=.65; angel.add(ab); const ah=new THREE.Mesh(new THREE.SphereGeometry(.15,10,8),sm); ah.position.set(0,1.42,.05); ah.rotation.x=.5; angel.add(ah);
  [-1,1].forEach(s=>{const w=new THREE.Mesh(G.boxGeo(.06,1.1,.5),sm); w.position.set(s*.25,1.1,-.25); w.rotation.set(-.3,s*.4,s*.35); angel.add(w)});
  const hands=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),sm); hands.position.set(0,1.18,.28); angel.add(hands); add(angel);
  // oak + grave
  cyl(-15,0,17,.7,1.1,6.5,M.bark,{col:true,seg:12});
  [[5.5,.9,0],[6,-.8,1.4],[6.6,.7,2.8],[5,-.9,4.2],[7,.4,5.2]].forEach(([y,rz,ry])=>{ const b=new THREE.Mesh(new THREE.CylinderGeometry(.12,.4,6,7),M.bark); b.geometry.translate(0,3,0); b.position.set(-15,y,17); b.rotation.set(0,ry,rz); add(b); });
  // grandfather clock (foyer) and hanging bulbs
  // mailbox
  cyl(2.9,0,28.2,.05,.05,1.1,M.darkwood); box(2.9,1.1,28.2,.32,.3,.55,M.metal,{col:false}); box(3.08,1.3,28.1,.02,.2,.05,new THREE.MeshStandardMaterial({color:'#7a1a12'}),{col:false}); colBox(2.9,28.2,.4,.6);
  // hedges (dead)
  const hedge=new THREE.MeshStandardMaterial({map:G.tex('grass'),color:'#4a5038',roughness:1});
  for(let z=11;z<28;z+=3.4)[-3.4,3.4].forEach(x=>{ if(Math.abs(z-19)<2&&x>0)return; box(x+(r()-.5)*.3,0,z,1.2,1.1+r()*.5,2.6,hedge); });
  [-1.9,1.9].forEach(x=>box(x,0,30,.6,2.8,.6,M.stone));
  [[-4.5,10.5],[4.5,10.5]].forEach(([x,z])=>{ cyl(x,0,z,.05,.07,2.4,M.iron); box(x,2.4,z,.24,.3,.24,M.glass,{col:false}); });

  /* --- back garden --- */
  const gh=new THREE.Group(); gh.position.set(-15,0,-20); const go={col:false,parent:gh};
  for(let i=-2;i<=2;i++){ box(-3,0,i*2,.06,2.4,.06,M.iron,go); box(3,0,i*2,.06,2.4,.06,M.iron,go); }
  box(-3,2.4,0,.06,.06,8,M.iron,go); box(3,2.4,0,.06,.06,8,M.iron,go); box(0,3.4,0,.06,.06,8,M.iron,go);
  [-1,1].forEach(s=>{ const rp=new THREE.Mesh(G.planeGeo(8,3.2),M.glass); rp.rotation.set(0,PI/2,s*1.23); rp.position.set(s*1.5,2.9,0); gh.add(rp); const sp=new THREE.Mesh(G.planeGeo(8,2.4),M.glass); sp.rotation.y=PI/2; sp.position.set(s*3,1.2,0); gh.add(sp); });
  box(0,0,0,1.2,.8,5,M.darkwood,go); for(let i=0;i<6;i++){cyl(-.3+(i%2)*.6,.8,-2+(i>>1)*1.6,.14,.1,.22,M.brick,{parent:gh,cast:false}); cyl(-.3+(i%2)*.6,1.02,-2+(i>>1)*1.6,.01,.01,.4,M.bark,{parent:gh,cast:false});}
  add(gh); colBox(-15,-20,6.2,8.2);
  const sw=new THREE.Group(); sw.position.set(7,0,-18);
  [[-1.6,1],[1.6,1]].forEach(([x])=>{ [-1,1].forEach(s=>{ const p=new THREE.Mesh(new THREE.CylinderGeometry(.06,.07,3.3,6),M.darkwood); p.position.set(x,1.55,s*.55); p.rotation.x=s*.33; p.castShadow=true; sw.add(p); }); });
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,3.4,6),M.darkwood); bar.rotation.z=PI/2; bar.position.y=3.1; sw.add(bar);
  const seat=new THREE.Group(); seat.position.y=3.1; [-.3,.3].forEach(x=>{const rp=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,2.5,4),M.cloth); rp.position.set(x,-1.25,0); seat.add(rp)}); const st=new THREE.Mesh(G.boxGeo(.7,.05,.28),M.darkwood); st.position.y=-2.5; st.castShadow=true; seat.add(st); sw.add(seat);
  add(sw); colBox(7,-18,3.6,1.6); G.obj.swing=seat; G.obj.swingPos=new THREE.Vector3(7,0,-18);
  cyl(0,0,-25,1.25,1.3,.9,M.stone,{seg:16,open:true}); const hole=new THREE.Mesh(new THREE.CircleGeometry(1.15,16),M.black); hole.rotation.x=-PI/2; hole.position.set(0,.6,-25); add(hole);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(1.25,.12,6,18),M.stone); rim.rotation.x=PI/2; rim.position.set(0,.9,-25); add(rim);
  [-1.1,1.1].forEach(x=>box(x,0,-25,.12,2.4,.12,M.darkwood,{col:false})); const wr=new THREE.Mesh(new THREE.ConeGeometry(1.7,.9,4),M.roof); wr.rotation.y=PI/4; wr.position.set(0,2.8,-25); add(wr);
  cyl(.3,1.6,-25,.12,.1,.2,M.darkwood); colBox(0,-25,2.7,2.7); G.obj.wellPos=new THREE.Vector3(0,0,-25);
  for(let i=0;i<4;i++)box(-6+i*4,0,-12,2.6,.25,1,M.dirt,{col:false});
  box(14,0,-27,1.6,.45,.5,M.stone); box(14,0,-14,.6,2,.6,M.stone); const head=new THREE.Mesh(new THREE.SphereGeometry(.25,10,8),M.stone); head.position.set(14,2.25,-14); add(head);

  /* --- fence + gate --- */
  const fence=(x0,z0,x1,z1)=>{ const len=Math.hypot(x1-x0,z1-z0), cx=(x0+x1)/2, cz=(z0+z1)/2, ry=x0===x1?PI/2:0; vplane(cx,1.2,cz,len,2.4,M.fence,ry,1.6); colBox(cx,cz,x0===x1?.3:len,x0===x1?len:.3); };
  fence(-30,30,-2.1,30); fence(2.1,30,30,30); fence(-30,-32,30,-32); fence(-30,-32,-30,30); fence(30,-32,30,30);
  const leaf=(hx,dir)=>{ const p=new THREE.Group(); p.position.set(hx,0,30); const pl2=new THREE.Mesh(G.planeGeo(1.8,2.2,1.6),M.fence); pl2.position.set(dir*.9,1.1,0); p.add(pl2); add(p); return p; };
  G.obj.gate={L:leaf(-1.8,1),R:leaf(1.8,-1),col:colBox(0,30,3.6,.3),open:false,t:0};

  /* --- car crashed into a tree --- */
  const car=new THREE.Group(); car.position.set(1.3,0,66); car.rotation.y=.28; const co={col:false,parent:car}, paint=new THREE.MeshStandardMaterial({color:'#2a0d0c',metalness:.5,roughness:.4});
  box(0,.35,0,1.8,.65,4.3,paint,co); box(0,1,.3,1.6,.55,2.2,new THREE.MeshStandardMaterial({color:'#0a0c0e',metalness:.8,roughness:.1}),co);
  const hood=box(0,.98,-1.55,1.7,.08,1.1,paint,co); hood.rotation.x=-.35; hood.position.y=1.12;
  [[-.88,-1.4],[.88,-1.4],[-.88,1.4],[.88,1.4]].forEach(([x,z])=>{const w=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.24,14),M.iron);w.rotation.z=PI/2;w.position.set(x,.34,z);car.add(w)});
  [-.6,.6].forEach(x=>{const h=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),M.glow);h.position.set(x,.72,-2.16);car.add(h)});
  add(car); colBox(1.3,66,2.4,4.6,.28); G.obj.car=car;
  cyl(1.9,0,63.4,.32,.42,9,M.bark,{col:true});

  /* --- forest --- */
  const trees=[]; for(let i=0;i<520;i++){ const x=(r()-.5)*230, z=(r()-.5)*230+5; if(x>-34&&x<34&&z>-36&&z<34)continue; if(Math.abs(x)<4.5&&z>28)continue; trees.push([x,z,r()*6,.8+r()*.7]); }
  for(let z=34;z<120;z+=3.2){ trees.push([-5-r()*3,z,r()*6,.8+r()*.5]); trees.push([5+r()*3,z,r()*6,.8+r()*.5]); }
  forest(trees);
  [[-22,22],[20,-6],[-24,-10],[22,24],[-8,-29],[24,-28]].forEach(([x,z])=>{ forest([[x,z,r()*6,.9]]); colBox(x,z,.8,.8); });
  const moon=new THREE.Mesh(new THREE.SphereGeometry(7,16,12),M.moon); moon.position.set(-70,80,-150); add(moon);
  D.spawn={x:.4,z:62.8,yaw:0};
}

/* =================== OTHER SIDE 1: the wrong house =================== */
function buildO1(){
  D=Dim('o1'); G.dims.o1=D; const r=G.rng(7);
  const floorM=new THREE.MeshStandardMaterial({map:G.tex('wood'),color:'#6a2a22',roughness:.6});
  flat(0,0,0,44,44,floorM,2.4);
  wallX(-21,-21,21,10,M.blood,.6); wallX(21,-21,21,10,M.blood,.6); wallZ(-21,-21,21,10,M.blood,.6); wallZ(21,-21,21,10,M.blood,.6);
  [[-8,-8],[8,-8],[-8,6],[8,6],[-15,-1],[15,-1]].forEach(([x,z])=>box(x,0,z,1.4,10,1.4,M.blood));
  // stacked chair towers & tilted doorframes
  for(let k=0;k<4;k++){ const bx=[-16,16,-4,4][k], bz=[-15,-15,15.5,-17][k]; for(let i=0;i<7;i++){ const c=chair(bx+(r()-.5)*.6,bz+(r()-.5)*.6,r()*6); c.position.y=i*.55; c.rotation.z=(r()-.5)*.5; } colBox(bx,bz,1.2,1.2); }
  [[-12,10,.3],[12,12,-.4],[0,-19,.15]].forEach(([x,z,t])=>{ const f=new THREE.Group(); f.position.set(x,0,z); f.rotation.set(0,r()*3,t); const o={col:false,parent:f}; box(-.6,0,0,.15,2.6,.2,M.darkwood,o); box(.6,0,0,.15,2.6,.2,M.darkwood,o); box(0,2.6,0,1.35,.15,.2,M.darkwood,o); add(f); });
  // floating furniture
  G.obj.o1float=[]; for(let i=0;i<26;i++){ let m; const k=i%4;
    if(k===0)m=chair(0,0,0); else if(k===1)m=table((r()-.5)*30,(r()-.5)*30,1.4,.8); else if(k===2){m=vplane(0,0,0,.8,1,M.photo,0,.8);} else m=box(0,0,0,.08,2.2,1,M.darkwood,{col:false});
    if(k===1){ D.col.pop(); }
    m.position.set((r()-.5)*36,3+r()*6,(r()-.5)*36); m.rotation.set(r()*6,r()*6,r()*6); G.obj.o1float.push({m,s:(r()-.5)*.6,b:r()*6}); }
  // the huge scratched photograph
  vplane(0,4.5,-20.6,5,6.2,M.photo,0,5);
  // pedestal + portal
  cyl(0,0,-14,.6,.7,1,M.stone,{col:true,seg:14});
  G.obj.o1pistol=makeGunModel('pistol'); G.obj.o1pistol.position.set(0,1.1,-14); G.obj.o1pistol.rotation.set(0,.6,PI/2); add(G.obj.o1pistol);
  G.obj.o1portal=makePortal(0,18.5,0);
  D.spawn={x:0,z:13,yaw:0}; D.spawns=[[-12,-6],[12,-6],[0,-10],[-14,8],[14,8],[-6,-16],[6,-16],[-18,-12],[18,-12]];
}
/* =================== OTHER SIDE 2: the drowned garden =================== */
function buildO2(){
  D=Dim('o2'); G.dims.o2=D; const r=G.rng(13);
  const w=new THREE.Mesh(G.planeGeo(90,90,6),M.water); w.rotation.x=-PI/2; w.receiveShadow=true; add(w);
  [[-30,0,.6,64],[30,0,.6,64],[0,-30,64,.6],[0,30,64,.6]].forEach(([x,z,a,b])=>colBox(x,z,a,b));
  const thorn=new THREE.MeshStandardMaterial({color:'#120a0a',roughness:1});
  for(let i=0;i<110;i++){ const a=i/110*PI*2, R=30+r()*3; const m=box(Math.cos(a)*R,0,Math.sin(a)*R,1+r()*2,2+r()*5,1+r()*2,thorn,{col:false}); m.rotation.y=r()*3; }
  const hang=[]; for(let i=0;i<70;i++){ const x=(r()-.5)*56, z=(r()-.5)*56; hang.push([x,z,r()*6,.7+r()*.5,24+r()*6]); } forest(hang,true);
  const stones=[]; for(let i=0;i<26;i++){ const x=(r()-.5)*44, z=(r()-.5)*44; if(Math.hypot(x,z-15)<6||Math.hypot(x,z+18)<4)continue; const g=box(x,0,z,.8,1.1+r()*.6,.22,M.stone,{ry:(r()-.5)*.6}); g.rotation.z=(r()-.5)*.3; stones.push(g); }
  const rm=new THREE.Mesh(new THREE.SphereGeometry(14,24,16),M.redmoon); rm.position.set(30,50,-140); add(rm);
  // ghost swing frame
  [-1,1].forEach(s=>{ const p=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,3.4,6),M.darkwood); p.position.set(-10+s*1.6,1.6,4); add(p); }); const sb=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,3.4,6),M.darkwood); sb.rotation.z=PI/2; sb.position.set(-10,3.3,4); add(sb); colBox(-10,4,3.6,.6);
  box(0,0,-18,2.4,.8,1.2,M.stone); G.obj.o2shotgun=makeGunModel('shotgun'); G.obj.o2shotgun.position.set(0,.85,-18); G.obj.o2shotgun.rotation.set(0,PI/2,PI/2); add(G.obj.o2shotgun);
  G.obj.o2portal=makePortal(0,22,0);
  D.spawn={x:0,z:17,yaw:0}; D.spawns=[[-16,-8],[16,-8],[0,-14],[-20,6],[20,6],[-10,-20],[10,-20],[0,-24],[-22,-16],[22,-16]];
}
/* =================== OTHER SIDE 3: the hollow =================== */
function buildO3(){
  D=Dim('o3'); G.dims.o3=D; const r=G.rng(21);
  flat(0,0,0,80,80,M.ash,4);
  for(let i=0;i<16;i++){ const a=i/16*PI*2, R=25; const m=box(Math.cos(a)*R,0,Math.sin(a)*R,2.2,7+r()*4,.9,new THREE.MeshStandardMaterial({color:'#0d0d10',metalness:.9,roughness:.15}),{ry:-a+PI/2}); m.rotation.z=(r()-.5)*.15; }
  [[-27,0,.6,60],[27,0,.6,60],[0,-27,60,.6],[0,27,60,.6]].forEach(([x,z,a,b])=>colBox(x,z,a,b));
  cyl(0,0,-6,1.2,2.2,14,M.bark,{col:true,seg:12});
  [[8,.9,0],[10,-1,1.5],[11.5,.8,3],[9,-.7,4.4],[12.5,.3,5.5]].forEach(([y,rz,ry])=>{ const b=new THREE.Mesh(new THREE.CylinderGeometry(.15,.6,9,7),M.bark); b.geometry.translate(0,4.5,0); b.position.set(0,y,-6); b.rotation.set(0,ry,rz); add(b); });
  for(let i=0;i<5;i++){ const n=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,3,4),M.cloth); n.position.set(Math.cos(i*1.3)*5,10,-6+Math.sin(i*1.3)*5); add(n); }
  D.spawn={x:0,z:18,yaw:0}; D.spawns=[[-16,-4],[16,-4],[-10,-16],[10,-16],[0,-20],[-18,8],[18,8]];
}
function makePortal(x,z,ry){ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry; const o={col:false,parent:g};
  box(-.75,0,0,.18,2.7,.25,M.darkwood,o); box(.75,0,0,.18,2.7,.25,M.darkwood,o); box(0,2.7,0,1.7,.18,.25,M.darkwood,o);
  const p=new THREE.Mesh(new THREE.PlaneGeometry(1.32,2.7),M.portal.clone()); p.position.y=1.35; g.add(p); g.userData.plane=p; g.visible=false; add(g); return g; }
function makeGunModel(kind){ const g=new THREE.Group(); const gm=new THREE.MeshStandardMaterial({color:'#1a1a1c',metalness:.8,roughness:.35}), wm=new THREE.MeshStandardMaterial({color:'#4a2c18',roughness:.7});
  if(kind==='pistol'){ const a=new THREE.Mesh(G.boxGeo(.05,.06,.26),gm); a.position.set(0,.03,-.05); g.add(a); const b=new THREE.Mesh(G.boxGeo(.045,.13,.06),wm); b.position.set(0,-.06,.05); b.rotation.x=-.25; g.add(b); }
  else if(kind==='shotgun'){ const a=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,.75,8),gm); a.rotation.x=PI/2; a.position.set(0,.03,-.35); g.add(a); const a2=a.clone(); a2.position.y=-.015; g.add(a2); const s=new THREE.Mesh(G.boxGeo(.06,.08,.45),wm); s.position.set(0,0,.2); g.add(s); const pump=new THREE.Mesh(G.boxGeo(.055,.05,.18),wm); pump.position.set(0,-.04,-.3); g.add(pump); const st=new THREE.Mesh(G.boxGeo(.055,.13,.28),wm); st.position.set(0,-.05,.48); st.rotation.x=.25; g.add(st); }
  else { const c=new THREE.Mesh(new THREE.CylinderGeometry(.013,.016,1,6),new THREE.MeshStandardMaterial({color:'#2a2522',metalness:.7,roughness:.5})); c.rotation.x=PI/2; c.position.z=-.4; g.add(c); const h=new THREE.Mesh(G.boxGeo(.012,.12,.012),c.material); h.position.set(0,.05,-.88); h.rotation.x=.5; g.add(h); }
  g.traverse(o=>{if(o.isMesh)o.castShadow=false}); return g; }
G.makeGunModel = makeGunModel;

/* =================== ELIAS'S APARTMENT =================== */
function buildApt(){
  D=Dim('apt'); G.dims.apt=D; const HH=2.7, r=G.rng(5);
  const flo=new THREE.MeshStandardMaterial({map:G.tex('wood'),color:'#8a7a6a',roughness:.7}), wall=new THREE.MeshStandardMaterial({map:G.tex('plaster'),color:'#9a9488',roughness:1}), cor=new THREE.MeshStandardMaterial({map:G.tex('plaster'),color:'#6a6a58',roughness:1});
  flat(0,0,0,26,10,flo,2); const ce=new THREE.Mesh(G.planeGeo(26,10,3),M.plaster); ce.rotation.x=PI/2; ce.position.set(-2.5,HH,0); add(ce);
  wallX(-3,-4,2,HH,wall); wallX(-3,6,7,HH,wall); box(4,0,-3,4,.9,.2,wall); box(4,2.3,-3,4,.4,.2,wall,{col:false});
  const win=box(4,.9,-3.02,4,1.4,.04,new THREE.MeshBasicMaterial({map:G.cityTex()}),{col:false}); G.obj.aptWin=win;
  const rainP=new THREE.Mesh(new THREE.PlaneGeometry(4,1.4),new THREE.MeshBasicMaterial({map:G.rainTex(),transparent:true,opacity:.5,depthWrite:false})); rainP.position.set(4,1.6,-2.9); add(rainP); G.obj.aptRain=rainP;
  wallX(3,-4,-2.5,HH,wall); wallX(3,-1.5,7,HH,wall); box(-2,2.1,3,1,HH-2.1,.2,wall,{col:false}); box(-2,0,2.93,1,2.1,.06,M.darkwood); G.obj.bedDoorPos=new THREE.Vector3(-2,1.2,2.9);
  wallZ(7,-3,3,HH,wall); wallZ(-4,-3,-1,HH,wall); wallZ(-4,1,3,HH,wall); box(-4,2.1,0,.2,HH-2.1,2,wall,{col:false});
  wallX(-1,-7,-4,HH,wall); wallX(1,-7,-4,HH,wall);
  wallZ(-7,-2.2,-1,HH,cor); wallZ(-7,1,2.2,HH,cor); box(-7,2.1,0,.2,HH-2.1,2,cor,{col:false});
  wallX(-2.2,-13,-7,HH,cor); wallX(2.2,-13,-7,HH,cor); wallZ(-13,-2.2,2.2,HH,cor);
  const sign=box(-12.85,1.9,0,.04,.25,.7,new THREE.MeshBasicMaterial({color:'#2a6a3a'}),{col:false});
  // front door
  const p=new THREE.Group(); p.position.set(-7,0,-1); box(0,0,1,.07,2.1,2,M.darkwood,{col:false,parent:p}); box(-.06,1,1.75,.05,.05,.05,M.metal,{col:false,parent:p}); add(p); G.obj.aptDoor={pivot:p,col:colBox(-7,0,.25,2),open:false,target:0,openAng:-1.5};
  G.obj.doors.push(G.obj.aptDoor);
  // living room
  const sofa=new THREE.Group(); sofa.position.set(.2,0,1.9); const so={col:false,parent:sofa}; const sc=new THREE.MeshStandardMaterial({color:'#2a3038',roughness:1}); box(0,0,0,2.2,.45,.9,sc,so); box(0,.45,.35,2.2,.5,.2,sc,so); box(-1.05,.45,0,.15,.25,.9,sc,so); box(1.05,.45,0,.15,.25,.9,sc,so); add(sofa); colBox(.2,1.9,2.2,.9);
  table(.2,.4,1.1,.6); const ph=new THREE.Group(); ph.position.set(.45,.77,.35); box(0,0,0,.22,.07,.18,new THREE.MeshStandardMaterial({color:'#1a1a1a',roughness:.4}),{col:false,parent:ph}); box(0,.07,0,.2,.04,.05,new THREE.MeshStandardMaterial({color:'#222',roughness:.4}),{col:false,parent:ph}); add(ph); G.obj.phone=ph;
  for(let i=0;i<5;i++)box(-.2+r()*.6,.77,.3+r()*.3,.08,.11,.08,new THREE.MeshStandardMaterial({color:'#3a5a3a',roughness:.2,metalness:.3,transparent:true,opacity:.7}),{col:false});
  box(-1.5,0,-2.65,1.6,.5,.45,M.darkwood); const tv=box(-1.5,.5,-2.7,1.3,.78,.12,new THREE.MeshStandardMaterial({color:'#050505',roughness:.3}),{col:false});
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.68),new THREE.MeshBasicMaterial({color:'#000'})); scr.position.set(-1.5,.89,-2.63); add(scr); G.obj.tv=scr;
  cyl(-3.4,0,2.4,.12,.15,.04,M.metal); cyl(-3.4,0,2.4,.015,.015,1.5,M.metal); cyl(-3.4,1.5,2.4,.22,.14,.28,new THREE.MeshStandardMaterial({color:'#d8c8a0',emissive:new THREE.Color('#ffb060'),emissiveIntensity:.5}),{cast:false});
  box(-3.6,0,-2.3,.5,.85,1.2,M.darkwood); const fr=box(-3.6,.85,-2.3,.25,.02,.32,M.darkwood,{col:false}); G.obj.aptFrame=fr;
  for(let i=0;i<3;i++)box(-3.6,.87,-1.9+i*.06,.18,.01,.24,M.paper,{col:false});
  flat(.2,.01,.6,3,2.2,M.rug,3);
  // kitchen
  box(6.6,0,0,.8,.92,4.4,M.darkwood); box(6.6,.92,0,.85,.05,4.45,M.stone,{col:false}); box(6.6,.88,-.6,.5,.06,.6,M.metal,{col:false});
  G.obj.aptMugs=[]; [[6.55,-.75],[6.7,-.45]].forEach(([x,z])=>G.obj.aptMugs.push(cyl(x,.9,z,.045,.04,.1,M.ceramic)));
  box(6.5,0,2.55,.85,1.9,.7,M.ceramic); box(6.95,1.6,0,.04,.3,.3,M.ceramic,{col:false});
  // hallway keys + corridor letter
  const kh=box(-5.4,1.35,-.93,.3,.06,.04,M.darkwood,{col:false}); const keys=new THREE.Group(); keys.position.set(-5.4,1.25,-.9); const kr=new THREE.Mesh(new THREE.TorusGeometry(.03,.006,5,10),M.metal); keys.add(kr); const kk=new THREE.Mesh(G.boxGeo(.015,.08,.004),M.metal); kk.position.y=-.06; keys.add(kk); const fob=new THREE.Mesh(G.boxGeo(.03,.05,.015),M.black); fob.position.set(.03,-.05,0); keys.add(fob); add(keys); G.obj.carKeys=keys;
  const lt=new THREE.Mesh(new THREE.PlaneGeometry(.22,.11),M.paper); lt.rotation.x=-PI/2; lt.rotation.z=.4; lt.position.set(-7.7,.012,.2); lt.visible=false; add(lt); G.obj.letter=lt;
  cyl(-9.5,2.5,0,.006,.006,.2,M.cloth,{cast:false}); const cb=new THREE.Mesh(new THREE.SphereGeometry(.06,8,6),M.glow.clone()); cb.position.set(-9.5,2.45,0); add(cb); G.obj.corBulb=cb;
  for(let i=0;i<3;i++){ const dd=box(-11.5+i*2.2,0,2.12,1,2.1,.06,M.darkwood,{col:false}); if(i===2)dd.visible=false; }
  D.spawn={x:1.2,z:.9,yaw:.35};
}
G.cityTex=()=>{ const c=document.createElement('canvas');c.width=512;c.height=180;const g=c.getContext('2d'),r=G.rng(4);const gr=g.createLinearGradient(0,0,0,180);gr.addColorStop(0,'#05070c');gr.addColorStop(1,'#141a26');g.fillStyle=gr;g.fillRect(0,0,512,180);
  for(let i=0;i<18;i++){const x=r()*512,w=30+r()*60,h=50+r()*110;g.fillStyle='#04050a';g.fillRect(x,180-h,w,h);for(let k=0;k<20;k++)if(r()<.25){g.fillStyle=r()<.7?'rgba(255,200,120,.7)':'rgba(160,190,255,.6)';g.fillRect(x+4+(k%4)*(w/4),180-h+8+(k/4|0)*14,5,6)}}
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t; };
G.rainTex=()=>{ const c=document.createElement('canvas');c.width=128;c.height=256;const g=c.getContext('2d'),r=G.rng(8);g.strokeStyle='rgba(200,215,230,.55)';for(let i=0;i<70;i++){const x=r()*128,y=r()*256,l=6+r()*22;g.lineWidth=.6+r();g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*2,y+l);g.stroke()}for(let i=0;i<40;i++){g.fillStyle='rgba(220,230,240,.4)';g.beginPath();g.arc(r()*128,r()*256,1+r()*2,0,7);g.fill()}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,1);return t; };

G.buildWorld = function(scene){ buildReal(); buildApt(); buildO1(); buildO2(); buildO3(); Object.values(G.dims).forEach(d=>{ d.group.visible=false; scene.add(d.group); }); };
})();
