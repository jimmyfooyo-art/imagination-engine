/* Living Sanctuary v0.11 unified movement. */
(()=>{
'use strict';
const T=AFRAME.THREE,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),HOME=[7.35,7.17],HEIGHT=4.5;
const lookout=(x,z)=>x>=5.55&&x<=7.75&&z>=6.65&&z<=7.65;
const air=(x,z)=>x>=-6&&x<=22&&z>=-12&&z<=11.5&&(z<=5.4||x>=5.55);
function breath(s,held,dt){
 if(s.phase==='ready'){if(held){s.phase='inhale';s.time=0;}return false;}
 if(s.phase==='inhale'){
  if(held){s.time+=dt;return false;}
  s.phase=s.time>=2.5-1e-6?'exhale':'ready';s.time=0;return false;
 }
 if(held){s.phase='inhale';s.time=0;return false;}
 s.time+=dt;
 if(s.time>=4-1e-6){s.cycles++;s.phase='ready';s.time=0;return s.cycles>=3;}
 return false;
}
AFRAME.registerComponent('sanctuary-flight',{
 init(){
  this.state='walk';this.keys=new Set();this.b={phase:'ready',time:0,cycles:0};this.speedIndex=0;this.speed=0;
  this.head=new T.Vector3();this.q=new T.Quaternion();this.f=new T.Vector3();this.right=new T.Vector3();this.move=new T.Vector3();
  this.down=e=>{
   if(e.target?.matches?.('input,textarea,select')||e.ctrlKey||e.altKey||e.metaKey)return;
   if(e.code==='Space'||(this.state!=='walk'&&['KeyF','KeyR','KeyQ','KeyE','Digit1','Digit2','Digit3'].includes(e.code)))e.preventDefault();
   this.keys.add(e.code);if(e.repeat)return;
   if(e.code==='KeyF')this.toggle();
   if(e.code==='KeyR')this.returnHome();
   if(this.state==='flight'&&/^Digit[123]$/.test(e.code))this.speedIndex=+e.code.slice(-1)-1;
  };
  this.up=e=>this.keys.delete(e.code);
  this.blur=()=>{this.keys.clear();this.speed=0;if(this.state==='breathing'){this.b.phase='ready';this.b.time=0;}};
  window.addEventListener('keydown',this.down);window.addEventListener('keyup',this.up);window.addEventListener('blur',this.blur);
  this.setup=()=>this.build();const scene=this.el.sceneEl;
  if(scene.hasLoaded)this.build();else scene.addEventListener('loaded',this.setup,{once:true});
 },
 build(){
  const scene=this.el.sceneEl;this.camera=this.el.querySelector('[camera]');if(!this.camera||this.ready)return;
  const make=(tag,attrs,parent)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.appendChild(e);return e;};
  this.guide=make('a-entity',{position:'0 0 -1.7'},this.camera);this.guide.object3D.visible=false;
  this.orb=make('a-sphere',{radius:.105,position:'0 -.17 0',material:'shader: flat; color: #8fffea; opacity: .87; transparent: true'},this.guide);
  this.text=make('a-text',{position:'0 .20 0',align:'center',width:2.5,color:'#e0fff4'},this.guide);
  this.veil=new T.Mesh(new T.SphereGeometry(.32,12,8),new T.MeshBasicMaterial({color:0x041210,side:T.BackSide,transparent:true,opacity:0,depthTest:false,depthWrite:false}));
  this.veil.renderOrder=9999;this.veil.visible=false;this.camera.object3D.add(this.veil);
  this.marker=make('a-torus',{position:HOME[0]+' .018 '+HOME[1],rotation:'-90 0 0',radius:.33,'radius-tubular':.018,material:'shader: flat; color:#74e7c5'},scene);
  this.sign=make('a-text',{position:'7.36 1.4 6.43',align:'center',width:1.9,color:'#d6fff3',value:'BREATH OF FLIGHT\nHold SPACE / Quest A'},scene);
  this.panel=document.getElementById('flight-status');this.ready=true;
  this.report('Visit the ocean lookout to unlock flight.');
  this.exit=()=>{if(this.state!=='walk'){this.home();this.cancelForTeleport();}};
  scene.addEventListener('exit-vr',this.exit);
 },
 report(s){if(s===this.last)return;this.last=s;this.text?.setAttribute('value',s);if(this.panel)this.panel.textContent=s.replace(/\n/g,' · ');},
 toggle(){if(this.state==='flight'){this.state='hover';this.speed=0;}else if(this.state==='hover')this.state='flight';},
 home(){const rig=this.el.object3D;rig.position.set(HOME[0],0,HOME[1]);rig.rotation.y=0;rig.updateMatrixWorld(true);window.SanctuaryEnterCourt?.('overlook');},
 cancelForTeleport(){
  this.state='walk';this.speed=0;this.keys.clear();this.b={phase:'ready',time:0,cycles:0};
  this.el.object3D.position.y=0;if(this.guide)this.guide.object3D.visible=false;
  if(this.veil){this.veil.visible=false;this.veil.material.opacity=0;}
  this.report('Visit the ocean lookout to unlock flight.');
 },
 returnHome(){
  if(this.state==='walk'||this.state==='return')return;
  if(this.state==='breathing'){this.cancelForTeleport();return;}
  this.state='return';this.returnTime=0;this.moved=false;this.speed=0;this.guide.object3D.visible=false;this.veil.visible=true;
 },
 tick(t,delta){
  if(!this.ready||this.el.sceneEl.components['sanctuary-descent']?.busy)return;
  const dt=clamp((delta||0)/1000,0,.05),scene=this.el.sceneEl,rig=this.el.object3D,xr=scene.renderer?.xr,session=xr?.getSession?.();
  const inputs=Array.from(session?.inputSources||[]).filter(s=>!s.hand&&s.gamepad);
  const l=inputs.find(s=>s.handedness==='left')?.gamepad,r=inputs.find(s=>s.handedness==='right')?.gamepad;
  const pressed=(g,i)=>!!g?.buttons?.[i]?.pressed,axes=g=>g?.axes?.length>=4?[g.axes[2]||0,g.axes[3]||0]:[g?.axes?.[0]||0,g?.axes?.[1]||0];
  const a=pressed(r,4),b=pressed(r,5),stick=pressed(r,3),held=session?a:this.keys.has('Space');
  const aDown=a&&!this.padA,bDown=b&&!this.padB,stickDown=stick&&!this.padStick;this.padA=a;this.padB=b;this.padStick=stick;
  const cam=session?xr.getCamera():scene.camera;if(!cam?.matrixWorld)return;
  this.head.setFromMatrixPosition(cam.matrixWorld);this.q.setFromRotationMatrix(cam.matrixWorld);const pos=rig.position;
  if(this.state==='walk'){
   if(lookout(this.head.x,this.head.z)){
    this.report('Hold SPACE / Quest A to inhale. Release to exhale.');
    if(held){this.state='breathing';this.b={phase:'inhale',time:0,cycles:0};this.guide.object3D.visible=true;this.orb.object3D.visible=true;}
   }else this.report('Visit the ocean lookout to unlock flight.');
   return;
  }
  if(bDown&&this.state!=='return'){this.returnHome();return;}
  if(this.state==='breathing'){
   if(!lookout(this.head.x,this.head.z)){this.cancelForTeleport();return;}
   const done=breath(this.b,held,dt),s=this.b;
   const pulse=s.phase==='inhale'?Math.min(1,s.time/4):s.phase==='exhale'?Math.max(0,1-s.time/4):0;
   this.orb.object3D.scale.setScalar(1+.9*pulse+.18*s.cycles);
   this.report((s.phase==='inhale'?(s.time<4?'Gently inhale':'Release and exhale'):s.phase==='exhale'?'Gently exhale - keep released':'Ready? Hold to inhale')+'\nCompleted breaths: '+s.cycles+' / 3');
   if(done){this.state='rising';this.orb.object3D.visible=false;this.report('You are becoming weightless...');}
   return;
  }
  if(this.state==='rising'){
   pos.y=Math.min(HEIGHT,pos.y+dt*1.05);
   if(pos.y>=HEIGHT){this.state='hover';this.report('Weightless! F / Quest A to fly\nR / Quest B to return');}return;
  }
  if(this.state==='return'){
   this.returnTime+=dt;
   this.veil.material.opacity=this.returnTime<.35?this.returnTime/.35:this.returnTime<.65?1:Math.max(0,1-(this.returnTime-.65)/.35);
   if(this.returnTime>=.35&&!this.moved){this.moved=true;this.home();}
   if(this.returnTime>=1)this.cancelForTeleport();return;
  }
  if(aDown)this.toggle();
  if(this.state==='hover'){this.report('Hovering\nF / Quest A to fly | R / Quest B to return');return;}
  if(stickDown)this.speedIndex=(this.speedIndex+1)%3;
  const [lx,ly]=axes(l),[,ry]=axes(r),dead=v=>Math.abs(v)>.2?v:0;
  const axis=(p,n)=>(this.keys.has(p)?1:0)-(this.keys.has(n)?1:0);
  const sx=session?dead(lx):axis('KeyD','KeyA'),fw=session?-dead(ly):axis('KeyW','KeyS'),vy=session?-dead(ry):axis('KeyQ','KeyE');
  const boost=!session&&(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')),target=boost?18:[2,6,12][this.speedIndex];
  this.f.set(0,0,-1).applyQuaternion(this.q);this.f.y=0;if(this.f.lengthSq()>.001)this.f.normalize();else this.f.set(0,0,-1);
  this.right.set(-this.f.z,0,this.f.x);this.move.copy(this.f).multiplyScalar(fw).addScaledVector(this.right,sx);if(this.move.lengthSq()>1)this.move.normalize();
  if(this.move.lengthSq()>.001){
   this.speed+=(target-this.speed)*(1-Math.exp(-3*dt));
   const dx=this.move.x*this.speed*dt,dz=this.move.z*this.speed*dt;let x=this.head.x,z=this.head.z;
   if(air(x+dx,z)){pos.x+=dx;x+=dx;}if(air(x,z+dz))pos.z+=dz;
  }else this.speed=0;
  pos.y=clamp(pos.y+vy*dt*1.5,HEIGHT,12);
  this.report('Flight '+(boost?'BOOST':['Glide','Cruise','Soar'][this.speedIndex])+' '+target+' m/s\nF / A hover | R / B return');
 },
 remove(){
  const scene=this.el.sceneEl;scene.removeEventListener('loaded',this.setup);if(this.exit)scene.removeEventListener('exit-vr',this.exit);
  window.removeEventListener('keydown',this.down);window.removeEventListener('keyup',this.up);window.removeEventListener('blur',this.blur);
  this.guide?.remove();this.marker?.remove();this.sign?.remove();
  if(this.veil){this.veil.removeFromParent();this.veil.geometry.dispose();this.veil.material.dispose();}
 }
});
/* TEST_HOOK */
})();