/* Mycelial Gift Network v0.1: local, procedural, no external services. */
(function(){
  const KEY='imagination-engine.mycelium.v1';
  const nodes=[[0,0],[0,-14],[13,-12],[-16,-8],[20,9],[-14,18],[3,27]];
  const randomInt=n=>Math.floor(Math.random()*n);
  function fresh(){return {v:1,found:[],pending:null,nextAt:Date.now()+12000};}
  function read(){
    try{
      const s=JSON.parse(localStorage.getItem(KEY));
      if(s&&s.v===1&&Array.isArray(s.found)&&Number.isFinite(s.nextAt)){
        if(s.pending&&(!Number.isInteger(s.pending.to)||s.pending.to<1||s.pending.to>=nodes.length||!Number.isInteger(s.pending.from)||s.pending.from<0||s.pending.from>=nodes.length||s.pending.from===s.pending.to||!Number.isFinite(s.pending.depart)||!Number.isFinite(s.pending.arrive)||!Number.isInteger(s.pending.seed)))s.pending=null;
        s.found=s.found.filter(x=>x&&Number.isInteger(x.seed)&&Number.isInteger(x.to)&&x.to>0&&x.to<nodes.length).slice(-64);
        return s;
      }
    }catch(e){}
    return fresh();
  }
  function save(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){}}
  function dispatch(s,from,now){
    if(s.pending)return false;
    const candidates=nodes.map((_,i)=>i).filter(i=>i!==0&&i!==from);
    const last=s.found.length?s.found[s.found.length-1].to:-1;
    const preferred=candidates.filter(i=>i!==last);
    const pool=preferred.length?preferred:candidates;
    let seed=randomInt(2147483647);
    while(s.found.some(x=>x.seed===seed))seed=(seed+1)%2147483647;
    s.pending={from,to:pool[randomInt(pool.length)],seed,depart:now,arrive:now+6000+randomInt(7000)};
    save(s);return true;
  }
  function collect(s,now){
    if(!s.pending||now<s.pending.arrive)return null;
    const gift=s.pending;
    s.found.push({seed:gift.seed,to:gift.to,at:now});
    s.found=s.found.slice(-64);
    s.pending=null;
    s.nextAt=now+60000+randomInt(65000);
    save(s);return gift;
  }
  function seeded(seed){let n=seed>>>0;return()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296;};}
  // Each radial route joins the central hub. Branches are fixed across visits.
  AFRAME.registerComponent('mycelial-gifts',{
    init:function(){
      this.start=this.start.bind(this);
      if(this.el.hasLoaded)this.start();else this.el.addEventListener('loaded',this.start,{once:true});
    },
    start:function(){
      const T=AFRAME.THREE;
      this.rig=this.el.querySelector('#rig');
      this.camera=this.el.querySelector('#camera');
      if(!this.rig||!this.camera)return;
      this.s=read();this.root=new T.Group();this.el.object3D.add(this.root);
      this.routes=nodes.map((p,i)=>{
        const points=[];const rng=seeded(7291+i*512);
        for(let j=0;j<=24;j++){
          const t=j/24,bend=Math.sin(t*Math.PI)*(i%2?1:-1);
          points.push(new T.Vector3(p[0]*t+bend*1.5,-0.32,p[1]*t+bend*0.8));
        }
        return points;
      });
      const segments=[];
      const add=(a,b)=>segments.push(a.x,a.y,a.z,b.x,b.y,b.z);
      for(let i=1;i<nodes.length;i++){
        const path=this.routes[i],rng=seeded(i*931);
        for(let j=1;j<path.length;j++)add(path[j-1],path[j]);
        for(let j=3;j<path.length-2;j+=2){
          const a=path[j], side=j%4===1?1:-1;
          const b=a.clone().add(new T.Vector3(side*(0.5+rng()*1.1),-0.03,(rng()-.5)*2));
          const c=b.clone().add(new T.Vector3(side*(.3+rng()*.8),-.02,(rng()-.5)*1.4));
          add(a,b);add(b,c);
          add(b,b.clone().add(new T.Vector3(-side*.25,-.03,.5+rng()*.5)));
        }
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(segments,3));
      this.threadMat=new T.LineBasicMaterial({color:0x36ad85,transparent:true,opacity:.34});
      this.root.add(new T.LineSegments(geo,this.threadMat));
      const ringGeo=new T.TorusGeometry(.68,.025,6,24);
      const ringMat=new T.MeshBasicMaterial({color:0x4aa58c});
      const padGeo=new T.CylinderGeometry(.78,.93,.18,18);
      const padMat=new T.MeshStandardMaterial({color:0x203d37,roughness:.85});
      this.markers=[];
      for(let i=1;i<nodes.length;i++){
        const [x,z]=nodes[i];
        const pad=new T.Mesh(padGeo,padMat);pad.position.set(x,-.28,z);this.root.add(pad);
        const ring=new T.Mesh(ringGeo,ringMat);ring.rotation.x=-Math.PI/2;ring.position.set(x,-.15,z);this.root.add(ring);
        this.markers[i]=ring;
      }
      const pulseMat=new T.MeshBasicMaterial({color:0xffdc92});
      this.pulse=new T.Mesh(new T.SphereGeometry(.13,10,8),pulseMat);this.root.add(this.pulse);this.pulse.visible=false;
      this.beacon=new T.Group();this.root.add(this.beacon);
      const gold=new T.MeshBasicMaterial({color:0xffd68a,transparent:true,opacity:.8});
      const shell=new T.Mesh(new T.IcosahedronGeometry(.30,1),gold);this.beacon.add(shell);
      const halo=new T.Mesh(new T.TorusGeometry(.56,.025,6,32),gold);halo.rotation.x=Math.PI/2;this.beacon.add(halo);
      this.beacon.visible=false;
      this.reveals=[];
      this.label=document.createElement('a-entity');
      this.label.setAttribute('position','0 -0.58 -1.65');
      this.label.setAttribute('text','align: center; width: 1.9; color: #ffdf9e; wrapCount: 45');
      this.camera.appendChild(this.label);
      this.key=e=>{if(e.code==='KeyG'&&!e.repeat){e.preventDefault();this.send();}};
      window.addEventListener('keydown',this.key);
      this.left=this.el.querySelector('#leftHand');
      this.trigger=()=>this.send();
      if(this.left)this.left.addEventListener('triggerdown',this.trigger);
      this.say('G / left trigger: send a mystery through the network',6000);
      this.ready=true;
    },
    say:function(msg,duration){
      this.message=msg;this.until=Date.now()+duration;
    },
    nearest:function(){
      const p=this.rig.object3D.position;
      let best=0,d=Infinity;
      nodes.forEach((n,i)=>{const v=Math.hypot(p.x-n[0],p.z-n[1]);if(v<d){best=i;d=v;}});
      return {i:best,d};
    },
    send:function(){
      if(!this.ready)return;
      if(this.s.pending){this.say('Something is already traveling. Follow the golden signal.',4500);return;}
      const n=this.nearest();
      if(n.d>5){this.say('Move closer to a mycelial node to send a mystery.',4000);return;}
      if(dispatch(this.s,n.i,Date.now()))this.say('A mystery has entered the network...',4500);
    },
    reveal:function(gift){
      const T=AFRAME.THREE,rng=seeded(gift.seed),group=new T.Group(),kind=Math.floor(rng()*4);
      const hue=rng(),color=new T.Color().setHSL(hue,.8,.63);
      const [x,z]=nodes[gift.to];group.position.set(x,1.35,z);
      const geo=[new T.IcosahedronGeometry(.19,0),new T.TorusGeometry(.22,.04,6,16),new T.OctahedronGeometry(.23),new T.SphereGeometry(.12,10,8)][kind];
      const mat=new T.MeshBasicMaterial({color,transparent:true,opacity:.95});
      const count=5+Math.floor(rng()*8),parts=[];
      for(let i=0;i<count;i++){
        const mesh=new T.Mesh(geo,mat);group.add(mesh);
        parts.push({mesh,a:i*Math.PI*2/count,r:.35+rng()*.75,h:(rng()-.5)*.8,s:rng()});
      }
      this.root.add(group);
      this.reveals.push({group,parts,geo,mat,born:performance.now(),kind});
      // Keep effects bounded on low-power headsets.
      while(this.reveals.length>3)this.disposeReveal(this.reveals.shift());
    },
    disposeReveal:function(r){this.root.remove(r.group);r.geo.dispose();r.mat.dispose();},
    tick:function(time){
      if(!this.ready)return;
      const now=Date.now(),p=this.rig.object3D.position;
      if(!this.s.pending&&now>=this.s.nextAt)dispatch(this.s,this.nearest().i,now);
      let pending=this.s.pending, status='';
      this.pulse.visible=false;this.beacon.visible=false;
      const breath=this.el.components['breath-flight'];
      this.threadMat.opacity=.34+.25*Math.min(3,breath?breath.cycles||0:0)/3;
      if(pending){
        const route=this.routes[pending.from].slice().reverse().concat(this.routes[pending.to].slice(1));
        if(pending.from===0)route.splice(0,24);
        const arrived=now>=pending.arrive;
        const [x,z]=nodes[pending.to];
        if(!arrived){
          const t=Math.max(0,Math.min(1,(now-pending.depart)/(pending.arrive-pending.depart)));
          const idx=t*(route.length-1),a=Math.floor(idx),b=Math.min(route.length-1,a+1);
          this.pulse.position.copy(route[a]).lerp(route[b],idx-a);this.pulse.position.y=.03;
          this.pulse.visible=true;
          status='A mystery is traveling through the roots...';
        }else{
          this.beacon.visible=true;this.beacon.position.set(x,1.05+.12*Math.sin(time*.002),z);
          this.beacon.rotation.y=time*.001;
          const distance=Math.hypot(p.x-x,p.z-z);
          status='A golden signal has emerged. Explore to find it.';
          if(distance<3&&p.y<4&&(!breath||breath.state==='flight'||breath.state==='hover')){
            const gift=collect(this.s,now);
            if(gift){this.reveal(gift);this.say('A gift from the network. Yours to discover.',6500);}
            this.beacon.visible=false;status='';
          }
        }
      }else status='G / left trigger: send a mystery near a node';
      for(let i=this.reveals.length-1;i>=0;i--){
        const r=this.reveals[i],age=(performance.now()-r.born)/1000;
        if(age>45){this.disposeReveal(r);this.reveals.splice(i,1);continue;}
        r.mat.opacity=Math.min(.95,Math.max(0,(45-age)/5));
        r.parts.forEach((q,j)=>{
          const a=q.a+age*(r.kind===2?-.65:.45);
          q.mesh.position.set(Math.cos(a)*q.r, q.h+.23*Math.sin(age*1.4+j),Math.sin(a)*q.r);
          q.mesh.rotation.set(age*.3+j,age*.5+q.s,age*.12);
          q.mesh.scale.setScalar(.65+q.s*.6+.12*Math.sin(age*2+j));
        });
      }
      const message=now<this.until?this.message:status;
      if(this.last!==message){this.label.setAttribute('text','value',message);this.last=message;}
    },
    remove:function(){
      this.el.removeEventListener('loaded',this.start);
      if(!this.ready)return;
      window.removeEventListener('keydown',this.key);
      if(this.left)this.left.removeEventListener('triggerdown',this.trigger);
      this.label.remove();
      const resources=new Set();
      this.root.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material)resources.add(o.material);});
      resources.forEach(r=>r.dispose());
      this.el.object3D.remove(this.root);
    }
  });
  // Pure state functions are intentionally not exposed to the player.
})();