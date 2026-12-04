/* The Descent v0.12 — same-scene slide and underground chamber. */
(()=>{
'use strict';
const T=AFRAME.THREE,V=(x,y,z)=>new T.Vector3(x,y,z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const HOLLOW=[-5.6,0,9.5],ROOT=[-35,-11.5,35.4],DURATION=14;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const inHollow=(x,z)=>x>=-6.85&&x<=-4.2&&z>=8.2&&z<=11.6;
const inRoot=(x,z)=>x>=-39.7&&x<=-30.3&&z>=24.6&&z<=35.8;
const coords=[[-35,-4,57],[-35,-4.7,53],[-34.5,-6.4,48],[-35.45,-8.4,43],[-35.2,-10.5,38.8],ROOT];
AFRAME.registerComponent('sanctuary-descent',{
 init(){
  this.busy=false;this.phase='idle';this.time=0;this.padB=false;
  this.start=this.start.bind(this);
  if(this.el.hasLoaded)this.start();else this.el.addEventListener('loaded',this.start,{once:true});
 },
 start(){
  this.rig=this.el.querySelector('#rig');this.camera=this.rig?.querySelector('[camera]');
  if(!this.rig||!this.camera)return;
  const make=(tag,attrs,parent=this.el)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.appendChild(e);return e;};
  this.root=new T.Group();this.el.object3D.add(this.root);
  const stoneTex=new T.TextureLoader().load('../v0.1/assets/mossy_rock.jpg');stoneTex.colorSpace=T.SRGBColorSpace;stoneTex.wrapS=stoneTex.wrapT=T.RepeatWrapping;stoneTex.repeat.set(4,4);
  const stone=new T.MeshStandardMaterial({map:stoneTex,color:0x68796c,roughness:1,side:T.DoubleSide});
  const tunnelMat=new T.MeshStandardMaterial({map:stoneTex,color:0x52665c,roughness:1,side:T.BackSide,emissive:0x16392f,emissiveIntensity:.3});
  const jade=new T.MeshStandardMaterial({color:0x28554e,roughness:.42,metalness:.24,side:T.DoubleSide});
  const amber=new T.MeshBasicMaterial({color:0xffd393});
  const teal=new T.MeshBasicMaterial({color:0x64d9b6});
  const mesh=(g,m,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);this.root.add(o);return o;};
  const box=(w,h,d,m,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z);
  // Visible chute mouth in the existing Quiet Hollow, away from the walking path.
  box(1.8,.16,1.05,jade,-5.6,.16,8.48);
  const mouth=mesh(new T.TorusGeometry(.74,.14,8,32),stone,-5.6,.92,8.17);
  mesh(new T.TorusGeometry(.68,.024,6,36),teal,-5.6,.92,8.32);
  const opening=mesh(new T.CircleGeometry(.62,36),new T.MeshBasicMaterial({color:0x031c18,side:T.DoubleSide}),-5.6,.92,8.32);
  opening.position.z+=.002;
  const button=(x,y,z,value,station,fn)=>{
   const e=make('a-box',{position:x+' '+y+' '+z,width:1.55,height:.28,depth:.08,material:'color:#224b42;emissive:#163d33;emissiveIntensity:.35',class:'playable hand-select','data-gaze-court':station});
   make('a-text',{value,align:'center',width:2.5,color:'#e3fff0',position:'0 0 .053'},e);
   e.addEventListener('click',fn);return e;
  };
  this.entry=button(-5.6,2.05,8.23,'BEGIN THE DESCENT','grotto',()=>this.begin(false));
  this.alt=button(-5.6,1.72,8.23,'SKIP MOTION / ENTER','grotto',()=>this.begin(true));
  // A distant, isolated underground stage avoids intersections with existing scanned rock meshes.
  this.path=new T.CatmullRomCurve3(coords.map(p=>V(...p)),false,'centripetal');
  const center=new T.CatmullRomCurve3(coords.map(p=>V(p[0],p[1]+1.35,p[2])),false,'centripetal');
  mesh(new T.TubeGeometry(center,90,2.25,20,false),tunnelMat);
  const verts=[],uv=[],idx=[];
  for(let i=0;i<=90;i++){
   const p=this.path.getPointAt(i/90);
   verts.push(p.x-.88,p.y-.08,p.z,p.x+.88,p.y-.08,p.z);uv.push(0,i/9,1,i/9);
   if(i<90){const j=i*2;idx.push(j,j+1,j+2,j+1,j+3,j+2);}
  }
  const slide=new T.BufferGeometry();slide.setAttribute('position',new T.Float32BufferAttribute(verts,3));slide.setAttribute('uv',new T.Float32BufferAttribute(uv,2));slide.setIndex(idx);slide.computeVertexNormals();mesh(slide,jade);
  const lines=[],add=(a,b)=>lines.push(a.x,a.y,a.z,b.x,b.y,b.z);
  const thread=(curve,angle,rad,branches)=>{
   let prev;
   for(let j=0;j<=80;j++){
    const t=j/80,c=curve.getPointAt(t),a=angle+.23*Math.sin(t*12+angle);
    const p=V(c.x+Math.cos(a)*rad,c.y+Math.sin(a)*rad,c.z);
    if(prev)add(prev,p);prev=p;
    if(branches&&j%7===2){
     const q=V(p.x+Math.cos(a+.6)*.37,p.y+Math.sin(a+.6)*.37,p.z-.55);
     add(p,q);add(q,V(q.x+Math.cos(a-.3)*.18,q.y+Math.sin(a-.3)*.18,q.z-.38));
    }
   }
  };
  for(let i=0;i<8;i++)thread(center,i*Math.PI/4,2.03,true);
  // Root Chamber: bounded floor, enclosing rock walls and a luminous reflecting pool.
  box(10.2,.44,12,stone,-35,-11.72,30.5);
  box(.35,5.2,12,stone,-40.1,-8.9,30.5);box(.35,5.2,12,stone,-29.9,-8.9,30.5);
  box(10.4,5.2,.35,stone,-35,-8.9,24.5);
  box(2.8,5.2,.35,stone,-38.7,-8.9,36.5);box(2.8,5.2,.35,stone,-31.3,-8.9,36.5);
  box(10.4,.35,12.3,stone,-35,-6.27,30.5);
  mesh(new T.CylinderGeometry(1.62,1.77,.2,40),stone,-35,-11.38,29.65);
  const water=new T.MeshStandardMaterial({color:0x1c7773,metalness:.55,roughness:.22,emissive:0x124d46,emissiveIntensity:.5});
  mesh(new T.CylinderGeometry(1.48,1.48,.028,48),water,-35,-11.265,29.65);
  this.rootWater=water;this.waterEnergy=0;this.onWater=()=>{this.waterEnergy=Math.min(1,this.waterEnergy+.16);};this.el.addEventListener('root-watered',this.onWater);
  const ring=mesh(new T.TorusGeometry(1.54,.022,6,64),teal,-35,-11.24,29.65);ring.rotation.x=-Math.PI/2;
  for(const x of [-38.8,-31.2])for(const z of [26.2,30.3,34.3]){
   const column=mesh(new T.CylinderGeometry(.22,.48,4.65,8),stone,x,-9.15,z);
   const pts=[];for(let j=0;j<=12;j++){const a=j*.9;pts.push(V(x+Math.cos(a)*.45,-11.35+j*.37,z+Math.sin(a)*.45));}
   for(let j=1;j<pts.length;j++)add(pts[j-1],pts[j]);
   mesh(new T.SphereGeometry(.09,8,6),amber,x,-9.1,z);
  }
  for(let i=0;i<30;i++){
   const a=i*Math.PI*2/30,x=-35+Math.cos(a)*1.68,z=29.65+Math.sin(a)*1.68;
   const q=V(-35+Math.cos(a)*3.9,-11.46,29.65+Math.sin(a)*3.9);
   add(V(x,-11.46,z),q);add(q,V(q.x+Math.cos(a+.7)*.5,-11.46,q.z+Math.sin(a+.7)*.5));
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(lines,3));
  this.root.add(new T.LineSegments(geo,new T.LineBasicMaterial({color:0x75e6bd,transparent:true,opacity:.72})));
  this.pulses=[];
  for(let i=0;i<7;i++){const o=mesh(new T.SphereGeometry(.085,8,6),i%2?amber:teal);this.pulses.push(o);}
  const lamp=new T.PointLight(0x59ddb3,14,12,2);lamp.position.set(-35,-8.7,29.65);this.root.add(lamp);
  make('a-text',{position:'-35 -8.1 24.8',value:'THE ROOT CHAMBER',width:7,align:'center',color:'#d1f6dd'});
  make('a-text',{position:'-35 -8.6 24.8',value:'Everything begins beneath the surface.',width:4.6,align:'center',color:'#c8d5ba'});
  const portal=mesh(new T.TorusGeometry(.85,.055,8,40),teal,-38.45,-9.95,31);
  this.back=button(-38.45,-9.95,31.08,'RETURN TO SANCTUARY','root',()=>this.returnHome());
  this.veil=new T.Mesh(new T.SphereGeometry(.28,16,12),new T.MeshBasicMaterial({color:0x061513,side:T.BackSide,transparent:true,opacity:0,depthTest:false,depthWrite:false}));
  this.veil.renderOrder=9999;this.veil.visible=false;this.camera.object3D.add(this.veil);
  this.notice=make('a-text',{position:'0 -.35 -1.4',value:'',width:2.7,align:'center',color:'#efffec'},this.camera);this.notice.object3D.visible=false;
  this.hud=document.getElementById('descent-status');
  this.key=e=>{if(this.busy&&(e.code==='Escape'||e.code==='KeyX')){e.preventDefault();this.skip();}};
  window.addEventListener('keydown',this.key);
  this.exit=()=>{if(this.busy)this.finish(this.phase==='returning'?HOLLOW:ROOT,this.phase==='returning'?'grotto':'root');};
  this.el.addEventListener('exit-vr',this.exit);
  const bind=(id,fn)=>document.getElementById(id)?.addEventListener('click',fn);
  bind('descent-ride',()=>this.begin(false));bind('descent-still',()=>this.begin(true));bind('descent-skip',()=>this.skip());bind('descent-return',()=>this.returnHome());
  this.ready=true;this.report('Find the hidden stone door in the arrival hall, then enter the Quiet Hollow.');
 },
 report(s){if(this.hud)this.hud.textContent=s;this.notice?.setAttribute('value',s);},
 setFade(v){this.veil.visible=v>0;this.veil.material.opacity=clamp(v,0,1);},
 place(p){this.rig.object3D.position.set(...p);this.rig.object3D.updateMatrixWorld(true);},
 begin(still){
  if(!this.ready||this.busy)return;
  const p=this.rig.object3D.position,door=this.el.querySelector('[grand-sanctuary]')?.components['grand-sanctuary'];
  if(!inHollow(p.x,p.z)||!door?.traversable()||this.rig.components['sanctuary-flight']?.state!=='walk'){this.report('Open the hidden door and enter the Quiet Hollow first.');return;}
  const reduced=!!document.getElementById('quiet')?.checked;
  this.busy=true;this.phase='entering';this.time=0;this.still=still||reduced;
  window.SanctuaryEnterCourt?.('descent');
  this.notice.object3D.visible=true;this.report('The roots are opening... X / Quest B to skip');
 },
 skip(){if(!this.busy||this.phase==='returning')return;this.phase='skipping';this.time=0;},
 returnHome(){
  if(!this.ready||this.busy)return;
  const p=this.rig.object3D.position;if(!inRoot(p.x,p.z)){this.report('The return portal is inside the Root Chamber.');return;}
  this.busy=true;this.phase='returning';this.time=0;this.notice.object3D.visible=false;window.SanctuaryEnterCourt?.('descent');
 },
 finish(p,court){
  this.place(p);window.SanctuaryEnterCourt?.(court);this.busy=false;this.phase='idle';this.setFade(0);this.notice.object3D.visible=false;
  this.report(court==='root'?'Root Chamber: explore with normal walking controls. Return via the glowing portal.':'Back in the Quiet Hollow.');
 },
 tick(t,delta){
  if(!this.ready)return;
  const dt=clamp((delta||0)/1000,0,.05),p=this.rig.object3D.position;
  this.waterEnergy=Math.max(0,this.waterEnergy-dt*.12);this.rootWater.emissiveIntensity=.5+this.waterEnergy*1.8;
  const source=Array.from(this.el.renderer?.xr?.getSession?.()?.inputSources||[]).find(s=>s.handedness==='right'&&s.gamepad);
  const b=!!source?.gamepad?.buttons?.[5]?.pressed;
  if(b&&!this.padB&&this.busy)this.skip();this.padB=b;
  for(let i=0;i<this.pulses.length;i++){
   const q=this.path.getPointAt((t*.000065+i/this.pulses.length)%1),o=this.pulses[i];o.position.set(q.x+1.25,q.y+1.7,q.z);
  }
  if(!this.busy)return;
  this.time+=dt;
  if(this.phase==='entering'){
   this.setFade(this.time/.55);
   if(this.time>=.55){
    this.rig.object3D.rotation.y=0;this.time=0;
    if(this.still){this.place(ROOT);this.phase='arriving';this.notice.object3D.visible=false;}
    else{this.place(coords[0]);this.phase='opening';}
   }
  }else if(this.phase==='opening'){
   this.setFade(1-this.time/.65);
   if(this.time>=.65){this.phase='riding';this.time=0;this.setFade(0);this.report('Follow the roots... X / Quest B to skip');}
  }else if(this.phase==='riding'){
   // Arc-length parameterization and easing; no scripted head or camera rotation.
   const q=this.path.getPointAt(smooth(this.time/DURATION));this.place([q.x,q.y,q.z]);
   if(this.time>=DURATION){this.phase='arriving';this.time=0;this.notice.object3D.visible=false;}
  }else if(this.phase==='skipping'){
   this.setFade(this.time/.35);
   if(this.time>=.35){this.place(ROOT);this.phase='arriving';this.time=0;this.notice.object3D.visible=false;}
  }else if(this.phase==='arriving'){
   this.setFade(Math.max(0,this.veil.material.opacity-dt*2));
   if(this.time>=.65)this.finish(ROOT,'root');
  }else if(this.phase==='returning'){
   if(this.time<.45)this.setFade(this.time/.45);
   else if(this.time<.9){this.setFade(1);this.place(HOLLOW);this.rig.object3D.rotation.y=0;}
   else this.setFade(1-(this.time-.9)/.55);
   if(this.time>=1.45)this.finish(HOLLOW,'grotto');
  }
 },
 remove(){
  this.el.removeEventListener('loaded',this.start);if(!this.ready)return;
  this.el.removeEventListener('root-watered',this.onWater);window.removeEventListener('keydown',this.key);this.el.removeEventListener('exit-vr',this.exit);
  this.entry.remove();this.alt.remove();this.back.remove();this.notice.remove();this.veil.removeFromParent();this.veil.geometry.dispose();this.veil.material.dispose();
  const resources=new Set();this.root.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map);}});resources.forEach(r=>r.dispose());this.root.removeFromParent();
 }
});
/* TEST_HOOK */
})();