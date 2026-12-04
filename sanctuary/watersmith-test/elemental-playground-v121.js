/* Imagination Engine · Elemental Playground 0.6
 * Standalone module. Existing instruments and XR input remain untouched.
 * Visual water approximation, not a fluid simulation.
 */
(() => {
'use strict';
const T=AFRAME.THREE, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const SIDES=['left','right'];
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const GARDEN={x:-4.1,z:-.9,r:1.16,y:.157};
const TIDE={x:0,z:-.7,r:1.29,y:.137};
const SOIL={x:-3.67,z:-.82,y:.80,w:.46,d:.40};
const STONE={x:-4.56,z:-.84,y:.78,w:.50,d:.42};
function inRect(p,r){return Math.abs(p.x-r.x)<=r.w/2&&Math.abs(p.z-r.z)<=r.d/2;}
function inPool(p,r){return Math.hypot(p.x-r.x,p.z-r.z)<r.r;}
function hitSurface(a,b){
 if(b.y>=a.y)return null;
 const surfaces=[
  {y:SOIL.y,test:p=>inRect(p,SOIL),kind:'soil'},
  {y:.261,test:p=>Math.abs(p.x-2.51)<1.12&&Math.abs(p.z-9.72)<1.68,kind:'arrivalPool'},
  {y:.82,test:p=>Math.abs(p.x)<.69&&Math.abs(p.z-3.72)<.35,kind:'bench'},
  {y:GARDEN.y,test:p=>inPool(p,GARDEN),kind:'garden'},
  {y:TIDE.y,test:p=>inPool(p,TIDE),kind:'tide'},
  {y:.025,test:p=>p.x>-25,kind:'ground'},
  {y:-11.251,test:p=>Math.hypot(p.x+35,p.z-29.65)<1.48,kind:'rootPool'},
  {y:-11.475,test:p=>p.x>=-40&&p.x<=-30&&p.z>=24.5&&p.z<=36.5,kind:'rootGround'}
 ];
 for(const s of surfaces){
  if(a.y>=s.y&&b.y<=s.y){const p=a.clone().lerp(b,(a.y-s.y)/(a.y-b.y));if(s.test(p))return {p,kind:s.kind};}
 }
 return null;
}
const world=()=>window.WatersmithWorld;
const quiet=()=>!!world()?.quiet();
function mesh(parent,geometry,material,x=0,y=0,z=0){
 const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
}
function waterMaterial(opacity=.43){
 return new T.MeshPhysicalMaterial({color:0xc7e8e8,transparent:true,opacity,roughness:.065,metalness:0,ior:1.333,specularIntensity:1,clearcoat:.9,clearcoatRoughness:.06,depthWrite:false,envMapIntensity:1.3});
}
function orb(parent,material){
 const m=mesh(parent,new T.SphereGeometry(1,28,20),material);m.visible=false;return m;
}
function makeStream(parent){
 const seg=18,sides=10,geo=new T.BufferGeometry(),pos=new Float32Array((seg+1)*sides*3),indices=[];
 for(let i=0;i<seg;i++)for(let j=0;j<sides;j++){
  const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides;indices.push(a,c,b,b,c,d);
 }
 geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));geo.setIndex(indices);
 const m=mesh(parent,geo,waterMaterial(.54));m.material.side=T.DoubleSide;m.frustumCulled=false;m.visible=false;
 return {m,seg,sides};
}
function drawStream(stream,start,vel,charge){
 const {m,seg,sides}=stream,p=m.geometry.attributes.position;
 let duration=.56,previous=start.clone(),end=duration;
 for(let i=1;i<=seg;i++){
  const t=duration*i/seg,q=start.clone().addScaledVector(vel,t);q.y-=4.905*t*t;
  const hit=hitSurface(previous,q);
  if(hit){end=duration*(i-1)/seg+(duration/seg)*(previous.y-hit.p.y)/Math.max(.0001,previous.y-q.y);break;}previous=q;
 }
 for(let i=0;i<=seg;i++){
  const t=end*i/seg,center=start.clone().addScaledVector(vel,t);center.y-=4.905*t*t;
  const tangent=vel.clone();tangent.y-=9.81*t;tangent.normalize();
  const side=V(0,0,1).cross(tangent);if(side.lengthSq()<.001)side.set(1,0,0);side.normalize();
  const second=tangent.clone().cross(side).normalize(),r=(.008+.006*Math.min(1,charge))*(1-.57*i/seg);
  for(let j=0;j<sides;j++){const a=j*2*Math.PI/sides,q=center.clone().addScaledVector(side,Math.cos(a)*r).addScaledVector(second,Math.sin(a)*r);p.setXYZ(i*sides+j,q.x,q.y,q.z);}
 }
 p.needsUpdate=true;m.geometry.computeVertexNormals();m.visible=true;
}
AFRAME.registerComponent('watersmith',{
 init(){
  this.group=new T.Group();this.el.object3D.add(this.group);
  this.hands={};this.mat=waterMaterial();this.merged=orb(this.group,this.mat);
  this.mergeOn=false;this.mergeHold=0;this.lastStation=null;this.rings=[];this.splashClock={};this.basinCharge=0;this.gardenPulse=0;
  this.dummy=new T.Object3D();
  const dropMat=new T.MeshStandardMaterial({color:0xc2e8e5,roughness:.09,metalness:.10,transparent:true,opacity:.65,depthWrite:false,envMapIntensity:1.3});
  for(const side of SIDES){
   const particles=new T.InstancedMesh(new T.SphereGeometry(.009,7,5),dropMat,56);
   particles.instanceMatrix.setUsage(T.DynamicDrawUsage);particles.frustumCulled=false;particles.count=0;this.group.add(particles);
   this.hands[side]={orb:orb(this.group,this.mat),particles,stream:makeStream(this.group),drops:Array.from({length:56},()=>({p:V(),v:V(),life:0})),charge:0,previous:null,palm:V(),normal:V(0,1,0),pinchPoint:V(),open:false,valid:false,pouring:false,accumulator:0,pinch:false,held:null,pressClock:0};
  }
  const ringGeo=new T.RingGeometry(.86,1,40);
  for(let i=0;i<18;i++){
   const m=mesh(this.group,ringGeo,new T.MeshBasicMaterial({color:0xa7e9de,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;m.visible=false;this.rings.push({m,age:2});
  }
  this.makeGarden();
 },
 makeGarden(){
  const wood=new T.MeshStandardMaterial({color:0x574334,roughness:.86});
  const stone=new T.MeshStandardMaterial({color:0x69736b,roughness:.91});
  const soil=new T.MeshStandardMaterial({color:0x66513a,roughness:1});
  for(const r of [SOIL]){
   // Pedestals are placed inside the existing garden, not in the walking path.
   mesh(this.group,new T.CylinderGeometry(.09,.14,r.y-.16,12),stone,r.x,(r.y-.16)/2+.16,r.z);
   mesh(this.group,new T.BoxGeometry(r.w+.055,.055,r.d+.055),wood,r.x,r.y-.036,r.z);
  }
  const tray=mesh(this.group,new T.BoxGeometry(SOIL.w,.025,SOIL.d),soil,SOIL.x,SOIL.y-.029,SOIL.z);
  this.cells=[];
  for(let row=0;row<5;row++)for(let col=0;col<5;col++){
   const x=SOIL.x+(col-2)*SOIL.w/5,z=SOIL.z+(row-2)*SOIL.d/5;
   const mat=new T.MeshStandardMaterial({color:0x70553b,roughness:.98});
   const m=mesh(this.group,new T.BoxGeometry(SOIL.w/5-.002,.06,SOIL.d/5-.002),mat,x,SOIL.y-.03,z);
   this.cells.push({m,wet:0,height:0,x,z});
  }
  this.stones=[]; // Stones moved into the dedicated rigid-body foundry.
  this.cells.forEach(c=>{c.m.visible=false;});
  const surface=new T.PlaneGeometry(SOIL.w,SOIL.d,24,24);surface.rotateX(-Math.PI/2);
  surface.setAttribute('color',new T.BufferAttribute(new Float32Array(surface.attributes.position.count*3),3));
  this.soilSurface=mesh(this.group,surface,new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide}),SOIL.x,SOIL.y+.002,SOIL.z);
  this.soilSignature='';this.lastSoilUpdate=0;
  this.plants=[];
  for(const dx of [-.15,.15]){
   const root=new T.Group();root.position.set(SOIL.x+dx,SOIL.y,SOIL.z-.14);this.group.add(root);
   mesh(root,new T.CylinderGeometry(.005,.008,.13,7),new T.MeshStandardMaterial({color:0x42774b,roughness:.9}),0,.065,0);
   const leafMat=new T.MeshStandardMaterial({color:0x739e54,roughness:.8});
   for(let i=0;i<4;i++){
    const a=i*2.4,l=mesh(root,new T.SphereGeometry(.035,9,6),leafMat,Math.cos(a)*.026,.052+i*.022,Math.sin(a)*.026);
    l.scale.set(1.2,.30,.52);l.rotation.y=-a;
   }
   root.scale.setScalar(.09);this.plants.push({root,growth:.09});
  }
  const label=(value,x,z)=>{
   const el=document.createElement('a-text');el.setAttribute('value',value);el.setAttribute('align','center');el.setAttribute('width',1.05);el.setAttribute('color','#e1e9ce');el.setAttribute('position',x+' .91 '+z);this.el.appendChild(el);
  };
  label('SOIL / WATER',SOIL.x,SOIL.z-.25);
 },
 ring(p,size=.15){
  if(quiet())return;
  const item=this.rings.find(r=>r.age>.7)||this.rings[0];item.age=0;item.size=size;item.m.position.copy(p);item.m.position.y+=.006;item.m.visible=true;
 },
 impact(hit,now){
  const {p,kind}=hit;
  if(kind==='soil'){
   const cell=this.cells.reduce((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)<Math.hypot(p.x-b.x,p.z-b.z)?a:b);
   cell.wet=Math.min(1,cell.wet+.065);
  }
  if(now-(this.splashClock[kind]||-1000)<90)return;
  this.splashClock[kind]=now;
  if(kind==='tide'){if(!quiet())world()?.ripple(p.x,p.z,.45);this.ring(p,.20);}
  if(kind==='garden'){this.basinCharge=Math.min(1,this.basinCharge+.035);this.gardenPulse=1;world()?.garden(this.basinCharge);this.ring(p,.28);}
  if(kind==='soil')this.ring(p,.047);
  if(kind==='bench')this.ring(p,.05);
  if(kind==='arrivalPool')this.ring(p,.26);
  if(kind==='rootPool'){this.ring(p,.31);this.el.sceneEl.emit('root-watered',{position:p.clone()},false);}
  if(kind==='rootGround'||kind==='ground')this.ring(p,.08);
 },
 releaseStone(h,side){
  if(!h.held)return;
  const s=h.held;s.owner=null;h.held=null;
  const p=s.m.position;
  // Release onto the workbench, or snap back if dropped outside the workspace.
  if(!inRect(p,STONE)){p.copy(s.home);return;}
  p.x=clamp(p.x,STONE.x-STONE.w/2+s.r,STONE.x+STONE.w/2-s.r);
  p.z=clamp(p.z,STONE.z-STONE.d/2+s.r,STONE.z+STONE.d/2-s.r);
  let y=STONE.y+s.r;
  for(const other of this.stones)if(other!==s&&!other.owner&&Math.hypot(p.x-other.m.position.x,p.z-other.m.position.z)<(s.r+other.r)*.72)y=Math.max(y,other.m.position.y+other.r+s.r);
  p.y=Math.min(y,STONE.y+.35);
 },
 sample(h,side,rig,dt,station){
  const hand=document.querySelector('[court-hand="hand:'+side+'"]')?.components['court-hand'];
  if(!hand?.root?.visible||![0,5,9,10,14,20].every(i=>hand.valid[i])){
   h.valid=false;h.charge=0;h.previous=null;h.pouring=false;h.accumulator=0;h.pinch=false;h.orb.visible=false;h.stream.m.visible=false;this.releaseStone(h,side);return;
  }
  const j=hand.joints,wrist=j[0];h.valid=true;
  h.normal.copy(j[5]).sub(wrist).cross(j[20].clone().sub(wrist)).normalize();
  if(side==='left')h.normal.negate();
  h.palm.copy(wrist).lerp(j[10],.65);rig.localToWorld(h.palm);h.normal.transformDirection(rig.matrixWorld);
  h.speed=h.previous?h.palm.distanceTo(h.previous)/dt:0;h.previous=h.palm.clone();
  h.open=j[14].distanceTo(wrist)>j[10].distanceTo(wrist)*1.5;
  const pinch=hand.valid[4]&&j[4].distanceTo(j[9])<(h.pinch?.036:.025);
  h.pinchPoint.copy(j[9]);if(hand.valid[4])h.pinchPoint.lerp(j[4],.5);rig.localToWorld(h.pinchPoint);
  if(station==='garden'){
   if(pinch&&!h.pinch&&!h.held){
    let best=null,dist=.095;
    for(const s of this.stones){const d=s.m.position.distanceTo(h.pinchPoint);if(!s.owner&&d<dist){best=s;dist=d;}}
    if(best){h.held=best;best.owner=side;h.charge=0;h.pouring=false;}
   }
   if(h.held&&pinch){h.held.m.position.copy(h.pinchPoint);h.held.m.position.y-=.025;}
   if(h.held&&!pinch)this.releaseStone(h,side);
   // Wet soil can be pressed or raised by dragging a fingertip through it.
   const tip=j[9].clone();rig.localToWorld(tip);h.pressClock+=dt;
   if(!h.held&&inRect(tip,SOIL)&&tip.y>SOIL.y-.07&&tip.y<SOIL.y+.095&&h.pressClock>.065){
    const cell=this.cells.reduce((a,b)=>Math.hypot(tip.x-a.x,tip.z-a.z)<Math.hypot(tip.x-b.x,tip.z-b.z)?a:b);
    if(cell.wet>.20){
     const amount=pinch?.016:-.009;cell.height=clamp(cell.height+amount,-.025,.075);h.pressClock=0;
    }
   }
  }else this.releaseStone(h,side);
  h.pinch=pinch;
  // Avoid competing with object grabbing or the levitation field at its workbench.
  const material=station==='foundry'||station==='levitation'||station==='sand';
  const cx=station==='foundry'?0:station==='levitation'?4.75:-4.75;
  const nearMaterial=material&&Math.abs(h.palm.x-cx)<.85&&Math.abs(h.palm.z-3.89)<.85&&h.palm.y<1.55;
  if(nearMaterial||pinch&&material){h.charge=0;h.pouring=false;h.orb.visible=false;return;}
  if(h.held){h.charge=0;h.pouring=false;return;}
  if(h.charge>.03&&h.normal.y<.50&&h.open&&!pinch)h.pouring=true;
  if(h.normal.y>.65||h.charge<=.03||!h.open||pinch)h.pouring=false;
  if(!h.pouring&&h.normal.y>.65&&h.open&&!pinch&&h.speed<.35&&!this.mergeOn)h.charge+=dt*.85;
  else if(!h.open&&!pinch)h.charge-=dt*.8;
  h.charge=clamp(h.charge,0,1);
 },
 tick(time,delta){
  const dt=clamp((delta||16)/1000,.001,.05),now=performance.now(),rigEl=document.getElementById('rig');
  if(!rigEl)return;const rig=rigEl.object3D,station=world()?.station()||'tide';rig.updateWorldMatrix(true,false);
  if(station!==this.lastStation){
   for(const side of SIDES){const h=this.hands[side];h.previous=null;h.pouring=false;h.accumulator=0;this.releaseStone(h,side);for(const d of h.drops)d.life=0;}
   this.mergeOn=false;this.mergeHold=0;this.lastStation=station;
  }
  if(station==='descent'||this.el.sceneEl.components['sanctuary-descent']?.busy){
   // Do not summon water during scripted transportation.
   this.mergeOn=false;this.mergeHold=0;
   for(const side of SIDES){const h=this.hands[side];h.valid=false;h.charge=0;h.pouring=false;h.previous=null;h.pinch=false;h.orb.visible=false;h.stream.m.visible=false;}
  }else for(const side of SIDES)this.sample(this.hands[side],side,rig,dt,station);
  const a=this.hands.left,b=this.hands.right,dist=a.palm.distanceTo(b.palm);
  const canMerge=a.valid&&b.valid&&a.open&&b.open&&!a.pinch&&!b.pinch&&a.charge>.12&&b.charge>.12&&a.normal.y>.50&&b.normal.y>.50;
  if(canMerge&&dist<.24){this.mergeHold+=dt;if(this.mergeHold>.22)this.mergeOn=true;}
  else if(!canMerge||dist>.32||a.pouring||b.pouring){this.mergeHold=0;this.mergeOn=false;}
  this.merged.visible=this.mergeOn;
  const energy=station==='gong'?(world()?.energy()||0):0;
  const wobble=quiet()?0:Math.min(.18,energy*.025);
  const shape=(obj,q,phase)=>{const r=.065*Math.cbrt(Math.max(0,q)),p=quiet()?0:.018*Math.sin(time*.004+phase)+wobble*Math.sin(time*.021+phase);obj.scale.set(r*(1+p),r*(1-p),r);};
  if(this.mergeOn){
   this.merged.position.copy(a.palm).lerp(b.palm,.5);this.merged.position.y+=.105;shape(this.merged,a.charge+b.charge,0);
   a.pouring=b.pouring=false;
  }
  for(const side of SIDES){
   const h=this.hands[side];
   for(const d of h.drops){
    if(d.life<=0)continue;
    const prev=d.p.clone();d.life-=dt;d.v.y-=9.81*dt;d.p.addScaledVector(d.v,dt);
    const hit=hitSurface(prev,d.p);if(hit){this.impact(hit,now);d.life=0;}else if(d.life<=0)d.life=0;
   }
   h.stream.m.visible=false;
   if(h.valid&&h.pouring&&!this.mergeOn&&h.charge>.03){
    h.charge=Math.max(0,h.charge-dt*.43);
    const start=h.palm.clone().addScaledVector(h.normal,.085),vel=h.normal.clone().multiplyScalar(.32);
    if(!quiet())drawStream(h.stream,start,vel,h.charge);
    h.accumulator+=dt*48;
    while(h.accumulator>=1){
     h.accumulator--;const d=h.drops.find(d=>d.life<=0);if(!d)break;
     d.p.copy(start);d.v.copy(vel);d.v.x+=(Math.random()-.5)*.10;d.v.z+=(Math.random()-.5)*.10;d.life=.85;
    }
   }else h.accumulator=0;
   h.orb.visible=h.valid&&!this.mergeOn&&h.charge>.03&&!h.held;
   if(h.valid){h.orb.position.copy(h.palm).addScaledVector(h.normal,.085);shape(h.orb,h.charge,side==='left'?0:1);}
   let count=0;
   for(const d of h.drops)if(d.life>0&&!quiet()){
    this.dummy.position.copy(d.p);this.dummy.scale.set(1,1.35,1);this.dummy.updateMatrix();h.particles.setMatrixAt(count++,this.dummy.matrix);
   }
   h.particles.count=count;h.particles.instanceMatrix.needsUpdate=true;
  }
  for(const r of this.rings){r.age+=dt;r.m.visible=r.age<.65&&!quiet();if(r.m.visible){const f=.015+r.age*r.size*2;r.m.scale.setScalar(f);r.m.material.opacity=.5*(1-r.age/.65);}}
  this.gardenPulse=Math.max(0,this.gardenPulse-dt*.4);
  const dry=new T.Color(0x70553b),wet=new T.Color(0x352b24);
  let moisture=0;
  for(const c of this.cells)moisture+=c.wet;
  const sig=this.cells.map(c=>c.wet.toFixed(3)+','+c.height.toFixed(3)).join(';');
  if(sig!==this.soilSignature&&now-this.lastSoilUpdate>80){
   this.soilSignature=sig;this.lastSoilUpdate=now;
   const g=this.soilSurface.geometry,p=g.attributes.position,col=g.attributes.color;
   for(let i=0;i<p.count;i++){
    const x=p.getX(i)+SOIL.x,z=p.getZ(i)+SOIL.z;let w=0,h=0,m=0;
    for(const c of this.cells){const weight=Math.exp(-((x-c.x)**2+(z-c.z)**2)/.006);w+=weight;h+=c.height*weight;m+=c.wet*weight;}
    p.setY(i,h/Math.max(w,.00001)+.002*Math.sin(x*122)*Math.cos(z*113));const shade=dry.clone().lerp(wet,m/Math.max(w,.00001)).multiplyScalar(.94+.06*Math.sin(x*91+z*52));col.setXYZ(i,shade.r,shade.g,shade.b);
   }p.needsUpdate=col.needsUpdate=true;g.computeVertexNormals();
  }
  for(const p of this.plants){if(moisture>2.5)p.growth=Math.min(1,p.growth+dt*.045*(moisture/25));p.root.scale.setScalar(p.growth);}
 },
 remove(){
  this.group.traverse(o=>{if(o.isMesh){o.geometry?.dispose();o.material?.dispose();}});
  this.el.object3D.remove(this.group);
 }
});
})();