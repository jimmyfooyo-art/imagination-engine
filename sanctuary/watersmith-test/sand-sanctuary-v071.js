/* Sand Sanctuary v0.7.1 — filtered contact, continuous swept grooves, flat untouched sand. */
(() => {
'use strict';
const T=AFRAME.THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const X=-4.75,Z=3.89,Y=.82,W=1.36,D=.74,NX=140,NZ=76,DX=W/NX,DZ=D/NZ,STRIDE=NX+1;
const MIN=-.042,MAX=.105,KEY='imagination-engine-sand-v071',SIDES=['left','right'];
const MODES=['DRAW','RAKE','MOUND','SMOOTH'];
function sampleHeight(h,x,z){
 const gx=clamp((x-X+W/2)/DX,0,NX),gz=clamp((z-Z+D/2)/DZ,0,NZ);
 const ix=Math.min(NX-1,Math.floor(gx)),iz=Math.min(NZ-1,Math.floor(gz)),u=gx-ix,v=gz-iz,i=iz*STRIDE+ix;
 return (h[i]*(1-u)+h[i+1]*u)*(1-v)+(h[i+STRIDE]*(1-u)+h[i+STRIDE+1]*u)*v;
}
// Sweep a capsule between consecutive positions; no separated brush stamps.
function groove(h,ax,az,bx,bz,r,depth){
 const vx=bx-ax,vz=bz-az,len2=vx*vx+vz*vz,extent=r*1.65;
 const gx=x=>(x-X+W/2)/DX,gz=z=>(z-Z+D/2)/DZ;
 const x0=Math.max(1,Math.floor(gx(Math.min(ax,bx)-extent))),x1=Math.min(NX-1,Math.ceil(gx(Math.max(ax,bx)+extent)));
 const z0=Math.max(1,Math.floor(gz(Math.min(az,bz)-extent))),z1=Math.min(NZ-1,Math.ceil(gz(Math.max(az,bz)+extent)));
 let changed=false;
 for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
  const px=X-W/2+i*DX,pz=Z-D/2+j*DZ,t=len2>1e-10?clamp(((px-ax)*vx+(pz-az)*vz)/len2,0,1):0;
  const d=Math.hypot(px-ax-t*vx,pz-az-t*vz)/r;if(d>1.65)continue;
  const idx=j*STRIDE+i,old=h[idx],core=Math.max(0,1-d*d),rim=Math.max(0,1-Math.abs(d-1.23)/.35);
  // Do not deepen the groove based on frame rate or let rim stamps overwrite a carved channel.
  let next=old;
  if(core>0)next=Math.min(old,-depth*core);
  else if(old>=0)next=Math.max(old,depth*.18*rim);
  next=clamp(next,MIN,MAX);if(Math.abs(next-old)>1e-7){h[idx]=next;changed=true;}
 }return changed;
}
function softBrush(h,x,z,r,amount,mode){
 const gx=(x-X+W/2)/DX,gz=(z-Z+D/2)/DZ;let changed=false;
 for(let j=Math.max(1,Math.floor(gz-r/DZ));j<=Math.min(NZ-1,Math.ceil(gz+r/DZ));j++)for(let i=Math.max(1,Math.floor(gx-r/DX));i<=Math.min(NX-1,Math.ceil(gx+r/DX));i++){
  const d=Math.hypot((i-gx)*DX,(j-gz)*DZ)/r;if(d>=1)continue;
  const idx=j*STRIDE+i,old=h[idx],weight=(1-d*d)**2;
  const next=clamp(mode==='MOUND'?old+amount*weight:old*Math.exp(-amount*weight*35),MIN,MAX);
  if(Math.abs(next-old)>1e-7){h[idx]=next;changed=true;}
 }return changed;
}
function createSandTexture(){
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d'),im=ctx.createImageData(256,256);let seed=733;
 for(let i=0;i<im.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=(seed>>>24)/255;const shade=221+Math.floor(v*22);im.data[i]=shade;im.data[i+1]=shade-12;im.data[i+2]=shade-29;im.data[i+3]=255;}
 ctx.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(4,2);t.colorSpace=T.SRGBColorSpace;return t;
}
AFRAME.registerComponent('sand-sanctuary',{
 init(){
  this.root=new T.Group();this.el.object3D.add(this.root);this.heights=new Float32Array((NX+1)*(NZ+1));this.undoStack=[];this.hands={left:{mode:'DRAW'},right:{mode:'DRAW'}};this.dirty=true;this.lastRender=0;this.stroke=false;this.active=false;this.buttons=[];this.saved=false;this.savePending=false;this.lastSave=0;
  this.load();
  const add=(g,m,x,y,z,parent=this.root)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;};
  const loadTex=(name,rx,rz)=>{const t=new T.TextureLoader().load('../v0.1/assets/'+name);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,rz);return t;};
  const slate=new T.MeshStandardMaterial({map:loadTex('slate_floor.jpg',4,4),color:0x8d9c90,roughness:.95});
  const timber=new T.MeshStandardMaterial({map:loadTex('wood_planks.jpg',2,1),color:0x9e815e,roughness:.86});
  const moss=new T.MeshStandardMaterial({color:0x596f4d,roughness:1});
  const rock=new T.MeshStandardMaterial({map:loadTex('mossy_rock.jpg',1,1),color:0x798279,roughness:.94});
  add(new T.BoxGeometry(4.9,.44,4.15),slate,X,-.22,4.13);
  add(new T.BoxGeometry(.16,.60,4.15),slate,X-2.37,.30,4.13);
  add(new T.BoxGeometry(4.9,.60,.16),slate,X,.30,6.14);
  // Rounded, layered basin with a real editable continuous surface.
  const plinth=add(new T.CylinderGeometry(.67,.79,.65,40),rock,X,.325,Z);plinth.scale.z=.70;
  add(new T.BoxGeometry(W+.15,.16,D+.15),timber,X,Y-.10,Z);
  const border=new T.MeshStandardMaterial({map:loadTex('wood_planks.jpg',2,1),color:0xb29a73,roughness:.75});
  for(const sign of [-1,1]){
   add(new T.BoxGeometry(W+.12,.065,.055),border,X,Y+.005,Z+sign*(D/2+.028));
   add(new T.BoxGeometry(.055,.065,D),border,X+sign*(W/2+.028),Y+.005,Z);
  }
  const g=new T.PlaneGeometry(W,D,NX,NZ);g.rotateX(-Math.PI/2);
  g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));
  this.surface=add(g,new T.MeshStandardMaterial({map:createSandTexture(),vertexColors:true,roughness:1,metalness:0}),X,Y,Z);this.surface.frustumCulled=false;
  // Organic perimeter accents are static and outside the work surface.
  for(let i=0;i<18;i++){
   const a=i*2.399,rad=1.35+(i%4)*.13,x=X+Math.cos(a)*rad,z=4.13+Math.sin(a)*rad;
   if(z<2.18||z>5.94||Math.hypot(x-X,z-4.48)<.85)continue;
   const m=add(new T.IcosahedronGeometry(.14+(i%3)*.05,1),rock,x,.12,z);m.scale.set(1.45,.65,1);m.rotation.set(i*.1,a,i*.14);
   const tuft=add(new T.SphereGeometry(.13,12,8),moss,x+.08,.095,z-.05);tuft.scale.set(1.45,.35,1.2);
  }
  const label=(value,x,y,z,width=2.0)=>{const e=document.createElement('a-text');e.setAttribute('value',value);e.setAttribute('align','center');e.setAttribute('width',width);e.setAttribute('color','#e9e4d5');e.setAttribute('position',x+' '+y+' '+z);this.el.appendChild(e);return e;};
  label('SAND SANCTUARY',X,1.94,3.12,2.9);
  this.status=label('Left: DRAW | Right: DRAW',X,1.75,3.12,2.5);
  label('Touch the surface and trace. Choose a tool with either hand.',X,1.59,3.12,3.0);
  const btn=(name,x,y,fn)=>{
   const e=document.createElement('a-box');e.setAttribute('position',x+' '+y+' 3.12');e.setAttribute('width',.33);e.setAttribute('height',.13);e.setAttribute('depth',.055);e.setAttribute('material','color:#294a46');e.setAttribute('class','playable hand-select');
   e.addEventListener('click',ev=>{const side=ev.detail?.hand;if(side==='left'||side==='right')fn(side);else fn(null);});
   this.el.appendChild(e);label(name,x,y,3.153,.80);return e;
  };
  MODES.forEach((m,i)=>{const e=btn(m,X+(i-1.5)*.36,1.40,side=>{if(side){this.hands[side].mode=m;this.hands[side].last=null;}else for(const h of Object.values(this.hands)){h.mode=m;h.last=null;}this.describe();});this.buttons.push({m,e});});
  btn('UNDO',X-.38,1.20,()=>this.undo());btn('CLEAR',X,1.20,()=>this.clear());btn('SAVE',X+.38,1.20,()=>this.save(true));
  const cursorMat=new T.MeshBasicMaterial({color:0xb9d1b7,transparent:true,opacity:.75,depthWrite:false});
  for(const side of SIDES){
   const h=this.hands[side];h.marker=new T.Group();this.root.add(h.marker);h.marker.visible=false;
   const ring=add(new T.RingGeometry(.014,.017,24),cursorMat,0,0,0,h.marker);ring.rotation.x=-Math.PI/2;h.ring=ring;
   h.tines=[];for(let i=-2;i<=2;i++){const m=add(new T.SphereGeometry(.004,8,5),cursorMat,i*.034,0,0,h.marker);h.tines.push(m);m.visible=false;}
  }
  this.render();this.describe();
 },
 describe(){
  this.status.setAttribute('value','L: '+this.hands.left.mode+'  |  R: '+this.hands.right.mode);
  for(const b of this.buttons){const l=this.hands.left.mode===b.m,r=this.hands.right.mode===b.m;b.e.setAttribute('material','color',l&&r?'#497768':l||r?'#3c5f53':'#294a46');}
 },
 load(){try{
  const a=JSON.parse(localStorage.getItem(KEY)||'null');if(Array.isArray(a)&&a.length===this.heights.length&&a.every(Number.isFinite)){this.heights.set(a.map(v=>clamp(v,MIN,MAX)));this.saved=true;return;}
  const old=JSON.parse(localStorage.getItem('imagination-engine-sand-v07')||'null');
  if(Array.isArray(old)&&old.length===101*57&&old.every(Number.isFinite)){
   for(let j=0;j<=NZ;j++)for(let i=0;i<=NX;i++){const gx=i/NX*100,gz=j/NZ*56,x=Math.min(99,Math.floor(gx)),z=Math.min(55,Math.floor(gz)),u=gx-x,v=gz-z,k=z*101+x;this.heights[j*STRIDE+i]=clamp((old[k]*(1-u)+old[k+1]*u)*(1-v)+(old[k+101]*(1-u)+old[k+102]*u)*v,MIN,MAX);}
   this.saved=true;
  }
 }catch(e){}},
 save(show=false){try{localStorage.setItem(KEY,JSON.stringify(Array.from(this.heights,v=>Math.round(v*10000)/10000)));if(show){this.status.setAttribute('value','SAVED ON THIS DEVICE');this.messageUntil=performance.now()+1800;}this.saved=true;}catch(e){if(show){this.status.setAttribute('value','Local storage unavailable');this.messageUntil=performance.now()+1800;}}},
 snapshot(){this.undoStack.push(this.heights.slice());if(this.undoStack.length>12)this.undoStack.shift();},
 finish(){if(this.stroke){this.stroke=false;this.savePending=true;}},
 undo(){this.finish();if(!this.undoStack.length)return;this.heights.set(this.undoStack.pop());this.dirty=true;this.save();},
 clear(){this.finish();this.snapshot();this.heights.fill(0);this.dirty=true;this.save();},
 render(){
  const g=this.surface.geometry,p=g.attributes.position,c=g.attributes.color;
  // Completely flat base; texture only in albedo, not periodic geometry or stripes.
  for(let i=0;i<p.count;i++){
   const h=this.heights[i];p.setY(i,h);const shade=clamp(1+h*2.4,.83,1.22);c.setXYZ(i,.85*shade,.72*shade,.53*shade);
  }
  p.needsUpdate=c.needsUpdate=true;g.computeVertexNormals();this.dirty=false;
 },
 sweep(a,b,mode,angle,prevAngle,pressure,dt){
  if(mode==='DRAW')return groove(this.heights,a.x,a.z,b.x,b.z,.020,.013+.012*pressure);
  if(mode==='RAKE'){
   let changed=false;
   for(let j=-2;j<=2;j++){
    const offset=j*.034;
    changed=groove(this.heights,a.x+Math.cos(prevAngle)*offset,a.z+Math.sin(prevAngle)*offset,b.x+Math.cos(angle)*offset,b.z+Math.sin(angle)*offset,.016,.010+.007*pressure)||changed;
   }return changed;
  }
  let changed=false,dist=Math.hypot(b.x-a.x,b.z-a.z),steps=Math.max(1,Math.min(15,Math.ceil(dist/.012)));
  for(let i=1;i<=steps;i++){const t=i/steps;changed=softBrush(this.heights,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,mode==='MOUND'?.055:.070,Math.min(.007,dt*.055/steps)*pressure,mode)||changed;}
  return changed;
 },
 sample(side,rig,dt){
  const h=this.hands[side],hand=document.querySelector('[court-hand="hand:'+side+'"]')?.components['court-hand'];
  if(!hand?.root?.visible||!hand.valid[9]){h.lost=(h.lost||0)+dt;if(h.lost>.10){h.last=null;h.filtered=null;h.contact=false;h.marker.visible=false;}return h.contact&&h.lost<=.10;}
  h.lost=0;
  const raw=hand.joints[9].clone();rig.localToWorld(raw);
  if(!h.filtered||h.filtered.distanceTo(raw)>.15)h.filtered=raw.clone();else {
   const speed=h.filtered.distanceTo(raw)/Math.max(dt,.001),alpha=1-Math.exp(-dt*(12+Math.min(26,speed*20)));
   h.filtered.lerp(raw,alpha);
  }
  const p=h.filtered,inside=Math.abs(p.x-X)<W/2-.009&&Math.abs(p.z-Z)<D/2-.009;
  if(!inside||p.y>Y+.23||p.y<Y-.16){h.last=null;h.contact=false;h.marker.visible=false;return false;}
  const sy=Y+sampleHeight(this.heights,p.x,p.z),gap=p.y-sy;
  // Hysteresis allows a continuous stroke across the depression just carved.
  const contactY=Y+Math.max(0,sy-Y);
  const touch=h.contact?p.y<contactY+.054:p.y<contactY+.028;
  const marker=h.marker;marker.visible=true;marker.position.set(p.x,sy+.004,p.z);
  const previous=h.last,dist=previous?Math.hypot(p.x-previous.x,p.z-previous.z):0;
  let angle=h.angle??0,prevAngle=angle;
  if(dist>.006&&dist<.15){
   const desired=Math.atan2(p.z-previous.z,p.x-previous.x)+Math.PI/2;
   // Rake axes are bidirectional: never spin 180 degrees when reversing a stroke.
   let diff=Math.atan2(Math.sin(desired-angle),Math.cos(desired-angle));if(diff>Math.PI/2)diff-=Math.PI;if(diff< -Math.PI/2)diff+=Math.PI;
   if(!h.oriented){angle=desired;prevAngle=angle;h.oriented=true;}else angle+=clamp(diff,-dt*7,dt*7);
  }
  h.angle=angle;marker.rotation.y=-angle;h.ring.scale.setScalar(h.mode==='SMOOTH'?3.5:h.mode==='MOUND'?2.8:1);h.ring.visible=h.mode!=='RAKE';for(const t of h.tines)t.visible=h.mode==='RAKE';
  if(!touch){h.last=null;h.contact=false;h.oriented=false;return false;}
  h.contact=true;if(!this.stroke){this.snapshot();this.stroke=true;}
  const pressure=clamp((.045-gap)/.075,.35,1);
  if(!previous||dist>.15){if(h.mode!=='RAKE')this.dirty=this.sweep(p,p,h.mode,angle,angle,pressure,dt)||this.dirty;h.last=p.clone();}
  else if(dist>.0015||h.mode==='MOUND'||h.mode==='SMOOTH'){
   this.dirty=this.sweep(previous,p,h.mode,angle,prevAngle,pressure,dt)||this.dirty;h.last=p.clone();
  }
  return true;
 },
 tick(t,delta){
  const active=window.WatersmithWorld?.station()==='sand',rig=document.getElementById('rig')?.object3D,dt=clamp((delta||16)/1000,.001,.05);
  if(active&&rig){rig.updateWorldMatrix(true,false);let drawing=false;for(const side of SIDES)drawing=this.sample(side,rig,dt)||drawing;if(!drawing)this.finish();}
  else if(this.active){this.finish();for(const h of Object.values(this.hands)){h.last=null;h.filtered=null;h.contact=false;h.marker.visible=false;}}
  this.active=active;
  if(this.savePending&&!this.stroke&&t-this.lastSave>750){this.savePending=false;this.lastSave=t;this.save();}
  if(this.dirty&&t-this.lastRender>24){this.render();this.lastRender=t;}
  if(this.messageUntil&&performance.now()>this.messageUntil){this.messageUntil=0;this.describe();}
 },
 remove(){this.finish();if(this.savePending)this.save();this.root.traverse(o=>{if(o.isMesh){o.geometry?.dispose();o.material?.dispose();}});this.el.object3D.remove(this.root);}
});
})();