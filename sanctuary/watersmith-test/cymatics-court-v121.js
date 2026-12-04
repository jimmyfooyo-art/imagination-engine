/* Resonance Forge integrated into Living Sanctuary; adapted from existing v0.1 model. */
(()=>{

'use strict';
const THREE=AFRAME.THREE;
const active=()=>window.WatersmithWorld?.station()==='cymatics'&&document.getElementById('rig')?.components['sanctuary-flight']?.state==='walk'&&!document.hidden;
let wasActive=false;
const modes=[[1,2,125],[1,3,250],[1,4,425],[3,4,625]],s={f:125,amp:.65,vol:.35,mute:true,freeze:false};
let ac,osc,gain,forge;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mode=()=>modes.reduce((a,b)=>Math.abs(a[2]-s.f)<=Math.abs(b[2]-s.f)?a:b);
const response=()=>1/(1+((s.f-mode()[2])/12)**2);
const field=(x,z,m)=>Math.cos(m[0]*Math.PI*x)*Math.cos(m[1]*Math.PI*z)-Math.cos(m[1]*Math.PI*x)*Math.cos(m[0]*Math.PI*z);
function audio(){
 if(!active())s.mute=true;
 if(!ac&&!s.mute){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ac=new C();osc=ac.createOscillator();gain=ac.createGain();gain.gain.value=0;osc.type='sine';osc.connect(gain);gain.connect(ac.destination);osc.start();}
 if(!ac)return;if(!s.mute)ac.resume().catch(()=>{});
 osc.frequency.setTargetAtTime(s.f,ac.currentTime,.06);gain.gain.setTargetAtTime(s.mute?0:.065*s.vol,ac.currentTime,.08);
}
function label(id,value){const el=document.getElementById('cym-'+id);if(el)el.setAttribute('text','value',value);}
function refresh(){label('hz',s.f+' Hz');label('mode','Mode '+mode()[0]+','+mode()[1]+' | response '+Math.round(response()*100)+'%');label('status',s.freeze?'Pattern frozen':s.amp===0?'Drive off: sand stopped':response()>.85?'Near modeled resonance':'Off resonance: sand disperses');label('drive','Drive '+Math.round(s.amp*100)+'% | Volume '+Math.round(s.vol*100)+'%');label('label-mute',s.mute?'SOUND OFF':'SOUND ON');label('label-freeze',s.freeze?'RELEASE':'FREEZE');modes.forEach((m,i)=>{const el=document.getElementById('cym-p'+i);if(el)el.setAttribute('material','color',s.f===m[2]?'#387e70':'#263e3c');});const out=document.getElementById('cym-desktop-status');if(out)out.textContent=s.f+' Hz | Mode '+mode()[0]+','+mode()[1]+' | response '+Math.round(response()*100)+'% | Drive '+Math.round(s.amp*100)+'% | Volume '+Math.round(s.vol*100)+'% | '+(s.mute?'Muted':'Sound on');const drive=document.getElementById('cym-drive-meter');if(drive){drive.object3D.scale.x=Math.max(.001,s.amp);drive.setAttribute('material','color',s.amp===0?'#33433e':'#73dfb7');}audio();}
function action(a){if(!active())return;if(/^p[0-3]$/.test(a)){s.f=modes[+a.slice(1)][2];s.freeze=false;}
else if(a==='up'||a==='down'){s.f=clamp(s.f+(a==='up'?5:-5),100,700);s.freeze=false;}
else if(a==='ampup'||a==='ampdown'){s.amp=clamp(s.amp+(a==='ampup'?.15:-.15),0,1);s.freeze=false;}
else if(a==='volup'||a==='voldown'){s.vol=clamp(s.vol+(a==='volup'?.15:-.15),0,1);}
else if(a==='mute')s.mute=!s.mute;else if(a==='freeze')s.freeze=!s.freeze;
else if(a==='reset'){s.freeze=false;if(forge)forge.scatter();}refresh();}
AFRAME.registerComponent('cymatics-button',{schema:{action:{type:'string'}},init(){this.el.addEventListener('click',()=>action(this.data.action));}});
AFRAME.registerComponent('cymatics-sand',{
 init(){forge=this;this.N=5200;this.pos=new Float32Array(this.N*3);this.tx=new Float32Array(this.N);this.tz=new Float32Array(this.N);this.key='';this.geom=new THREE.BufferGeometry();this.geom.setAttribute('position',new THREE.BufferAttribute(this.pos,3).setUsage(THREE.DynamicDrawUsage));this.geom.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1.2);
 const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d');const g=ctx.createRadialGradient(16,16,1,16,16,15);g.addColorStop(0,'white');g.addColorStop(.65,'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,32,32);
 this.tex=new THREE.CanvasTexture(c);this.mat=new THREE.PointsMaterial({color:0xe8d7b0,size:.009,map:this.tex,transparent:true,alphaTest:.15,depthWrite:false});this.el.setObject3D('sand',new THREE.Points(this.geom,this.mat));this.scatter();},
 scatter(){for(let i=0;i<this.N;i++){this.pos[3*i]=(Math.random()-.5)*1.32;this.pos[3*i+1]=.014;this.pos[3*i+2]=(Math.random()-.5)*1.32;}this.key='';this.geom.attributes.position.needsUpdate=true;},
 targets(){const m=mode(),r=response(),pool=[];for(let j=0;j<22000;j++){const x=Math.random(),z=Math.random();if(Math.abs(field(x,z,m))<.035)pool.push([x,z]);}for(let i=0;i<this.N;i++){const p=(pool.length&&Math.random()<r)?pool[Math.floor(Math.random()*pool.length)]:[Math.random(),Math.random()];this.tx[i]=(p[0]-.5)*1.32;this.tz[i]=(p[1]-.5)*1.32;}},
 tick(t,dt){const on=active();if(on!==wasActive){wasActive=on;if(!on)s.mute=true;refresh();}if(!on||s.freeze)return;if(s.amp===0){if(!this.stopped){for(let i=0;i<this.N;i++)this.pos[i*3+1]=.014;this.geom.attributes.position.needsUpdate=true;this.stopped=true;}return;}this.stopped=false;const key=s.f;if(key!==this.key){this.key=key;this.targets();}const rate=1-Math.exp(-Math.min(dt||16,45)*.001*(.35+3.3*s.amp*s.amp)),jitter=.009*s.amp*(1-response()*.7);for(let i=0;i<this.N;i++){const k=i*3;this.pos[k]=clamp(this.pos[k]+(this.tx[i]-this.pos[k])*rate+(Math.random()-.5)*jitter,-.66,.66);this.pos[k+2]=clamp(this.pos[k+2]+(this.tz[i]-this.pos[k+2])*rate+(Math.random()-.5)*jitter,-.66,.66);this.pos[k+1]=.014+Math.random()*.025*s.amp*s.amp;}this.geom.attributes.position.needsUpdate=true;},
 remove(){this.el.removeObject3D('sand');this.geom.dispose();this.tex.dispose();this.mat.dispose();}
});

document.addEventListener('DOMContentLoaded',()=>{
 const scene=document.querySelector('a-scene');
 const setup=()=>refresh();
 if(scene.hasLoaded)setup();else scene.addEventListener('loaded',setup,{once:true});
 document.querySelectorAll('[data-cym-action]').forEach(b=>b.addEventListener('click',()=>action(b.dataset.cymAction)));
 const silence=()=>{s.mute=true;refresh();};
 scene.addEventListener('exit-vr',silence);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();});
 window.addEventListener('pagehide',silence);
});

/* TEST_HOOK */
})();