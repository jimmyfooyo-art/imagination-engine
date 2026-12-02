/* Levitation Laboratory · v0.6.4 · physical rotary field console, not electromagnetic simulation. */
(() => {
'use strict';
const T=AFRAME.THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const CENTER=V(4.75,.94,3.75), SIDES=['left','right'];
// Power explicitly changes equilibrium height AND field acceleration, not two opposing springs.
const POWER=[{height:.99,force:0,radius:.26},{height:1.23,force:6.5,radius:.35},{height:1.48,force:11,radius:.43}];
const SWEEP=4*Math.PI/3;
const dialAngle=(v,sweep=SWEEP)=>(.5-clamp(v,0,1))*sweep;
const wrapAngle=d=>Math.atan2(Math.sin(d),Math.cos(d));
function settingsAt(value){
 const v=clamp(value,0,1)*2,i=Math.min(1,Math.floor(v)),t=v-i,a=POWER[i],b=POWER[i+1];
 return {height:a.height+(b.height-a.height)*t,force:a.force+(b.force-a.force)*t,radius:a.radius+(b.radius-a.radius)*t};
}
function fieldTarget(i,count,polarity,power,phase=0){
 const p=settingsAt(power),angle=i*2*Math.PI/count+phase;
 const radius=polarity>0?.055:p.radius;
 return {x:Math.cos(angle)*radius,z:Math.sin(angle)*radius,y:p.height+(polarity>0?i*.037:(i%2)*.035)};
}
AFRAME.registerComponent('levitation-lab',{
 init(){
  this.root=new T.Group();this.el.object3D.add(this.root);this.items=[];this.hands={left:{},right:{}};this.field=true;this.power=.5;this.polarity=1;this.active=false;this.phase=0;this.dials=[];this.readoutKey='';
  const add=(g,m,p,parent=this.root)=>{const mesh=new T.Mesh(g,m);mesh.position.copy(p);parent.add(mesh);return mesh;};
  const tex=new T.TextureLoader().load('../v0.1/assets/slate_floor.jpg');tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(4,4);
  const woodTex=new T.TextureLoader().load('../v0.1/assets/wood_planks.jpg');woodTex.colorSpace=T.SRGBColorSpace;
  const stone=new T.MeshStandardMaterial({map:tex,color:0x82938a,roughness:.92}),wood=new T.MeshStandardMaterial({map:woodTex,color:0x9e8667,roughness:.84});
  const bronze=new T.MeshStandardMaterial({color:0x947b55,metalness:.75,roughness:.38});
  const dark=new T.MeshStandardMaterial({color:0x263a37,metalness:.35,roughness:.62});
  const glow=new T.MeshStandardMaterial({color:0x71bcae,emissive:0x396e62,emissiveIntensity:.25,roughness:.42});
  add(new T.BoxGeometry(5.0,.44,4.15),stone,V(4.75,-.22,4.13));
  add(new T.BoxGeometry(.16,.63,4.15),stone,V(7.16,.315,4.13));
  add(new T.BoxGeometry(5,.63,.16),stone,V(4.75,.315,6.14));
  add(new T.CylinderGeometry(.63,.72,.12,48),wood,V(CENTER.x,.79,CENTER.z));
  add(new T.CylinderGeometry(.46,.60,.70,12),stone,V(CENTER.x,.35,CENTER.z));
  add(new T.CylinderGeometry(.51,.51,.075,64),dark,V(CENTER.x,.885,CENTER.z));
  this.fieldRings=[];for(let j=0;j<4;j++){const r=.14+j*.105,m=add(new T.TorusGeometry(r,.009,8,64),glow.clone(),V(CENTER.x,.931,CENTER.z));m.rotation.x=Math.PI/2;this.fieldRings.push(m);}
  for(let j=0;j<12;j++){const a=j*Math.PI/6;add(new T.SphereGeometry(.019,12,8),bronze,V(CENTER.x+.49*Math.cos(a),.932,CENTER.z+.49*Math.sin(a)));}
  const rockTex=new T.TextureLoader().load('../v0.1/assets/mossy_rock.jpg');rockTex.colorSpace=T.SRGBColorSpace;
  const forms=[
   {r:.065,geo:new T.IcosahedronGeometry(.065,1),mat:new T.MeshStandardMaterial({map:rockTex,color:0x82948b,roughness:.83}),p:1},
   {r:.059,geo:new T.DodecahedronGeometry(.059,0),mat:new T.MeshStandardMaterial({color:0xb99968,metalness:.82,roughness:.31}),p:-1},
   {r:.061,geo:new T.OctahedronGeometry(.061,0),mat:new T.MeshPhysicalMaterial({color:0x80b6ab,metalness:.24,roughness:.13,clearcoat:.9}),p:1},
   {r:.053,geo:new T.IcosahedronGeometry(.053,0),mat:new T.MeshStandardMaterial({map:rockTex,color:0xc2a28b,roughness:.74}),p:-1},
   {r:.055,geo:new T.DodecahedronGeometry(.055,0),mat:new T.MeshStandardMaterial({color:0x6d8582,metalness:.75,roughness:.32}),p:1}
  ];
  forms.forEach((f,i)=>{const a=i*Math.PI*2/5,home=V(CENTER.x+.28*Math.cos(a),1.14+(i%2)*.08,CENTER.z+.28*Math.sin(a)),m=add(f.geo,f.mat,home);m.rotation.set(.4*i,.7*i,.3*i);this.items.push({m,r:f.r,p:f.p,home,position:home.clone(),velocity:V(),owner:null,anchor:home.clone(),angle:a});});
  const label=(value,x,y,z,width=2.3)=>{const e=document.createElement('a-text');e.setAttribute('value',value);e.setAttribute('align','center');e.setAttribute('width',width);e.setAttribute('color','#e1e9ce');e.setAttribute('position',x+' '+y+' '+z);this.el.appendChild(e);return e;};
  label('LEVITATION LABORATORY',CENTER.x,1.94,3.05,3);
  this.status=label('FIELD ON | + ATTRACT | 50%',CENTER.x,1.75,3.05);
  label('Pinch a dial and turn. Release to keep the setting.',CENTER.x,1.57,3.05,2.9);
  // Near edge console faces player (+Z).
  add(new T.BoxGeometry(.65,.30,.07),dark,V(CENTER.x,1.035,4.225));
  const trim=new T.MeshStandardMaterial({color:0x9d8767,metalness:.65,roughness:.4});
  add(new T.BoxGeometry(.626,.272,.014),trim,V(CENTER.x,1.035,4.267));
  add(new T.BoxGeometry(.606,.252,.016),dark,V(CENTER.x,1.035,4.277));
  add(new T.BoxGeometry(.57,.083,.013),new T.MeshStandardMaterial({color:0x092522,emissive:0x123d34,emissiveIntensity:.55,roughness:.48}),V(CENTER.x,1.113,4.291));
  this.readout=label('ON   +   50%',CENTER.x,1.113,4.303,1.32);
  const faceMat=new T.MeshStandardMaterial({color:0x35433f,roughness:.48,metalness:.48});
  const grooveMat=new T.MeshStandardMaterial({color:0x1c2826,roughness:.68});
  const markerMat=new T.MeshBasicMaterial({color:0xc7eee1});
  const defs=[{id:'field',title:'FIELD',low:'OFF',high:'ON',value:1},{id:'polarity',title:'POLARITY',low:'-',high:'+',value:1},{id:'power',title:'POWER',low:'0',high:'100',value:.5}];
  defs.forEach((d,i)=>{
   const sweep=d.id==='power'?SWEEP:2*Math.PI/3,p=V(CENTER.x+(i-1)*.205,.997,4.32),g=new T.Group();g.position.copy(p);this.root.add(g);
   add(new T.TorusGeometry(.067,.005,8,40),trim,V(p.x,p.y,4.297));
   for(let j=0;j<=12;j++){
    const angle=dialAngle(j/12,sweep),r=.075,x=-Math.sin(angle)*r,y=Math.cos(angle)*r;
    const m=add(new T.BoxGeometry(.003,j%3===0?.011:.006,.004),markerMat,V(p.x+x,p.y+y,4.302));m.rotation.z=angle;
   }
   const cap=add(new T.CylinderGeometry(.052,.057,.046,32),faceMat,V(),g);cap.rotation.x=Math.PI/2;
   for(let k=0;k<20;k++){const a=k*Math.PI/10;const notch=add(new T.BoxGeometry(.005,.012,.033),grooveMat,V(Math.cos(a)*.053,Math.sin(a)*.053,0),g);notch.rotation.z=a-Math.PI/2;}
   add(new T.BoxGeometry(.007,.033,.005),markerMat,V(0,.028,.026),g);
   const indicator=add(new T.TorusGeometry(.061,.003,6,36),new T.MeshBasicMaterial({color:0x5e8a7e}),V(p.x,p.y,4.304));
   label(d.title,p.x,.911,4.303,.57);label(d.low,p.x-.072,.942,4.303,.40);label(d.high,p.x+.072,.942,4.303,.40);
   this.dials.push({...d,p,g,indicator,sweep,owner:null});
  });
  const e=document.createElement('a-box');e.setAttribute('position',CENTER.x+' .80 4.26');e.setAttribute('width',.20);e.setAttribute('height',.062);e.setAttribute('depth',.045);e.setAttribute('material','color:#294a46');e.setAttribute('class','playable hand-select');e.addEventListener('click',()=>this.reset());this.el.appendChild(e);label('RESET',CENTER.x,.80,4.291,.55);
  this.describe();
 },
 describe(){
  const pct=Math.round(this.power*100),key=(this.field?'ON':'OFF')+'  |  '+(this.polarity>0?'+ ATTRACT':'- REPEL')+'  |  '+pct+'%';
  if(key!==this.readoutKey){this.readoutKey=key;this.status.setAttribute('value',key);this.readout.setAttribute('value',(this.field?'ON':'OFF')+'     '+(this.polarity>0?'+':'-')+'     '+pct+'%');}
  for(const ring of this.fieldRings){ring.material.color.setHex(this.polarity>0?0x68cabc:0xdb9b65);ring.material.emissive.setHex(this.polarity>0?0x287e70:0x9c4d16);ring.material.emissiveIntensity=this.field?1.5*this.power:0;}
  for(const d of this.dials){if(!d.owner)d.value=d.id==='field'?(this.field?1:0):d.id==='polarity'?(this.polarity>0?1:0):this.power;d.g.rotation.z=dialAngle(d.value,d.sweep);d.indicator.material.color.setHex(d.owner?0xd4f8df:0x5e8a7e);}
 },
 dialNear(p){return this.dials.find(d=>Math.hypot(p.x-d.p.x,p.y-d.p.y)<.078&&Math.abs(p.z-d.p.z)<.085);},
 dialInput(h,p,hand,rig){
  const d=h.dial;
  if(h.dialMode==='orbit'){const x=p.x-d.p.x,y=p.y-d.p.y;if(Math.hypot(x,y)<.014)return null;return Math.atan2(-x,y);}
  if(!hand.valid[0])return null;
  const v=hand.joints[9].clone().sub(hand.joints[0]);v.transformDirection(rig.matrixWorld);if(Math.hypot(v.x,v.y)<.15)return null;return Math.atan2(-v.x,v.y);
 },
 releaseDial(h){
  if(!h.dial)return;const d=h.dial;d.owner=null;h.dial=null;h.lastAngle=null;h.open=0;this.describe();
 },
 updateDial(h,p,hand,rig){
  const angle=this.dialInput(h,p,hand,rig);
  if(angle===null){h.lastAngle=null;return;}
  if(h.lastAngle!==null){const turn=wrapAngle(angle-h.lastAngle);if(Math.abs(turn)<.75){const d=h.dial;d.value=clamp(d.value-turn/d.sweep,0,1);
   if(d.id==='power')this.power=d.value;
   else if(d.id==='field'){if(d.value>.60)this.field=true;else if(d.value<.40)this.field=false;}
   else {if(d.value>.60)this.polarity=1;else if(d.value<.40)this.polarity=-1;}
   this.describe();
  }}
  h.lastAngle=angle;
 },
 release(h){if(!h.held)return;const o=h.held;o.owner=null;o.anchor.copy(o.position);o.anchor.x=clamp(o.anchor.x,CENTER.x-.40,CENTER.x+.40);o.anchor.z=clamp(o.anchor.z,CENTER.z-.40,CENTER.z+.40);o.anchor.y=clamp(o.anchor.y,1.10,1.45);o.velocity.set(0,0,0);h.held=null;},
 reset(){for(const side of SIDES){this.release(this.hands[side]);this.releaseDial(this.hands[side]);}for(const o of this.items){o.position.copy(o.home);o.anchor.copy(o.home);o.velocity.set(0,0,0);}this.field=true;this.power=.5;this.polarity=1;this.phase=0;this.describe();},
 sample(side,rig,dt){
  const h=this.hands[side],hand=document.querySelector('[court-hand="hand:'+side+'"]')?.components['court-hand'];
  h.palm=null;if(!hand?.root?.visible||!hand.valid[4]||!hand.valid[9]){h.lost=(h.lost||0)+dt;if(h.lost>.18){this.release(h);this.releaseDial(h);h.pinch=false;}return;}h.lost=0;
  const p=hand.joints[4].clone().lerp(hand.joints[9],.5);rig.localToWorld(p);
  const pinch=hand.joints[4].distanceTo(hand.joints[9])<(h.pinch?.038:.024);
  if(!pinch&&!h.held&&!h.dial&&[0,5,10,14,20].every(i=>hand.valid[i])&&hand.joints[14].distanceTo(hand.joints[0])>hand.joints[10].distanceTo(hand.joints[0])*1.5){h.palm=hand.joints[0].clone().lerp(hand.joints[10],.65);rig.localToWorld(h.palm);}
  if(pinch&&!h.pinch&&!h.held&&!h.dial){const dial=this.dialNear(p);if(dial&&!dial.owner){h.dial=dial;dial.owner=side;h.dialMode=Math.hypot(p.x-dial.p.x,p.y-dial.p.y)>.026?'orbit':'twist';h.lastAngle=this.dialInput(h,p,hand,rig);h.palm=null;h.open=0;this.describe();}}
  if(h.dial){h.palm=null;if(pinch){h.open=0;this.updateDial(h,p,hand,rig);}else{h.open=(h.open||0)+dt;if(h.open>.045)this.releaseDial(h);}h.pinch=pinch;return;}
  if(pinch&&!h.pinch&&!h.held&&!this.dialNear(p)){let best=null,d=.034;for(const o of this.items){if(o.owner)continue;const dist=Math.max(0,o.position.distanceTo(p)-o.r);if(dist<d){d=dist;best=o;}}if(best){h.held=best;best.owner=side;h.offset=best.position.clone().sub(p);}}
  if(h.held&&pinch){const o=h.held;o.position.lerp(p.clone().add(h.offset),1-Math.exp(-dt*24));o.velocity.set(0,0,0);}
  if(h.held&&!pinch){h.open=(h.open||0)+dt;if(h.open>.045)this.release(h);}else h.open=0;h.pinch=pinch;
 },
 tick(time,delta){
  const dt=clamp((delta||16)/1000,.001,.05),active=window.WatersmithWorld?.station()==='levitation',rig=document.getElementById('rig')?.object3D;
  if(active&&rig){rig.updateWorldMatrix(true,false);for(const side of SIDES)this.sample(side,rig,dt);}else if(this.active){for(const side of SIDES){this.release(this.hands[side]);this.releaseDial(this.hands[side]);this.hands[side].pinch=false;this.hands[side].palm=null;}}this.active=active;
  const step=dt/3;
  for(let k=0;k<3;k++){
   const settings=settingsAt(this.power);
   const forces=this.items.map((o,i)=>{
    if(o.owner)return V();
    if(!this.field||this.power<.005)return V(-o.velocity.x*4,-9.81-o.velocity.y*3,-o.velocity.z*4);
    const target=fieldTarget(i,this.items.length,this.polarity,this.power);
    const goal=V(CENTER.x+target.x,target.y,CENTER.z+target.z);
    const f=goal.sub(o.position).multiplyScalar(14);
    f.addScaledVector(o.velocity,-5.8);
    // Open palms create localized attraction or repulsion in the active workspace.
    if(active)for(const side of SIDES){
     const palm=this.hands[side].palm;if(!palm||Math.abs(palm.x-CENTER.x)>.7||Math.abs(palm.z-CENTER.z)>.7||palm.y<.85||palm.y>1.85||(Math.abs(palm.x-CENTER.x)<.40&&palm.z>4.20&&palm.y<1.24))continue;
     const dir=palm.clone().sub(o.position),d=dir.length();
     if(d>.018&&d<.40)f.addScaledVector(dir.multiplyScalar(1/d),this.polarity*settings.force*(1-d/.40));
    }
    return f;
   });
   // Pair force has an independent strength and cannot be cancelled by scaling the trap.
   if(this.field&&this.power>=.005)for(let i=0;i<this.items.length;i++)for(let j=i+1;j<this.items.length;j++){
    const a=this.items[i],b=this.items[j],dir=b.position.clone().sub(a.position),dist=dir.length();if(dist<.001||dist>.95)continue;dir.multiplyScalar(1/dist);
    const mag=this.polarity*settings.force*.22*(1-dist/.95);
    if(!a.owner)forces[i].addScaledVector(dir,mag);if(!b.owner)forces[j].addScaledVector(dir,-mag);
   }
   this.items.forEach((o,i)=>{if(o.owner)return;o.velocity.addScaledVector(forces[i],step);if(o.velocity.length()>1.35)o.velocity.setLength(1.35);o.position.addScaledVector(o.velocity,step);
    const bottom=.934+o.r;if(o.position.y<bottom){o.position.y=bottom;o.velocity.y=Math.max(0,o.velocity.y)*.1;}
    for(const axis of ['x','z']){const low=CENTER[axis]-.44,high=CENTER[axis]+.44;if(o.position[axis]<low||o.position[axis]>high){o.position[axis]=clamp(o.position[axis],low,high);o.velocity[axis]=0;}}
   });
   // Resolve sphere contacts without injecting bounce or moving held bodies.
   for(let i=0;i<this.items.length;i++)for(let j=i+1;j<this.items.length;j++){
    const a=this.items[i],b=this.items[j],dir=b.position.clone().sub(a.position),dist=dir.length(),min=a.r+b.r;if(dist>=min||a.owner&&b.owner)continue;
    if(dist<.0001)dir.set(1,0,0);else dir.multiplyScalar(1/dist);
    const push=(min-dist)*.65,wa=a.owner?0:b.owner?1:.5,wb=b.owner?0:a.owner?1:.5;
    a.position.addScaledVector(dir,-push*wa);b.position.addScaledVector(dir,push*wb);
    const approach=b.velocity.clone().sub(a.velocity).dot(dir);if(approach<0){a.velocity.addScaledVector(dir,approach*wa);b.velocity.addScaledVector(dir,-approach*wb);}
   }
  }
  for(const o of this.items){o.m.position.lerp(o.position,1-Math.exp(-dt*30));if(this.field&&this.power>=.005&&!o.owner&&!window.WatersmithWorld?.quiet())o.m.rotation.y+=dt*.32;}
 },
 remove(){this.el.object3D.remove(this.root);}
});
})();