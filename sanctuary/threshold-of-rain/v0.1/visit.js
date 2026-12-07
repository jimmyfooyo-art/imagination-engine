(() => {
'use strict';
const T=AFRAME.THREE,scene=document.querySelector('a-scene'),rig=document.querySelector('#rig'),eye=document.querySelector('#eye'),$=s=>document.querySelector(s);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=T.MathUtils.clamp;
let world,mode='walk',rideT=0,elapsed=0,speed=0,snap=false,buttons={},joy={x:0,y:0},rise=0,noticeTimer,xrSession=null;
const keys=new Set(),position=V(),forward=V(),right=V(),move=V(),old=V(),up=V(0,1,0),quat=new T.Quaternion();
function notice(s){$('#notice').textContent=s;$('#notice').style.opacity=1;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#notice').style.opacity=0,2700);}
function setMode(value){mode=value;speed=0;$('#fly').textContent=mode==='flight'?'Land':'Fly';$('#fly').setAttribute('aria-pressed',mode==='flight');$('#ride').textContent=mode==='ride'?'Skip to pool':'Ride slide';$('#height').hidden=mode!=='flight';}
function aim(yaw,pitch){if(scene.renderer?.xr.isPresenting)return;const l=eye.components['look-controls'];if(l){l.yawObject.rotation.y=yaw;l.pitchObject.rotation.x=pitch;}eye.object3D.rotation.set(pitch,yaw,0,'YXZ');}
function viewpoint(name){const a=world.positions[name];if(!a)return;setMode(name==='air'?'flight':'walk');rig.object3D.position.copy(a.p);rig.object3D.rotation.y=0;aim(a.yaw,a.pitch);$('#guide').hidden=true;$('#menu').setAttribute('aria-expanded','false');}
function ride(){if(mode==='ride'){viewpoint('pool');notice('Still pool');return;}setMode('ride');rideT=0;rig.object3D.rotation.y=0;aim(-.30,-.105);notice('Descent · skip anytime');}
function floor(x,n){
 let h=world.ground(x,n);
 if(x>=-6.5&&x<=2.5&&n>=-3.6&&n<=1.6)h=Math.max(h,24.4);
 const {s,dist}=world.nearest(x,n),offset=(x-s.p.x)*s.left.x+(-n-s.p.z)*s.left.z;
 if(dist<3.85&&offset>=-1.7&&offset<3.7)h=Math.max(h,s.p.y+(offset>=1.6?.46:.10));
 const pd=Math.hypot((x-5)/7.4,(n-79)/4.65);if(pd<1.36)h=Math.max(h,pd>.88?4:3.56);
 if(x>=-5.2&&x<.7&&n>78&&n<82.1)h=Math.max(h,4.04);
 if(x>=-23.4&&x< -10.6&&n>49.8&&n<56.2)h=Math.max(h,29);
 if(x>=-11&&x<=31&&Math.abs(n-53)<1.35&&rig.object3D.position.y>27)h=Math.max(h,29);
 return h;
}
function flight(){if(mode==='ride')return;if(mode==='flight'){
 const p=rig.object3D.position,h=floor(p.x,-p.z);if(p.y-h<3&&h>-.6){p.y=h;setMode('walk');notice('Walking');}else{viewpoint('overlook');notice('Returned to overlook');}
 }else{setMode('flight');rig.object3D.position.y+=.65;notice('Flight · look and move');}}
function toggleGuide(){const g=$('#guide');g.hidden=!g.hidden;$('#menu').setAttribute('aria-expanded',String(!g.hidden));}
let audio=null,sounding=false;
async function sound(){
 if(!audio){const C=window.AudioContext||window.webkitAudioContext;if(!C){notice('Audio unavailable');return;}const ctx=new C(),master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
 const beds=[];function bed(x,y,n,hz,gain,dist,kind,seed){const sr=ctx.sampleRate,len=sr*4,buf=ctx.createBuffer(1,len,sr),a=buf.getChannelData(0);let last=0;
 for(let i=0;i<len;i++){seed=(1664525*seed+1013904223)>>>0;const w=2*seed/4294967296-1;last=.945*last+.055*w;a[i]=kind==='low'?last*3.6:w*.21+last*1.3;}
 const source=ctx.createBufferSource();source.buffer=buf;source.loop=true;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=hz;
 const emitter=ctx.createPanner();emitter.panningModel='HRTF';emitter.distanceModel='inverse';emitter.refDistance=dist;emitter.maxDistance=190;emitter.setPosition(x,y,-n);
 const amp=ctx.createGain();amp.gain.value=gain;source.connect(filter).connect(amp).connect(emitter).connect(master);source.start();beds.push({filter,hz,amp,gain});}
 bed(-1,16,36,4400,.56,6,'spray',591);bed(1,9,37,980,.79,10,'low',271);bed(7,4,76,1900,.16,2.2,'spray',639);bed(64,7,82,1700,.30,9,'low',174);audio={ctx,master,beds};}
 await audio.ctx.resume();sounding=!sounding;audio.master.gain.setTargetAtTime(sounding?.82:0,audio.ctx.currentTime,.15);$('#sound').textContent=sounding?'Sound on':'Sound off';$('#sound').setAttribute('aria-pressed',String(sounding));
}
function listen(p,dir,t){if(!audio||!sounding)return;const {ctx,beds}=audio,L=ctx.listener;
 if(L.positionX){for(const [key,val] of [['positionX',p.x],['positionY',p.y],['positionZ',p.z],['forwardX',dir.x],['forwardY',dir.y],['forwardZ',dir.z],['upX',0],['upY',1],['upZ',0]])L[key].value=val;}else{L.setPosition(p.x,p.y,p.z);L.setOrientation(dir.x,dir.y,dir.z,0,1,0);}
 const under=p.x< -2&&p.z< -28&&p.z> -43;for(const [i,b] of beds.entries()){b.filter.frequency.setTargetAtTime(b.hz*(under&&i<2?.49:1),ctx.currentTime,.18);b.amp.gain.value=b.gain*(.93+.07*Math.sin(t*.73+i));}}
function getPad(session,side){return Array.from(session?.inputSources||[]).find(s=>s.handedness===side&&s.gamepad)?.gamepad;}
function edge(name,pressed,fn){if(pressed&&!buttons[name])fn();buttons[name]=!!pressed;}
function turnAroundHead(angle,head){const p=rig.object3D.position,offset=V(head.x-p.x,0,head.z-p.z),rot=offset.clone().applyAxisAngle(up,angle);p.x+=offset.x-rot.x;p.z+=offset.z-rot.z;rig.object3D.rotation.y+=angle;}
function safeAir(x,y,z){const n=-z;if(x< -42||x>88||n< -37||n>143||y>81||y<world.ground(x,n)+.18)return false;
 if(x>-10&&x<.6&&n>-4&&n<1.6&&y+1.55>27.4&&y<30)return false;
 if(x>-13.8&&x< -1.7&&n>28&&n<42.7&&y+1.55>22.1&&y<27)return false;
 if(x>=-11&&x<=31&&Math.abs(n-53)<1.45){const t=(x+11)/42,under=17.8+9.2*Math.sqrt(Math.max(0,1-(t*2-1)**2));if(y+1.55>under&&y<29)return false;}
 return true;}
function tick(ms,delta){
 if(!world)return;const dt=Math.min((delta||16)/1000,.055);elapsed+=dt;const xr=scene.renderer?.xr,session=xr?.getSession?.(),cam=session?xr.getCamera():scene.camera;if(!cam)return;
 cam.getWorldPosition(position);cam.getWorldQuaternion(quat);forward.set(0,0,-1).applyQuaternion(quat).normalize();world.tick(ms/1000,position);
 if((tick.frames++%6)===0)listen(position,forward,ms*.001);
 const l=getPad(session,'left'),r=getPad(session,'right'),axis=(g,k)=>g?.axes?.[(g.axes.length>=4?2:0)+k]||0;
 edge('a',r?.buttons[4]?.pressed,flight);edge('b',r?.buttons[5]?.pressed,()=>viewpoint('overlook'));edge('x',l?.buttons[4]?.pressed,ride);edge('y',l?.buttons[5]?.pressed,()=>sound().catch(()=>{}));
 const turn=axis(r,0);if(Math.abs(turn)>.67&&!snap){snap=true;turnAroundHead(-Math.sign(turn)*Math.PI/6,position);}if(Math.abs(turn)<.27)snap=false;
 const p=rig.object3D.position;
 if(mode==='ride'){
 // Collision substeps are capped for walking. The slide follows visible elapsed time
  // so low desktop frame rates do not stretch the descent.
  const visible=!document.hidden&&(!session?.visibilityState||session.visibilityState==='visible');
  if(visible)rideT+=clamp((delta||0)/1000,0,1)/36;const u=clamp(rideT,0,1),s=u*u*(3-2*u),v=world.route.getPointAt(s);p.copy(v);p.y+=.12;
 if(!session){const tangent=world.route.getTangentAt(s);const desired=Math.atan2(-tangent.x,-tangent.z);if(!document.body.matches(':active')&&!dragSinceRide){aim(desired,-.10);}}
 if(u===1){viewpoint('pool');notice('Still pool');}return;
 }
 let sx=joy.x+axis(l,0)+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
 let sz=-joy.y-axis(l,1)+(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
 if(Math.abs(sx)<.14)sx=0;if(Math.abs(sz)<.14)sz=0;const vertical=rise+(keys.has('Space')?1:0)-(keys.has('KeyC')?1:0);
 right.crossVectors(forward,up).normalize();if(mode==='walk'){forward.y=0;forward.normalize();}move.copy(forward).multiplyScalar(sz).addScaledVector(right,sx);if(mode==='flight')move.y+=vertical;
 const mag=Math.min(1,move.length());if(!mag){speed=0;return;}const boost=keys.has('ShiftLeft')||keys.has('ShiftRight')||l?.buttons[3]?.pressed;
 const top=mode==='walk'?2.1:boost?18:7.6;speed+=(top-speed)*(1-Math.exp(-6*dt));move.normalize().multiplyScalar(dt*speed*mag);old.copy(p);
 if(mode==='flight'){for(const k of ['x','z','y']){p[k]+=move[k];if(!safeAir(p.x,p.y,p.z))p[k]-=move[k];}}
 else{const x=p.x+move.x,z=p.z+move.z,h=floor(x,-z);if(h>-.5&&x>-38&&x<80&&z>-135&&z<33&&h-p.y<.75&&p.y-h<1.0){p.x=x;p.z=z;p.y+=(h-p.y)*(1-Math.exp(-18*dt));}}
}
tick.frames=0;let dragSinceRide=false;
AFRAME.registerComponent('rain-visit',{tick(t,d){tick(t,d);}});
function setup(){
 if(world||!window.RainWorld)return;world=window.RainWorld;scene.setAttribute('rain-visit','');viewpoint('overlook');
 $('#ride').onclick=()=>{dragSinceRide=false;ride();};$('#fly').onclick=e=>{flight();if(e.detail)$('#fly').blur();};$('#sound').onclick=()=>sound().catch(()=>notice('Tap Sound to enable audio'));$('#menu').onclick=toggleGuide;
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>viewpoint(b.dataset.view));
 window.addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey)return;if(e.code==='Space'&&e.target.tagName==='BUTTON'&&mode!=='flight')return;keys.add(e.code);if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.repeat)return;
 if(e.code==='KeyF')flight();if(e.code==='KeyX'){dragSinceRide=false;ride();}if(e.code==='KeyR')viewpoint('overlook');if(e.code==='Escape'&&mode==='ride')viewpoint('pool');});
 window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();joy={x:0,y:0};rise=0;});
 scene.canvas?.addEventListener('pointerdown',()=>{if(mode==='ride')dragSinceRide=true;});
 const pad=$('#pad');let touchId=null;function padMove(e){if(e.pointerId!==touchId)return;const b=pad.getBoundingClientRect();joy.x=clamp((e.clientX-b.left-b.width/2)/28,-1,1);joy.y=clamp((e.clientY-b.top-b.height/2)/28,-1,1);pad.firstChild.style.transform='translate('+joy.x*18+'px,'+joy.y*18+'px)';}
 pad.onpointerdown=e=>{touchId=e.pointerId;pad.setPointerCapture(e.pointerId);padMove(e);};pad.onpointermove=padMove;pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=()=>{touchId=null;joy={x:0,y:0};pad.firstChild.style.transform='';};
 document.querySelectorAll('[data-rise]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);rise=Number(b.dataset.rise);};b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>rise=0;});
 navigator.xr?.isSessionSupported('immersive-vr').then(ok=>{$('#vr').hidden=!ok;}).catch(()=>{});
 $('#vr').onclick=()=>scene.enterVR().catch(()=>notice('VR session could not start'));
 scene.addEventListener('enter-vr',()=>{xrSession=scene.renderer.xr.getSession();if(xrSession?.supportedFrameRates&&Array.from(xrSession.supportedFrameRates).includes(72))xrSession.updateTargetFrameRate?.(72).catch(()=>{});buttons={};});
 scene.addEventListener('exit-vr',()=>{xrSession=null;keys.clear();buttons={};viewpoint('overlook');});
 scene.addEventListener('rain-ready',()=>notice(world.degraded?'Some canyon art could not load':'Overlook · drag to look'));
 window.RainVisit={viewpoint,get mode(){return mode;},get rideProgress(){return rideT;}};
}
scene.addEventListener('rain-built',setup);setup();
})();
