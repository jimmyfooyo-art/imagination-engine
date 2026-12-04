/* Breath of Flight: guided breathing, keyboard and Quest controller fallback. */
AFRAME.registerComponent('breath-flight', {
  init: function () {
    this.ready = false;
    this.start = this.start.bind(this);
    if (this.el.hasLoaded) this.start();
    else this.el.addEventListener('loaded', this.start, {once:true});
  },
  start: function () {
    this.rig = this.el.querySelector('#rig');
    this.cam = this.el.querySelector('#camera');
    this.hud = this.el.querySelector('#hud');
    this.orb = this.el.querySelector('#breathOrb');
    this.ring = this.el.querySelector('a-torus');
    this.cloud = this.el.querySelector('#particles');
    if (!this.rig || !this.cam || !this.hud || !this.orb || !this.cloud) return;
    this.keys = {};
    this.stick = {x:0,y:0};
    this.state = 'idle';
    this.speedModes = [2, 6, 18];
    this.speedNames = ['Glide', 'Cruise', 'Soar'];
    this.speedMode = 1;
    this.boostSpeed = 30;
    this.boostLatched = false;
    this.currentSpeed = 0;
    this.elapsed = 0;
    this.cycles = 0;
    this.breathPhase = 'ready';
    this.breathTime = 0;
    this.breathSource = null;
    // Keep the guide in the player's view instead of leaving it on the platform.
    this.cam.object3D.add(this.orb.object3D);
    this.orb.object3D.position.set(0,-0.20,-1.65);
    this.hud.object3D.position.set(0,0.32,-1.5);
    this.home = new AFRAME.THREE.Vector3(0,0.125,0);
    this.rig.object3D.position.copy(this.home);
    this.direction = new AFRAME.THREE.Vector3();
    this.right = new AFRAME.THREE.Vector3();
    this.move = new AFRAME.THREE.Vector3();
    this.quat = new AFRAME.THREE.Quaternion();
    this.particles = [];
    for(let i=0;i<24;i++){
      const p=document.createElement('a-sphere');
      p.setAttribute('radius',0.025);
      p.setAttribute('material','shader: flat; color: #78f3ff; transparent: true; opacity: 0.55');
      this.cloud.appendChild(p);
      this.particles.push(p);
    }
    this.down = e => {
      if (['Space','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','KeyF','KeyR','Digit1','Digit2','Digit3','ShiftLeft','ShiftRight','KeyB'].includes(e.code)) e.preventDefault();
      this.keys[e.code]=true;
      if(e.repeat) return;
      if(e.code==='Space') this.breathPress('keyboard');
      if(e.code==='KeyF') this.toggleFlight();
      if(e.code==='KeyR') this.reset();
      if(e.code==='KeyB' && this.state==='flight') this.boostLatched=!this.boostLatched;
      if(['Digit1','Digit2','Digit3'].includes(e.code)) this.speedMode=Number(e.code.slice(-1))-1;
    };
    this.up = e => {this.keys[e.code]=false;if(e.code==='Space')this.breathRelease('keyboard');};
    this.blur = () => {
      this.keys={};this.stick={x:0,y:0};this.currentSpeed=0;this.boostLatched=false;
      if(this.state==='breathing')this.retryBreath();
    };
    window.addEventListener('keydown',this.down);
    window.addEventListener('keyup',this.up);
    window.addEventListener('blur',this.blur);
    this.onTrigger = () => {
      if(this.state==='idle'||this.state==='breathing')this.breathPress('controller');
      else this.toggleFlight();
    };
    this.onTriggerUp = () => this.breathRelease('controller');
    this.onGrip = () => this.reset();
    this.onStickClick = () => {if(this.state==='flight')this.speedMode=(this.speedMode+1)%this.speedModes.length;};
    this.onStick = e => {this.stick={x:e.detail.x||0,y:e.detail.y||0};};
    this.rightHand=this.el.querySelector('#rightHand');
    if(this.rightHand){
      this.rightHand.addEventListener('triggerdown',this.onTrigger);
      this.rightHand.addEventListener('triggerup',this.onTriggerUp);
      this.rightHand.addEventListener('gripdown',this.onGrip);
      this.rightHand.addEventListener('thumbstickmoved',this.onStick);
      this.rightHand.addEventListener('thumbstickdown',this.onStickClick);
    }
    this.ready=true;
    this.hint('Hold SPACE / right trigger to inhale\nRelease to exhale\n3 gentle cycles unlock flight');
  },
  hint: function(s) {
    if(this.lastHint!==s){this.hud.setAttribute('text','value',s);this.lastHint=s;}
  },
  retryBreath: function(){
    this.breathPhase='ready';this.breathTime=0;this.breathSource=null;
  },
  breathPress: function(source){
    if(this.state==='idle'){
      this.cycles=0;this.state='breathing';this.retryBreath();
    }
    if(this.state!=='breathing')return;
    // Starting too early during exhalation retries only the current cycle.
    if(this.breathPhase==='exhale'){this.retryBreath();}
    if(this.breathPhase==='ready'){
      this.breathPhase='inhale';this.breathTime=0;this.breathSource=source;
    }
  },
  breathRelease: function(source){
    if(this.state!=='breathing'||this.breathPhase!=='inhale'||source!==this.breathSource)return;
    if(this.breathTime<2.5){this.retryBreath();return;}
    this.breathPhase='exhale';this.breathTime=0;this.breathSource=null;
  },
  toggleFlight: function(){
    if(this.state==='hover')this.state='flight';
    else if(this.state==='flight'){this.state='hover';this.currentSpeed=0;this.boostLatched=false;}
  },
  reset: function(){
    this.state='idle';this.elapsed=0;this.currentSpeed=0;this.speedMode=1;this.boostLatched=false;
    this.cycles=0;this.retryBreath();
    this.orb.object3D.visible=true;
    this.rig.object3D.position.copy(this.home);
    this.hint('Hold SPACE / right trigger to inhale\nRelease to exhale\n3 gentle cycles unlock flight');
  },
  tick: function(time,delta){
    if(!this.ready)return;
    const dt=Math.min((delta||0)/1000,0.05);
    const pos=this.rig.object3D.position;
    let charge=0,pulse=0;
    if(this.state==='breathing'){
      const progress='\nCompleted breaths: '+this.cycles+' / 3';
      charge=this.cycles/3;
      if(this.breathPhase==='ready'){
        this.hint('Ready? Hold to inhale gently'+progress);
      }else if(this.breathPhase==='inhale'){
        this.breathTime+=dt;
        pulse=Math.min(this.breathTime/4,1);
        this.hint((this.breathTime<4?'Inhale gently':'Release and exhale gently')+progress);
      }else if(this.breathPhase==='exhale'){
        this.breathTime+=dt;
        pulse=Math.max(0,1-this.breathTime/4);
        this.hint('Exhale gently - keep button released'+progress);
        if(this.breathTime>=4){
          this.cycles++;
          this.retryBreath();
          if(this.cycles>=3){
            this.state='rising';
            this.orb.object3D.visible=false;
          }
        }
      }
    }
    if(this.state==='rising'){
      charge=1;
      this.hint('Three breaths complete!\nYou are becoming weightless...');
      const target=this.home.y+1.5;
      pos.y=Math.min(target,pos.y+dt*0.45);
      if(pos.y>=target-0.001)this.state='hover';
    }
    if(this.state==='hover'||this.state==='flight'){
      charge=1;
      if(this.state==='hover'){
        this.hint('Weightless!\nF / right trigger: fly\nR / right grip: return');
      }else{
        const boosting=!!(this.keys.ShiftLeft||this.keys.ShiftRight||this.boostLatched);
        const targetSpeed=boosting?this.boostSpeed:this.speedModes[this.speedMode];
        this.hint('Flight: '+(boosting?'BOOST':this.speedNames[this.speedMode])+' ('+targetSpeed+' m/s)\n1/2/3 or stick click: speed\nWASD / right stick: move\nQ/E: rise / descend | F: hover\nShift: hold boost | B: toggle boost | R: return');
        this.cam.object3D.getWorldQuaternion(this.quat);
        this.direction.set(0,0,-1).applyQuaternion(this.quat);
        this.direction.y=0;
        if(this.direction.lengthSq()>0.00001)this.direction.normalize();
        this.right.set(-this.direction.z,0,this.direction.x);
        const sx=Math.abs(this.stick.x)>0.2?this.stick.x:0;
        const sy=Math.abs(this.stick.y)>0.2?this.stick.y:0;
        const forward=(this.keys.KeyW?1:0)-(this.keys.KeyS?1:0)-sy;
        const lateral=(this.keys.KeyD?1:0)-(this.keys.KeyA?1:0)+sx;
        this.move.copy(this.direction).multiplyScalar(forward).addScaledVector(this.right,lateral);
        if(this.move.lengthSq()>1)this.move.normalize();
        // Ramp speed gently, but stop immediately when movement input is released.
        if(this.move.lengthSq()>0.00001){
          this.currentSpeed+=(targetSpeed-this.currentSpeed)*(1-Math.exp(-4*dt));
          pos.addScaledVector(this.move,dt*this.currentSpeed);
        }else{this.currentSpeed=0;}
        pos.y+=((this.keys.KeyQ?1:0)-(this.keys.KeyE?1:0))*dt*Math.min(3,targetSpeed*0.5);
        pos.y=Math.max(this.home.y,Math.min(8,pos.y));
        // Keep the test flight over the existing 45 m radius terrain.
        const radial=Math.hypot(pos.x,pos.z);
        if(radial>42){pos.x*=42/radial;pos.z*=42/radial;}
      }
    }
    this.orb.object3D.scale.setScalar(1+pulse*0.9+charge*0.35);
    if(this.ring)this.ring.setAttribute('material','emissiveIntensity',0.6+charge*1.4);
    this.particles.forEach((p,i)=>{
      const angle=i*Math.PI*2/24+time*0.0002;
      const radius=1.1+0.2*Math.sin(time*0.001+i);
      p.object3D.position.set(Math.cos(angle)*radius,0.4+(i%6)*0.2+0.12*Math.sin(time*0.002+i),Math.sin(angle)*radius);
      p.object3D.scale.setScalar(0.7+charge*1.4);
    });
  },
  remove: function(){
    this.el.removeEventListener('loaded',this.start);
    if(!this.ready)return;
    window.removeEventListener('keydown',this.down);
    window.removeEventListener('keyup',this.up);
    window.removeEventListener('blur',this.blur);
    if(this.rightHand){
      this.rightHand.removeEventListener('triggerdown',this.onTrigger);
      this.rightHand.removeEventListener('triggerup',this.onTriggerUp);
      this.rightHand.removeEventListener('gripdown',this.onGrip);
      this.rightHand.removeEventListener('thumbstickmoved',this.onStick);
      this.rightHand.removeEventListener('thumbstickdown',this.onStickClick);
    }
  }
});