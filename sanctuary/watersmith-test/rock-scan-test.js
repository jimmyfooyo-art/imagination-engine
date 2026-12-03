/* Official Poly Haven Rock Face 01 loader and local file fallback. */
(()=>{
'use strict';
const T=AFRAME.THREE,API='https://api.polyhaven.com/files/rock_face_01';
function assetEntry(json){const f=json?.gltf?.['1k']?.gltf;if(!f?.url)throw Error('1K glTF missing from asset listing');return f;}
function resolveJSON(json,resolve){for(const item of [...(json.buffers||[]),...(json.images||[])])if(item.uri&&!item.uri.startsWith('data:'))item.uri=resolve(item.uri);return json;}
globalThis.RockScanHelpers={assetEntry,resolveJSON};
AFRAME.registerComponent('rock-scan-test',{
 init(){
  this.model=document.createElement('a-entity');this.el.appendChild(this.model);this.model.object3D.visible=false;this.urls=[];this.loaded=false;this.yaw=0;
  this.status=msg=>{const e=document.getElementById('scan-status');if(e)e.textContent=msg;};
  this.model.addEventListener('model-loaded',ev=>{
   this.loaded=true;this.fit(ev.detail.model);this.showWall(false);
   let tris=0;ev.detail.model.traverse(o=>{if(o.isMesh)tris+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;});
   this.status('Rock Face 01 loaded: '+Math.round(tris).toLocaleString()+' triangles. Turn around from arrival to inspect.');
  });
  this.model.addEventListener('model-error',()=>{this.loaded=false;this.model.object3D.visible=false;this.showWall(true);this.status('Could not load model. Select the local extracted glTF files.');});
  this.onReady=()=>{const input=document.getElementById('scan-files');if(input)input.onchange=()=>this.fromFiles(Array.from(input.files));const folder=document.getElementById('scan-folder');if(folder)folder.onchange=()=>this.fromFiles(Array.from(folder.files));const retry=document.getElementById('scan-retry');if(retry)retry.onclick=()=>this.remote();const rotate=document.getElementById('scan-rotate');if(rotate)rotate.onclick=()=>{this.yaw+=Math.PI/2;if(this.loaded)this.fit(this.model.getObject3D('mesh'));};this.remote();};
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
 reset(){this.loaded=false;this.showWall(true);this.model.object3D.visible=false;this.model.removeAttribute('gltf-model');for(const u of this.urls)URL.revokeObjectURL(u);this.urls=[];},
 setJSON(json){const u=URL.createObjectURL(new Blob([JSON.stringify(json)],{type:'model/gltf+json'}));this.urls.push(u);this.model.setAttribute('gltf-model','url('+u+')');},
 async remote(){
  const token=this.token=(this.token||0)+1;this.reset();this.status('Requesting official 1K Rock Face 01...');
  try{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);let entry,json;
   try{const r=await fetch(API,{signal:controller.signal});if(!r.ok)throw Error('Asset listing HTTP '+r.status);entry=assetEntry(await r.json());const f=await fetch(entry.url,{signal:controller.signal});if(!f.ok)throw Error('Model HTTP '+f.status);json=await f.json();}finally{clearTimeout(timer);}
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
 remove(){this.reset();this.model.remove();}
});
})();