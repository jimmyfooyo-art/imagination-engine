/* Universal Heightfield v0.1 — CPU canonical data, decimated display mesh, local normals.
 * Pure JavaScript; no dependencies beyond the adapter's existing Three.js.
 */
(() => {
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
class MaterialHeightfield {
 constructor({width,depth,nx,nz,min=-.042,max=.105}){
  Object.assign(this,{width,depth,nx,nz,min,max,dx:width/nx,dz:depth/nz,stride:nx+1});
  this.data=new Float32Array((nx+1)*(nz+1));this.dirty=null;this.allDirty();
 }
 mark(x0,z0,x1,z1){
  const b=this.dirty;if(!b)this.dirty={x0,z0,x1,z1};else{b.x0=Math.min(b.x0,x0);b.z0=Math.min(b.z0,z0);b.x1=Math.max(b.x1,x1);b.z1=Math.max(b.z1,z1);}
 }
 allDirty(){this.mark(0,0,this.nx,this.nz);}
 takeDirty(){const b=this.dirty;this.dirty=null;return b;}
 sample(x,z){
  const gx=clamp((x+this.width/2)/this.dx,0,this.nx),gz=clamp((z+this.depth/2)/this.dz,0,this.nz);
  const ix=Math.min(this.nx-1,Math.floor(gx)),iz=Math.min(this.nz-1,Math.floor(gz)),u=gx-ix,v=gz-iz,k=iz*this.stride+ix,h=this.data;
  return (h[k]*(1-u)+h[k+1]*u)*(1-v)+(h[k+this.stride]*(1-u)+h[k+this.stride+1]*u)*v;
 }
 bounds(ax,az,bx,bz,r){
  return {x0:Math.max(1,Math.floor((Math.min(ax,bx)-r+this.width/2)/this.dx)),x1:Math.min(this.nx-1,Math.ceil((Math.max(ax,bx)+r+this.width/2)/this.dx)),z0:Math.max(1,Math.floor((Math.min(az,bz)-r+this.depth/2)/this.dz)),z1:Math.min(this.nz-1,Math.ceil((Math.max(az,bz)+r+this.depth/2)/this.dz))};
 }
 groove(ax,az,bx,bz,r,depth){
  const vx=bx-ax,vz=bz-az,len2=vx*vx+vz*vz,b=this.bounds(ax,az,bx,bz,r*1.65),h=this.data;let changed=false;
  for(let j=b.z0;j<=b.z1;j++)for(let i=b.x0;i<=b.x1;i++){
   const px=i*this.dx-this.width/2,pz=j*this.dz-this.depth/2,t=len2>1e-10?clamp(((px-ax)*vx+(pz-az)*vz)/len2,0,1):0;
   const d=Math.hypot(px-ax-t*vx,pz-az-t*vz)/r;if(d>1.65)continue;
   const k=j*this.stride+i,old=h[k],core=Math.max(0,1-d*d),rim=Math.max(0,1-Math.abs(d-1.23)/.35);
   const next=clamp(core>0?Math.min(old,-depth*core):old>=0?Math.max(old,depth*.18*rim):old,this.min,this.max);
   if(Math.abs(next-old)>1e-7){h[k]=next;changed=true;}
  }
  if(changed)this.mark(b.x0,b.z0,b.x1,b.z1);return changed;
 }
 softBrush(x,z,r,amount,mode){
  const b=this.bounds(x,z,x,z,r),h=this.data;let changed=false;
  for(let j=b.z0;j<=b.z1;j++)for(let i=b.x0;i<=b.x1;i++){
   const d=Math.hypot(i*this.dx-this.width/2-x,j*this.dz-this.depth/2-z)/r;if(d>=1)continue;
   const k=j*this.stride+i,old=h[k],weight=(1-d*d)**2,next=clamp(mode==='MOUND'?old+amount*weight:old*Math.exp(-amount*weight*35),this.min,this.max);
   if(Math.abs(next-old)>1e-7){h[k]=next;changed=true;}
  }if(changed)this.mark(b.x0,b.z0,b.x1,b.z1);return changed;
 }
 restore(data){if(data.length!==this.data.length)throw Error('Heightfield dimensions differ');this.data.set(data);this.allDirty();}
 clear(){this.data.fill(0);this.allDirty();}
 importGrid(old,nx,nz){
  if(old.length!==(nx+1)*(nz+1))return false;
  for(let j=0;j<=this.nz;j++)for(let i=0;i<=this.nx;i++){
   const gx=i/this.nx*nx,gz=j/this.nz*nz,x=Math.min(nx-1,Math.floor(gx)),z=Math.min(nz-1,Math.floor(gz)),u=gx-x,v=gz-z,k=z*(nx+1)+x;
   this.data[j*this.stride+i]=clamp((old[k]*(1-u)+old[k+1]*u)*(1-v)+(old[k+nx+1]*(1-u)+old[k+nx+2]*u)*v,this.min,this.max);
  }this.allDirty();return true;
 }
 // Expand by a displayed cell because neighboring heights affect surface normals.
 displayBounds(b,step){
  if(!b)return null;return {x0:Math.max(0,Math.floor(b.x0/step)-1),z0:Math.max(0,Math.floor(b.z0/step)-1),x1:Math.min(this.nx/step,Math.ceil(b.x1/step)+1),z1:Math.min(this.nz/step,Math.ceil(b.z1/step)+1)};
 }
 updateDisplay({position,normal,color,step,bounds}){
  const w=this.nx/step+1,h=this.data,st=this.stride,b=bounds;let count=0;
  for(let j=b.z0;j<=b.z1;j++){
   for(let i=b.x0;i<=b.x1;i++){
    const x=i*step,z=j*step,k=z*st+x,idx=j*w+i,y=h[k];
    const xl=Math.max(0,x-step),xr=Math.min(this.nx,x+step),zt=Math.max(0,z-step),zb=Math.min(this.nz,z+step);
    const sx=(h[z*st+xr]-h[z*st+xl])/Math.max(this.dx,(xr-xl)*this.dx),sz=(h[zb*st+x]-h[zt*st+x])/Math.max(this.dz,(zb-zt)*this.dz);
    const n=1/Math.hypot(sx,1,sz),shade=clamp(1+y*2.4,.83,1.22);
    position.setY(idx,y);normal.setXYZ(idx,-sx*n,n,-sz*n);color.setXYZ(idx,.85*shade,.72*shade,.53*shade);count++;
   }
   // These offsets are scalar array indices, not vertex indices.
   const start=(j*w+b.x0)*3,len=(b.x1-b.x0+1)*3;
   for(const a of [position,normal,color])if(typeof a.addUpdateRange==='function')a.addUpdateRange(start,len);
  }
  position.needsUpdate=normal.needsUpdate=color.needsUpdate=true;return count;
 }
 encode(){
  const bytes=new Uint8Array(this.data.length*2),dv=new DataView(bytes.buffer);
  for(let i=0;i<this.data.length;i++)dv.setInt16(i*2,Math.round(this.data[i]*10000),true);
  let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(s);
 }
 decode(str){
  const s=atob(str);if(s.length!==this.data.length*2)return false;
  const bytes=Uint8Array.from(s,c=>c.charCodeAt(0)),dv=new DataView(bytes.buffer);
  for(let i=0;i<this.data.length;i++)this.data[i]=clamp(dv.getInt16(i*2,true)/10000,this.min,this.max);
  this.allDirty();return true;
 }
}
globalThis.ImaginationHeightfield=MaterialHeightfield;
})();