/* Raincourt · dimensions are metres. Static surfaces share one draw per material. */
(() => {
  const T = AFRAME.THREE;
  const assets = new URL('assets/', document.currentScript.src);
  let shelter = true;
  let waterMotion = false;
  let active;
  window.setShelter = enabled => {
    shelter = Boolean(enabled);
    if (active) active.screen.visible = shelter;
  };
  window.setWaterMotion = enabled => { waterMotion = Boolean(enabled); };

  function batch(group, material) {
    const positions = [], uvs = [], colors = [];
    return {
      tri(a, b, c, uv, shade = 1) {
        positions.push(...a, ...b, ...c);
        uvs.push(...uv);
        for (let i = 0; i < 3; i++) colors.push(shade, shade, shade);
      },
      quad(a, b, c, d, u = 1, v = 1, shade = 1) {
        this.tri(a,b,c,[0,0,u,0,u,v],shade);
        this.tri(a,c,d,[0,0,u,v,0,v],shade);
      },
      box(x,y,z,w,h,d, tile = 1, shade = 1) {
        const l=x-w/2, r=x+w/2, b=y-h/2, t=y+h/2, f=z+d/2, k=z-d/2;
        this.quad([l,b,f],[r,b,f],[r,t,f],[l,t,f],w/tile,h/tile,shade);
        this.quad([r,b,k],[l,b,k],[l,t,k],[r,t,k],w/tile,h/tile,shade);
        this.quad([r,b,f],[r,b,k],[r,t,k],[r,t,f],d/tile,h/tile,shade);
        this.quad([l,b,k],[l,b,f],[l,t,f],[l,t,k],d/tile,h/tile,shade);
        this.quad([l,t,f],[r,t,f],[r,t,k],[l,t,k],w/tile,d/tile,shade);
        this.quad([l,b,k],[r,b,k],[r,b,f],[l,b,f],w/tile,d/tile,shade);
      },
      finish() {
        if (!positions.length) return;
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
        geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        geometry.computeVertexNormals();
        group.add(new T.Mesh(geometry, material));
      }
    };
  }

  AFRAME.registerComponent('sanctuary-world', {
    init() {
      const root = new T.Group(), screen = new T.Group();
      this.el.setObject3D('raincourt', root);
      root.add(screen);
      this.screen = screen;
      screen.visible = shelter;
      active = this;
      const loader = new T.TextureLoader();
      const textures = this.textures = [];
      function photo(name) {
        const tex=loader.load(new URL(name+'.jpg',assets).href);
        tex.colorSpace=T.SRGBColorSpace;
        tex.wrapS=tex.wrapT=T.RepeatWrapping;
        tex.anisotropy=4;
        textures.push(tex);
        return tex;
      }
      const materials = this.materials = [];
      function matte(color, map, double=false) {
        const m=new T.MeshLambertMaterial({color,map:map||null,vertexColors:true,
          side:double?T.DoubleSide:T.FrontSide});
        materials.push(m);
        return m;
      }
      let seed=149321;
      function rand() { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
      const planks=photo('wood_planks'), stone=photo('mossy_rock'), slateMap=photo('slate_floor');
      const timberMat=matte('#e5b58b',planks);
      const cliffMat=matte('#d4d2b4',stone,true);
      const wallMat=matte('#e4e6cc',photo('mossy_stone_wall'));
      const slateMat=matte('#cec3a9',slateMap);
      const metalMat=matte('#493f32'), bronzeMat=matte('#a88954');
      const vegetationMat=matte('#61814a',null,true);
      
      const textileMat=matte('#b2724b',planks);
      const plasterMat=matte('#e0c6a4');
      const lightMat=new T.MeshBasicMaterial({color:'#ffdf9b',vertexColors:true});
      materials.push(lightMat);
      const batches=[];
      function use(material, parent=root){const b=batch(parent,material); batches.push(b);return b;}
      const wood=use(timberMat),cliff=use(cliffMat),wall=use(wallMat),slate=use(slateMat);
      const iron=use(metalMat),bronze=use(bronzeMat),green=use(vegetationMat);
      const cloth=use(textileMat), plaster=use(plasterMat), glow=use(lightMat);

      // Opaque floor extends past all three allowed viewpoints. Deck edge is modelled on three sides.
      slate.box(0,-.24,-.6,9.6,.47,10.55,2.1);
      wood.box(0,-.025,-3.55,9.35,.06,4.12,2.35);
      wall.box(0,-1.06,2.2,10.1,1.7,6.0,2.9);
      wall.box(0,1.56,4.27,9.5,3.2,.57,2.1);
      wall.box(-4.52,1.57,.92,.59,3.25,6.45,2.1);
      wall.box(4.65,1.57,.88,.45,3.25,6.75,2.3);

      // Gently lifted soffit with a dark fascia, exposed joists and a planted cap.
      for(let n=0;n<23;n++){
        const x=-4.83+n*.437, y=3.15+.38*Math.cos(x*.36);
        wood.box(x,y,.98,.443,.17,6.63,1.75,.82+.15*rand());
        green.box(x,y+.20,.97,.451,.23,6.68,1,.55+.15*rand());
        iron.box(x,y+.07,-2.37,.448,.28,.14);
      }
      for(let z=-2.17;z<=4.2;z+=1.56) wood.box(0,3.02,z,9.65,.24,.16,2);
      for(const x of [-3.64,2.04]){
        for(const z of [-2.16,3.46]){
          slate.box(x,.25,z,.41,.52,.44,1.1);
          wood.box(x,1.82,z,.23,2.69,.25,1.7);
          bronze.box(x,.53,z,.247,.055,.27);
        }
      }
      // Reading alcove. Folded blanket, low shelf, volumes and pottery give the room a human scale.
      wood.box(-3.22,.48,1.15,1.1,.14,2.38,1.5);
      wood.box(-3.65,.88,1.15,.15,.71,2.42,1.4);
      cloth.box(-3.22,.61,1.15,.92,.16,2.32,1.4);
      cloth.box(-3.18,.708,1.81,.94,.035,.61,1.5,.76);
      for(const z of [.14,2.14]) slate.box(-3.28,.22,z,.71,.43,.26,.8);
      wood.box(-1.6,1.06,3.77,3.18,.13,.49,1.4);
      for(let n=0;n<9;n++){
        const h=.16+rand()*.18;
        (n%3===0?cloth:n%3===1?slate:wood).box(-2.71+n*.134,1.13+h/2,3.75,.09+rand()*.035,h,.21);
      }
      function vessel(x,y,z,r,h, material) {
        const levels=[[0,.54],[.13,.85],[.56,1],[.93,.69],[1,.64],[.95,.48]];
        for(let j=1;j<levels.length;j++)for(let i=0;i<14;i++) {
          const point=(n,k)=>[x+Math.cos(-n*Math.PI/7)*levels[k][1]*r,y+levels[k][0]*h,z+Math.sin(-n*Math.PI/7)*levels[k][1]*r];
          material.quad(point(i,j-1),point(i+1,j-1),point(i+1,j),point(i,j),.2,.3,.89+.08*j/5);
        }
      }
      vessel(-.43,1.14,3.73,.18,.28,bronze);
      // Deep lantern housings with a shaded amber face, fixed intensity.
      for(const [x,y,z] of [[-3.64,2.35,-2.0],[2.04,2.35,-2.0],[-2.6,2.18,3.89],[3.98,1.92,-2.68]]) {
        iron.box(x,y,z,.21,.42,.2);
        glow.box(x,y,z-.005,.165,.29,.204);
        for(const q of [-.067,0,.067]) bronze.box(x+q,y,z+.101,.012,.33,.016);
      }

      // Floor-to-sill glazing with an opaque knee wall. The level deck has a continuous coping.
      const glass = new T.MeshBasicMaterial({color:'#a6cec5',transparent:true,opacity:.095,
        side:T.DoubleSide,depthWrite:false,vertexColors:true});
      materials.push(glass);
      const glazing=use(glass);
      function frontRail(){
        wall.box(0,.27,-5.49,9.62,.58,.33,1.8);
        wood.box(0,1.16,-5.48,9.65,.108,.17,2.1);
        for(let k=0;k<=8;k++) iron.box(-4.64+k*1.16,.81,-5.49,.056,.69,.07);
        glazing.quad([-4.65,.51,-5.49],[4.65,.51,-5.49],[4.65,1.11,-5.49],[-4.65,1.11,-5.49]);
        for(const x of [-4.66,4.66]){
          wall.box(x,.27,-3.68,.27,.58,3.9,1.8);
          wood.box(x,1.16,-3.68,.17,.108,3.9,2.1);
          for(let n=0;n<4;n++) iron.box(x,.81,-5.4+n*1.13,.07,.7,.058);
          glazing.quad([x,.51,-5.42],[x,.51,-1.74],[x,1.11,-1.74],[x,1.11,-5.42]);
        }
      }
      frontRail();

      // Cut stone passage and a recessed, round-headed door with its own brass star chart.
      const dx=3.22, dz=-3.13, spring=1.57, radius=.685;
      wall.box(dx,1.44,dz-.16,2.49,2.89,.42,1.9);
      for(let j=0;j<11;j++) {
        const px=dx+(j-5)*.108, top=spring+Math.sqrt(Math.max(0,radius*radius-(px-dx)**2));
        wood.box(px,top/2,dz+.081,.107,top,.09,1.1,.61+.12*rand());
      }
      for(const s of [-1,1]) slate.box(dx+s*.71,.82,dz+.133,.17,1.65,.19,1.12);
      for(let n=0;n<17;n++) {
        const p=(i,r,z)=>[dx+Math.cos(i*Math.PI/17)*r,spring+Math.sin(i*Math.PI/17)*r,z];
        const a=p(n,.62,dz+.24),b=p(n,.815,dz+.24),c=p(n+1,.815,dz+.24),d=p(n+1,.62,dz+.24);
        slate.quad(a,b,c,d,.28,.33,.77+.19*rand());
      }
      bronze.box(dx+.37,.91,dz+.19,.056,.22,.066);
      const circle=(x,y,z,r,b) => {
        for(let n=0;n<32;n++){
          const f=(i,radius)=>[x+radius*Math.cos(i*Math.PI/16),y+radius*Math.sin(i*Math.PI/16),z];
          b.quad(f(n,r*.92),f(n,r),f(n+1,r),f(n+1,r*.92));
        }
      };
      circle(dx,1.53,dz+.136,.173,bronze);circle(dx,1.53,dz+.138,.105,bronze);
      glow.box(dx,1.53,dz+.145,.027,.027,.018);
      for(let n=0;n<8;n++) slate.box(dx,-.007,-2.87+n*.52,1.51,.056,.45,1.67,.86+.1*rand());
      for(let n=0;n<4;n++) bronze.box(2.25,.017,-2.5+n*.83,.103,.011,.024);

      // Rock buttresses use overlapping irregular profiles and world-scale rock texture.
      function outcrop(x,y,z,rx,ry,rz) {
        const rows=[], count=17;
        for(let j=0;j<8;j++){
          const ring=[],v=j/7, taper=Math.sin(v*Math.PI*.87+.12)*.42+.56;
          for(let i=0;i<count;i++){
            const a=i*Math.PI*2/count, w=taper*(.92+.12*Math.sin(3*a+j*.58)+.07*rand());
            ring.push([x+Math.cos(a)*rx*w,y+v*ry+.17*Math.sin(a*2+j*.4),z+Math.sin(a)*rz*w]);
          }
          rows.push(ring);
        }
        for(let j=0;j<7;j++)for(let i=0;i<count;i++){
          const k=(i+1)%count;
          cliff.quad(rows[j][k],rows[j][i],rows[j+1][i],rows[j+1][k],1.12,ry/14,.81+.15*rand());
        }
        for(let i=0;i<count;i++) cliff.tri(rows[7][i],[x,y+ry+.24,z],rows[7][(i+1)%count],[0,0,1,1,.8,0]);
      }
      outcrop(-6.35,-12,-1.07,3.25,16.1,4.05);
      outcrop(6.36,-13,1.92,3.18,16.74,5.78);
      outcrop(1,-15,5.53,8.7,19.21,3.86);
      outcrop(-2.74,-14,-3.1,3.18,13.6,2.52);
      outcrop(3.63,-12,-3.45,2.19,11.76,2.98);
      // Sheltered mode encloses the open edges with earth and a planted wall.
      const safeWall=use(wallMat,screen), safePlaster=use(plasterMat,screen);
      safeWall.box(0,1.51,-6.17,11.93,3.3,1.21,2.85);
      safeWall.box(-5.31,1.53,-3.59,1.08,3.38,6.74,2.7);
      safeWall.box(5.31,1.53,-3.59,1.08,3.38,6.74,2.7);
      safePlaster.box(0,3.17,-6.16,11.95,.094,1.22,2,.77);
      // A shallow rill under the water curtain, away from the stone interaction.
      slate.box(-3.65,.20,-2.62,1.66,.41,2.8,1.2);
      for(const x of [-4.43,-2.87]) slate.box(x,.43,-2.62,.12,.22,2.8,1.16);
      for(const z of [-3.96,-1.28]) slate.box(-3.65,.43,z,1.49,.22,.12,1.16);
      const waterMat=matte('#5b8c83',null,true), pool=use(waterMat);
      pool.box(-3.65,.427,-2.62,1.47,.028,2.55);
      slate.box(-3.86,2.62,-2.8,1.81,.18,1.03,1.3);
      const fallCanvas=document.createElement('canvas');
      fallCanvas.width=128; fallCanvas.height=256;
      const ctx=fallCanvas.getContext('2d');
      ctx.fillStyle='#477974';ctx.fillRect(0,0,128,256);
      for(let n=0;n<1100;n++){
        const x=rand()*128,y=rand()*256,h=2+rand()*86;
        ctx.fillStyle='rgba(215,239,224,'+(.08+rand()*.35)+')';
        for(const dy of [0,-256])ctx.fillRect(x,y+dy,.25+rand()*1.1,h);
      }
      const fallTexture=this.fallTexture=new T.CanvasTexture(fallCanvas);
      fallTexture.wrapT=T.RepeatWrapping; fallTexture.colorSpace=T.SRGBColorSpace;textures.push(fallTexture);
      const cascade=use(matte('#e4f0df',fallTexture,true));
      for(let n=0;n<15;n++){
        const p=(i,j)=>[-2.99+.038*Math.cos(i*.93)-.13*j,2.55-2.11*j,-3.24+i*.056+.015*Math.sin(i*.6)*j];
        cascade.quad(p(n,1),p(n+1,1),p(n+1,0),p(n,0),.27,1,.80+.18*rand());
      }

      // Crop of an actual scanned fern frond. Curved ribbons share two batches,
      // one persistent and one belonging to the optional garden enclosure.
      const frondMap=loader.load(new URL('fern-frond.webp',assets).href);
      frondMap.colorSpace=T.SRGBColorSpace; textures.push(frondMap);
      const frondMat=matte('#ebf2ce',frondMap,true);
      frondMat.alphaTest=.42;
      const plants=use(frondMat), coveredPlants=use(frondMat,screen);
      function fern(x,y,z,size, leaves=8, target=plants) {
        for(let n=0;n<leaves;n++){
          const a=(n+rand()*.72)*2*Math.PI/leaves, len=size*(.67+rand()*.49);
          const rise=.49+rand()*.36, width=len*(.081+rand()*.026);
          const point=(t,side)=>[x+Math.cos(a)*len*t-Math.sin(a)*width*side,
            y+len*(Math.sin(t*2.22)*rise+t*.072),z+Math.sin(a)*len*t+Math.cos(a)*width*side];
          const shade=.81+.18*rand();
          for(let j=0;j<5;j++){
            const t=j/5,k=(j+1)/5, l=point(t,-1),r=point(t,1),lt=point(k,-1),rt=point(k,1);
            target.tri(l,r,rt,[0,t,1,t,1,k],shade);
            target.tri(l,rt,lt,[0,t,1,k,0,k],shade);
          }
        }
      }
      for(const [x,z,w,d] of [[-2.65,-4.65,1.75,.78],[1.62,-4.72,1.50,.68],[-3.86,2.9,.75,.65],[3.99,-1.97,.66,.85]]){
        slate.box(x,.27,z,w,.54,d,1.04);
        cliff.box(x,.546,z,w*.95,.047,d*.93,.42,.75);
        for(let i=0;i<9;i++) fern(x+(rand()-.5)*w*.86,.55,z+(rand()-.5)*d*.7,.34+rand()*.29);
      }
      for(let i=0;i<27;i++) fern(-4.6+i*.35,3.56,-2.22+rand()*.41,.33+rand()*.47,6);
      for(let i=0;i<32;i++) {
        const x=-5.46+i*.35;
        fern(x,3.18,-5.75,.47+rand()*.5,6,coveredPlants);
        if(i%3===0) fern(x,.57,-5.24,.44+rand()*.37,7,coveredPlants);
      }

      // At the sheltered viewpoint the perimeter is a courtyard garden.
      // A pale limewashed niche and a real branching espalier soften the high wall.
      const gardenBark=use(timberMat,screen), gardenMetal=use(bronzeMat,screen);
      const foliage=use(matte('#799445',null,true),screen);
      const lightFoliage=use(matte('#abb872',null,true),screen);
      safePlaster.box(0,1.92,-5.51,5.77,2.51,.13,2,.89);
      for(const x of [-2.96,2.96]) safeWall.box(x,1.77,-5.51,.17,2.88,.28,1.75);
      for(let n=0;n<5;n++) safeWall.box(-2.2+n*1.1,.37,-5.22,1.10,.72,.5,1.6);
      // Brass circles form a climbing frame for the tree and appear between its branches.
      for(const r of [.83,1.03]) for(let n=0;n<56;n++){
        const q=(i,delta)=>[-.28+Math.cos(i*Math.PI/28)*(r+delta),1.91+Math.sin(i*Math.PI/28)*(r+delta),-5.42];
        gardenMetal.quad(q(n,0),q(n,.012),q(n+1,.012),q(n+1,0));
      }
      function stem(a,b,wide,tip) {
        const direction=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
        const across=direction.clone().cross(new T.Vector3(0,0,1)).normalize();
        const up=direction.clone().cross(across);
        function rim(v,r,k){
          const t=k*Math.PI/4;
          return v.map((c,i)=>c+r*(across.getComponent(i)*Math.cos(t)+up.getComponent(i)*Math.sin(t)));
        }
        for(let n=0;n<8;n++) gardenBark.quad(rim(a,wide,n),rim(a,wide,n+1),rim(b,tip,n+1),rim(b,tip,n),.2,.8,.80);
      }
      function spray(x,y,z,spread){
        for(let j=0;j<19;j++){
          const side=rand()<.5?-1:1, t=rand(), l=(.12+rand()*.13)*spread, w=l*.23;
          const px=x+side*t*spread*.25, py=y+rand()*.11, pz=z+rand()*.18;
          const start=[px,py,pz],end=[px+l*side,py+.05-l*.37,pz+.03];
          const top=[px+l*.56*side,py+.04+w,pz+.025], lower=[px+l*.45*side,py+.01-w,pz+.02];
          (j%4?foliage:lightFoliage).quad(start,lower,end,top,1,1,.69+rand()*.30);
        }
      }
      function tree(x,z,scale,flip){
        const at=(lx,ly,lz)=>[x+lx*scale*flip,.60+ly*scale,z+lz];
        const joints=[[0,0,0],[.09,.57,.014],[-.07,1.09,0],[.16,1.55,-.01],[.49,1.91,0],[.71,2.35,-.02]];
        for(let n=1;n<joints.length;n++)stem(at(...joints[n-1]),at(...joints[n]),.082*(1-(n-1)*.16)*scale,.082*(1-n*.16)*scale);
        for(let n=0;n<12;n++){
          const origin=joints[1+n%4], side=n%2===0?-1:1;
          const extent=(.55+rand()*.66)*side, lift=.22+rand()*.57;
          const joint=at(origin[0]+extent*.38,origin[1]+lift*.71,-.035),branch=at(origin[0]+extent,origin[1]+lift,0);
          stem(at(...origin),joint,.036*scale,.021*scale);stem(joint,branch,.021*scale,.007*scale);
          for(let k=1;k<=4;k++) {
            const t=k*.25, h=.13+rand()*.31;
            const base=joint.map((v,i)=>v+(branch[i]-v)*t);
            const twig=[base[0]+side*scale*(.06+rand()*.18),base[1]+h,base[2]+.035];
            stem(base,twig,.009,.003);spray(...twig,.69+scale*.37);
          }
        }
      }
      tree(-1.51,-5.03,1.11,1);
      tree(1.66,-5.09,.80,-1);

      // Inlaid radial brass arcs mark the sheltered threshold at floor level.
      for(let ring=0;ring<2;ring++)for(let i=0;i<56;i++){
        const r=1.32+.095*ring,p=(k,d)=>[Math.cos(k*Math.PI/28)*(r+d),.003,Math.sin(k*Math.PI/28)*(r+d)];
        bronze.quad(p(i,0),p(i+1,0),p(i+1,.012),p(i,.012));
      }
      batches.forEach(b=>b.finish());
    },
    tick(time, delta) {
      if(waterMotion && this.fallTexture) this.fallTexture.offset.y=(this.fallTexture.offset.y + Math.min(delta,100)*.00033)%1;
    },
    remove() {
      const root=this.el.getObject3D('raincourt');
      if(root)root.traverse(o=>{if(o.geometry)o.geometry.dispose();});
      this.materials.forEach(m=>m.dispose());
      this.textures.forEach(t=>t.dispose());
      this.el.removeObject3D('raincourt');
      if(active===this) active=null;
    }
  });
})();
