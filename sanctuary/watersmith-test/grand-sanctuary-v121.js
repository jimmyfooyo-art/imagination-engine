/* Grand Sanctuary v0.10.1 — architectural blockout, constrained walkable world and snap-turn locomotion. */
(()=>{
'use strict';
const T=AFRAME.THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const regions=[[-6.48,6.48,-4.27,2.18],[-7.0,7.0,2.0,5.92],[-.78,.78,5.75,6.85],[-3.8,3.8,6.34,12.24],[-4.35,-3.65,8.98,10.02],[-6.92,-4.12,8.15,11.65],[3.65,7.85,6.53,7.81],[6.25,11.15,2.25,5.92],[-39.7,-30.3,24.6,35.8]];
const obstacles=[
 // Root pool is a shallow, stepable surface rather than a solid exclusion zone.
 [8.38,10.02,2.36,3.95],
 [-1.08,1.08,-1.58,-.72],[3.03,5.17,-1.50,-.99],
 [-5.5,-4,3.44,4.34],[-.74,.74,3.35,4.08],[4.05,5.45,3.05,4.40],
 [-2.26,-2.08,2.20,5.92],[2.08,2.26,2.20,5.92],
 [1.35,3.68,8.04,11.40],[-3.60,-2.18,10.72,11.95],[-6.64,-5.32,10.40,11.30]
];
function inside(x,z,b){return x>=b[0]&&x<=b[1]&&z>=b[2]&&z<=b[3];}
function canWalk(x,z,open=false){
 if(!regions.some(b=>inside(x,z,b)))return false;
 if(obstacles.some(b=>inside(x,z,b)))return false;
 if(!open&&x< -3.81&&z>=8.98&&z<=10.02)return false;
 return true;
}
function floorAt(x,z){
 if(x>=-39.7&&x<=-30.3&&z>=24.6&&z<=35.8)return Math.hypot(x+35,z-29.65)<=1.62?-11.25:-11.5;
 return 0;
}
function jumpStep(y,v,floor,dt){const nextV=v-7.5*dt,nextY=y+nextV*dt;return nextY<=floor?{y:floor,v:0}:{y:nextY,v:nextV};}
function courtAt(x,z){
 if(x>=-39.7&&x<=-30.3&&z>=24.6&&z<=35.8)return 'root';
 if(x>7.05&&z>=2.25&&z<=5.92)return 'cymatics';
 if(x>3.8&&z>=6.53&&z<=7.81)return 'overlook';
 if(x< -4.0&&z>7.8)return 'grotto';
 if(z>6.15)return 'arrival';
 if(z>2.10)return x< -2.27?'sand':x>2.27?'levitation':'foundry';
 return x< -2.05?'garden':x>2.05?'gong':'tide';
}
globalThis.GrandSanctuaryNav={canWalk,courtAt,floorAt};
AFRAME.registerComponent('grand-sanctuary',{
 init(){
  this.root=new T.Group();this.el.object3D.add(this.root);this.doorOpen=false;this.doorProgress=0;
  const texture=(name,rx,ry)=>{const t=new T.TextureLoader().load('../v0.1/assets/'+name);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);return t;};
  const floor=new T.MeshStandardMaterial({map:texture('slate_floor.jpg',5,5),color:0x9a9d91,roughness:.77});
  const rock=new T.MeshStandardMaterial({map:texture('mossy_rock.jpg',3,2),color:0x69716c,roughness:.97,side:T.DoubleSide});
  const wood=new T.MeshStandardMaterial({map:texture('wood_planks.jpg',2,2),color:0xae8c61,roughness:.72});
  const metal=new T.MeshStandardMaterial({color:0x3b4544,roughness:.52,metalness:.52});
  const warm=new T.MeshBasicMaterial({color:0xf5bf78});
  const dark=new T.MeshStandardMaterial({color:0x343e3b,roughness:.86});
  const glass=new T.MeshStandardMaterial({color:0xc5e7e5,transparent:true,opacity:.09,roughness:.13,metalness:.1,depthWrite:false,side:T.DoubleSide});
  const cushion=new T.MeshStandardMaterial({color:0xb2aa98,roughness:1});
  const water=new T.MeshStandardMaterial({color:0x177e83,roughness:.18,metalness:.38,transparent:true,opacity:.83});
  this.water=water;
  const add=(geo,mat,x,y,z,parent=this.root)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o;};
  const box=(w,h,d,m,x,y,z,parent)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,parent);
  // Irregular continuous rock surfaces: deform subdivided planes, retain UVs.
  const wall=(width,height,x,y,z,rotation=0,roof=false)=>{
   const g=new T.PlaneGeometry(width,height,Math.ceil(width*4),Math.ceil(height*4)),p=g.attributes.position;
   for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i);
    const broad=.18*Math.sin(u*1.9+v*.7)+.10*Math.sin(v*4.8+u*1.4),fine=.037*Math.sin(u*12.7+v*15.1);
    p.setZ(i,broad+fine+(roof?.13*Math.cos(u*.5):0));
   }
   g.computeVertexNormals();const m=add(g,rock,x,y,z);if(roof)m.rotation.x=Math.PI/2;else m.rotation.y=rotation;return m;
  };
  // Arrival Hall with actual floor, roof, sheltered ocean-side glazing and deep stone wall.
  box(8.4,.46,6.35,floor,0,-.23,9.32);
  box(1.95,.46,1.3,floor,0,-.23,6.15);
  box(3.45,.46,3.95,floor,-5.62,-.23,9.90);
  box(.76,.46,1.36,floor,-4.0,-.23,9.5);
  wall(8.4,3.85,0,1.94,12.46).userData.scanReplacement=true;
  wall(2.50,3.85,-4.08,1.94,7.55,Math.PI/2);
  wall(2.22,3.85,-4.08,1.94,11.33,Math.PI/2);
  wall(8.4,6.3,0,3.8,9.32,0,true);
  wall(3.25,3.6,-2.56,1.8,6.29);
  wall(3.25,3.6,2.56,1.8,6.29);
  box(2.0,1.05,.46,rock,0,3.06,6.29);
  // Amber coves and structural frame. Glass faces east toward the ocean panorama.
  box(.17,.13,5.8,warm,-3.71,3.35,9.33);
  box(7.7,.12,.11,warm,0,3.30,12.20);
  box(.17,.26,6.1,metal,4.03,3.46,9.32);
  // Open the north end of the window wall onto an exterior lookout.
  box(.19,.24,4.57,metal,4.03,.13,10.13);
  for(const z of [6.45,7.94,9.44,10.94,12.44])box(.09,3.45,.09,metal,4.03,1.73,z);
  box(.025,3.10,4.49,glass,4.04,1.75,10.19);
  // Level, textured lookout with an actual connected floor and perimeter rail.
  box(4.25,.42,1.70,floor,6.02,-.21,7.17);
  for(const z of [6.32,8.02]){
   box(4.22,.25,.13,rock,6.03,.125,z);
   box(4.22,.10,.10,wood,6.03,.97,z);
   for(let x=4.17;x<=8.06;x+=.96)box(.075,.88,.075,metal,x,.54,z);
  }
  box(.13,.25,1.70,rock,8.10,.125,7.17);
  box(.10,.10,1.70,wood,8.10,.97,7.17);
  for(const z of [6.38,7.17,7.96])box(.075,.88,.075,metal,8.10,.54,z);
  // Existing view and play surfaces are intentionally clear of decorative geology.
  // Shallow luminous reflecting pool with solid walking margin.
  box(2.40,.24,3.52,dark,2.51,.12,9.72);
  box(2.24,.018,3.36,water,2.51,.252,9.72);
  for(const x of [1.32,3.70])box(.075,.06,3.55,wood,x,.27,9.72);
  for(const z of [7.95,11.50])box(2.45,.06,.075,wood,2.51,.27,z);
  // Seating and a quiet alcove, not collision-enabled seats yet.
  box(1.50,.30,.85,wood,-2.92,.21,11.34);
  box(1.48,.16,.83,cushion,-2.92,.44,11.34);
  box(1.48,.48,.16,cushion,-2.92,.69,11.67);
  // Secret wall panel: visually blends into stone, with a subtle brass inlay.
  const door=document.createElement('a-box');door.setAttribute('position','-4.06 1.38 9.5');door.setAttribute('width',.23);door.setAttribute('height',2.76);door.setAttribute('depth',1.34);door.setAttribute('material','src:url(../v0.1/assets/mossy_rock.jpg);color:#72766f;roughness:.96');door.setAttribute('class','playable hand-select');door.dataset.gazeCourt='arrival';door.addEventListener('click',()=>{if(!this.doorOpen){this.doorOpen=true;this.hint.setAttribute('value','A hidden chamber opens.');}});this.el.appendChild(door);this.door=door;
  const sigil=add(new T.TorusGeometry(.071,.008,8,36),warm,-3.925,1.23,9.50);sigil.rotation.y=Math.PI/2;this.sigil=sigil;
  // Chamber roof and cave wall; the west opening has a continuous safety barrier.
  wall(3.6,3.0,-5.63,1.5,11.83);
  wall(3.6,3.0,-5.63,1.5,7.98);
  wall(3.6,3.8,-5.63,3.0,9.9,0,true);
  box(.14,.95,3.7,metal,-7.07,.475,9.90);
  box(.09,.10,3.7,wood,-7.04,1.0,9.90);
  box(.035,1.70,3.7,glass,-7.05,1.85,9.90);
  box(1.26,.32,.72,wood,-5.98,.22,10.83);box(1.24,.15,.70,cushion,-5.98,.45,10.83);
  box(.09,.09,3.15,warm,-4.68,2.7,9.9);
  const text=(value,x,y,z,width=3,rot=0)=>{const e=document.createElement('a-text');e.setAttribute('value',value);e.setAttribute('position',x+' '+y+' '+z);e.setAttribute('width',width);e.setAttribute('align','center');e.setAttribute('color','#eee1c8');e.setAttribute('rotation','0 '+rot+' 0');this.el.appendChild(e);return e;};
  text('THE GRAND SANCTUARY',0,2.84,6.60,5);
  text('Creative courts through the arch',0,2.55,6.60,3.7);
  text('Left stick: walk | Right stick: turn',0,2.22,6.63,3.6);
  text('OCEAN LOOKOUT',3.97,2.45,7.17,2.2,-90);
  this.hint=text('There is more here than meets the eye.',-2.0,1.95,12.20,3,180);
  text('THE QUIET HOLLOW',-5.7,1.9,8.14,2.6);
  // Subdued lighting integrated into the building.
  const lamp=(x,y,z,color,intensity,distance)=>{const l=new T.PointLight(color,intensity,distance,2);l.position.set(x,y,z);this.root.add(l);};
  lamp(-2.6,3.15,9.1,0xffcc87,11,7);lamp(-5.7,2.5,9.8,0xffc381,5,5);

 },
 tick(t,delta){if(this.doorOpen&&this.doorProgress<1){this.doorProgress=Math.min(1,this.doorProgress+(delta||16)/850);const f=this.doorProgress*this.doorProgress*(3-2*this.doorProgress);this.door.object3D.position.y=1.38+f*2.9;this.sigil.position.y=1.23+f*2.9;}},
 traversable(){return this.doorProgress>.93;}
});
AFRAME.registerComponent('sanctuary-walk',{
 init(){this.keys=new Set();this.turnLatch=false;this.lastCourt='arrival';this.jumpV=0;this.jumpHeld=false;
  this.down=e=>{if(!e.target.matches('input,button,textarea'))this.keys.add(e.code);};this.up=e=>this.keys.delete(e.code);this.blur=()=>this.keys.clear();
  window.addEventListener('keydown',this.down);window.addEventListener('keyup',this.up);window.addEventListener('blur',this.blur);
 },
 tick(t,delta){
  if(this.el.sceneEl.components['sanctuary-descent']?.busy){this.turnLatch=false;this.jumpV=0;this.jumpHeld=false;return;}
  const flight=this.el.components['sanctuary-flight'];if(flight&&flight.state!=='walk'){this.turnLatch=false;this.jumpV=0;this.jumpHeld=false;return;}
  const scene=this.el.sceneEl,rig=this.el.object3D,dt=clamp((delta||16)/1000,0,.04),xr=scene.renderer?.xr,session=xr?.getSession?.();
  const controllers=Array.from(session?.inputSources||[]).filter(s=>!s.hand&&s.gamepad);
  const left=controllers.find(s=>s.handedness==='left')?.gamepad,right=controllers.find(s=>s.handedness==='right')?.gamepad;
  const axes=g=>g?.axes?.length>=4?[g.axes[2],g.axes[3]]:[g?.axes?.[0]||0,g?.axes?.[1]||0];
  let [strafe,forward]=axes(left),[turn]=axes(right);
  if(!session){strafe=(this.keys.has('KeyD')?1:0)-(this.keys.has('KeyA')?1:0);forward=(this.keys.has('KeyS')?1:0)-(this.keys.has('KeyW')?1:0);turn=(this.keys.has('KeyE')?1:0)-(this.keys.has('KeyQ')?1:0);}
  const cam=session?xr?.getCamera?.():scene.camera;if(!cam?.matrixWorld)return;
  const head=V().setFromMatrixPosition(cam.matrixWorld),q=new T.Quaternion().setFromRotationMatrix(cam.matrixWorld);
  const door=document.querySelector('[grand-sanctuary]')?.components['grand-sanctuary'],open=door?.traversable()||false;
  const floor=floorAt(head.x,head.z),jump=session?!!left?.buttons?.[4]?.pressed:this.keys.has('KeyJ');
  if(jump&&!this.jumpHeld&&Math.abs(rig.position.y-floor)<.06)this.jumpV=2.8;
  this.jumpHeld=jump;
  // Head-relative locomotion, analog walking up to 1.7 m/s and 30 degree snap turning.
  if(Math.abs(turn)>.65&&!this.turnLatch){
   this.turnLatch=true;const a=-Math.sign(turn)*Math.PI/6,offset=V(head.x-rig.position.x,0,head.z-rig.position.z);const rotated=offset.clone().applyAxisAngle(V(0,1,0),a);
   rig.rotation.y+=a;rig.position.x+=offset.x-rotated.x;rig.position.z+=offset.z-rotated.z;rig.updateMatrixWorld(true);
  }else if(Math.abs(turn)<.25)this.turnLatch=false;
  const mag=Math.hypot(strafe,forward);if(mag>.20){
   const f=V(0,0,-1).applyQuaternion(q);f.y=0;if(f.lengthSq()<.01)f.set(0,0,-1);f.normalize();const r=V(-f.z,0,f.x);
   const amount=clamp((mag-.20)/.80,0,1)*1.70*dt;
   const d=r.multiplyScalar(strafe/mag).addScaledVector(f,-forward/mag).multiplyScalar(amount);
   let x=head.x,z=head.z;if(canWalk(x+d.x,z,open)){rig.position.x+=d.x;x+=d.x;}if(canWalk(x,z+d.z,open)){rig.position.z+=d.z;z+=d.z;}head.x=x;head.z=z;rig.updateMatrixWorld(true);
   const next=courtAt(x,z);if(next!==window.WatersmithWorld?.station())window.SanctuaryEnterCourt?.(next);
  }else if(canWalk(head.x,head.z,open)){
   const next=courtAt(head.x,head.z);if(next!==window.WatersmithWorld?.station())window.SanctuaryEnterCourt?.(next);
  }
  const ground=floorAt(head.x,head.z);
  if(rig.position.y<ground)rig.position.y=ground;
  const step=jumpStep(rig.position.y,this.jumpV,ground,dt);rig.position.y=step.y;this.jumpV=step.v;rig.updateMatrixWorld(true);
 },
 remove(){window.removeEventListener('keydown',this.down);window.removeEventListener('keyup',this.up);window.removeEventListener('blur',this.blur);}
});
})();