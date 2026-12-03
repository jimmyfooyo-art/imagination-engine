/* v0.10.1 landscape integration: reusable shared scan geometry, optional second scan. */
(()=>{
'use strict';
const T=AFRAME.THREE,API='https://api.polyhaven.com/files/';
// Each placement stays outside the original walkable volume, or below the floor.
// The panorama remains visible from all of the original ocean-facing courts.
const PLACEMENTS=[
 {name:'west mountain flank',box:[-12.0,-7.35,-8,4.4,-4.5,12.6],yaw:-Math.PI/2},
 {name:'rear mountain crown',box:[-8.7,8.7,3.85,11.2,12.65,19.8],yaw:Math.PI},
 {name:'seaward cliff base',box:[-7.6,7.6,-11,-.46,-6.8,-4.46],yaw:Math.PI},
 {name:'lookout support',box:[4.2,8.25,-9,-.42,5.75,8.7],yaw:Math.PI/2}
];
const VARIANTS=[
 {name:'north coastal spur',box:[-11.0,-7.1,-9,-.48,-9,-3.8],yaw:-Math.PI/3},
 {name:'distant shoulder',box:[-13.5,-8.5,-5,3.4,11.9,20],yaw:Math.PI/3}
];
globalThis.LandscapePlacements={PLACEMENTS,VARIANTS};
function assetEntry(json){const f=json?.gltf?.['1k']?.gltf;if(!f?.url)throw Error('1K glTF missing from asset listing');return f;}
function resolveJSON(json,resolve){for(const item of [...(json.buffers||[]),...(json.images||[])])if(item.uri&&!item.uri.startsWith('data:'))item.uri=resolve(item.uri);return json;}
globalThis.RockScanHelpers={assetEntry,resolveJSON};
AFRAME.registerComponent('rock-scan-test',{
 init(){
  this.model=document.createElement('a-entity');this.el.appendChild(this.model);this.model.object3D.visible=false;this.urls=[];this.loaded=false;this.yaw=0;this.cliffs=new T.Group();this.el.object3D.add(this.cliffs);this.core=new T.Group();this.el.object3D.add(this.core);this.buildCore();this.extra=new T.Group();this.el.object3D.add(this.extra);this.extraUrls=[];this.extraToken=0;this.extraEnabled=false;this.primaryTriangles=0;this.extraTriangles=0;
  this.status=msg=>{const e=document.getElementById('scan-status');if(e)e.textContent=msg;};
  this.model.addEventListener('model-loaded',ev=>{
   this.loaded=true;this.fit(ev.detail.model);this.buildShell(ev.detail.model);this.showWall(false);
   let tris=0;ev.detail.model.traverse(o=>{if(o.isMesh)tris+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;});
   this.primaryTriangles=Math.round(tris)*(1+PLACEMENTS.length);this.summary();
  });
  this.model.addEventListener('model-error',()=>{this.loaded=false;this.cliffs.clear();this.primaryTriangles=0;this.model.object3D.visible=false;this.showWall(true);this.status('Could not load model. Select the local extracted glTF files.');});
  this.onReady=()=>{const input=document.getElementById('scan-files');if(input)input.onchange=()=>this.fromFiles(Array.from(input.files));const folder=document.getElementById('scan-folder');if(folder)folder.onchange=()=>this.fromFiles(Array.from(folder.files));const retry=document.getElementById('scan-retry');if(retry)retry.onclick=()=>this.remote();const rotate=document.getElementById('scan-rotate');if(rotate)rotate.onclick=()=>{this.yaw+=Math.PI/2;if(this.loaded)this.fit(this.model.getObject3D('mesh'));};const extra=document.getElementById('scan-extra');if(extra)extra.onclick=()=>this.toggleExtra();this.remote();};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',this.onReady,{once:true});else this.onReady();
 },
 showWall(visible){document.querySelector('[grand-sanctuary]')?.components['grand-sanctuary']?.root?.traverse(o=>{if(o.userData.scanReplacement)o.visible=visible;});},
 fit(mesh){
  if(!mesh)return;
  const o=this.model.object3D;o.position.set(0,0,0);o.rotation.set(0,this.yaw,0);o.scale.setScalar(1);o.updateMatrixWorld(true);
  let b=new T.Box3().setFromObject(mesh),size=b.getSize(new T.Vector3());
  if(size.x<=0||size.y<=0||size.z<=0)return;
  o.scale.setScalar(Math.max(8.55/size.x,4.0/size.y));o.updateMatrixWorld(true);
  b=new T.Box3().setFromObject(mesh);o.position.set(-(b.min.x+b.max.x)/2,-b.min.y-.10,12.28-b.min.z);o.updateMatrixWorld(true);o.visible=true;
 },
 reset(){this.cliffs.clear();this.primaryTriangles=0;this.loaded=false;this.showWall(true);this.model.object3D.visible=false;this.model.removeAttribute('gltf-model');for(const u of this.urls)URL.revokeObjectURL(u);this.urls=[];},
 setJSON(json){const u=URL.createObjectURL(new Blob([JSON.stringify(json)],{type:'model/gltf+json'}));this.urls.push(u);this.model.setAttribute('gltf-model','url('+u+')');},
 async remote(){
  const token=this.token=(this.token||0)+1;this.reset();this.status('Requesting official 1K Rock Face 01...');
  try{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);let entry,json;
   try{const r=await fetch(API+'rock_face_01',{signal:controller.signal});if(!r.ok)throw Error('Asset listing HTTP '+r.status);entry=assetEntry(await r.json());const f=await fetch(entry.url,{signal:controller.signal});if(!f.ok)throw Error('Model HTTP '+f.status);json=await f.json();}finally{clearTimeout(timer);}
   if(token!==this.token)return;
   this.setJSON(resolveJSON(json,uri=>entry.include?.[uri]?.url||new URL(uri,entry.url).href));this.status('Loading scan geometry and textures...');
  }catch(e){if(token===this.token)this.status('Online scan unavailable. Download 1K glTF and select extracted model files. ('+e.message+')');}
 },
 async fromFiles(files){
  const token=this.token=(this.token||0)+1;this.reset();
  try{
   const model=files.find(f=>/\.gltf$/i.test(f.name))||files.find(f=>/\.glb$/i.test(f.name));if(!model)throw Error('Select the extracted .gltf or .glb along with dependencies.');
   if(/\.glb$/i.test(model.name)){const u=URL.createObjectURL(model);this.urls.push(u);this.model.setAttribute('gltf-model','url('+u+')');return;}
   const json=JSON.parse(await model.text());if(token!==this.token)return;
   const map=new Map(files.map(f=>[f.name,f]));
   this.setJSON(resolveJSON(json,uri=>{const name=decodeURIComponent(uri.split('/').pop());const f=map.get(name);if(!f)throw Error('Missing '+name);const u=URL.createObjectURL(f);this.urls.push(u);return u;}));this.status('Loading local scan...');
  }catch(e){this.status(e.message);}
 },
 buildCore(){
  const t=new T.TextureLoader().load('../v0.1/assets/mossy_rock.jpg');t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(3,3);
  const m=new T.MeshStandardMaterial({map:t,color:0x777d70,roughness:1});
  // Low-poly irregular solid backing under and behind structures; no new walkable obstacles.
  const mass=(x,y,z,w,h,d,seed)=>{
   const g=new T.IcosahedronGeometry(1,2),p=g.attributes.position;
   for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i),f=1+.09*Math.sin(a*7+b*5+c*11+seed);p.setXYZ(i,a*f,b*f,c*f);}
   g.computeVertexNormals();const mesh=new T.Mesh(g,m);mesh.scale.set(w/2,h/2,d/2);mesh.position.set(x,y,z);this.core.add(mesh);
  };
  mass(0,-6.2,1.9,16.1,10.2,18.6,1);
  mass(1.2,-5.6,8.8,15.5,9.5,9.4,2);
  mass(-9.65,-2.3,6.3,3.6,10,16.2,3);
  mass(0,2.5,16.8,15,11.6,7.2,4);
  mass(6.1,-4.8,7.17,3.7,7.5,2.9,5);
 },
 summary(){
  const e=document.getElementById('scan-status');if(e)e.textContent=(this.loaded?'Rock Face 01: five placements, shared geometry. ':'Primary scan not loaded. ')+(this.extraTriangles?'Rock Face 02: two optional placements. ':'')+'Approx. '+(this.primaryTriangles+this.extraTriangles).toLocaleString()+' scan triangles in scene (before culling).';
 },
 // Clone scene nodes, not geometry or textures. Fit a bounding box conservatively.
 // All fitted bounding volumes are external to the walkable world.
 place(source,p,parent){
  const wrapper=new T.Group(),model=source.clone(true);wrapper.add(model);parent.add(wrapper);
  wrapper.rotation.y=p.yaw;wrapper.updateMatrixWorld(true);
  let b=new T.Box3().setFromObject(wrapper),d=b.getSize(new T.Vector3());
  const [x0,x1,y0,y1,z0,z1]=p.box;
  if(Math.min(d.x,d.y,d.z)<1e-5){parent.remove(wrapper);return;}
  // Keep proportions in the face plane; constrain depth where necessary.
  const k=Math.min((x1-x0)/d.x,(y1-y0)/d.y,(z1-z0)/d.z);
  if(!Number.isFinite(k)||k<=0){parent.remove(wrapper);return;}
  wrapper.scale.setScalar(k);wrapper.updateMatrixWorld(true);
  b=new T.Box3().setFromObject(wrapper);
  wrapper.position.set((x0+x1-b.min.x-b.max.x)/2,y1-b.max.y,(z0+z1-b.min.z-b.max.z)/2);wrapper.updateMatrixWorld(true);
 },
 buildShell(source){
  this.cliffs.clear();for(const p of PLACEMENTS)this.place(source,p,this.cliffs);
 },
 async toggleExtra(){
  const button=document.getElementById('scan-extra');
  if(this.extraEnabled){this.extraEnabled=false;this.extraToken++;this.extra.clear();this.extraTriangles=0;if(this.extraEntity){this.extraEntity.remove();this.extraEntity=null;}for(const u of this.extraUrls)URL.revokeObjectURL(u);this.extraUrls=[];if(button)button.textContent='Load optional Rock Face 02';this.summary();return;}
  this.extraEnabled=true;const token=++this.extraToken;if(button)button.textContent='Cancel / hide Rock Face 02';this.status('Loading optional second scan...');
  try{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);let entry,json;
   try{const r=await fetch(API+'rock_face_02',{signal:controller.signal});if(!r.ok)throw Error('Listing HTTP '+r.status);entry=assetEntry(await r.json());const f=await fetch(entry.url,{signal:controller.signal});if(!f.ok)throw Error('Model HTTP '+f.status);json=await f.json();}finally{clearTimeout(timer);}
   if(token!==this.extraToken)return;
   const url=URL.createObjectURL(new Blob([JSON.stringify(resolveJSON(json,uri=>entry.include?.[uri]?.url||new URL(uri,entry.url).href))],{type:'model/gltf+json'}));this.extraUrls.push(url);
   const e=document.createElement('a-entity');this.extraEntity=e;this.el.appendChild(e);e.object3D.visible=false;
   e.addEventListener('model-loaded',ev=>{if(token!==this.extraToken)return;const mesh=ev.detail.model;let n=0;mesh.traverse(o=>{if(o.isMesh)n+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;});for(const p of VARIANTS)this.place(mesh,p,this.extra);this.extraTriangles=Math.round(n)*VARIANTS.length;this.summary();},{once:true});
   e.addEventListener('model-error',()=>{if(token===this.extraToken){this.toggleExtra();this.status('Optional scan unavailable; primary landscape remains active.');}},{once:true});e.setAttribute('gltf-model','url('+url+')');
  }catch(err){if(token===this.extraToken){this.toggleExtra();this.status('Optional scan unavailable: '+err.message);}}
 },
 remove(){this.reset();if(this.extraEnabled)this.toggleExtra();this.model.remove();this.el.object3D.remove(this.cliffs);this.el.object3D.remove(this.extra);this.el.object3D.remove(this.core);this.core.traverse(o=>{if(o.isMesh)o.geometry.dispose();});}

});
})();