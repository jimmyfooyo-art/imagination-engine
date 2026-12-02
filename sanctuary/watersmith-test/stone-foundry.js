/* Stone Foundry v0.6.1 · independent convex bodies, not snapped stacks. */
(() => {
'use strict';
const T=AFRAME.THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const TABLE={x:0,z:3.72,y:.82,w:1.38,d:.70};
const sides=['left','right'],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function stoneHull(i){
 const phi=(1+Math.sqrt(5))/2,raw=[];
 for(const a of [-1,1])for(const b of [-1,1])raw.push(V(0,a,b*phi),V(a,b*phi,0),V(b*phi,0,a));
 const dims=[[.067,.043,.052],[.055,.073,.046],[.076,.030,.059],[.049,.059,.068],[.061,.052,.047],[.078,.036,.049],[.050,.039,.068],[.045,.070,.043],[.059,.045,.055]];
 const d=dims[i%dims.length],points=raw.map((p,j)=>{p.normalize();const k=1+.15*Math.sin(j*7.13+i*3.9);return p.multiplyScalar(k).multiply(V(...d));});
 const faces=[];
 for(let a=0;a<points.length;a++)for(let b=a+1;b<points.length;b++)for(let c=b+1;c<points.length;c++){
  const n=points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a]));if(n.lengthSq()<1e-14)continue;
  let pos=false,neg=false;for(let j=0;j<points.length;j++){if(j===a||j===b||j===c)continue;const v=n.dot(points[j].clone().sub(points[a]));if(v>1e-9)pos=true;else if(v< -1e-9)neg=true;}
  if(pos&&neg)continue;if(!pos&&!neg)continue;faces.push(pos?[a,c,b]:[a,b,c]);
 }
 const used=[...new Set(faces.flat())].sort((a,b)=>a-b),remap=new Map(used.map((x,j)=>[x,j]));
 return {points:used.map(j=>points[j]),faces:faces.map(f=>f.map(j=>remap.get(j)))};
}
function stoneMesh(hull,i,texture){
 const positions=[],uv=[],colors=[],base=new T.Color([0x8f978e,0x967e69,0x6d8782,0xb1a38b,0x68726f,0x8c887d,0x81968f,0x766e62,0x9c9e99][i%9]);
 hull.faces.forEach((f,k)=>{const tint=base.clone().multiplyScalar(.84+.24*((Math.sin(k*11.71+i*9.3)+1)*.5));
  for(const j of f){const p=hull.points[j];positions.push(p.x,p.y,p.z);uv.push(p.x*5+p.z*2+.5,p.y*6+p.z*3+.5);colors.push(tint.r,tint.g,tint.b);}
 });
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
 return new T.Mesh(g,new T.MeshStandardMaterial({map:texture,bumpMap:texture,bumpScale:.002,roughness:.91,vertexColors:true}));
}
function distanceToHull(stone,world){
 const p=stone.m.worldToLocal(world.clone()),h=stone.hull;let near=Infinity,inside=true;
 for(const f of h.faces){const a=h.points[f[0]],b=h.points[f[1]],c=h.points[f[2]],tri=new T.Triangle(a,b,c);
  const n=tri.getNormal(V());if(n.dot(p.clone().sub(a))>0)inside=false;
  near=Math.min(near,tri.closestPointToPoint(p,V()).distanceTo(p));
 }
 return inside?0:near;
}
AFRAME.registerComponent('stone-foundry',{
 init(){
  this.root=new T.Group();this.el.object3D.add(this.root);this.stones=[];this.hand={left:{},right:{}};this.ready=false;this.active=false;
  const stoneTex=new T.TextureLoader().load('../v0.1/assets/mossy_rock.jpg');stoneTex.colorSpace=T.SRGBColorSpace;stoneTex.wrapS=stoneTex.wrapT=T.RepeatWrapping;
  const timber=new T.TextureLoader().load('../v0.1/assets/wood_planks.jpg');timber.colorSpace=T.SRGBColorSpace;timber.wrapS=timber.wrapT=T.RepeatWrapping;
  const add=(g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);this.root.add(o);return o;};
  const slate=new T.MeshStandardMaterial({map:stoneTex,color:0x9caaa0,roughness:.94}),wood=new T.MeshStandardMaterial({map:timber,color:0x9f886b,roughness:.85});
  // A fourth court attached behind the original platform; all play surfaces are level.
  add(new T.BoxGeometry(4.5,.44,4.1),slate,0,-.22,4.13);
  for(const x of [-2.17,2.17])add(new T.BoxGeometry(.15,.65,4.0),slate,x,.325,4.13);
  add(new T.BoxGeometry(4.5,.65,.15),slate,0,.325,6.11);
  add(new T.BoxGeometry(TABLE.w,.085,TABLE.d),wood,TABLE.x,TABLE.y-.0425,TABLE.z);
  for(const x of [-.57,.57])for(const z of [-.26,.26])add(new T.BoxGeometry(.10,.74,.10),wood,x,.37,TABLE.z+z);
  const text=(value,x,y,z,width=2)=>{const e=document.createElement('a-text');e.setAttribute('value',value);e.setAttribute('align','center');e.setAttribute('color','#e9e4cd');e.setAttribute('width',width);e.setAttribute('position',x+' '+y+' '+z);this.el.appendChild(e);return e;};
  text('STONE FOUNDRY',0,1.82,3.14,3);
  this.status=text('Loading independent rock physics…',0,1.57,3.14,2.4);
  text('Pinch • rotate • release • balance',0,1.40,3.14,2.4);
  const button=(value,x,fn)=>{const e=document.createElement('a-box');e.setAttribute('position',x+' 1.23 3.14');e.setAttribute('width',.51);e.setAttribute('height',.13);e.setAttribute('depth',.055);e.setAttribute('material','color:#294a46');e.setAttribute('class','playable hand-select');e.addEventListener('click',fn);this.el.appendChild(e);text(value,x,1.23,3.18,1.1);};
  button('RESET',.88,()=>this.reset());
  this.texture=stoneTex;
  import('https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js').then(C=>{if(this.removed)return;this.C=C;this.makePhysics();}).catch(e=>{console.warn('Stone physics unavailable',e);this.status.setAttribute('value','Physics unavailable. Reload with internet access.');});
 },
 makePhysics(){
  const C=this.C;this.physics=new C.World({gravity:new C.Vec3(0,-9.81,0),allowSleep:true});
  this.physics.solver.iterations=25;this.physics.solver.tolerance=.0001;
  this.physics.defaultContactMaterial.friction=.78;this.physics.defaultContactMaterial.restitution=.055;
  const floor=new C.Body({mass:0,shape:new C.Plane()});floor.quaternion.setFromEuler(-Math.PI/2,0,0);this.physics.addBody(floor);
  const table=new C.Body({mass:0,shape:new C.Box(new C.Vec3(TABLE.w/2,.0425,TABLE.d/2)),position:new C.Vec3(0,TABLE.y-.0425,TABLE.z)});this.physics.addBody(table);
  const positions=[[-.50,-.20],[-.25,-.20],[0,-.20],[.25,-.20],[.50,-.20],[-.42,.12],[-.14,.12],[.14,.12],[.42,.12]];
  positions.forEach(([x,z],i)=>{
   const hull=stoneHull(i),m=stoneMesh(hull,i,this.texture);this.root.add(m);
   const shape=new C.ConvexPolyhedron({vertices:hull.points.map(p=>new C.Vec3(p.x,p.y,p.z)),faces:hull.faces});
   const body=new C.Body({mass:.2+i*.035,shape,position:new C.Vec3(x,TABLE.y+.10,TABLE.z+z),linearDamping:.30,angularDamping:.35,allowSleep:true,sleepSpeedLimit:.055,sleepTimeLimit:.6});
   body.quaternion.setFromEuler(.27*i,.7*i,.16*i);this.physics.addBody(body);
   this.stones.push({m,hull,body,mass:body.mass,owner:null,home:body.position.clone(),rotation:body.quaternion.clone()});
   this.sync(this.stones[this.stones.length-1]);
  });
  this.ready=true;this.status.setAttribute('value','Nine independent stones • gravity enabled');
 },
 sync(s){const b=s.body;s.m.position.set(b.position.x,b.position.y,b.position.z);s.m.quaternion.set(b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w);s.m.updateMatrixWorld(true);},
 release(h){
  const s=h.held;if(!s)return;const b=s.body,C=this.C;
  b.type=C.Body.DYNAMIC;b.mass=s.mass;b.updateMassProperties();b.angularVelocity.setZero();b.velocity.set(clamp(h.v?.x||0,-.55,.55),clamp(h.v?.y||0,-.55,.55),clamp(h.v?.z||0,-.55,.55));b.wakeUp();s.owner=null;h.held=null;h.v=V();
 },
 reset(){
  if(!this.ready)return;for(const side of sides)this.release(this.hand[side]);
  for(const s of this.stones){s.body.position.copy(s.home);s.body.quaternion.copy(s.rotation);s.body.velocity.setZero();s.body.angularVelocity.setZero();s.body.aabbNeedsUpdate=true;s.body.wakeUp();this.sync(s);}
 },
 sample(side,rig,dt){
  const h=this.hand[side],hand=document.querySelector('[court-hand="hand:'+side+'"]')?.components['court-hand'];
  if(!hand?.root?.visible||![0,4,5,9,20].every(i=>hand.valid[i])){this.release(h);h.pinched=false;h.last=null;return;}
  const j=hand.joints,p=j[4].clone().lerp(j[9],.5);rig.localToWorld(p);
  const pinched=j[4].distanceTo(j[9])<(h.pinched?.037:.024);
  const x=j[5].clone().sub(j[20]).normalize(),y=j[5].clone().lerp(j[20],.5).sub(j[0]).normalize(),z=x.clone().cross(y).normalize();y.copy(z).cross(x).normalize();
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));q.premultiply(rig.getWorldQuaternion(new T.Quaternion()));
  h.v=h.last?p.clone().sub(h.last).multiplyScalar(1/dt):V();h.last=p.clone();
  if(pinched&&!h.pinched&&!h.held){
   let best=null,score=.036;
   for(const s of this.stones){if(s.owner)continue;const d=distanceToHull(s,p);const ranking=d+s.m.position.distanceTo(p)*.06;if(ranking<score){score=ranking;best=s;}}
   if(best){h.held=best;best.owner=side;const b=best.body;b.type=this.C.Body.KINEMATIC;b.mass=0;b.updateMassProperties();b.velocity.setZero();b.angularVelocity.setZero();b.wakeUp();
    h.offset=best.m.position.clone().sub(p).applyQuaternion(q.clone().invert());h.orientation=q.clone().invert().multiply(best.m.quaternion);}
  }
  if(h.held&&pinched){const b=h.held.body,target=h.offset.clone().applyQuaternion(q).add(p),rot=q.clone().multiply(h.orientation);
   const dx=target.x-b.position.x,dy=target.y-b.position.y,dz=target.z-b.position.z;
   b.velocity.set(clamp(dx/dt,-2,2),clamp(dy/dt,-2,2),clamp(dz/dt,-2,2));b.quaternion.set(rot.x,rot.y,rot.z,rot.w);b.aabbNeedsUpdate=true;b.wakeUp();
  }
  if(h.held&&!pinched)this.release(h);h.pinched=pinched;
 },
 tick(time,delta){
  if(!this.ready)return;const dt=clamp((delta||16)/1000,.001,.05),active=window.WatersmithWorld?.station()==='foundry',rig=document.getElementById('rig')?.object3D;
  if(active&&rig){rig.updateWorldMatrix(true,false);for(const side of sides)this.sample(side,rig,dt);}
  else if(this.active){for(const side of sides){this.release(this.hand[side]);this.hand[side].pinched=false;this.hand[side].last=null;}}
  this.active=active;
  this.physics.step(1/90,dt,5);
  for(const s of this.stones){const b=s.body;if(!s.owner&&(Math.abs(b.position.x)>2.05||b.position.z<2.15||b.position.z>6.03||b.position.y<-.5)){b.position.copy(s.home);b.quaternion.copy(s.rotation);b.velocity.setZero();b.angularVelocity.setZero();b.aabbNeedsUpdate=true;b.wakeUp();}this.sync(s);}
 },
 remove(){this.removed=true;this.el.object3D.remove(this.root);}
});
})();