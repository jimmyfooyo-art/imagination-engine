/* Sand Sanctuary v0.7 — tactile height-field studio, independent two-hand brushes. */
(() => {
'use strict';
const T=AFRAME.THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const X=-4.75,Z=3.89,Y=.82,W=1.36,D=.74,NX=100,NZ=56,DX=W/NX,DZ=D/NZ,STRIDE=NX+1;
const MIN=-.042,MAX=.105,KEY='imagination-engine-sand-v07',SIDES=['left','right'];
const MODES=['DRAW','RAKE','MOUND','SMOOTH'];
function sampleHeight(h,x,z){
 const gx=clamp((x-X+W/2)/DX,0,NX),gz=clamp((z-Z+D/2)/DZ,0,NZ);
 const ix=Math.min(NX-1,Math.floor(gx)),iz=Math.min(NZ-1,Math.floor(gz)),u=gx-ix,v=gz-iz,i=iz*STRIDE+ix;
 return (h[i]*(1-u)+h[i+1]*u)*(1-v)+(h[i+STRIDE]*(1-u)+h[i+STRIDE+1]*u)*v;
}
function brush(h,x,z,r,amount,mode){
 const gx=(x-X+W/2)/DX,gz=(z-Z+D/2)/DZ;
 const x0=Math.max(1,Math.floor(gx-r*1.65/DX)),x1=Math.min(NX-1,Math.ceil(gx+r*1.65/DX));
 const z0=Math.max(1,Math.floor(gz-r*1.65/DZ)),z1=Math.min(NZ-1,Math.ceil(gz+r*1.65/DZ));
 let changed=false;
 for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
  const d=Math.hypot((i-gx)*DX,(j-gz)*DZ)/r;if(d>1.65)continue;
  const idx=j*STRIDE+i,old=h[idx],core=Math.max(0,1-d*d),rim=Math.max(0,1-Math.abs(d-1.20)/.45);
  let next=old;
  if(mode==='SMOOTH'){const avg=(h[idx-1]+h[idx+1]+h[idx-STRIDE]+h[idx+STRIDE])*.25;next=old+(avg*.35-old)*Math.min(.55,amount*32)*core;}
  else if(mode==='MOUND')next=old+amount*core;
  else next=old-amount*core+amount*.31*rim;
  next=clamp(next,MIN,MAX);if(Math.abs(next-old)>1e-7){h[idx]=next;changed=true;}
 }
 return changed;
}
function createSandTexture(){
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d'),im=ctx.createImageData(256,256);let seed=733;
 for(let i=0;i<im.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=(seed>>>24)/255;const shade=204+Math.floor(v*45);im.data[i]=shade;im.data[i+1]=shade-12;im.data[i+2]=shade-29;im.data[i+3]=255;}
 ctx.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(7,4);t.colorSpace=T.SRGBColorSpace;return t;
}
AFRAME.registerComponent('sand-sanctuary',{
 init(){
  this.root=new T.Group();this.el.object3D.add(this.root);this.heights=new Float32Array((NX+1)*(NZ+1));this.undoStack=[];this.hands={left:{mode:'DRAW'},right:{mode:'DRAW'}};this.dirty=true;this.lastRender=0;this.stroke=false;this.active=false;this.buttons=[];this.saved=false;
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
  this.surface=add(g,new T.MeshStandardMaterial({map:createSandTexture(),vertexColors:true,roughness:.98,metalness:0}),X,Y,Z);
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
  MODES.forEach((m,i)=>{const e=btn(m,X+(i-1.5)*.36,1.40,side=>{if(side)this.hands[side].mode=m;else for(const h of Object.values(this.hands))h.mode=m;this.describe();});this.buttons.push({m,e});});
  btn('UNDO',X-.38,1.20,()=>this.undo());btn('CLEAR',X,1.20,()=>this.clear());btn('SAVE',X+.38,1.20,()=>this.save(true));
  const cursorMat=new T.MeshBasicMaterial({color:0xb9d1b7,transparent:true,opacity:.75,depthWrite:false});
  for(const side of SIDES){
   const h=this.hands[side];h.marker=new T.Group();this.root.add(h.marker);h.marker.visible=false;
   const ring=add(new T.RingGeometry(.014,.017,24),cursorMat,0,0,0,h.marker);ring.rotation.x=-Math.PI/2;h.ring=ring;
   h.tines=[];for(let i=-2;i<=2;i++){const m=add(new T.SphereGeometry(.004,8,5),cursorMat,i*.023,0,0,h.marker);h.tines.push(m);m.visible=false;}
  }
  this.render();this.describe();
 },
 describe(){
  this.status.setAttribute('value','L: '+this.hands.left.mode+'  |  R: '+this.hands.right.mode);
  for(const b of this.buttons){const l=this.hands.left.mode===b.m,r=this.hands.right.mode===b.m;b.e.setAttribute('material','color',l&&r?'#497768':l||r?'#3c5f53':'#294a46');}
 },
 load(){try{const a=JSON.parse(localStorage.getItem(KEY)||'null');if(Array.isArray(a)&&a.length===this.heights.length&&a.every(Number.isFinite)){this.heights.set(a.map(v=>clamp(v,MIN,MAX)));this.saved=true;}}catch(e){}},
 save(show=false){try{localStorage.setItem(KEY,JSON.stringify(Array.from(this.heights,v=>Math.round(v*10000)/10000)));if(show){this.status.setAttribute('value','SAVED ON THIS DEVICE');this.messageUntil=performance.now()+1800;}this.saved=true;}catch(e){if(show){this.status.setAttribute('value','Local storage unavailable');this.messageUntil=performance.now()+1800;}}},
 snapshot(){this.undoStack.push(this.heights.slice());if(this.undoStack.length>12)this.undoStack.shift();},
 finish(){if(this.stroke){this.stroke=false;this.save();}},
 undo(){this.finish();if(!this.undoStack.length)return;this.heights.set(this.undoStack.pop());this.dirty=true;this.save();},
 clear(){this.finish();this.snapshot();this.heights.fill(0);this.dirty=true;this.save();},
 render(){
  const g=this.surface.geometry,p=g.attributes.position,c=g.attributes.color;
  // PlaneGeometry is indexed row-major from near (-Z) to far (+Z) after rotation.
  for(let i=0;i<p.count;i++){
   const h=this.heights[i],x=p.getX(i),z=p.getZ(i),grain=.0008*Math.sin(x*193+z*79)*Math.cos(z*167-x*57);
   p.setY(i,h+grain);const shade=clamp(1+h*1.8+.025*Math.sin(x*81+z*49),.78,1.19);
   c.setXYZ(i,.79*shade,.65*shade,.45*shade);
  }
  p.needsUpdate=c.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();this.dirty=false;
 },
 dab(x,z,mode,angle,amount){
  if(mode==='RAKE'){
   let changed=false;for(let j=-2;j<=2;j++){const a=j*.023;changed=brush(this.heights,x+Math.cos(angle)*a,z+Math.sin(angle)*a,.010,amount*.74,'DRAW')||changed;}return changed;
  }
  return brush(this.heights,x,z,mode==='MOUND'?.049:mode==='SMOOTH'?.060:.017,amount,mode);
 },
 sample(side,rig,dt){
  const h=this.hands[side],hand=document.querySelector('[court-hand="hand:'+side+'"]')?.components['court-hand'];
  if(!hand?.root?.visible||!hand.valid[9]){h.last=null;h.marker.visible=false;return false;}
  const p=hand.joints[9].clone();rig.localToWorld(p);
  const inside=Math.abs(p.x-X)<W/2-.008&&Math.abs(p.z-Z)<D/2-.008;
  if(!inside){h.last=null;h.marker.visible=false;return false;}
  const sy=Y+sampleHeight(this.heights,p.x,p.z),gap=p.y-sy;
  if(gap> .11||gap<-.13){h.last=null;h.marker.visible=false;return false;}
  const marker=h.marker;marker.visible=true;marker.position.set(p.x,sy+.006,p.z);
  const touching=gap<.038&&gap>-.10;
  const previous=h.last,dist=previous?Math.hypot(p.x-previous.x,p.z-previous.z):0;
  if(dist>.003&&dist<.14)h.angle=Math.atan2(p.z-previous.z,p.x-previous.x)+Math.PI/2;
  const angle=h.angle??0;marker.rotation.y=-angle;h.ring.scale.setScalar(h.mode==='SMOOTH'?3.5:h.mode==='MOUND'?2.8:1);
  h.ring.visible=h.mode!=='RAKE';for(const t of h.tines)t.visible=h.mode==='RAKE';
  if(!touching){h.last=null;return false;}
  if(!this.stroke){this.snapshot();this.stroke=true;}
  const pressure=clamp((.04-gap)/.055,.28,1);
  if(!previous||dist>.14){this.dirty=this.dab(p.x,p.z,h.mode,angle,.004*pressure)||this.dirty;}
  else if(dist>.002){
   const steps=Math.min(24,Math.max(1,Math.ceil(dist/.007)));
   for(let i=1;i<=steps;i++){const t=i/steps,x=previous.x+(p.x-previous.x)*t,z=previous.z+(p.z-previous.z)*t;this.dirty=this.dab(x,z,h.mode,angle,(h.mode==='MOUND'?.008:.006)*pressure)||this.dirty;}
  }else if(h.mode==='MOUND'||h.mode==='SMOOTH'){this.dirty=this.dab(p.x,p.z,h.mode,angle,dt*.037*pressure)||this.dirty;}
  h.last=p;return true;
 },
 tick(t,delta){
  const active=window.WatersmithWorld?.station()==='sand',rig=document.getElementById('rig')?.object3D,dt=clamp((delta||16)/1000,.001,.05);
  if(active&&rig){rig.updateWorldMatrix(true,false);let drawing=false;for(const side of SIDES)drawing=this.sample(side,rig,dt)||drawing;if(!drawing)this.finish();}
  else if(this.active){this.finish();for(const h of Object.values(this.hands)){h.last=null;h.marker.visible=false;}}
  this.active=active;
  if(this.dirty&&t-this.lastRender>38){this.render();this.lastRender=t;}
  if(this.messageUntil&&performance.now()>this.messageUntil){this.messageUntil=0;this.describe();}
 },
 remove(){this.finish();this.root.traverse(o=>{if(o.isMesh){o.geometry?.dispose();o.material?.dispose();}});this.el.object3D.remove(this.root);}
});
})();