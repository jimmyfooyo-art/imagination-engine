/* Mycelial bridge v0.1: shared cross-region delivery, no server. */
(function(){
'use strict';
const KEY='imagination-engine.mycelium.bridge.v1';
const regions={
  breath:{name:'Breath of Flight',url:'../breath-flight/'},
  water:{name:'Cliffside Sanctuary',url:'../watersmith-test/living-sanctuary-v110.html'}
};
const other=r=>r==='breath'?'water':'breath';
const valid=r=>Object.prototype.hasOwnProperty.call(regions,r);
const fresh=()=>({v:1,pending:null,found:[]});
function read(){
  try{
    const raw=localStorage.getItem(KEY);
    if(!raw)return fresh();
    const s=JSON.parse(raw);
    if(s.v!==1||!Array.isArray(s.found))return fresh();
    s.found=s.found.filter(g=>g&&valid(g.from)&&valid(g.to)&&g.to!==g.from&&Number.isInteger(g.seed)).slice(-100);
    const g=s.pending;
    if(g&&(!valid(g.from)||!valid(g.to)||g.from===g.to||!Number.isInteger(g.seed)||!Number.isFinite(g.at)))s.pending=null;
    return s;
  }catch(e){return fresh();}
}
function store(s){
  try{localStorage.setItem(KEY,JSON.stringify(s));return true;}catch(e){return false;}
}
function send(s,from,now){
  if(!valid(from)||s.pending)return null;
  let seed=Math.floor(Math.random()*2147483647);
  while(s.found.some(g=>g.seed===seed))seed=(seed+1)%2147483647;
  const gift={from,to:other(from),seed,at:now};
  s.pending=gift;return gift;
}
function receive(s,region,now){
  if(!s.pending||s.pending.to!==region)return null;
  const g=s.pending;s.pending=null;s.found.push({...g,opened:now});s.found=s.found.slice(-100);return g;
}
function localCount(){
  try{return (JSON.parse(localStorage.getItem('imagination-engine.mycelium.v1')||'{}').found||[]).length;}catch(e){return 0;}
}
function rng(seed){let n=seed>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
AFRAME.registerComponent('mycelial-bridge',{
 schema:{region:{default:'breath',oneOf:['breath','water']}},
 init(){
   this.start=this.start.bind(this);
   if(this.el.hasLoaded)this.start();else this.el.addEventListener('loaded',this.start,{once:true});
 },
 start(){
   const T=AFRAME.THREE;
   this.rig=this.el.querySelector('#rig');
   if(!this.rig)return;
   this.region=this.data.region;this.dest=other(this.region);
   this.state=read();this.lastPoll=0;this.focus=null;this.started=0;this.latched=false;
   this.origin=new T.Vector3();this.dir=new T.Vector3();this.q=new T.Quaternion();this.center=new T.Vector3();this.offset=new T.Vector3();this.anchor=new T.Vector3(Infinity,Infinity,Infinity);
   this.root=document.createElement('a-entity');this.el.appendChild(this.root);
   this.root.object3D.visible=false;
   this.targets=[];
   const make=(x,action)=>{
     const e=document.createElement('a-entity');
     e.setAttribute('position',x+' 0 0');
     const plate=document.createElement('a-plane');
     plate.setAttribute('width',1.04);plate.setAttribute('height',.56);
     plate.setAttribute('material','shader: flat; color: #123c35; opacity: .96; transparent: true; side: double');
     e.appendChild(plate);
     const text=document.createElement('a-text');
     text.setAttribute('align','center');text.setAttribute('width',2.3);text.setAttribute('color','#d9fff0');text.setAttribute('position','0 .02 .012');e.appendChild(text);
     const progress=document.createElement('a-plane');
     progress.setAttribute('width',.92);progress.setAttribute('height',.025);
     progress.setAttribute('position','0 -.235 .02');
     progress.setAttribute('material','shader: flat; color: #ffe4a4');
     progress.object3D.scale.x=.001;e.appendChild(progress);
     this.root.appendChild(e);
     this.targets.push({e,plate,text,progress,action,label:''});
   };
   make(-.58,()=>this.action());make(.58,()=>this.travel());
   this.status=document.createElement('a-text');
   this.status.setAttribute('position','0 -.43 .01');this.status.setAttribute('align','center');this.status.setAttribute('width',3.5);this.status.setAttribute('color','#ffe4aa');this.root.appendChild(this.status);
   // Desktop controls are deliberately independent of each prototype's HUD.
   this.panel=document.createElement('aside');
   this.panel.setAttribute('aria-label','Mycelial network');
   this.panel.style.cssText='position:fixed;z-index:20;right:10px;top:12px;max-width:min(310px,calc(100vw - 20px));padding:10px 12px;border:1px solid #509d88;border-radius:12px;background:#102a28f2;color:#e2fff1;font:13px system-ui;box-shadow:0 3px 16px #0005';
   const title=document.createElement('strong');title.textContent='MYCELIAL GATEWAY';this.panel.appendChild(title);
   this.message=document.createElement('div');this.message.setAttribute('role','status');this.message.style.cssText='margin:6px 0;line-height:1.35';this.panel.appendChild(this.message);
   const button=(fn)=>{const b=document.createElement('button');b.type='button';b.style.cssText='margin:3px 5px 3px 0;padding:8px;border:1px solid #67ab98;border-radius:7px;background:#214b42;color:white;cursor:pointer';b.onclick=fn;this.panel.appendChild(b);return b;};
   this.giftButton=button(()=>this.action());this.travelButton=button(()=>this.travel());
   this.travelButton.textContent='Travel to '+regions[this.dest].name;
   const tip=document.createElement('div');tip.style.cssText='font-size:11px;color:#a8d3c4';tip.textContent='VR: look upward at the gateway plaques; hold gaze for 2.5 seconds.';this.panel.appendChild(tip);
   document.body.appendChild(this.panel);
   this.enter=()=>{this.panel.hidden=true;this.panel.style.display='none';this.clearFocus();};
   this.exit=()=>{this.panel.hidden=false;this.panel.style.display='';this.clearFocus();};
   this.el.addEventListener('enter-vr',this.enter);this.el.addEventListener('exit-vr',this.exit);
   this.storage=e=>{if(e.key===KEY){this.state=read();this.refresh();}};
   window.addEventListener('storage',this.storage);
   this.ready=true;this.refresh();
 },
 clearFocus(){
   this.focus=null;this.started=0;this.latched=false;
   if(this.targets)this.targets.forEach(t=>{t.progress.object3D.scale.x=.001;});
 },
 refresh(){
   const g=this.state.pending;
   const incoming=g&&g.to===this.region;
   const outgoing=g&&g.from===this.region;
   const action=incoming?'Reveal mystery':outgoing?'Gift sent':'Send mystery';
   const msg=incoming?'A mystery has arrived from '+regions[g.from].name+'.':outgoing?'A mystery awaits in '+regions[g.to].name+'.':'Send something unknown to the other region.';
   this.giftButton.textContent=action;this.giftButton.disabled=!!outgoing;
   const labels=[action+'\nHold gaze', 'Travel to\n'+regions[this.dest].name+'\nHold gaze'];
   this.targets.forEach((t,i)=>{
     if(t.label!==labels[i]){t.text.setAttribute('value',labels[i]);t.label=labels[i];}
     t.plate.setAttribute('material','color',i===0&&incoming?'#8c6330':'#123c35');
   });
   const status=this.notice&&Date.now()<this.noticeUntil?this.notice:msg;
   const count=this.state.found.length;
   this.message.textContent=status+' · Cross-region discoveries: '+count+' · Local flight discoveries: '+localCount();
   this.status.setAttribute('value',status);
 },
 notify(msg){this.notice=msg;this.noticeUntil=Date.now()+5500;this.refresh();},
 action(){
   if(this.el.components['sanctuary-descent']?.busy)return;
   this.state=read();
   if(this.state.pending&&this.state.pending.to===this.region){
     const gift=receive(this.state,this.region,Date.now());
     if(!store(this.state)){this.state=read();this.notify('Browser storage unavailable. Gift not opened.');return;}
     this.reveal(gift);this.notify('A gift has emerged. Enjoy the discovery.');return;
   }
   if(this.state.pending){this.notify('Your mystery is waiting in the other region.');return;}
   send(this.state,this.region,Date.now());
   if(!store(this.state)){this.state=read();this.notify('Browser storage unavailable. Gift not sent.');return;}
   this.notify('Sent through the roots. Travel to discover it.');
 },
 travel(){
   if(this.navigating||this.el.components['sanctuary-descent']?.busy)return;
   this.navigating=true;
   // A page change ends WebXR. Re-entry requires the user's next gesture.
   location.href=regions[this.dest].url;
 },
 reveal(g){
   const T=AFRAME.THREE,rand=rng(g.seed);
   this.disposeEffect();
   const group=new T.Group(),p=this.rig.object3D.position;
   const color=new T.Color().setHSL(rand(),.72,.65);
   const mat=new T.MeshBasicMaterial({color,transparent:true,opacity:.9});
   const pick=Math.floor(rand()*4);
   const geo=pick===0?new T.IcosahedronGeometry(.14,1):pick===1?new T.TorusGeometry(.14,.035,6,18):pick===2?new T.OctahedronGeometry(.16):new T.SphereGeometry(.12,12,8);
   const pieces=[];
   const camera=this.el.camera;
   if(camera){
     camera.getWorldDirection(this.dir);camera.getWorldPosition(this.origin);
     group.position.copy(this.origin).addScaledVector(this.dir,2.3);
   }else group.position.set(p.x,p.y+1.6,p.z-2.3);
   const n=7+Math.floor(rand()*8);
   for(let i=0;i<n;i++){
     const m=new T.Mesh(geo,mat);group.add(m);pieces.push({m,a:rand()*Math.PI*2,r:.25+rand()*.5,h:(rand()-.5)*.5});
   }
   this.el.object3D.add(group);this.effect={group,geo,mat,pieces,born:performance.now(),spin:rand()>.5?1:-1};
 },
 disposeEffect(){
   const e=this.effect;if(!e)return;
   this.el.object3D.remove(e.group);e.geo.dispose();e.mat.dispose();this.effect=null;
 },
 tick(t){
   if(!this.ready)return;
   if(this.el.components['sanctuary-descent']?.busy){this.root.object3D.visible=false;this.clearFocus();return;}
   if(t-this.lastPoll>600){this.lastPoll=t;this.state=read();this.refresh();}
   const vr=this.el.is('vr-mode')&&!!this.el.renderer?.xr?.isPresenting;
   const p=this.rig.object3D.position;
   // Flight gateway remains at the central platform; Watersmith follows its station teleports.
   const eligible=this.region==='water'||(Math.hypot(p.x,p.z)<2.2&&p.y<2.3);
   this.root.object3D.visible=!!(vr&&eligible);
   if(vr&&eligible){
     if(this.region==='breath')this.root.object3D.position.set(0,2.9,-2.3);
     else this.root.object3D.position.set(p.x,p.y+2.9,p.z-2.3);
     this.root.object3D.updateMatrixWorld(true);
     const camera=this.el.renderer.xr.getCamera()||this.el.camera;
     if(camera?.matrixWorld){
       this.origin.setFromMatrixPosition(camera.matrixWorld);
       this.q.setFromRotationMatrix(camera.matrixWorld);
       this.dir.set(0,0,-1).applyQuaternion(this.q).normalize();
       let target=null,best=0;
       for(const item of this.targets){
         item.e.object3D.getWorldPosition(this.center);
         this.offset.copy(this.center).sub(this.origin);
         const distance=this.offset.length(),dot=this.dir.dot(this.offset.normalize());
         if(distance<5&&dot>.993&&dot>best){target=item;best=dot;}
       }
       if(target!==this.focus){this.clearFocus();this.focus=target;this.started=t;}
       if(target&&!this.latched){
         const pct=Math.min(1,(t-this.started)/2500);target.progress.object3D.scale.x=Math.max(.001,pct);
         if(pct>=1){this.latched=true;target.action();}
       }
     }
   }else this.clearFocus();
   if(this.effect){
     const e=this.effect,age=(performance.now()-e.born)/1000;
     if(age>22)this.disposeEffect();
     else {
       e.mat.opacity=Math.min(.9,(22-age)/3);
       e.pieces.forEach((q,i)=>{
         const a=q.a+age*.48*e.spin;
         q.m.position.set(Math.cos(a)*q.r,q.h+.15*Math.sin(age+i),Math.sin(a)*q.r);
         q.m.rotation.set(age*.45+i,age*.35,age*.21);
       });
     }
   }
 },
 remove(){
   this.el.removeEventListener('loaded',this.start);
   if(!this.ready)return;
   this.el.removeEventListener('enter-vr',this.enter);this.el.removeEventListener('exit-vr',this.exit);
   window.removeEventListener('storage',this.storage);this.panel.remove();this.root.remove();this.disposeEffect();
 }
});
/* TEST_HOOK */
})();