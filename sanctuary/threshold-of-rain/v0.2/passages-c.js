/* Preview B: concealed thresholds and a shared, isolated mountain interior.
   Exterior and interior use different coordinate spaces; the dark thresholds
   conceal the scene switch. This is not a continuous excavated terrain mesh. */
(() => {
'use strict';
const T=AFRAME.THREE, V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const C=-350, doors={
 gallery:{x:-12.6,y:16.75,z:-35.5,insideZ:18.6,insideY:0,turn:-Math.PI/2,returnX:-10.1},
 bridge:{x:-23.0,y:29,z:-53,insideZ:-28.2,insideY:8*(28.2-8)/24,turn:Math.PI/2,returnX:-20.6}
};
let exterior,interior,active=false;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function upperHeight(z){return 8*clamp((-z-8)/24,0,1);}
function insideFloor(x,z){const q=z-C;
 if(Math.abs(x)<=1.42&&q>=7.4&&q<=22.1)return 0;
 if(Math.abs(x)<=1.42&&q<=-7.4&&q>=-32.1)return upperHeight(q);
 if(Math.hypot(x,q)<=8.65)return 0;
 return null;
}
function outsideFloor(x,z,y){
 const g=doors.gallery,b=doors.bridge;
 if(x>=g.x-.06&&x<=-6.9&&Math.abs(z-g.z)<=1.44&&Math.abs(y-g.y)<2.3)return g.y;
 if(x>=b.x-.06&&x<=-10.7&&Math.abs(z-b.z)<=1.45&&Math.abs(y-b.y)<2.3)return b.y;
 return null;
}
function entry(p){for(const [name,d] of Object.entries(doors)){
 if(p.x<=d.x+1.22&&p.x>=d.x-.45&&Math.abs(p.z-d.z)<1.12&&Math.abs(p.y-d.y)<.65)return name;
 }return null;
}
function exit(p){const q=p.z-C;if(Math.abs(p.x)>.85)return null;
 if(q>20.85)return 'gallery';if(q<-30.85)return 'bridge';return null;}
function show(inside){active=inside;if(exterior)exterior.visible=!inside;if(interior)interior.visible=inside;}
function build(api){
 exterior=api.world;
 const loader=new T.TextureLoader();
 function texture(file,repeat=1){const t=loader.load('../v0.1/art/'+file);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);return t;}
 const rock=new T.MeshStandardMaterial({map:texture('rock_face-Diffuse.webp',2),color:0x77736a,roughness:1,side:T.DoubleSide});
 const stone=new T.MeshStandardMaterial({map:texture('quarried-stone.webp'),color:0xb3a18a,roughness:.89});
 const paving=new T.MeshStandardMaterial({map:texture('stone_tiles-Diffuse.webp',2),color:0xbeb6a5,roughness:.87,side:T.DoubleSide});
 const copper=new T.MeshStandardMaterial({color:0x9a6140,metalness:.65,roughness:.48});
 const amber=new T.MeshBasicMaterial({color:0xffbb6e});
 const dark=new T.MeshBasicMaterial({color:0x090908,side:T.DoubleSide});
 function mesh(parent,geo,mat,x=0,y=0,z=0){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o;}
 function box(parent,w,h,d,x,y,z,m=stone){return mesh(parent,new T.BoxGeometry(w,h,d),m,x,y,z);}
 function light(parent,x,y,z,intensity=11,dist=7){const l=new T.PointLight(0xffbd7c,intensity,dist,2);l.position.set(x,y,z);parent.add(l);}
 function arch(parent,r=1.06,base=1.65,depth=.38){
  // Masonry jambs and individual wedge-shaped voussoirs, open in the middle.
  for(const sign of [-1,1]){
   box(parent,.36,base,depth,sign*(r+.18),base/2,0);
   for(let k=0;k<3;k++)box(parent,.025,.026,depth+.008,sign*(r+.18),.42+k*.45,0,copper);
  }
  for(let i=0;i<13;i++){
   const a=Math.PI*i/13+.012,b=Math.PI*(i+1)/13-.012,R=r+.37;
   const sh=new T.Shape();sh.moveTo(r*Math.cos(a),base+r*Math.sin(a));sh.lineTo(R*Math.cos(a),base+R*Math.sin(a));sh.absarc(0,base,R,a,b,false);sh.lineTo(r*Math.cos(b),base+r*Math.sin(b));sh.absarc(0,base,r,b,a,true);sh.closePath();
   const g=new T.ExtrudeGeometry(sh,{depth,bevelEnabled:false,curveSegments:4});g.translate(0,0,-depth/2);mesh(parent,g,stone);
  }
 }
 function shadowDoor(parent,r=1.06,base=1.65,z=-.19){
  const sh=new T.Shape();sh.moveTo(-r,0);sh.lineTo(r,0);sh.lineTo(r,base);sh.absarc(0,base,r,0,Math.PI,false);sh.lineTo(-r,0);sh.closePath();
  mesh(parent,new T.ShapeGeometry(sh,16),dark,0,0,z);
 }
 function exteriorDoor(name,d){
  const g=new T.Group();g.position.set(d.x,d.y,d.z);g.rotation.y=Math.PI/2;exterior.add(g);
  arch(g);
  // A short recessed vestibule, rather than a black plane at the doorway.
  box(g,2.12,.12,1.3,0,-.06,-.67,paving);
  for(const s of [-1,1])box(g,.18,2.72,1.3,s*1.12,1.36,-.67,rock);
  box(g,2.24,.18,1.3,0,2.70,-.67,rock);
  shadowDoor(g,1.06,1.65,-1.32);
  box(g,.12,.30,.12,0,2.38,-.82,amber);
  for(const s of [-1,1]){
   box(g,.8,3.05,.85,s*1.82,1.525,-.16,rock);
   box(g,.17,.57,.18,s*1.28,1.55,.32,copper);
   box(g,.11,.41,.12,s*1.28,1.55,.42,amber);
  }
  box(g,4.45,.48,.9,0,3.27,-.18,rock);
  light(g,0,2.08,.75,9,5);
  if(name==='gallery'){
   const end=-6.9,mid=(d.x+end)/2,len=end-d.x;
   box(exterior,len,.35,2.94,mid,d.y-.175,d.z,paving);
   for(let x=d.x+.55;x<end;x+=1.15){let ground=api.ground(x,-d.z);let h=Math.max(.35,d.y-ground+.18);box(exterior,.72,h,2.4,x,d.y-h/2-.20,d.z,rock);}
   // Copper drainage channels run along the walk rather than across it.
   for(const s of [-1,1])box(exterior,len,.025,.055,mid,d.y+.006,d.z+s*1.26,copper);
  }
 }
 for(const [name,d] of Object.entries(doors))exteriorDoor(name,d);
 interior=new T.Group();interior.name='Hollow Mountain / first chamber';interior.visible=false;api.scene.object3D.add(interior);
 const room=new T.Group();room.position.z=C;interior.add(room);
 // A continuous low-poly rock shell with two real corridor openings.
 const pos=[],uv=[],idx=[];
 function quad(a,b,c,d){const k=pos.length/3;for(const p of [a,b,c,d]){pos.push(...p);uv.push(p[0]*.22+p[1]*.16,p[2]*.22+p[1]*.14);}idx.push(k,k+1,k+2,k,k+2,k+3);}
 const N=96;
 function ring(a,level){const r=(9.05+.30*Math.sin(5*a)+.20*Math.cos(9*a))*(level===0?1:level===1?1.04:level===2?.77:level===3?.42:0.001);return [r*Math.cos(a),[0,4.2,7.6,10.1,11.4][level]+(level<4?.25*Math.sin(3*a+level):0),r*Math.sin(a)];}
 for(let i=0;i<N;i++){const a=i*Math.PI*2/N,b=(i+1)*Math.PI*2/N,mid=(a+b)/2;
  for(let k=0;k<4;k++){if(k===0&&Math.abs(Math.cos(mid))<.24)continue;quad(ring(a,k),ring(b,k),ring(b,k+1),ring(a,k+1));}}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();mesh(room,geo,rock);
 const disk=mesh(room,new T.CircleGeometry(9.25,80),paving,0,0,0);disk.rotation.x=-Math.PI/2;
 const circle=mesh(room,new T.RingGeometry(3.45,3.49,80),copper,0,.012,0);circle.rotation.x=-Math.PI/2;
 for(let i=0;i<12;i++){let a=i*Math.PI/6;let t=box(room,.06,.025,.58,3.65*Math.cos(a),.014,3.65*Math.sin(a),copper);t.rotation.y=Math.PI/2-a;}
 // Corridor floor, side walls and roof are generated from the same ramp function
 // as locomotion, so visible floor elevation and player elevation agree.
 function strip(z0,z1,height){
  const p=[],u=[],ix=[];function q(a,b,c,d){const k=p.length/3;for(const v of [a,b,c,d]){p.push(...v);u.push(v[0]*.45+v[1]*.15,v[2]*.32+v[1]*.25);}ix.push(k,k+1,k+2,k,k+2,k+3);}
  for(let i=0;i<32;i++){let a=z0+(z1-z0)*i/32,b=z0+(z1-z0)*(i+1)/32,ha=height(a),hb=height(b);
   q([-1.62,ha,a],[1.62,ha,a],[1.62,hb,b],[-1.62,hb,b]);
   for(const s of [-1,1])q([s*1.62,ha,a],[s*1.62,hb,b],[s*1.62,hb+3.2,b],[s*1.62,ha+3.2,a]);
   q([-1.62,ha+3.2,a],[-1.62,hb+3.2,b],[1.62,hb+3.2,b],[1.62,ha+3.2,a]);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();mesh(room,g,rock);
  for(let z=Math.min(z0,z1)+2;z<Math.max(z0,z1);z+=5){let h=height(z);box(room,.13,.32,.18,1.48,h+1.66,z,amber);}
 }
 strip(7.55,22.2,()=>0);strip(-7.55,-32.2,upperHeight);
 for(const [z,y] of [[8.3,0],[-8.3,upperHeight(-8.3)],[22.1,0],[-32.1,upperHeight(-32.1)]]){
  const g=new T.Group();g.position.set(0,y,z);room.add(g);arch(g,1.25,1.72,.26);if(Math.abs(z)>20)shadowDoor(g,1.25,1.72,0);
 }
 const ambient=new T.HemisphereLight(0xd9d6cd,0x49443a,1.22);interior.add(ambient);
 for(const a of [[-4,2.6,-2,22,12],[4,3.3,3,19,11],[0,2.5,15,12,11],[0,5.4,-18,15,11],[0,9.8,-29,12,10]])light(room,...a);
 // A subdued ceiling highlight, not a literal opening to the exterior sky.
 const crown=mesh(room,new T.SphereGeometry(1.2,16,8),new T.MeshBasicMaterial({color:0xa6b8b4}),0,10.95,0);crown.scale.set(1,.12,.78);
 window.RainPassages.ready=true;
}
window.RainPassages={build,doors,insideFloor,outsideFloor,entry,exit,show,upperHeight,centerZ:C,ready:false,get active(){return active;}};
})();