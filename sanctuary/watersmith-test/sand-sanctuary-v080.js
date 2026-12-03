/* Sand Sanctuary v0.8 — shared high-resolution heightfield, local geometry updates, live benchmarking. */
(() => {
'use strict';
const T=AFRAME.THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const X=-4.75,Z=3.89,Y=.82,W=1.36,D=.74,NX=544,NZ=296;
const MIN=-.042,MAX=.105,KEY='imagination-engine-sand-v080',SIDES=['left','right'];
const MODES=['DRAW','RAKE','MOUND','SMOOTH'];
const QUALITY=[{name:'STANDARD',step:4},{name:'HIGH',step:2},{name:'ULTRA',step:1}];
function createSandTexture(){
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d'),im=ctx.createImageData(256,256);let seed=733;
 for(let i=0;i<im.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=(seed>>>24)/255;const shade=221+Math.floor(v*22);im.data[i]=shade;im.data[i+1]=shade-12;im.data[i+2]=shade-29;im.data[i+3]=255;}
 ctx.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(4,2);t.colorSpace=T.SRGBColorSpace;return t;
}
AFRAME.registerComponent('sand-sanctuary',{
 init(){
  this.root=new T.Group();this.el.object3D.add(this.root);this.engine=new globalThis.ImaginationHeightfield({width:W,depth:D,nx:NX,nz:NZ,min:MIN,max:MAX});this.heights=this.engine.data;this.undoStack=[];this.hands={left:{mode:'DRAW'},right:{mode:'DRAW'}};this.dirty=true;this.lastRender=0;this.stroke=false;this.active=false;this.buttons=[];this.saved=false;this.savePending=false;this.lastSave=0;this.quality=1;this.frameCount=0;this.frameElapsed=0;this.lastUpdateCount=0;this.lastUpdateMs=0;this.lastMetricAt=0;
  this.load();this.onPageHide=()=>{if(this.stroke||this.savePending)this.save();};window.addEventListener('pagehide',this.onPageHide);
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
  this.sandMaterial=new T.MeshStandardMaterial({map:createSandTexture(),vertexColors:true,roughness:1,metalness:0});
  this.surface=add(this.makeGeometry(),this.sandMaterial,X,Y,Z);this.surface.frustumCulled=true;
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
  const qualityBtn=btn('QUALITY',X-.52,1.025,()=>this.changeQuality());
  this.qualityLabel=label('',X+.18,1.07,3.12,1.75);
  this.metricLabel=label('',X+.18,.985,3.12,1.75);
  const cursorMat=new T.MeshBasicMaterial({color:0xb9d1b7,transparent:true,opacity:.75,depthWrite:false});
  for(const side of SIDES){
   const h=this.hands[side];h.marker=new T.Group();this.root.add(h.marker);h.marker.visible=false;
   const ring=add(new T.RingGeometry(.014,.017,24),cursorMat,0,0,0,h.marker);ring.rotation.x=-Math.PI/2;h.ring=ring;
   h.tines=[];for(let i=-2;i<=2;i++){const m=add(new T.SphereGeometry(.004,8,5),cursorMat,i*.034,0,0,h.marker);h.tines.push(m);m.visible=false;}
  }
  this.render();this.describe();this.showQuality();
 },
 describe(){
  this.status.setAttribute('value','L: '+this.hands.left.mode+'  |  R: '+this.hands.right.mode);
  for(const b of this.buttons){const l=this.hands.left.mode===b.m,r=this.hands.right.mode===b.m;b.e.setAttribute('material','color',l&&r?'#497768':l||r?'#3c5f53':'#294a46');}
 },
 makeGeometry(){
  const step=QUALITY[this.quality].step,nx=NX/step,nz=NZ/step,g=new T.PlaneGeometry(W,D,nx,nz);g.rotateX(-Math.PI/2);
  g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));
  for(const key of ['position','normal','color'])g.attributes[key].setUsage(T.DynamicDrawUsage);
  // Fixed conservative bounds, so editing does not require rescanning geometry.
  g.boundingBox=new T.Box3(V(-W/2,MIN,-D/2),V(W/2,MAX,D/2));
  g.boundingSphere=new T.Sphere(V(0,0,0),Math.hypot(W/2,D/2,Math.max(-MIN,MAX))+.005);
  return g;
 },
 showQuality(){
  const q=QUALITY[this.quality],n=(NX/q.step+1)*(NZ/q.step+1);
  this.qualityLabel.setAttribute('value',q.name+' | '+n.toLocaleString('en-US')+' verts');
 },
 changeQuality(){
  this.finish();this.quality=(this.quality+1)%QUALITY.length;
  const old=this.surface.geometry;this.surface.geometry=this.makeGeometry();old.dispose();
  this.engine.allDirty();this.dirty=true;this.render();this.showQuality();
  this.frameCount=0;this.frameElapsed=0;
  for(const h of Object.values(this.hands)){h.last=null;h.filtered=null;h.contact=false;h.oriented=false;}
 },
 load(){
  try{
   const current=localStorage.getItem(KEY);if(current&&this.engine.decode(current)){this.saved=true;return;}
   for(const [key,nx,nz] of [['imagination-engine-sand-v071',140,76],['imagination-engine-sand-v07',100,56]]){
    const old=JSON.parse(localStorage.getItem(key)||'null');if(Array.isArray(old)&&old.every(Number.isFinite)&&this.engine.importGrid(old,nx,nz)){this.saved=true;return;}
   }
  }catch(e){console.warn('Sand load:',e);}
 },
 save(show=false){
  try{localStorage.setItem(KEY,this.engine.encode());this.saved=true;this.savePending=false;if(show){this.status.setAttribute('value','SAVED ON THIS DEVICE');this.messageUntil=performance.now()+1800;}}
  catch(e){if(show){this.status.setAttribute('value','Local storage unavailable');this.messageUntil=performance.now()+1800;}}
 },
 snapshot(){this.undoStack.push(this.heights.slice());if(this.undoStack.length>12)this.undoStack.shift();},
 finish(){if(this.stroke){this.stroke=false;this.savePending=true;this.lastSave=performance.now();}},
 undo(){this.finish();if(!this.undoStack.length)return;this.engine.restore(this.undoStack.pop());this.dirty=true;this.savePending=true;this.lastSave=performance.now();},
 clear(){this.finish();this.snapshot();this.engine.clear();this.dirty=true;this.savePending=true;this.lastSave=performance.now();},
 render(){
  const b=this.engine.takeDirty();if(!b){this.dirty=false;return;}
  const start=performance.now(),g=this.surface.geometry,step=QUALITY[this.quality].step;
  this.lastUpdateCount=this.engine.updateDisplay({position:g.attributes.position,normal:g.attributes.normal,color:g.attributes.color,step,bounds:this.engine.displayBounds(b,step)});
  this.lastUpdateMs=performance.now()-start;this.dirty=false;
 },
 sweep(a,b,mode,angle,prevAngle,pressure,dt){
  if(mode==='DRAW')return this.engine.groove(a.x-X,a.z-Z,b.x-X,b.z-Z,.020,.013+.012*pressure);
  if(mode==='RAKE'){
   let changed=false;
   for(let j=-2;j<=2;j++){const offset=j*.034;changed=this.engine.groove(a.x-X+Math.cos(prevAngle)*offset,a.z-Z+Math.sin(prevAngle)*offset,b.x-X+Math.cos(angle)*offset,b.z-Z+Math.sin(angle)*offset,.016,.010+.007*pressure)||changed;}
   return changed;
  }
  let changed=false,dist=Math.hypot(b.x-a.x,b.z-a.z),steps=Math.max(1,Math.min(15,Math.ceil(dist/.012)));
  for(let i=1;i<=steps;i++){const t=i/steps;changed=this.engine.softBrush(a.x-X+(b.x-a.x)*t,a.z-Z+(b.z-a.z)*t,mode==='MOUND'?.055:.070,Math.min(.007,dt*.055/steps)*pressure,mode)||changed;}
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
  const sy=Y+this.engine.sample(p.x-X,p.z-Z),gap=p.y-sy;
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
  if(this.savePending&&!this.stroke&&performance.now()-this.lastSave>2000){this.lastSave=performance.now();this.save();}
  if(this.dirty&&t-this.lastRender>12){this.render();this.lastRender=t;}
  if(active&&delta>0){this.frameCount++;this.frameElapsed+=delta;if(this.frameElapsed>=1000){const fps=1000*this.frameCount/this.frameElapsed;this.metricLabel.setAttribute('value',fps.toFixed(0)+' FPS est. | '+this.lastUpdateMs.toFixed(2)+' ms CPU\n'+this.lastUpdateCount.toLocaleString('en-US')+' verts last edit');this.frameCount=0;this.frameElapsed=0;}}
  if(this.messageUntil&&performance.now()>this.messageUntil){this.messageUntil=0;this.describe();}
 },
 remove(){window.removeEventListener('pagehide',this.onPageHide);this.finish();if(this.savePending)this.save();this.root.traverse(o=>{if(o.isMesh){o.geometry?.dispose();o.material?.dispose();}});this.el.object3D.remove(this.root);}
});
})();