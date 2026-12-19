/* North runs along -Z. Heights are metres above the canyon river. */
(() => {
'use strict';
const T=AFRAME.THREE, scene=document.querySelector('a-scene'), V=(x,y,z)=>new T.Vector3(x,y,z);
const point=(x,h,n)=>V(x,h,-n), clamp=T.MathUtils.clamp, mix=T.MathUtils.lerp, tau=Math.PI*2;
let seed=34171;function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
const range=(a,b)=>mix(a,b,rand()), smooth=(a,b,t)=>{t=clamp((t-a)/(b-a),0,1);return t*t*(3-2*t);};
const stops=[[0,24,0],[2.1,23.15,3.7],[7.8,22.1,8],[8.2,21.3,12],[4.3,20.6,16.2],[-3.8,18.6,27],[-5.4,16.2,37],[-3.8,14.6,44],[6.2,12.5,47.8],[14,10.1,53],[11.8,8,59],[8,7,64],[10,5.5,70],[7.3,4.2,75],[6.0,3.55,77],[5.4,3.23,79.1]];
const route=new T.CatmullRomCurve3(stops.map(v=>point(...v)),false,'centripetal');
const samples=Array.from({length:241},(_,i)=>{const u=i/240,p=route.getPointAt(u),d=route.getTangentAt(u);return {p,d,left:V(d.z,0,-d.x).normalize(),u};});
function nearest(x,n){
 let best=samples[0],sq=Infinity;for(const s of samples){const v=(s.p.x-x)**2+(s.p.z+n)**2;if(v<sq){sq=v;best=s;}}
 return {s:best,dist:Math.sqrt(sq)};
}
// One route drives visible slide, terrain clearance and rider position.
function runout(s){return smooth(73.2,78.5,-s.p.z);}
function slideClearance(p,margin=.0){const {s,dist}=nearest(p.x,-p.z);
 return dist<1.95+margin&&p.y>s.p.y-.22&&p.y<s.p.y+2.95+margin;
}
const runoff=n=>42+5*Math.sin(n*.061)+3*Math.sin(n*.12+1);
const riverWidth=n=>9.6+1.55*Math.sin(n*.071)+.65*Math.sin(n*.18+1);
const riverLevel=n=>-.65-.015*Math.max(0,n-100);
const poolSize=a=>1+.075*Math.sin(3*a+.4)+.046*Math.cos(5*a);
function poolR(x,n){const a=Math.atan2((n-79)/4.65,(x-5)/7.4);return Math.hypot((x-5)/7.4,(n-79)/4.65)/poolSize(a);}
function poolFloor(x,n){const r=poolR(x,n);if(r>1.28)return null;return r<.91?3.35:mix(3.35,4.04,smooth(.91,1.02,r));}
function shelf(n){return 6+3.4*Math.sin(n*.135)+.15*n;}
function ground(x,n){
 const river=runoff(n),west=shelf(n),grade=24-.259*clamp(n,-12,99);
 const noise=Math.sin(x*.43+n*.16)*.63+Math.sin(n*.95-x*.42)*.24+Math.cos(x*.15-n*.17)*1.7;
 const westMass=grade-2.3+noise+(1-smooth(-23,-6,x))*(13+7*Math.sin(n*.09));
 const bottom=-3.4+noise*.55, cliff=mix(westMass,bottom,smooth(west-1,west+6,x));
 const east=12+9*Math.sin(n*.058)+9*Math.sin(n*.116+.8)+noise*2;
 let h=mix(cliff,east,smooth(river+15,river+28,x));
 h-=9.6*Math.exp(-((x+5.6)**2/7+(n-12)**2/27));
 h+=9.7*Math.exp(-((x+17)**2/54+(n-53)**2/45));
 h+=26.8*Math.exp(-((x-61)**2/85+(n-81)**2/115));
 h+=32*Math.exp(-((x-31)**2/55+(n-53)**2/130));
 if(n>=-8&&n<=84&&x>-12&&x<24){
  const {s,dist}=nearest(x,n);
  if(dist<5.7)h=mix(s.p.y-.71-.14*dist,h,smooth(2.2,5.7,dist));
  const pr=poolR(x,n);
  if(pr<1.72){const bank=poolFloor(x,n)??4.04;h=mix(bank-.15,h,smooth(1.22,1.72,pr));}
 }
 // A sheltered, supported gallery approach. Blend into the original hillside.
 const cut=(1-smooth(1.55,3.2,Math.abs(n-35.5)))*smooth(-15.0,-12.7,x)*(1-smooth(-8.3,-6.7,x));
 h=mix(h,16.48,cut);
 h=mix(h,-14+.13*h,smooth(103,155,n));
 // Shared hydraulic cross-section: river surface ends inside its rising banks.
 const q=Math.abs(x-river)/riverWidth(n),level=riverLevel(n);
 if(q<1.65&&n>-43&&n<155.65){const channel=level+mix(-2.1,2.2,smooth(.55,1.24,q));h=mix(channel,h,smooth(1.22,1.65,q));}
 // Last operation: a clearance envelope cannot be overwritten by a later terrain repair.
 const lane=nearest(x,n);if(lane.dist<4.15&&n>=-1&&n<=80.1){
  const cap=lane.s.p.y-.55;
  h=mix(Math.min(h,cap),h,smooth(2.75,4.15,lane.dist));
 }
 return h;
}
const world=new T.Group(),materials=[],animated=[],updates=[],assets=[];
function tex(url,{color=true,repeat=true}={}){let complete;assets.push(new Promise(resolve=>{complete=resolve;}));const tx=new T.TextureLoader().load(url,complete,undefined,()=>complete());if(color)tx.colorSpace=T.SRGBColorSpace;if(repeat)tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=4;return tx;}
const local='../../v0.1/assets/';
const wood=tex(local+'wood_planks.jpg');
const skyMap=tex('../v0.1/art/high-country.webp',{repeat:false}),fernMap=tex(local+'fern-frond.webp',{repeat:false}),firMap=tex('../v0.1/art/silver-fir.webp',{repeat:false});
function mat(opt={}){return new T.MeshStandardMaterial({roughness:.86,side:T.DoubleSide,...opt});}
function surfaceMaps(name){return {map:tex('../v0.1/art/'+name+'-Diffuse.webp'),normalMap:tex('../v0.1/art/'+name+'-nor_gl.webp',{color:false}),roughnessMap:tex('../v0.1/art/'+name+'-Rough.webp',{color:false})};}
const bedrock=surfaceMaps('rock_face'), tiles=surfaceMaps('stone_tiles');
const cliffMat=mat({...bedrock,normalScale:new T.Vector2(.78,.78),vertexColors:true}), paving=mat({...tiles,vertexColors:true,roughness:.73,normalScale:new T.Vector2(.60,.60)}),cutStone=mat({...bedrock,map:tex("../v0.1/art/quarried-stone.webp"),roughness:.50,vertexColors:true,normalScale:new T.Vector2(.48,.48)}),timber=mat({map:wood,color:0xa58868}),metal=mat({color:0x3d3227,metalness:.6}),glass=new T.MeshBasicMaterial({color:0xffd28b});
class Surface{
 constructor(){this.xyz=[];this.uv=[];this.rgb=[];this.ix=[];}
 vert(p,u,v,color){const i=this.xyz.length/3;this.xyz.push(p.x,p.y,p.z);this.uv.push(u,v);const c=new T.Color(color??0xffffff);this.rgb.push(c.r,c.g,c.b);return i;}
 quad(a,b,c,d){this.ix.push(a,b,d,b,c,d);}
 grid(rows,cols,fn,flip=false){const base=this.xyz.length/3;for(let r=0;r<=rows;r++)for(let j=0;j<=cols;j++){const a=fn(r,j);this.vert(...a);}
 for(let r=0;r<rows;r++)for(let j=0;j<cols;j++){const a=base+r*(cols+1)+j,b=a+1,d=a+cols+1;if(flip)this.quad(a,d,d+1,b);else this.quad(a,b,d+1,d);}}
 build(m,protect=false){if(protect){const kept=[];for(let i=0;i<this.ix.length;i+=3){const p=this.ix.slice(i,i+3).map(k=>V(...this.xyz.slice(k*3,k*3+3)));const probes=[...p,p[0].clone().lerp(p[1],.5),p[1].clone().lerp(p[2],.5),p[2].clone().lerp(p[0],.5),p[0].clone().add(p[1]).add(p[2]).multiplyScalar(1/3)];if(!probes.some(q=>slideClearance(q,.25)))kept.push(...this.ix.slice(i,i+3));}this.ix=kept;}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));g.setIndex(this.ix);g.computeVertexNormals();return add(g,m);}
}
function add(g,m){const o=new T.Mesh(g,m);world.add(o);return o;}
function batch(g,m,items){if(!items.length)return;const im=new T.InstancedMesh(g,m,items.length),obj=new T.Object3D();items.forEach((a,i)=>{obj.position.copy(a.p);obj.scale.copy(a.s);obj.rotation.set(0,0,0);if(a.q)obj.quaternion.copy(a.q);else obj.rotation.set(...(a.rot||[0,0,0]));obj.updateMatrix();im.setMatrixAt(i,obj.matrix);if(a.c)im.setColorAt(i,new T.Color(a.c));});im.computeBoundingSphere();world.add(im);return im;}
const bars=[],rails=[],lamps=[],caps=[],posts=[];
function beam(list,a,b,w,d=w){const v=b.clone().sub(a),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),v.clone().normalize());list.push({p:a.clone().lerp(b,.5),s:V(w,v.length(),d),q});}
function lantern(p,scale=1){const h=scale,addY=y=>p.clone().add(V(0,y,0));beam(posts,p,addY(.35*h),.10*h);lamps.push({p:addY(.56*h),s:V(.20*h,.39*h,.20*h)});for(const y of [.355,.775])caps.push({p:addY(y*h),s:V(.31*h,.055*h,.31*h)});for(const x of [-.11,.11])for(const z of [-.11,.11])beam(posts,addY(.37*h).add(V(x*h,0,z*h)),addY(.75*h).add(V(x*h,0,z*h)),.023*h);}
function sky(){
 const geo=new T.SphereGeometry(870,96,32),p=geo.attributes.position,uv=geo.attributes.uv;
 for(let i=0;i<p.count;i++){const v=V().fromBufferAttribute(p,i).normalize();const lon=Math.atan2(v.x,-v.z),lat=Math.asin(v.y);
 // Each hemisphere wraps back through remote terrain, keeping the seam away from the main vista.
 const u=.50+.47*Math.asin(Math.sin(lon-.29))/(Math.PI/2),vo=.47+.49*Math.tanh(lat*1.43);
 uv.setXY(i,u,vo);}
 const dome=add(geo,new T.MeshBasicMaterial({map:skyMap,side:T.BackSide,fog:false,depthWrite:false}));dome.renderOrder=-10;
 updates.push((time,cam)=>{dome.position.copy(cam);});
}
function terrain(){
 const land=new Surface();
 land.grid(200,140,(r,c)=>{let n=-43+r*(198.65/200),x=-49+c*(146.47/140);const h=ground(x,n);const variation=.5+.5*Math.sin(n*.42+x*.16);let col=new T.Color(0x747967).lerp(new T.Color(0xa6a18a),variation);
 if(Math.abs(ground(x+.6,n)-h)>1)col.lerp(new T.Color(0xc1b7a6),.64);
 const grade=Math.hypot(ground(x+.6,n)-h,ground(x,n+.6)-h);
 if(grade<.9)col.lerp(new T.Color(0x737e56),.38);
 const shadow=1-.24*smooth(2,8,ground(x+3,n+3)-h);col.multiplyScalar(shadow);
 return [point(x,h,n),(x*.60+h*.42)*.56,(n*.38+h*.43)*.56,col];});land.build(cliffMat);
 // Continuous outer hills close the ends of the river and turn all visible banks into landforms.
 const outer=new Surface();const xx=[-310,-49,97.47,310],nn=[-310,-43,155.65,380];
 for(let iz=0;iz<3;iz++)for(let ix=0;ix<3;ix++){if(ix===1&&iz===1)continue;
 outer.grid(10,10,(i,j)=>{const x=mix(xx[ix],xx[ix+1],j/10),n=mix(nn[iz],nn[iz+1],i/10);
 const beyond=Math.max(0,-43-n,n-155.65,-49-x,x-97.47);const ridges=smooth(0,80,beyond)*(-16+6*Math.sin(n*.025+x*.009)+6*Math.cos(x*.039-n*.013));const h=mix(ground(x,n),-52+8*Math.sin(n*.019+x*.014),smooth(0,65,beyond))+ridges*.12;
 return [point(x,h,n),x*.049,n*.04,0x70847d];});}outer.build(cliffMat);
}
function flume(){
 const trough=new Surface(),walk=new Surface(),joints=new Surface(),water=new Surface();
 const profile=[[-1.63,-.6],[-1.66,.52],[-1.61,.72],[-1.42,.78],[-1.28,.70],[-1.17,.42],[-1,.13],[-.77,-.01],[-.40,-.075],[0,-.09],[.4,-.075],[.77,-.01],[1,.13],[1.17,.42],[1.28,.70],[1.42,.78],[1.61,.72],[1.66,.52],[1.63,-.66]];
 const at=(s,off,h)=>s.p.clone().addScaledVector(s.left,off).add(V(0,h>0?h*(1-runout(s)):h,0));
 trough.grid(240,profile.length-1,(r,j)=>{const s=samples[r],[d,h]=profile[j],seam=Math.floor(r/5)%7;return [at(s,d,h+Math.sin(r*.52+j)*.009),s.u*route.getLength()*.44,profile[j][0]*.82+h*.68,new T.Color().setRGB(.75+seam*.015,.66+seam*.013,.54+seam*.011)];},true);
 trough.build(cutStone);
 // Bed the walk and the flume in continuous solid retaining walls.
 const retaining=new Surface();
 for(const side of [-1,1])retaining.grid(240,4,(r,j)=>{const s=samples[r],k=j/4,w=side<0?-1.62:3.60;
 const top=at(s,w,side<0?.48:.46),foot=top.clone().addScaledVector(s.left,side*(.35+.35*Math.sin(r*.09)));
 const h=Math.min(top.y-.24,ground(foot.x,-foot.z)-.18);foot.y=mix(h,top.y-.06,runout(s));
 const v=top.clone().lerp(foot,k);return [v,s.u*route.getLength()*.38,(top.y-v.y)*.43,new T.Color().setScalar(.55+.27*(1-k))];},side>0);
 retaining.build(mat({map:tex(local+'mossy_stone_wall.jpg'),vertexColors:true}));
 // No decorative crosswise end caps or separate floating start apron.
 for(let r=5;r<240;r+=5){const s=samples[r];joints.grid(1,profile.length-1,(i,j)=>{const [d,h]=profile[j];return [at(s,d,h+.008).addScaledVector(s.d,(i-.5)*.018),0,0,0x6a6357];},true);}
 joints.build(new T.MeshBasicMaterial({color:0x645e50,side:T.DoubleSide}));
 walk.grid(240,3,(r,j)=>{const s=samples[r],w=[1.66,1.85,3.44,3.62][j];return [at(s,w,.46+Math.sin(r*.1)*.024),w*.63,s.u*route.getLength()*.46,0xdcd3bb];},true);walk.build(paving);
 water.grid(240,5,(r,j)=>{const s=samples[r];return [at(s,(j/5-.5)*1.85,.088+.012*Math.sin(j*.8)),j/5,s.u*route.getLength(),0xffffff];},true);
 water.build(waterMaterial('run'));
 for(const k of [12,33,64,102,138,166,200]){const p=at(samples[k],3.40,.47);if(!slideClearance(p,.65))lantern(p,.95);}
}
const noiseGL=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
`;
const shaderVertex=`varying vec2 vUv;varying vec3 wp;void main(){vUv=uv;wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;
function shader(fragment,options={}){const m=new T.ShaderMaterial({uniforms:{time:{value:0},vista:{value:skyMap},poolProbe:{value:null},useProbe:{value:0}},vertexShader:shaderVertex,fragmentShader:`uniform float time;uniform sampler2D vista;uniform samplerCube poolProbe;uniform float useProbe;varying vec2 vUv;varying vec3 wp;\n${noiseGL}\nvoid main(){${fragment}\n#include <colorspace_fragment>\n}`,side:T.DoubleSide,...options});animated.push(m);return m;}
function waterMaterial(kind){
 const run=kind==='run',pool=kind==='pool';
 return shader(`
 vec2 q=${run?'vec2(vUv.x*2.2,vUv.y)':'wp.xz'};float t=time*${pool?'.20':run?'1.25':'.55'};
 vec2 tide=q*vec2(1.8,2.8)-vec2(t*.12,t*1.8);
 float rip=(noise(tide*1.7)-.5)*1.25+(noise(tide*4.+vec2(t,0.))-.5)*.38;
 vec3 n=normalize(vec3(rip*${pool?'.032':'.105'},1.,(noise(tide+vec2(23.,9.))-.5)*1.7*${pool?'.020':'.06'}));
 vec3 eye=normalize(cameraPosition-wp),r=reflect(-eye,n);
 vec2 uvSky=vec2(.5+.47*asin(sin(atan(r.x,-r.z)-.29))/1.5708,.47+.49*tanh(asin(clamp(r.y,-1.,1.))*1.43));
 vec3 sky=texture2D(vista,uvSky).rgb;
 float f=.18+.77*pow(1.-max(0.,dot(n,eye)),3.);
 vec3 base=${run?'vec3(.21,.166,.105)':pool?'vec3(.039,.118,.112)':'vec3(.074,.205,.194)'};
 if(useProbe>.5)sky=textureCube(poolProbe,r).rgb;vec3 color=mix(base*(.80+.23*noise(q*2.)),sky,f*${pool?'1.':'.82'});
 float shine=pow(max(0.,dot(r,normalize(vec3(.32,.22,-.92)))),${pool?'170.':'80.'});color+=vec3(1.,.73,.37)*shine*1.3;
 ${run?'float edge=smoothstep(.35,.49,abs(vUv.x-.5));float foam=smoothstep(.68,.88,noise(vec2(q.x*7.,q.y*2.-t*3.))+.22*rip);color+=vec3(.57,.56,.50)*edge*foam;':''}
 color=mix(color,vec3(.27,.37,.40),.83*smoothstep(55.,175.,distance(cameraPosition,wp)));gl_FragColor=vec4(color,1.);`);
}
function falls(){
 const m=shader(`
 float u=vUv.x,y=vUv.y;float t=time;float varyingEdge=.035+.035*noise(vec2(y*7.-t*.5,4.));float edge=smoothstep(0.,varyingEdge,min(u,1.-u));
 float strands=noise(vec2(u*86.,y*2.+t*2.4))*.5+.5*noise(vec2(u*182.,y*6.+t*7.));
 float tear=smoothstep(.22,.74,noise(vec2(u*16.,y*1.8+t*.75)));
 float streak=smoothstep(.34,.78,strands)*(.33+.67*tear);
 float veil=noise(vec2(u*52.+sin(y*2.+t)*.7,y*12.+t*5.5));streak=mix(streak,veil*.72,.26);float foot=pow(1.-y,3.);vec3 col=mix(vec3(.21,.32,.34),vec3(.90,.92,.85),streak*.52+foot*.18+.28);
 gl_FragColor=vec4(col,edge*(.24+.80*streak+.21*foot)*smoothstep(0.,.085,y)*(.68+.32*smoothstep(.18,.82,noise(vec2(u*9.,y*6.+t*.75)))));`,{transparent:true,depthWrite:false});
 const g=new Surface(),lips=new Surface(),catchRock=new Surface(),ledges=new Surface();
 // Preview F: a thick rock ledge under each tall crest, so water leaves solid rock instead of hanging in front of it.
 // Cross-section (depth toward the cliff, height): front face just behind the water sheet, lip, top, back, underside.
 const ledgeProfile=[[.03,-1.15],[.03,-.03],[.05,.07],[1.3,.20],[2.7,.42],[2.7,-1.45],[1.1,-1.75],[.03,-1.15]];
 function ledge(crest,outward){ledges.grid(26,ledgeProfile.length-1,(r,j)=>{const a=r/26,c=crest(a),[d,h]=ledgeProfile[j],rag=.05*Math.sin(a*41+j*1.7)+.035*Math.sin(a*17+j);
  const p=c.clone();p.x-=outward*(d+(d>.1?rag:0));p.y+=h+rag*.6;return [p,a*8+d*.3,h*.3+d*.2,new T.Color().setScalar(.60+.16*Math.sin(a*9+j))];});}
 // Spring outlets emerge directly from rock. No exposed rectangular inlet
 // sheets, terrain-height support curtains, or suspended upstream river slabs.
 function curtain(x,n,top,width,angle,outward=x>30?-1:1,head=false){
  const crest=a=>{const b=(a-.5)*width;return point(x+Math.sin(angle)*b+.08*Math.sin(a*37+4),top+.13*Math.sin(a*14),n+Math.cos(angle)*b);};
  const foot=a=>{const p=crest(a);p.x+=outward*(x>30?2.8:.46);p.y=Math.min(p.y-.8,ground(p.x,-p.z)+.06);return p;};
  g.grid(38,26,(r,j)=>{const a=j/26,y=r/38,c=crest(a),f=foot(a),p=f.clone().lerp(c,y);p.x+=.045*Math.sin(a*31+y*7)*Math.sin(Math.PI*y);return [p,a,y];});
  // A short broken rock lip only, backed by the nearby authored cliff.
  // The top falls are intentionally small; they do not form walls through the ride.
  if(x>30)lips.grid(6,26,(r,j)=>{const a=j/26,k=r/6,p=crest(a);p.x-=outward*(.12+.82*k);p.y+=.10+.32*k+.12*Math.sin(a*13+k*4);return [p,p.z*.45,p.x*.45,0x7e8273];});
  catchRock.grid(3,26,(r,j)=>{const p=foot(j/26);p.x+=outward*r*.14;p.y=ground(p.x,-p.z)+.027;return [p,p.x*.38,p.z*.38,0x535e59];});
  if(x<30&&width>1.4)ledge(crest,outward);
 }
 curtain(-3.75,1.8,27.8,2.2,.14,1,true);
 curtain(-4.3,10.3,28.7,4.2,.20);curtain(-3.7,13.8,28.0,1.5,.31);
 curtain(-2.0,35.8,25.3,10.2,.12);curtain(-1.25,28.9,25.5,2.0,.32);
 curtain(66,79,ground(66,79)+.35,4.0,.82);curtain(61.2,87,ground(61.2,87)+.35,2.7,.93);
 g.build(m).renderOrder=3;ledges.build(cliffMat);lips.build(cutStone,true);catchRock.build(cutStone,true);

}
function mist(){
 const m=shader(`vec2 v=vUv-.5;float t=time*.043;float cloud=noise(vUv*5.+vec2(t,0.))*.63+noise(vUv*12.-t)*.37;
 float a=pow(max(0.,1.-dot(v*2.,v*2.)),2.)*smoothstep(.20,.85,cloud);
 gl_FragColor=vec4(.65,.72,.69,a*.40);`,{transparent:true,depthWrite:false});
 const cards=[[-3.4,19,11,7,6],[-4.3,24,12,5,7],[.8,12,36,12,6],[1,17,34,9,5],[38,5,41,28,7],[55,9,84,38,10],[17,12,102,47,10],[48,16,119,60,13],[72,21,105,37,8]];
 for(const [x,y,n,w,h] of cards){const o=add(new T.PlaneGeometry(w,h),m);o.position.copy(point(x,y,n));o.renderOrder=4;updates.push((t,cam)=>{o.rotation.y=Math.atan2(cam.x-o.position.x,cam.z-o.position.z);});}
}
function poolAndRiver(){
 const g=new Surface();g.grid(160,12,(r,c)=>{const n=-42+r*(197/160),x=runoff(n)+(c/6-1)*riverWidth(n)*1.13;return [point(x,riverLevel(n),n),x*.1,n*.1];});g.build(waterMaterial('river'));
 // Continuous wet gravel banks overlap the waterline and taper into the terrain.
 const bank=new Surface();for(const side of [-1,1])bank.grid(160,6,(r,j)=>{const n=-42+r*197/160,q=mix(.80,1.58,j/6),x=runoff(n)+side*riverWidth(n)*q;return [point(x,ground(x,n)+.045,n),x*.35,n*.35,new T.Color().lerpColors(new T.Color(0x565c54),new T.Color(0x8a8975),j/6)];});bank.build(cliffMat);
 const shore=new Surface(),basin=new Surface();
 function ring(a,r,h){return point(5+7.4*r*poolSize(a)*Math.cos(a),h,79+4.65*r*poolSize(a)*Math.sin(a));}
 shore.grid(120,7,(i,j)=>{const a=tau*i/120,r=[.88,.93,.97,1.02,1.12,1.23,1.43,1.70][j],p=ring(a,r,0);p.y=j<6?(poolFloor(p.x,-p.z)??4.04):ground(p.x,-p.z)+.035;const lane=nearest(p.x,-p.z);if(lane.dist<2.5&&-p.z<79.2)p.y=mix(Math.min(p.y,lane.s.p.y-.15),p.y,smooth(1.35,2.5,lane.dist));return [p,i*.20,j*.46,new T.Color().lerpColors(new T.Color(0x8c9280),new T.Color(0xc9bd9f),Math.sin(j/7*Math.PI))];});shore.build(paving);
 basin.grid(120,6,(i,j)=>{const p=ring(i*tau/120,j/6*1.005,3.89);return [p,p.x,p.z];});const still=basin.build(waterMaterial('pool'));world.userData.pool=still;
 for(const a of [.25,1.6,3.0])lantern(ring(a,1.11,4.0),.78);
 // A buried overflow replaces the unsupported open water ribbon.
 // The pipe is implied, not a traversable or simulated hydraulic connection.
 const intake=new Surface();
 const intakePoint=(a,t)=>{const p=ring(a,mix(.93,1.02,t),0);p.y=poolFloor(p.x,-p.z)+.025;return p;};
 intake.grid(2,12,(i,j)=>[intakePoint(mix(-.13,.13,j/12),i/2),j/12,i/2]);
 intake.build(mat({color:0x292e2a,roughness:.92}));
 for(let j=0;j<=8;j++){const a=mix(-.13,.13,j/8);beam(posts,intakePoint(a,0).add(V(0,.018,0)),intakePoint(a,1).add(V(0,.018,0)),.036,.036);}
 for(const t of [0,1])beam(posts,intakePoint(-.13,t).add(V(0,.025,0)),intakePoint(.13,t).add(V(0,.025,0)),.045,.045);
}
function structures(){
 const masonry=new Surface();
 function block(x,h,n,w,d,th){masonry.grid(1,1,(i,j)=>[point(x+(j-.5)*w,h,n+(i-.5)*d),j*w*.4,i*d*.4,0xcfbf9f]);
 for(const [ax,az,bx,bz] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])masonry.grid(1,1,(i,j)=>[point(x+mix(ax,bx,j)*w/2,h-i*th,n+mix(az,bz,j)*d/2),j*(Math.abs(bx-ax)*w+Math.abs(bz-az)*d)*.2,i*th*.4,0xa4947a]);}
 block(-3.4,24.40,-2.25,5.4,2.2,1.3);block(-17,29,53,12.7,6.3,4.1);
 // Voussoirs trace an elliptical opening with real thickness and a continuous bearing surface.
 const start=-11,end=31,deck=29;
 function archY(t){return 17.8+9.2*Math.sqrt(Math.max(0,1-(t*2-1)**2));}
 for(let i=0;i<84;i++){
  const a=i/84,b=(i+1)/84;
  for(const z of [51.65,54.35])masonry.grid(1,1,(r,j)=>{const t=mix(a,b,j);return [point(mix(start,end,t),mix(archY(t),deck,r),z),t*15,r*2,0xc6bca7];});
  masonry.grid(1,1,(r,j)=>{const t=mix(a,b,j);return [point(mix(start,end,t),archY(t),51.65+r*2.7),t*16,r*1.4,0x948a78];});
  masonry.grid(1,1,(r,j)=>[point(mix(start,end,mix(a,b,j)),deck,51.65+r*2.7),mix(a,b,j)*16,r,0xc5bbab]);
 }
 // Projected voussoirs and coping cast a readable masonry profile on both faces.
 const ring=new Surface();
 for(let k=0;k<41;k++){const a=k/41+.0005,b=(k+1)/41-.0005;
 for(const n of [51.59,54.41])ring.grid(1,1,(r,j)=>{const t=mix(a,b,j),y=archY(t)+r*(.49+.18*Math.sin(t*Math.PI));return [point(mix(start,end,t),y,n),j,r, k%3?0xdbccb0:0xc2b599];});}
 ring.build(mat({map:tiles.map,vertexColors:true}));for(const n of [51.64,54.36])beam(rails,point(-11,29.03,n),point(31,29.03,n),.22,.23);
 for(const n of [51.7,54.3]){
  for(let x=-11;x<32;x+=2.1)beam(posts,point(x,29,n),point(x,30.05,n),.085);
  beam(rails,point(-11,30.05,n),point(31,30.05,n),.11);
 }
 // Branching timber bents open to the valley.
 const roof=new Surface();for(const x of [-22,-18,-14,-10.9]){
  for(const n of [50.3,55.5]){
   beam(bars,point(x,29,n),point(x,32.1,n),.28,.33);
   for(const shift of [-1,1]){let prev=point(x,31.1,n);for(let i=1;i<=6;i++){const t=i/6,p=point(x+shift*1.65*t*t,31.1+2.8*t,n+(n<52?.40:-.40)*t);beam(bars,prev,p,.25-i*.021,.24);prev=p;}}
  }
  beam(bars,point(x,33.72,49.5),point(x,34.25,53),.23);beam(bars,point(x,34.25,53),point(x,33.72,56.5),.23);
 }
 roof.grid(10,16,(i,j)=>{const x=-24+j*.90,n=48.4+i*.9,h=34.5-.085*(n-53)**2+.16*Math.sin(j*.35);return [point(x,h,n),x*.25,n*.23,0xb3a68a];});roof.build(paving);
 for(const x of [-21,-17,-13])lantern(point(x,29,51),1.4);
 // Sonorium entry: corbelled stone jambs and timber ribs behind the lower terrace.
 block(-2.3,4.04,80.0,5.8,4.0,1.2);for(const n of [79.1,80.8,82.5]){
  let prev=point(-5,4,n);for(let i=1;i<=20;i++){const a=Math.PI*i/20,p=point(-2.9-2.1*Math.cos(a),4+3.35*Math.sin(a),n);beam(bars,prev,p,.23);prev=p;}
 }lantern(point(-4.4,4,78.9),1.1);
 masonry.build(mat({map:tex(local+'mossy_stone_wall.jpg'),roughness:.86,vertexColors:true}));
}
function vegetation(){
 const firs=new Surface(),fronds=new Surface(),vines=new Surface();
 function tree(x,n,h){const y=ground(x,n)-.36,rad=h*.275,k=rand()>.5?1:0,base=range(0,Math.PI);
 for(let d=0;d<2;d++){const a=base+d*Math.PI/2;firs.grid(1,1,(i,j)=>[point(x+Math.cos(a)*(j-.5)*2*rad,y+i*h,n+Math.sin(a)*(j-.5)*2*rad),(k+j)/2,i,0xffffff]);}}
 for(let i=0;i<1750;i++){
  const x=range(-46,91),n=range(-40,150),d=nearest(x,n).dist,h=ground(x,n);
  if((x>-15&&x<-6&&Math.abs(n-35.5)<3.8)||(x<6&&x> -9&&n>2&&n<23)||h<1||d<4.6||Math.hypot((x-5)/10,(n-79)/8)<1||Math.abs(n-53)<3&&x>-25&&x<32||Math.abs(x+17)<8&&Math.abs(n-53)<6||Math.abs(x+2)<5&&n<4&&n>-6)continue;
  if(Math.abs(ground(x+.8,n)-h)>2.5||Math.abs(ground(x,n+.8)-h)>2.4)continue;const height=range(3.5,11.8);if(Math.max(...[[.8,0],[-.8,0],[0,.8],[0,-.8]].map(([dx,dn])=>Math.abs(ground(x+dx,n+dn)-h)))>1.45){rand();rand();continue;}tree(x,n,height);
 }
 function fern(x,h,n,size,count){for(let j=0;j<count;j++){const a=j/count*tau+range(-.3,.3),len=size*range(.62,1.12);
 fronds.grid(5,1,(k,side)=>{const t=k/5,w=(side-.5)*len*.30,rad=len*(.12*t+.78*t*t);return [point(x+Math.cos(a)*rad+Math.sin(a)*w,h+len*(1.8*t-1.25*t*t),n+Math.sin(a)*rad-Math.cos(a)*w),side,1-t,0xdadc9e];});}}
 for(let i=0;i<270;i++){const s=samples[Math.floor(range(0,240))],off=rand()<.55?range(-3.5,-1.8):range(3.8,6.8),v=s.p.clone().addScaledVector(s.left,off);fern(v.x,ground(v.x,-v.z)-.08,-v.z,range(.9,1.8),Math.floor(range(5,9)));}
 for(let i=0;i<36;i++){const a=range(0,tau),x=5+Math.cos(a)*range(8,10),n=79+Math.sin(a)*range(5.7,7);fern(x,ground(x,n),n,range(.7,1.6),8);}
 // The cutout wraps around a bowed hanging stem to retain depth during a lean.
 const ivy=new Surface();for(let k=0;k<35;k++){
 const start=k<8,base=start?point(range(-6,-1.5),range(27.3,27.9),range(-2.2,1.0)):point(range(-8.3,-2.2),range(22.4,23.4),range(29,42));
 const len=range(.68,2.1),angle=range(-1.2,1.2);
 ivy.grid(7,3,(r,j)=>{const t=r/7,v=(j/3-.5)*len*.60;return [base.clone().add(V(Math.cos(angle)*v+.12*Math.sin(t*3+angle),-len*t,Math.sin(angle)*v+.10*Math.sin(t*4+j*.7))),j/3,1-t];});
 }
 ivy.build(new T.MeshBasicMaterial({map:tex('../v0.1/art/trail-ivy.webp',{repeat:false}),side:T.DoubleSide,alphaTest:.38,color:0xcbd1b6}));
 const fm=new T.MeshBasicMaterial({map:firMap,side:T.DoubleSide,alphaTest:.32,fog:true,color:0xc9cfc1});firs.build(fm);
 const plant=mat({map:fernMap,alphaTest:.38,vertexColors:true});plant.onBeforeCompile=prog=>{prog.uniforms.breeze={value:0};prog.vertexShader='uniform float breeze;\n'+prog.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x+=.026*sin(breeze+position.z*.42)*(1.-uv.y);');updates.push(t=>prog.uniforms.breeze.value=t);};
 fronds.build(plant);
}
function buttresses(){
 const geo=new Surface();
 function spur(x,h,n,rx,ry,rz,phase){
 const {s,dist}=nearest(x,n),r=Math.max(rx,rz)*1.30+.45;if(dist<r+1.95&&h+ry*1.15>s.p.y-.2&&h-ry*1.15<s.p.y+3.1)return;
 const radii=[.06,.74,.94,.89,1,.91,.97,.75,.04],ys=[-1,-.89,-.57,-.46,-.16,-.08,.32,.78,1];
 geo.grid(8,26,(r,j)=>{const a=j*tau/26,rr=radii[r]*(1+.13*Math.sin(a*3+phase)+.075*Math.sin(a*7+phase+r*.67));
 const xx=x+Math.cos(a)*rx*rr+(r-4)*.08,nn=n+Math.sin(a)*rz*rr,yy=h+ry*(ys[r]+.08*Math.sin(a*3+phase)+.035*Math.sin(a*6+r));
 return [point(xx,yy,nn),j/26*(rx+rz)*.56+r*.035,yy*.42,new T.Color().setRGB(.48+.043*r,.48+.039*r,.46+.032*r)];});
 }
 spur(-7.8,25.2,10.5,4.2,4.05,5.6,.7);spur(-6.2,25.1,7.6,2.55,3.55,3.55,2.1);
 spur(-8.4,22,15.7,4.0,5.5,3.1,3.3);spur(-3.7,16.9,11.2,2.1,2.6,3.7,2.2);
 spur(-6.2,24.05,31.0,4.55,3.18,4.2,2.4);spur(-6.0,24.75,39.5,4.9,2.6,4.1,-1.55);
 spur(-17.4,19.0,36,4.4,8,6,.38);spur(-7.2,27.7,.6,3.3,2.6,3.7,1.4);
 spur(-15.4,22.1,53.1,8.3,6.1,6.4,2.65);spur(31.2,19.3,53.3,7.1,10.3,7.8,1.8);
 for(const [x,n,sz] of [[-1,85,1],[12,79,1.1],[2,74,.85],[-.7,81,.85],[5,15,1.4],[-2,7,1.05],[-1.6,22,1.65],[3.5,28,1.45]]){
 const h=ground(x,n);spur(x,h+.25,n,sz*1.3,sz*.67,sz,.83+x);}
 geo.build(mat({...bedrock,map:tex('../v0.1/art/quarried-stone.webp'),vertexColors:true,normalScale:new T.Vector2(.76,.76)}),true);
}
function rockForms(){
 // Eroded brows have solid tops, a jagged drip edge and a genuine soffit.
 const out=new Surface();function brow(x,h,n,w,d,depth){
 const shape=(u,v,side)=>{
  const rag=.65*Math.sin(u*18+v*2)+.32*Math.sin(v*15+u*6)+.20*Math.sin(u*35);
  const edge=v*v;return point(x+(u-.5)*w*(.72+.28*Math.sin(v*Math.PI))+.56*Math.sin(v*9+u*2)+.30*Math.sin(u*21+v*4),h+(side?depth:0)+rag*(side?.48:.58)+.40*Math.cos(u*7)-edge*.32,n+(v-.5)*d+rag*edge);
 };
 for(const side of [0,1])out.grid(13,25,(r,j)=>{const p=shape(j/25,r/13,side);return [p,p.x*.21,p.z*.21,side?0xaab19a:0x8a816a];},!side);
 for(const v of [0,1])out.grid(3,25,(r,j)=>{const p=shape(j/25,v,r/3);p.y=shape(j/25,v,0).y+r/3*depth;return [p,p.x*.20,p.y*.22,0xbab19b];});
 for(const u of [0,1])out.grid(3,13,(r,j)=>{const p=shape(u,j/13,0);p.y+=r/3*depth;return [p,p.z*.2,p.y*.22,0xa9997c];});
 }
 brow(-6.65,27.15,.9,6.8,5.2,1.9);brow(-8.2,22.35,35.6,11.3,13.7,3.45);out.build(cliffMat,true);
 // A perched stream gathers on the lip before it falls outside the gallery.
 
}
async function loadScan(name){
 const holder=document.createElement('a-entity');holder.setAttribute('visible','false');
 const pending=new Promise((resolve,reject)=>{holder.addEventListener('model-loaded',e=>resolve(e.detail.model),{once:true});holder.addEventListener('model-error',reject,{once:true});});
 scene.appendChild(holder);holder.setAttribute('gltf-model','url(../v0.1/art/'+name+'.glb)');
 const model=await pending;let geom;model.traverse(o=>{if(o.isMesh&&!geom)geom=o.geometry.clone();});holder.remove();if(!geom)throw Error('Scan has no mesh');
 geom.computeBoundingBox();const center=geom.boundingBox.getCenter(V());geom.translate(-center.x,-center.y,-center.z);
 return geom;
}
async function scans(){
 const [geom,lightGeometry]=await Promise.all([loadScan('strata'),loadScan('strata-distance')]);
 const base=tex('../v0.1/art/strata-diff.webp'),normal=tex('../v0.1/art/strata-nor_gl.webp',{color:false}),arm=tex('../v0.1/art/strata-arm.webp',{color:false});for(const t of [base,normal,arm])t.flipY=false;
 const m=mat({map:base,normalMap:normal,normalScale:new T.Vector2(.62,.62),roughnessMap:arm,roughness:.93});
 const arr=[];const place=(x,h,n,w,ht,dep,yaw,roll=0)=>{
 const {s,dist}=nearest(x,n),radius=Math.hypot(w,dep)*.64+.5;
 if(dist<radius+1.95&&h+ht*.65>s.p.y-.2&&h-ht*.65<s.p.y+3.1)return;
 arr.push({p:point(x,h,n),s:V(w/2.71,ht/2.48,dep/2.14),rot:[0,yaw,roll]});};
 for(const a of [[-6.8,27.3,8.8,6.9,4.2,6.3,.8],[-8.1,25.0,12.9,8.1,8.1,7.1,1.3],[-9.4,23.0,9.7,7.2,7.1,6.8,.8],[-6.5,24.7,-1,6.8,6.2,6.1,.8],[-3.9,28.8,-.5,8.5,2.8,5.4,.3],[-14.7,20.8,31,6.6,10.0,7.1,1.64],[-15.2,20.4,40.6,6,9.8,8,.8],[-5.2,25.1,31.5,7.9,4.3,5.2,-.18],[-4.8,24.7,39.6,7.3,4.8,5.8,.4],[-1.4,10,33.3,5.3,5.1,6,.7],[-17,24.5,52,15,6.8,9,.41],[31,20,53,8,13,7,-1.0]])place(...a);
 for(let i=0;i<15;i++){const n=range(-10,105),x=shelf(n)+range(3,7),h=ground(x,n);if(nearest(x,n).dist<6||Math.hypot(x-5,n-79)<12)continue;place(x,h-1,n,range(2.5,6.2),range(3,7),range(2.3,5),range(0,tau));}
 for(const a of [[-4,3.9,76.2,2,2.3,2,1],[1.8,4,83.2,2.7,1.3,2,2.3],[11.3,3.8,81.9,2.6,1.7,1.9,2.1]])place(...a);
 // Smaller clusters allow frustum culling behind the visitor.
 for(let i=-1;i<5;i++){
  const group=arr.filter(a=>Math.floor(-a.p.z/28)===i);if(!group.length)continue;
  const center=group.reduce((v,a)=>v.add(a.p),V()).multiplyScalar(1/group.length);
  const relative=group.map(a=>({...a,p:a.p.clone().sub(center)}));
  const lod=new T.LOD();lod.name='Stratified cliff';lod.position.copy(center);
  lod.addLevel(batch(geom,m,relative),0);lod.addLevel(batch(lightGeometry,m,relative),32,.12);world.add(lod);
 }
}
function start(){
 scene.object3D.add(world);scene.object3D.fog=new T.FogExp2(0xbcc9c5,.0048);
 const sun=new T.DirectionalLight(0xffe6bc,2.2);sun.position.set(55,31,-63);sun.target.position.set(2,16,-37);sun.position.copy(sun.target.position).add(V(55,38,-64));world.add(sun.target,sun);
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-49,right:49,top:46,bottom:-46,near:1,far:180});sun.shadow.bias=-.00032;sun.shadow.normalBias=.065;sun.shadow.camera.updateProjectionMatrix();
 world.add(new T.HemisphereLight(0xe1ecfb,0x8c7b61,1.42));
 for(const a of [[-2.8,25.5,-1.2],[-4.2,5.0,78.9]]){const light=new T.PointLight(0xffbd6a,12,7);light.position.copy(point(...a));world.add(light);}
 sky();terrain();flume();falls();poolAndRiver();structures();rockForms();buttresses();vegetation();mist();
 const box=new T.BoxGeometry(1,1,1);batch(box,timber,bars);batch(box,timber,rails);batch(box,metal,posts);batch(new T.CylinderGeometry(.49,.43,1,8),glass,lamps);batch(new T.CylinderGeometry(.48,.61,1,8),metal,caps);
 const positions={overlook:{p:point(-.56,24.52,.28),yaw:-.34,pitch:-.16},gallery:{p:point(-7.6,16.75,35.5),yaw:-.64,pitch:-.06},pool:{p:point(8.6,4.04,83.9),yaw:Math.PI-.21,pitch:.01},air:{p:point(39,26,31),yaw:.82,pitch:-.13},bridge:{p:point(-18.5,29,53),yaw:Math.PI/2,pitch:0}};
 const api={world,scene,point,route,samples,nearest,ground,poolFloor,runout,slideClearance,positions,ready:false,
 tick(t,cam){for(const m of animated)m.uniforms.time.value=t;for(const update of updates)update(t,cam);}};
 window.RainWorld=api;window.RainPassages?.build(api);scans().then(async()=>{
 await Promise.all(assets);
 // The sun and architectural casters are fixed. Reuse a single depth atlas throughout the visit.
 world.traverse(o=>{if(!o.isMesh||o.material.isShaderMaterial||o.material.depthWrite===false)return;o.castShadow=true;o.receiveShadow=!!o.material.isMeshStandardMaterial;});
 const shadow=scene.renderer.shadowMap;shadow.enabled=true;shadow.type=T.PCFShadowMap;shadow.autoUpdate=false;shadow.needsUpdate=true;

 const still=world.userData.pool,rt=new T.WebGLCubeRenderTarget(128),camera=new T.CubeCamera(.15,1100,rt);
 camera.position.copy(point(5,4.15,79));still.visible=false;camera.update(scene.renderer,scene.object3D);still.visible=true;
 still.material.uniforms.poolProbe.value=rt.texture;still.material.uniforms.useProbe.value=1;
 api.ready=true;scene.emit('rain-ready');}).catch(e=>{console.error('Canyon art could not finish loading',e);api.ready=true;api.degraded=true;scene.emit('rain-ready');});scene.emit('rain-built');
}
scene.hasLoaded?start():scene.addEventListener('loaded',start,{once:true});
})();
