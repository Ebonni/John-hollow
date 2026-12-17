/* World building: the real house & grounds, and three "other side" dimensions. */
(() => {
const G = window.G, M = G.M;
G.obj = {}; G.dims = {};
let D = null;
const PI = Math.PI;
function Dim(name){ return { name, group:new THREE.Group(), col:[], surf:[], spawn:{x:0,z:0,yaw:0} }; }
function add(m){ D.group.add(m); return m; }
function aabb(x,z,w,d,ry=0,y0=-50,y1=50){ if(Math.abs(Math.sin(ry))>.7){const t=w;w=d;d=t;} return {x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y0,y1,on:true}; }
function colBox(x,z,w,d,ry=0,y0,y1){ const c=aabb(x,z,w,d,ry,y0,y1); D.col.push(c); return c; }
function box(x,y,z,w,h,d,mat,o={}){ const m=new THREE.Mesh(G.boxGeo(w,h,d,o.s||2),mat); m.position.set(x,y+h/2,z); if(o.ry)m.rotation.y=o.ry; m.castShadow=o.cast!==false; m.receiveShadow=true; (o.parent||D.group).add(m); if(o.col!==false && !o.parent) m.userData.col=colBox(x,z,w,d,o.ry||0,o.y0!=null?o.y0:y,o.y1!=null?o.y1:y+h); return m; }
function cyl(x,y,z,rt,rb,h,mat,o={}){ const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,o.seg||10,1,!!o.open),mat); m.position.set(x,y+h/2,z); m.castShadow=o.cast!==false; m.receiveShadow=true; (o.parent||D.group).add(m); if(o.col) colBox(x,z,rb*2,rb*2,0,y,y+h); return m; }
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
function chair(x,z,ry,parent){ const g=new THREE.Group(); g.position.set(x,G._ty||0,z); g.rotation.y=ry; const o={col:false,parent:g};
  box(0,.45,0,.5,.06,.5,M.darkwood,o); [[-.21,-.21],[.21,-.21],[-.21,.21],[.21,.21]].forEach(([a,b])=>box(a,0,b,.05,.45,.05,M.darkwood,o)); box(0,.51,-.22,.5,.6,.05,M.darkwood,o);
  (parent||D.group).add(g); return g; }
function table(x,z,w,d,ry=0,mat=M.darkwood,ty){ if(ty==null)ty=G._ty||0; const g=new THREE.Group(); g.position.set(x,ty,z); g.rotation.y=ry; const o={col:false,parent:g};
  box(0,.74,0,w,.06,d,mat,o); [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>box(a*(w/2-.08),0,b*(d/2-.08),.07,.74,.07,mat,o)); add(g); colBox(x,z,w,d,ry,ty,ty+.8); return g; }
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
  D = Dim('real'); G.dims.real = D; D.surf=[]; const r=G.rng(99);
  const ground=new THREE.Mesh(G.planeGeo(300,300,5),M.grass); ground.rotation.x=-PI/2; ground.receiveShadow=true; add(ground);
  flat(0,.01,80,4.6,92,M.dirt,3); flat(0,.012,21.5,2.6,21,M.gravel); flat(0,.012,-19,2.2,18,M.gravel);
  D.surf.push({x0:-400,x1:400,z0:-400,z1:400,y:0,out:true});
  /* ============ THE MANSION (data-driven rooms) ============ */
  const RH=3.4, Y={0:0,1:4,'-1':-4};
  const wallM={paper:M.wall,dark:new THREE.MeshStandardMaterial({map:G.tex('wallpaper'),color:'#7a6a62',roughness:.95}),green:new THREE.MeshStandardMaterial({map:G.tex('wallpaper'),color:'#7a9078',roughness:.95}),blue:new THREE.MeshStandardMaterial({map:G.tex('wallpaper'),color:'#7c8aa0',roughness:.95}),pink:new THREE.MeshStandardMaterial({map:G.tex('wallpaper'),color:'#b89a98',roughness:.95}),tile:new THREE.MeshStandardMaterial({map:G.tex('plaster'),color:'#c8c4b8',roughness:.5}),stone:M.stone,brick:M.brick};
  const floorM={wood:M.wood,stone:M.stone,tile:new THREE.MeshStandardMaterial({map:G.tex('stone'),color:'#d8d4cc',roughness:.4}),conc:new THREE.MeshStandardMaterial({map:G.tex('plaster'),color:'#7a766e',roughness:1})};
  const ROOMS=[
   {id:'foyer',name:'Foyer',f:0,x0:-5,x1:5,z0:0,z1:10,h:7.4,w:'dark',fl:'wood'},
   {id:'living',name:'Living room',f:0,x0:-15,x1:-5,z0:2,z1:10,w:'green',fl:'wood'},
   {id:'dining',name:'Dining room',f:0,x0:5,x1:15,z0:2,z1:10,w:'paper',fl:'wood'},
   {id:'library',name:'Library',f:0,x0:-15,x1:-5,z0:-10,z1:2,w:'dark',fl:'wood'},
   {id:'hall',name:'Back hall',f:0,x0:-5,x1:5,z0:-10,z1:0,w:'paper',fl:'wood'},
   {id:'kitchen',name:'Kitchen',f:0,x0:5,x1:15,z0:-10,z1:2,w:'tile',fl:'tile'},
   {id:'pantry',name:'Pantry',f:0,x0:15,x1:19,z0:-4,z1:2,w:'tile',fl:'stone'},
   {id:'cellar',name:'Cellar stairs',f:-1,x0:15,x1:19,z0:-10,z1:-4,h:7.4,w:'brick',fl:'stone',ramp:{axis:'z',a:-4,ya:0,b:-10,yb:-4}},
   {id:'gallery',name:'Gallery',f:1,x0:-5,x1:5,z0:-10,z1:0,w:'dark',fl:'wood'},
   {id:'bedroom',name:'Master bedroom',f:1,x0:-15,x1:-5,z0:-10,z1:2,w:'blue',fl:'wood'},
   {id:'nursery',name:'Nursery',f:1,x0:-15,x1:-5,z0:2,z1:10,w:'pink',fl:'wood'},
   {id:'bath',name:'Bathroom',f:1,x0:5,x1:15,z0:-10,z1:-2,w:'tile',fl:'tile'},
   {id:'study',name:'Study',f:1,x0:5,x1:15,z0:-2,z1:10,w:'green',fl:'wood'},
   {id:'bhall',name:'Basement',f:-1,x0:15,x1:19,z0:-16,z1:-10,w:'brick',fl:'conc'},
   {id:'boiler',name:'Boiler room',f:-1,x0:5,x1:15,z0:-16,z1:-6,w:'brick',fl:'conc'},
   {id:'darkroom',name:'Darkroom',f:-1,x0:5,x1:15,z0:-6,z1:-2,w:'brick',fl:'conc'},
  ];
  // doors: x,z on the wall line; ax 'z' = wall at constant z (door spans x), 'x' = wall at constant x
  const DOORS=[
   {id:'front',x:0,z:10,ax:'z',y:0,kind:'door',lock:'spare',ext:true,name:'Front door'},
   {id:'back',x:0,z:-10,ax:'z',y:0,kind:'door',lock:'chain',ext:true,name:'Back door'},
   {id:'f_living',x:-5,z:6,ax:'x',y:0,kind:'open'},
   {id:'f_dining',x:5,z:6,ax:'x',y:0,kind:'open'},
   {id:'f_hall',x:0,z:0,ax:'z',y:0,kind:'door'},
   {id:'balcony',x:0,z:0,ax:'z',y:4,kind:'door'},
   {id:'l_library',x:-10,z:2,ax:'z',y:0,kind:'door',lock:'brass',name:'Library door'},
   {id:'h_library',x:-5,z:-6,ax:'x',y:0,kind:'door',lock:'jammed',name:'Library side door'},
   {id:'h_kitchen',x:5,z:-6,ax:'x',y:0,kind:'door'},
   {id:'d_kitchen',x:10,z:2,ax:'z',y:0,kind:'door'},
   {id:'k_pantry',x:15,z:-1,ax:'x',y:0,kind:'open'},
   {id:'p_cellar',x:17,z:-4,ax:'z',y:0,kind:'door',lock:'cellar',name:'Cellar door'},
   {id:'g_bedroom',x:-5,z:-5,ax:'x',y:4,kind:'door',lock:'moth',name:'Bedroom door'},
   {id:'b_nursery',x:-10,z:2,ax:'z',y:4,kind:'door'},
   {id:'g_bath',x:5,z:-6,ax:'x',y:4,kind:'door'},
   {id:'g_study',x:5,z:-1,ax:'x',y:4,kind:'door',lock:'keypad',name:'Study door'},
   {id:'c_bhall',x:17,z:-10,ax:'z',y:-4,kind:'open'},
   {id:'bh_boiler',x:15,z:-13,ax:'x',y:-4,kind:'door'},
   {id:'b_dark',x:10,z:-6,ax:'z',y:-4,kind:'door',lock:'power',name:'Darkroom door'},
  ];
  ROOMS.forEach(rm=>{ rm.y=rm.f===-1&&rm.id==='cellar'?-4:Y[rm.f]; rm.h=rm.h||RH; });
  G.mansion={rooms:ROOMS,doors:DOORS}; G.obj.doorsById={}; G.lamps=[];
  const T=.14, DW=1.4, DH=2.3;
  const ON=(v,a)=>Math.abs(v-a)<.05;
  function seg(rm,ax,c,a0,a1,y0,y1){ if(a1-a0<.02)return; const mat=wallM[rm.w]; const inset=(ax==='z'?(c===rm.z0?T/2:-T/2):(c===rm.x0?T/2:-T/2));
    if(ax==='z') box((a0+a1)/2,y0,c+inset,a1-a0,y1-y0,T,mat,{y0,y1}); else box(c+inset,y0,(a0+a1)/2,T,y1-y0,a1-a0,mat,{y0,y1}); }
  const OUTER=(ax,c)=>(ax==='z'&&(ON(c,-10)||ON(c,10)))||(ax==='x'&&(ON(c,-15)||ON(c,19)));
  const WINS=[]; ROOMS.forEach(rm=>{ if(rm.f<0||rm.ramp)return; [['z',rm.z0,rm.x0,rm.x1],['z',rm.z1,rm.x0,rm.x1],['x',rm.x0,rm.z0,rm.z1],['x',rm.x1,rm.z0,rm.z1]].forEach(([ax,c,a0,a1])=>{ if(!OUTER(ax,c))return; (rm.h>4?[rm.y,rm.y+4]:[rm.y]).forEach(y=>{ for(let a=a0+2.5;a<a1-1.5;a+=4){ if(DOORS.some(d=>d.ax===ax&&ON(ax==='z'?d.z:d.x,c)&&Math.abs((ax==='z'?d.x:d.z)-a)<1.8))continue; WINS.push({ax,c,a,y}); } }); }); });
  const WW=1.3, WLO=.9, WHI=2.3;
  ROOMS.forEach(rm=>{ const bands=rm.h>4?[[rm.y,rm.y+4],[rm.y+4,rm.y+rm.h]]:[[rm.y,rm.y+rm.h]];
    [['z',rm.z0,rm.x0,rm.x1],['z',rm.z1,rm.x0,rm.x1],['x',rm.x0,rm.z0,rm.z1],['x',rm.x1,rm.z0,rm.z1]].forEach(([ax,c,a0,a1])=>{
      bands.forEach(([y0,y1])=>{ const ops=DOORS.filter(d=>d.ax===ax&&ON(ax==='z'?d.z:d.x,c)&&Math.abs(d.y-y0)<.1&&(ax==='z'?d.x:d.z)>a0&&(ax==='z'?d.x:d.z)<a1).map(d=>({p:ax==='z'?d.x:d.z,w:DW,lo:0,hi:DH}))
          .concat(WINS.filter(w=>w.ax===ax&&ON(w.c,c)&&Math.abs(w.y-y0)<.1&&w.a>a0&&w.a<a1).map(w=>({p:w.a,w:WW,lo:WLO,hi:WHI}))).sort((p,q)=>p.p-q.p);
        let s=a0; ops.forEach(o=>{ seg(rm,ax,c,s,o.p-o.w/2,y0,y1); if(o.lo>0)seg(rm,ax,c,o.p-o.w/2,o.p+o.w/2,y0,y0+o.lo); seg(rm,ax,c,o.p-o.w/2,o.p+o.w/2,y0+o.hi,y1); s=o.p+o.w/2; }); seg(rm,ax,c,s,a1,y0,y1); }); });
    // floor + ceiling
    if(!rm.ramp){ const fm=new THREE.Mesh(G.planeGeo(rm.x1-rm.x0,rm.z1-rm.z0,2.4),floorM[rm.fl]); fm.rotation.x=-PI/2; fm.position.set((rm.x0+rm.x1)/2,rm.y+.015,(rm.z0+rm.z1)/2); fm.receiveShadow=true; add(fm); D.surf.push({x0:rm.x0,x1:rm.x1,z0:rm.z0,z1:rm.z1,y:rm.y,room:rm.id}); }
    else D.surf.push({x0:rm.x0,x1:rm.x1,z0:rm.z0,z1:rm.z1,ramp:rm.ramp,room:rm.id});
    const cm=new THREE.Mesh(G.planeGeo(rm.x1-rm.x0,rm.z1-rm.z0,3),M.plaster); cm.rotation.x=PI/2; cm.position.set((rm.x0+rm.x1)/2,rm.y+rm.h,(rm.z0+rm.z1)/2); add(cm);
    if(rm.f===1){ const und=new THREE.Mesh(G.planeGeo(rm.x1-rm.x0,rm.z1-rm.z0,3),M.plaster); und.rotation.x=PI/2; und.position.set((rm.x0+rm.x1)/2,rm.y-.6,(rm.z0+rm.z1)/2); add(und); }
    // ceiling lamp
    const cx=(rm.x0+rm.x1)/2, cz=(rm.z0+rm.z1)/2, ly=rm.y+rm.h-.7;
    if(!rm.ramp){ cyl(cx,ly+.1,cz,.006,.006,.6,M.cloth,{cast:false}); const b=new THREE.Mesh(new THREE.SphereGeometry(.07,8,6),M.glow.clone()); b.position.set(cx,ly,cz); add(b); G.lamps.push({x:cx,y:ly-.1,z:cz,room:rm.id,f:rm.f,base:{foyer:1.1,hall:.8,gallery:.7,kitchen:.6,dining:.7,study:.9,living:.5}[rm.id]||0,color:rm.f===-1?'#ff3020':'#ffc890',bulb:b,flick:['hall','gallery','kitchen','bhall','boiler'].includes(rm.id)}); }
  });
  // doors
  DOORS.forEach(d=>{ if(d.kind!=='door')return; const p=new THREE.Group(); const hx=d.ax==='z'?d.x-DW/2:d.x, hz=d.ax==='z'?d.z:d.z-DW/2; p.position.set(hx,d.y,hz);
    const mat=d.ext?M.darkwood:new THREE.MeshStandardMaterial({map:G.tex('wood'),color:'#5a4434',roughness:.7});
    if(d.ax==='z'){ box(DW/2,0,0,DW-.04,DH-.04,.06,mat,{col:false,parent:p}); box(DW-.14,1.02,.06,.05,.05,.07,M.metal,{col:false,parent:p}); box(DW-.14,1.02,-.06,.05,.05,.07,M.metal,{col:false,parent:p}); }
    else { box(0,0,DW/2,.06,DH-.04,DW-.04,mat,{col:false,parent:p}); box(.06,1.02,DW-.14,.07,.05,.05,M.metal,{col:false,parent:p}); box(-.06,1.02,DW-.14,.07,.05,.05,M.metal,{col:false,parent:p}); }
    add(p); const col=d.ax==='z'?colBox(d.x,d.z,DW,.3,0,d.y,d.y+DH):colBox(d.x,d.z,.3,DW,0,d.y,d.y+DH);
    G.obj.doorsById[d.id]={pivot:p,col,open:false,target:0,openAng:d.ax==='z'?(d.z<=0&&!d.ext||d.id==='front'?1.55:-1.55):-1.55,def:d}; });
  G.obj.doors=Object.values(G.obj.doorsById); G.obj.frontDoor=G.obj.doorsById.front; G.obj.backDoor=G.obj.doorsById.back;
  // exterior shell, roof, chimneys
  // exterior shell with real openings for every window and the two outer doors
  [['z',10,-15.3,19.3,1],['z',-10,-15.3,19.3,-1],['x',-15,-10,10,-1],['x',19,-10,10,1]].forEach(([ax,c,a0,a1,out])=>{ const cc=c+out*.15;
    [[0,4],[4,8]].forEach(([y0,y1])=>{ const ops=WINS.filter(w=>w.ax===ax&&ON(w.c,c)&&Math.abs(w.y-y0)<.1).map(w=>({p:w.a,w:WW,lo:WLO,hi:WHI})).concat(DOORS.filter(d=>d.ext&&y0===0&&d.ax===ax&&ON(d.z,c)).map(d=>({p:d.x,w:DW,lo:0,hi:DH}))).sort((p,q)=>p.p-q.p);
      const sg=(p0,p1,ya,yb)=>{ if(p1-p0<.02)return; if(ax==='z')box((p0+p1)/2,ya,cc,p1-p0,yb-ya,.3,M.siding,{y0:ya,y1:yb}); else box(cc,ya,(p0+p1)/2,.3,yb-ya,p1-p0,M.siding,{y0:ya,y1:yb}); };
      let s2=a0; ops.forEach(o=>{ sg(s2,o.p-o.w/2,y0,y1); if(o.lo>0)sg(o.p-o.w/2,o.p+o.w/2,y0,y0+o.lo); sg(o.p-o.w/2,o.p+o.w/2,y0+o.hi,y1); s2=o.p+o.w/2; }); sg(s2,a1,y0,y1); }); });
  // glass, frames and an invisible blocker in each window
  const glass=new THREE.MeshStandardMaterial({color:'#9fb4c4',transparent:true,opacity:.14,roughness:.05,metalness:.6,depthWrite:false,side:THREE.DoubleSide});
  WINS.forEach(w=>{ const g=new THREE.Group(); const out=(w.ax==='z'?(w.c>0?1:-1):(w.c>0?1:-1)); g.position.set(w.ax==='z'?w.a:w.c+out*.05,w.y+WLO,w.ax==='z'?w.c+out*.05:w.a); g.rotation.y=w.ax==='z'?0:PI/2;
    const pane=new THREE.Mesh(new THREE.PlaneGeometry(WW,WHI-WLO),glass); pane.position.y=(WHI-WLO)/2; g.add(pane); const o={col:false,parent:g,cast:false};
    box(0,0,0,.05,WHI-WLO,.06,M.darkwood,o); box(0,(WHI-WLO)/2,0,WW,.05,.06,M.darkwood,o); box(0,-.06,out*.12,WW+.2,.07,.3,M.darkwood,o); box(-WW/2,0,0,.07,WHI-WLO,.36,M.darkwood,o); box(WW/2,0,0,.07,WHI-WLO,.36,M.darkwood,o); box(0,WHI-WLO,0,WW+.14,.08,.36,M.darkwood,o);
    add(g); colBox(w.ax==='z'?w.a:w.c,w.ax==='z'?w.c:w.a,w.ax==='z'?WW:.4,w.ax==='z'?.4:WW,0,w.y,w.y+3.4); });
  G.obj.wins=WINS;
  const roof=new THREE.Mesh(new THREE.ConeGeometry(1,5.2,4),M.roof); roof.rotation.y=PI/4; roof.scale.set(18*Math.SQRT2,1,11*Math.SQRT2); roof.position.set(2,8+2.6,0); add(roof);
  box(-10,7,-4,1.4,6.5,1.4,M.brick,{col:false}); box(12,7,4,1.2,5.5,1.2,M.brick,{col:false});
  { const lp=new THREE.Mesh(new THREE.PlaneGeometry(1.2,1.3),M.litwin.clone()); lp.position.set(-8.5,4.9+.65,9.7); add(lp); G.obj.upWin=lp; }
  const fig=new THREE.Group(); const fm2=new THREE.MeshBasicMaterial({color:'#000'}); const fh=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),fm2); fh.position.set(0,1.45,0); fig.add(fh); const fb=new THREE.Mesh(new THREE.CylinderGeometry(.18,.3,1.3,8),fm2); fb.position.set(0,.7,0); fig.add(fb); fig.position.set(-8.5,4.4,9.85); fig.visible=false; add(fig); G.obj.winFigure=fig;
  /* --- foyer: grand stairs + balcony --- */
  for(let i=0;i<20;i++) box(-4,0,9-.175-i*.35,2,(i+1)*.2,.35,M.darkwood,{col:false});
  D.surf.push({x0:-5,x1:-3,z0:2,z1:9,ramp:{axis:'z',a:9,ya:0,b:2,yb:4},room:'foyer'});
  box(0,3.78,1,10,.22,2,M.darkwood,{col:false}); D.surf.push({x0:-5,x1:5,z0:0,z1:2,y:4,room:'foyer'});
  for(let x=-3;x<=5;x+=.5) cyl(x,4,2,.025,.025,1,M.darkwood,{cast:false}); box(1,5,2,8,.08,.1,M.darkwood,{col:false}); colBox(1,2.02,8,.15,0,4,5.2);
  for(let z=2.5;z<=9;z+=.5) cyl(-3,(9-z)/7*4,z,.025,.025,1,M.darkwood,{cast:false}); colBox(-3,5.4,.15,7,0,-1,9);
  const rail=new THREE.Mesh(G.boxGeo(.08,.08,7.3),M.darkwood); rail.position.set(-3,3,5.55); rail.rotation.x=-Math.atan2(4,7); add(rail);
  const ck=new THREE.Group(); ck.position.set(4.6,0,8.6); ck.rotation.y=-PI/2; { const o={col:false,parent:ck}; box(0,0,0,.6,2.3,.4,M.darkwood,o); const face=new THREE.Mesh(new THREE.CircleGeometry(.2,24),M.ceramic); face.position.set(0,1.75,.21); ck.add(face);
    const hh=new THREE.Mesh(G.boxGeo(.02,.11,.01),M.black); hh.geometry.translate(0,.05,0); hh.position.set(0,1.75,.225); ck.add(hh); const mh=new THREE.Mesh(G.boxGeo(.014,.17,.01),M.black); mh.geometry.translate(0,.08,0); mh.position.set(0,1.75,.23); ck.add(mh);
    const pend=new THREE.Group(); pend.position.set(0,1.35,.2); const rod=new THREE.Mesh(G.boxGeo(.015,.7,.01),M.metal); rod.position.y=-.35; pend.add(rod); const bob=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.02,12),M.metal); bob.rotation.x=PI/2; bob.position.y=-.72; pend.add(bob); ck.add(pend);
    G.obj.pendulum=pend; G.obj.clockH=hh; G.obj.clockM=mh; } add(ck); colBox(4.6,8.6,.5,.7); G.obj.clockPos=new THREE.Vector3(4.4,1.6,8.6);
  const ch=new THREE.Group(); ch.position.set(1,0,5); ch.rotation.z=.35; const ring=new THREE.Mesh(new THREE.TorusGeometry(.7,.04,6,20),M.metal); ring.rotation.x=PI/2; ring.position.y=.25; ch.add(ring); for(let i=0;i<12;i++){const c=new THREE.Mesh(new THREE.OctahedronGeometry(.06),M.glass);c.position.set(Math.cos(i)*.7,.15,Math.sin(i)*.7);ch.add(c)} add(ch); colBox(1,5,1.4,1.4);
  flat(1,.025,5,4,5,M.rug,4); cyl(-1.8,0,9.4,.03,.03,1.9,M.darkwood); const coat=cyl(-1.8,.7,9.5,.18,.28,1.1,M.cloth); coat.material=new THREE.MeshStandardMaterial({color:'#4a1414',roughness:1});
  const tapeT=(x,y,z,ry)=>{ const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry; const o={col:false,parent:g}; box(0,0,0,.55,.75,.4,M.darkwood,o); box(0,.75,0,.3,.09,.2,new THREE.MeshStandardMaterial({color:'#2a2a2a',roughness:.5}),o); [-.07,.07].forEach(x2=>{const rl=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.02,12),M.metal);rl.position.set(x2,.85,0);g.add(rl)}); const led=new THREE.Mesh(new THREE.SphereGeometry(.012,6,6),new THREE.MeshBasicMaterial({color:'#ff3020'})); led.position.set(.12,.82,.1); g.add(led); add(g); colBox(x,z,.5,.5,0,y,y+.9); return g; };
  G.obj.saves=[{x:3.6,y:0,z:1.2,room:'foyer'},{x:13.8,y:4,z:8.8,room:'study'}]; G.obj.saves.forEach(s=>tapeT(s.x,s.y,s.z,0));
  /* --- living room --- */
  const F=0;
  box(-14.55,0,6,.9,1.45,2.6,M.stone); box(-14.1,0,6,.05,.9,1.2,M.black,{col:false}); box(-14.4,1.45,6,1.3,.12,2.9,M.darkwood,{col:false}); box(-14.85,1.57,6,.3,1.8,1.4,M.brick,{col:false});
  for(let i=0;i<7;i++){const e=new THREE.Mesh(G.boxGeo(.12,.06,.1),M.ember);e.position.set(-14.2+r()*.15,.05,5.6+r()*.8);add(e)}
  G.lamps.push({x:-13.8,y:.7,z:6,room:'living',f:0,base:1.3,color:'#ff6a20',fire:true});
  const ph=vplane(-14.0,1.82,6.3,.32,.4,M.photo,PI/2,.32); G.obj.photo=ph;
  const poker=new THREE.Group(); cyl(0,0,0,.014,.016,1.05,M.iron,{parent:poker}); box(.04,.98,0,.08,.02,.02,M.iron,{col:false,parent:poker}); poker.position.set(-14.05,0,7.6); poker.rotation.z=-.25; add(poker); G.obj.poker=poker;
  box(-10,0,3.2,2.8,.5,1,M.sheet); box(-10,.5,2.8,2.8,.55,.25,M.sheet,{col:false}); box(-8.8,.5,3.3,.35,.25,.6,M.sheet,{col:false});
  [[-12.5,8,.8],[-7,7.5,-.9]].forEach(([x,z,ry])=>{ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry; const o={col:false,parent:g}; box(0,0,0,.9,.45,.9,M.cloth,o); box(0,.45,-.38,.9,.7,.15,M.cloth,o); box(-.4,.45,0,.12,.3,.9,M.cloth,o); box(.4,.45,0,.12,.3,.9,M.cloth,o); add(g); colBox(x,z,.9,.9); });
  flat(-10,.025,6,4.5,3.4,M.rug,4);
  const pia=new THREE.Group(); pia.position.set(-9.4,0,9.55); pia.rotation.y=PI; { const o={col:false,parent:pia}; const pm=new THREE.MeshStandardMaterial({color:'#0e0a09',roughness:.25,metalness:.2}); box(0,0,0,1.6,1.3,.6,pm,o); box(0,.72,.35,1.5,.08,.32,pm,o); box(0,.8,.42,1.45,.03,.18,M.ceramic,o); for(let i=0;i<10;i++)box(-.65+i*.15,.83,.38,.05,.03,.1,M.black,o); box(0,1.1,.33,.6,.4,.02,M.paper,o); } add(pia); colBox(-9.4,9.5,1.7,.9); G.obj.pianoPos=new THREE.Vector3(-9.4,1,9.0);
  /* --- library --- */
  const bookCol=['#5a1a14','#1a2a4a','#1e3a22','#111','#4a3a20','#3a2a3a'];
  const shelf=(x,z,ry,w)=>{ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry; const o={col:false,parent:g}; box(0,0,0,w,2.6,.4,M.darkwood,o); for(let s=0;s<5;s++){ let bx=-w/2+.08; while(bx<w/2-.1){ const bw=.05+r()*.05, bh=.3+r()*.12; box(bx+bw/2,.12+s*.5,.02,bw,bh,.28,new THREE.MeshStandardMaterial({color:bookCol[(r()*6)|0],roughness:.8}),o); bx+=bw+.005; } } add(g); return g; };
  shelf(-14.75,-7,PI/2,3.2); shelf(-14.75,-1.5,PI/2,3.2); colBox(-14.75,-7,.45,3.2); colBox(-14.75,-1.5,.45,3.2);
  shelf(-12,-9.75,0,3.5); shelf(-8,-9.75,0,3.5); colBox(-12,-9.75,3.5,.45); colBox(-8,-9.75,3.5,.45);
  shelf(-12,1.75,PI,2.6); colBox(-12,1.75,2.6,.45);
  table(-10,-4.5,2.2,1.1); chair(-10,-3.6,PI); cyl(-9.6,.77,-4.6,.06,.08,.25,M.metal); cyl(-9.6,1.02,-4.6,.14,.1,.15,new THREE.MeshStandardMaterial({color:'#6a5a3a',emissive:new THREE.Color('#ffb060'),emissiveIntensity:.25}),{cast:false});
  // book puzzle shelf (empty slots + 4 loose books)
  const ps=new THREE.Group(); ps.position.set(-5.3,0,-1.6); ps.rotation.y=-PI/2; { const o={col:false,parent:ps}; box(0,0,0,1.6,1.6,.4,M.darkwood,o); box(0,1.62,.15,1.2,.12,.03,M.metal,o); } add(ps); colBox(-5.3,-1.6,.45,1.6); G.obj.bookShelf=ps; G.obj.bookSlots=[];
  for(let i=0;i<4;i++){ const b=new THREE.Mesh(G.boxGeo(.09,.36,.28),new THREE.MeshStandardMaterial({color:'#222',roughness:.8})); b.position.set(-.45+i*.3,.8+.18,.02); b.visible=false; ps.add(b); G.obj.bookSlots.push(b); }
  vplane(-14.95+.2,1.9,-4.3,.6,.4,M.paper,PI/2,.6);
  /* --- dining --- */
  table(10,6,4.4,1.3); G.obj.diningChairs=[[8.4,5.1],[10,5.1],[11.6,5.1],[8.4,6.9],[10,6.9],[11.6,6.9]].map(([x,z])=>chair(x,z<6?z-.35:z+.35,z<6?PI:0));
  cyl(10,.77,6,.05,.08,.3,M.metal); for(let i=-1;i<=1;i++)cyl(10+i*.15,1.07,6,.02,.02,.18,M.ceramic,{cast:false}); for(let i=0;i<6;i++)cyl(8.5+i*.6,.77,6+((i%2)?.35:-.35),.15,.15,.015,M.ceramic,{cast:false});
  box(14.6,0,6,.5,1,2.4,M.darkwood); vplane(14.7,2,6,.9,1.1,M.photo,-PI/2,.9);
  /* --- kitchen --- */
  box(14.4,0,-6.5,1.1,.92,6,M.darkwood); box(14.4,.92,-6.5,1.15,.05,6.05,M.stone,{col:false}); box(14.4,.88,-4.6,.7,.1,.9,M.metal,{col:false}); box(14.6,2.1,-6.5,.6,.8,6,M.darkwood,{col:false});
  box(14.2,0,1.3,1,2,.9,M.ceramic); table(9.5,-3.5,1.7,.95); chair(9.5,-4.4,0); chair(9.5,-2.6,PI);
  G.obj.mugs=[[9.2,-3.6],[9.8,-3.4]].map(([x,z])=>cyl(x,.77,z,.045,.04,.1,M.ceramic));
  vplane(5.12,1.65,-2.5,.5,.62,M.calendar,PI/2,.5); G.obj.calendarPos=new THREE.Vector3(5.2,1.6,-2.5);
  vplane(14.7,1.7,-1,.4,.5,M.paper,-PI/2,.4);
  /* --- pantry --- */
  for(let k=0;k<2;k++){ box(18.6,0,-2.5+k*3,.7,2.4,2.2,M.darkwood); for(let i=0;i<16;i++)cyl(18.5,.3+(i%4)*.55,-3.3+k*3+(i/4|0)*.45,.07,.07,.2,new THREE.MeshStandardMaterial({color:['#5a3a1a','#3a4a2a','#6a2a1a','#c8b88a'][i%4],transparent:true,opacity:.85,roughness:.2}),{cast:false}); }
  /* --- back hall: covered mirror --- */
  box(-4.86,0,-2.6,.1,2.5,1.4,M.darkwood,{col:false}); box(-4.8,.15,-2.6,.02,2.2,1.2,new THREE.MeshStandardMaterial({color:'#0a0d10',metalness:1,roughness:.05}),{col:false});
  const sheet=new THREE.Group(); box(0,0,0,.12,2.6,1.55,M.sheet,{col:false,parent:sheet}); box(.08,0,0,.1,.6,1.6,M.sheet,{col:false,parent:sheet}); sheet.position.set(-4.7,0,-2.6); add(sheet); G.obj.mirrorSheet=sheet;
  G.obj.portraits=[[4.86,-2.6,-PI/2],[4.86,-8.6,-PI/2],[-4.86,-8.6,PI/2]].map(([x,z,ry])=>vplane(x,1.7,z,.5,.6,M.photo,ry,.5));
  flat(0,.024,-5,2,8,M.rug,4);
  const chain=new THREE.Group(); for(let i=0;i<9;i++){const t=new THREE.Mesh(new THREE.TorusGeometry(.05,.012,5,10),M.iron);t.position.set(-.7+i*.17,1.15+Math.sin(i)*.05,-9.85);t.rotation.y=i%2?PI/2:0;chain.add(t)} const lk=new THREE.Mesh(G.boxGeo(.12,.15,.06),M.iron); lk.position.set(0,1.05,-9.83); chain.add(lk); add(chain); G.obj.chain=chain;
  /* --- gallery (upstairs) --- */
  flat(0,4.024,-5,2,9,M.rug,4); G.obj.gallPortraits=[[-4.86,-1.6,PI/2],[-4.86,-8.4,PI/2],[4.86,-8.6,-PI/2]].map(([x,z,ry])=>vplane(x,5.7,z,.6,.75,M.photo,ry,.6));
  box(4.86,5.2,-2.4,.05,.22,.16,M.metal,{col:false}); const led=new THREE.Mesh(new THREE.SphereGeometry(.015,6,6),new THREE.MeshBasicMaterial({color:'#ff2a1a'})); led.position.set(4.82,5.38,-2.4); add(led); G.obj.padLed=led;
  cyl(0,4,-9.4,.3,.35,.9,M.ceramic); cyl(0,4.9,-9.4,.01,.01,.6,M.bark,{cast:false});
  /* --- master bedroom --- */
  { const y=4; box(-12.5,y,-7.5,2.2,.55,2.4,M.sheet); box(-12.5,y,-8.75,2.2,1.4,.12,M.darkwood,{col:false}); box(-12.9,y+.55,-8.1,.7,.15,.45,M.ceramic,{col:false}); box(-12.1,y+.55,-8.1,.7,.15,.45,M.ceramic,{col:false});
    box(-14.6,y,-2,.7,2.2,1.6,M.darkwood); box(-6,y,-9.5,1.4,.8,.5,M.darkwood); box(-6,y+.8,-9.65,1,1.1,.05,new THREE.MeshStandardMaterial({color:'#0a0d10',metalness:1,roughness:.05}),{col:false});
    const jb=box(-6,y+.8,-9.4,.3,.14,.2,new THREE.MeshStandardMaterial({color:'#4a1a2a',roughness:.4}),{col:false}); G.obj.jewelPos=new THREE.Vector3(-6,y+.9,-9.4);
    flat(-10,y+.025,-5,4,4,M.rug,4); cyl(-14.5,y,-5,.05,.07,1.4,M.metal); cyl(-14.5,y+1.4,-5,.22,.14,.3,new THREE.MeshStandardMaterial({color:'#d8c8a0'}),{cast:false}); }
  /* --- nursery (painted, never used) --- */
  { const y=4; const crib=new THREE.Group(); crib.position.set(-12,y,7.5); const o={col:false,parent:crib}; box(0,.4,0,1.4,.06,.8,M.ceramic,o); box(0,.0,-.4,1.4,1,.05,M.ceramic,o); for(let i=0;i<=10;i++){box(-.7+i*.14,.4,.4,.03,.6,.03,M.ceramic,o);} add(crib); colBox(-12,7.5,1.4,.9,0,y,y+1);
    const mob=new THREE.Group(); mob.position.set(-12,y+2.3,7.5); for(let i=0;i<5;i++){const s=new THREE.Mesh(new THREE.OctahedronGeometry(.06),new THREE.MeshStandardMaterial({color:['#e8d080','#a0c0e0','#e0a0b0'][i%3]}));s.position.set(Math.cos(i*1.26)*.3,-.3,Math.sin(i*1.26)*.3);mob.add(s)} add(mob); G.obj.mobile=mob;
    const rk=new THREE.Group(); rk.position.set(-7,y,4); rk.rotation.y=-2.4; { const o2={col:false,parent:rk}; box(0,.45,0,.5,.06,.5,M.darkwood,o2); box(0,.5,-.22,.5,.7,.05,M.darkwood,o2); } add(rk); G.obj.rocker=rk;
    const mural=document.createElement('canvas'); mural.width=512; mural.height=128; const mg=mural.getContext('2d'); mg.fillStyle='#b89a98'; mg.fillRect(0,0,512,128); mg.strokeStyle='#5a4a7a'; mg.lineWidth=5; mg.fillStyle='#5a4a7a';
    // three symbols in order: moon, bird, star (the jewelry box code)
    mg.beginPath(); mg.arc(90,64,34,.6,5.7); mg.arc(108,58,28,5.3,1,true); mg.fill();
    mg.beginPath(); mg.moveTo(200,70); mg.quadraticCurveTo(230,30,256,66); mg.quadraticCurveTo(282,30,312,70); mg.stroke();
    mg.beginPath(); for(let i=0;i<10;i++){const a=i/10*PI*2-PI/2,rr=i%2?16:38;mg.lineTo(420+Math.cos(a)*rr,64+Math.sin(a)*rr)} mg.closePath(); mg.fill();
    mg.fillStyle='rgba(60,40,40,.5)'; mg.font='italic 18px Georgia'; mg.fillText('goodnight moon, goodnight bird, goodnight little star',60,120);
    const mt=new THREE.CanvasTexture(mural); mt.encoding=THREE.sRGBEncoding; vplane(-10,y+2.2,9.85,4,1,new THREE.MeshStandardMaterial({map:mt,roughness:1}),PI,4);
    for(let i=0;i<6;i++)box(-8+r()*2,y,8+r()*1.5,.2,.2,.2,new THREE.MeshStandardMaterial({color:['#a03030','#3050a0','#e0c040'][i%3]}),{col:false,ry:r()*3}); }
  /* --- bathroom --- */
  { const y=4; const tub=new THREE.Group(); tub.position.set(12.5,y,-8.6); const o={col:false,parent:tub}; box(0,0,0,2,.65,.95,M.ceramic,o); add(tub); colBox(12.5,-8.6,2,.95,0,y,y+.7);
    const water=new THREE.Mesh(new THREE.PlaneGeometry(1.8,.75),new THREE.MeshStandardMaterial({color:'#020202',roughness:.05,metalness:.6})); water.rotation.x=-PI/2; water.position.set(12.5,y+.6,-8.6); add(water); G.obj.tubWater=water;
    box(14.6,y,-4,.5,.85,1.2,M.ceramic); const mir=box(14.85,y+1.3,-4,.04,1,1.1,new THREE.MeshStandardMaterial({color:'#20262a',metalness:.9,roughness:.1}),{col:false});
    const steam=document.createElement('canvas'); steam.width=256; steam.height=256; const sg=steam.getContext('2d'); sg.fillStyle='rgba(230,235,240,.85)'; sg.fillRect(0,0,256,256); sg.globalCompositeOperation='destination-out'; sg.strokeStyle='#000'; sg.lineWidth=9; sg.font='bold 52px Georgia'; sg.fillStyle='#000'; sg.fillText('TEN',70,100); sg.fillText('TO',95,155); sg.fillText('THREE',40,210);
    const st=new THREE.CanvasTexture(steam); const sm=new THREE.Mesh(new THREE.PlaneGeometry(1.05,.95),new THREE.MeshBasicMaterial({map:st,transparent:true,opacity:0,depthWrite:false})); sm.position.set(14.79,y+1.8,-4); sm.rotation.y=-PI/2; add(sm); G.obj.steam=sm;
    cyl(7,y,-9.3,.22,.2,.45,M.ceramic,{col:true}); }
  /* --- study (upstairs) --- */
  { const y=4; G._ty=4; table(10,5,2,1); chair(10,5.9,PI); G.obj.diary=box(9.7,y+.77,5,.32,.05,.24,new THREE.MeshStandardMaterial({color:'#4a1612',roughness:.8}),{col:false});
    table(6.2,8.8,.7,.6); G.obj.musicBox=box(6.2,y+.77,8.8,.26,.14,.18,new THREE.MeshStandardMaterial({color:'#5a3a20',roughness:.5}),{col:false});
    for(let k=0;k<2;k++){ box(14.65,y,1+k*3,.6,2.6,2.2,M.darkwood); for(let i=0;i<14;i++)box(14.4,y+.25+(i%5)*.5,.2+k*3+(i/5|0)*.7,.25,.36,.12,new THREE.MeshStandardMaterial({color:['#3a1a14','#1a2a24','#2a2418','#40382a'][i%4]}),{col:false}); }
    flat(10,y+.024,4,6,5,M.rug,4); G._ty=0; }
  /* --- basement --- */
  { const y=-4; G._ty=-4; box(9,y,-12,2.4,3,2.4,M.metal); cyl(9,y,-12,.9,1,2.8,M.iron); for(let i=0;i<4;i++)box(5.3,y+2.6,-15.5+i*2.5,.15,.15,2.2,M.iron,{col:false});
    const fb2=new THREE.Group(); fb2.position.set(14.75,y+1.1,-8); fb2.rotation.y=-PI/2; { const o={col:false,parent:fb2}; box(0,0,0,.7,.9,.15,M.metal,o); } add(fb2); G.obj.leverPos=new THREE.Vector3(14.6,y+1.5,-8);
    const lv=new THREE.Mesh(G.boxGeo(.04,.35,.04),M.iron); lv.position.set(14.55,y+1.65,-8); lv.rotation.z=.6; add(lv); G.obj.lever=lv;
    const cut=new THREE.Group(); box(0,0,0,.7,.04,.05,M.metal,{col:false,parent:cut}); box(-.25,0,.08,.4,.05,.04,new THREE.MeshStandardMaterial({color:'#8a1a12'}),{col:false,parent:cut}); box(-.25,0,-.08,.4,.05,.04,new THREE.MeshStandardMaterial({color:'#8a1a12'}),{col:false,parent:cut}); cut.position.set(6.4,y+.02,-14.6); cut.rotation.y=.6; add(cut); G.obj.cutters=cut;
    for(let i=0;i<6;i++){ const c2=new THREE.Mesh(new THREE.CylinderGeometry(.006,.006,1.6,4),M.iron); c2.position.set(7+i*1.3,y+2.6,-10+Math.sin(i)*1.2); add(c2); }
    table(10,-4,3,.8); for(let i=0;i<3;i++){ box(8.9+i*1.1,y+.77,-4,.8,.06,.55,new THREE.MeshStandardMaterial({color:['#4a4a5a','#5a4a4a','#4a5a4a'][i],roughness:.3}),{col:false}); }
    for(let i=0;i<5;i++)vplane(7+i*.9,y+2.1,-2.3,.4,.5,M.photo,PI,.4);
    cyl(6,y,-4.5,.2,.25,1.5,M.metal); G.obj.dark={x:10,y:y+.9,z:-4}; G._ty=0; }
  /* --- porch + front garden (shifted forward) --- */
  box(0,0,11.5,6.2,.1,2.6,M.wood,{col:false,cast:false}); [-2.9,2.9].forEach(x=>box(x,0,12.6,.18,2.9,.18,M.darkwood)); box(0,2.9,11.5,6.6,.14,2.9,M.roof,{col:false});
  const pl=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),M.glow); pl.position.set(.95,2.3,10.38); add(pl); G.obj.porchBulb=pl; G.lamps.push({x:.95,y:2.2,z:10.9,room:'out',f:0,base:1.5,color:'#ffb060',porch:true});
  const fz=21, fx=8; cyl(fx,0,fz,2.2,2.3,.6,M.stone,{col:true,seg:20}); cyl(fx,.6,fz,2.05,2.05,.02,M.dirt,{seg:20,cast:false}); cyl(fx,0,fz,.32,.4,1.6,M.stone);
  const angel=new THREE.Group(); angel.position.set(fx,1.6,fz); angel.rotation.y=-.6; const sm2=M.stone;
  const ab=new THREE.Mesh(new THREE.ConeGeometry(.32,1.3,10),sm2); ab.position.y=.65; angel.add(ab); const ah=new THREE.Mesh(new THREE.SphereGeometry(.15,10,8),sm2); ah.position.set(0,1.42,.05); ah.rotation.x=.5; angel.add(ah);
  [-1,1].forEach(s=>{const w=new THREE.Mesh(G.boxGeo(.06,1.1,.5),sm2); w.position.set(s*.25,1.1,-.25); w.rotation.set(-.3,s*.4,s*.35); angel.add(w)}); const hands=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),sm2); hands.position.set(0,1.18,.28); angel.add(hands); add(angel);
  cyl(-17,0,19,.7,1.1,6.5,M.bark,{col:true,seg:12}); [[5.5,.9,0],[6,-.8,1.4],[6.6,.7,2.8],[5,-.9,4.2],[7,.4,5.2]].forEach(([y,rz,ry])=>{ const b=new THREE.Mesh(new THREE.CylinderGeometry(.12,.4,6,7),M.bark); b.geometry.translate(0,3,0); b.position.set(-17,y,19); b.rotation.set(0,ry,rz); add(b); });
  cyl(3,0,30.2,.05,.05,1.1,M.darkwood); box(3,1.1,30.2,.32,.3,.55,M.metal,{col:false}); box(3.18,1.3,30.1,.02,.2,.05,new THREE.MeshStandardMaterial({color:'#7a1a12'}),{col:false}); colBox(3,30.2,.4,.6);
  const hedge=new THREE.MeshStandardMaterial({map:G.tex('grass'),color:'#4a5038',roughness:1}); for(let z=13;z<30;z+=3.4)[-3.4,3.4].forEach(x=>{ if(Math.abs(z-21)<2.4&&x>0)return; box(x+(r()-.5)*.3,0,z,1.2,1.1+r()*.5,2.6,hedge); });
  [-1.9,1.9].forEach(x=>box(x,0,32,.6,2.8,.6,M.stone)); [[-4.5,12.5],[4.5,12.5]].forEach(([x,z])=>{ cyl(x,0,z,.05,.07,2.4,M.iron); box(x,2.4,z,.24,.3,.24,M.glass,{col:false}); });
  /* --- back garden --- */
  const gh=new THREE.Group(); gh.position.set(-17,0,-22); const go={col:false,parent:gh};
  for(let i=-2;i<=2;i++){ box(-3,0,i*2,.06,2.4,.06,M.iron,go); box(3,0,i*2,.06,2.4,.06,M.iron,go); } box(-3,2.4,0,.06,.06,8,M.iron,go); box(3,2.4,0,.06,.06,8,M.iron,go); box(0,3.4,0,.06,.06,8,M.iron,go);
  [-1,1].forEach(s=>{ const rp=new THREE.Mesh(G.planeGeo(8,3.2),M.glass); rp.rotation.set(0,PI/2,s*1.23); rp.position.set(s*1.5,2.9,0); gh.add(rp); const sp=new THREE.Mesh(G.planeGeo(8,2.4),M.glass); sp.rotation.y=PI/2; sp.position.set(s*3,1.2,0); gh.add(sp); });
  box(0,0,0,1.2,.8,5,M.darkwood,go); add(gh); colBox(-17,-22,6.2,8.2);
  const sw=new THREE.Group(); sw.position.set(8,0,-20); [-1.6,1.6].forEach(x=>{ [-1,1].forEach(s=>{ const p=new THREE.Mesh(new THREE.CylinderGeometry(.06,.07,3.3,6),M.darkwood); p.position.set(x,1.55,s*.55); p.rotation.x=s*.33; p.castShadow=true; sw.add(p); }); });
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,3.4,6),M.darkwood); bar.rotation.z=PI/2; bar.position.y=3.1; sw.add(bar);
  const seat=new THREE.Group(); seat.position.y=3.1; [-.3,.3].forEach(x=>{const rp=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,2.5,4),M.cloth); rp.position.set(x,-1.25,0); seat.add(rp)}); const st2=new THREE.Mesh(G.boxGeo(.7,.05,.28),M.darkwood); st2.position.y=-2.5; seat.add(st2); sw.add(seat);
  add(sw); colBox(8,-20,3.6,1.6); G.obj.swing=seat; G.obj.swingPos=new THREE.Vector3(8,0,-20);
  const wz=-28; cyl(0,0,wz,1.25,1.3,.9,M.stone,{seg:16,open:true}); const hole=new THREE.Mesh(new THREE.CircleGeometry(1.15,16),M.black); hole.rotation.x=-PI/2; hole.position.set(0,.6,wz); add(hole);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(1.25,.12,6,18),M.stone); rim.rotation.x=PI/2; rim.position.set(0,.9,wz); add(rim); [-1.1,1.1].forEach(x=>box(x,0,wz,.12,2.4,.12,M.darkwood,{col:false}));
  const wr=new THREE.Mesh(new THREE.ConeGeometry(1.7,.9,4),M.roof); wr.rotation.y=PI/4; wr.position.set(0,2.8,wz); add(wr); colBox(0,wz,2.7,2.7); G.obj.wellPos=new THREE.Vector3(0,0,wz);
  const crankS=new THREE.Mesh(G.boxGeo(.06,.06,.4),M.iron); crankS.position.set(1.2,1.9,wz); crankS.rotation.y=PI/2; crankS.visible=false; add(crankS); G.obj.wellCrank=crankS;
  box(15,0,-30,1.6,.45,.5,M.stone); box(15,0,-16,.6,2,.6,M.stone); const head=new THREE.Mesh(new THREE.SphereGeometry(.25,10,8),M.stone); head.position.set(15,2.25,-16); add(head);
  /* --- fence + gate --- */
  const fence=(x0,z0,x1,z1)=>{ const len=Math.hypot(x1-x0,z1-z0), cx=(x0+x1)/2, cz=(z0+z1)/2, ry=x0===x1?PI/2:0; vplane(cx,1.2,cz,len,2.4,M.fence,ry,1.6); colBox(cx,cz,x0===x1?.3:len,x0===x1?len:.3); };
  fence(-34,32,-2.1,32); fence(2.1,32,34,32); fence(-34,-36,34,-36); fence(-34,-36,-34,32); fence(34,-36,34,32);
  const leaf=(hx,dir)=>{ const p=new THREE.Group(); p.position.set(hx,0,32); const pl2=new THREE.Mesh(G.planeGeo(1.8,2.2,1.6),M.fence); pl2.position.set(dir*.9,1.1,0); p.add(pl2); add(p); return p; };
  G.obj.gate={L:leaf(-1.8,1),R:leaf(1.8,-1),col:colBox(0,32,3.6,.3),open:false,t:0};
  /* --- car + forest --- */
  const car=new THREE.Group(); car.position.set(1.3,0,70); car.rotation.y=.28; const co={col:false,parent:car}, paint=new THREE.MeshStandardMaterial({color:'#2a0d0c',metalness:.5,roughness:.4});
  box(0,.35,0,1.8,.65,4.3,paint,co); box(0,1,.3,1.6,.55,2.2,new THREE.MeshStandardMaterial({color:'#0a0c0e',metalness:.8,roughness:.1}),co); const hood=box(0,.98,-1.55,1.7,.08,1.1,paint,co); hood.rotation.x=-.35; hood.position.y=1.12;
  [[-.88,-1.4],[.88,-1.4],[-.88,1.4],[.88,1.4]].forEach(([x,z])=>{const w=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.24,14),M.iron);w.rotation.z=PI/2;w.position.set(x,.34,z);car.add(w)});
  [-.6,.6].forEach(x=>{const h=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),M.glow);h.position.set(x,.72,-2.16);car.add(h)}); add(car); colBox(1.3,70,2.4,4.6,.28); G.obj.car=car; cyl(1.9,0,67.4,.32,.42,9,M.bark,{col:true});
  const trees=[]; for(let i=0;i<560;i++){ const x=(r()-.5)*240, z=(r()-.5)*240+5; if(x>-38&&x<38&&z>-40&&z<36)continue; if(Math.abs(x)<4.5&&z>30)continue; trees.push([x,z,r()*6,.8+r()*.7]); }
  for(let z=36;z<124;z+=3.2){ trees.push([-5-r()*3,z,r()*6,.8+r()*.5]); trees.push([5+r()*3,z,r()*6,.8+r()*.5]); } forest(trees);
  [[-26,24],[24,-6],[-28,-12],[26,26],[-10,-33],[28,-30],[-28,4]].forEach(([x,z])=>{ forest([[x,z,r()*6,.9]]); colBox(x,z,.8,.8); });
  const moon=new THREE.Mesh(new THREE.SphereGeometry(7,16,12),M.moon); moon.position.set(-70,80,-150); add(moon);
  D.spawn={x:.4,z:66.8,yaw:0};
}

/* =================== OTHER SIDE 1: the wrong house =================== */
function buildO1(){
  D=Dim('o1'); G.dims.o1=D; const r=G.rng(7);
  flat(0,0,0,44,44,M.grate,1.2); flat(0,-1.6,0,44,44,M.black,4); for(let i=0;i<14;i++){ const p=cyl(-20+i*3,-1.6,(i%2?6:-8),.15,.15,1.4,M.rust); } for(let x=-20;x<=20;x+=4)box(x,-1.6,0,.25,1.55,44,M.rust,{col:false});
  wallX(-21,-21,21,10,M.rust,.6); wallX(21,-21,21,10,M.rust,.6); wallZ(-21,-21,21,10,M.rust,.6); wallZ(21,-21,21,10,M.rust,.6);
  [[-8,-8],[8,-8],[-8,6],[8,6],[-15,-1],[15,-1]].forEach(([x,z])=>box(x,0,z,1.4,10,1.4,M.rust));
  [[-12,0,6,0],[12,0,6,0],[0,-4,0,8],[-4,12,8,0],[6,12,8,0]].forEach(([x,z,w,d])=>{ vplane(x,1.5,z,w||d,3,M.chain,w?0:PI/2,1.2); colBox(x,z,w||.2,d||.2); });
  for(let i=0;i<10;i++)vplane(-20.6+(i%2)*41.2,4+((i*37)%5),-18+i*4,2.4,3.2,M.blood,i%2?-PI/2:PI/2,2.4);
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
  for(let i=0;i<24;i++){ const a=i/24*PI*2; vplane(Math.cos(a)*28,1.6,Math.sin(a)*28,7.4,3.2,M.chain,-a+PI/2,1.2); }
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
  flat(0,0,0,80,80,M.grate,1.2); flat(0,-1.4,0,80,80,M.black,4); flat(0,-.02,0,30,30,M.ash,4);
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
