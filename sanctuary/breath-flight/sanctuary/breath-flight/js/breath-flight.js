AFRAME.registerComponent('breath-flight', {
  init: function () {
    this.rig = document.querySelector('#rig');
    this.camera = document.querySelector('#camera');
    this.hud = document.querySelector('#hud');
    this.platform = document.querySelector('#platform');
    this.breathOrb = document.querySelector('#breathOrb');
    this.leftHand = document.querySelector('#leftHand');
    this.rightHand = document.querySelector('#rightHand');
    this.particles = document.querySelector('#particles');

    this.keys = {};
    this.breathHeld = false;
    this.charge = 0;
    this.levitating = false;
    this.flightMode = false;
    this.baseY = 0;
    this.targetY = 0;
    this.currentY = 0;
    this.floatTime = 0;
    this.forwardSpeed = 0;
    this.maxCharge = 100;

    this.createParticles();

    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;

      if (e.code === 'Space') {
        this.breathHeld = true;
      }

      if (e.code === 'KeyF' && this.levitating) {
        this.flightMode = !this.flightMode;
        this.updateHUD();
      }

      if (e.code === 'KeyR') {
        this.resetToPlatform();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;

      if (e.code === 'Space') {
        this.breathHeld = false;
      }
    });

    this.updateHUD();
  },

  createParticles: function () {
    for (let i = 0; i < 24; i++) {
      const p = document.createElement('a-sphere');
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.5 + Math.random() * 1.0;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = 0.2 + Math.random() * 1.5;

      p.setAttribute('radius', 0.02 + Math.random() * 0.02);
      p.setAttribute('color', '#6CF6FF');
      p.setAttribute('opacity', 0.25);
      p.setAttribute('material', 'emissive: #6CF6FF; emissiveIntensity: 1; transparent: true; opacity: 0.25');
      p.setAttribute('position', `${x} ${y} ${z}`);
      p.classList.add('breath-particle');
      this.particles.appendChild(p);
    }
  },

  resetToPlatform: function () {
    this.charge = 0;
    this.levitating = false;
    this.flightMode = false;
    this.targetY = 0;
    this.currentY = 0;
    this.forwardSpeed = 0;
    this.rig.object3D.position.set(0, 0, 2.5);
    this.updateHUD();
  },

  updateHUD: function () {
    let message = '';

    if (!this.levitating) {
      message = `SPACE = breathe\nCharge: ${Math.round(this.charge)} / ${this.maxCharge}\nBuild calm to levitate`;
    } else if (this.levitating && !this.flightMode) {
      message = `Levitating\nPress F for flight\nR = return to platform`;
    } else {
      message = `Flight mode\nW/S = forward/back\nA/D = strafe\nQ/E = rise/lower\nF = exit flight\nR = return`;
    }

    this.hud.setAttribute('text', 'value', message);
  },

  tick: function (time, deltaMs) {
    const dt = deltaMs / 1000;
    const rigPos = this.rig.object3D.position;
    const camObj = this.camera.object3D;
    this.floatTime += dt;

    // BREATHING / CHARGE
    if (!this.levitating) {
      if (this.breathHeld) {
        this.charge += 28 * dt;
      } else {
        this.charge -= 12 * dt;
      }

      this.charge = Math.max(0, Math.min(this.maxCharge, this.charge));

      // Orb pulse
      const orbScale = 1 + (this.charge / this.maxCharge) * 1.4 + Math.sin(time * 0.004) * 0.05;
      this.breathOrb.object3D.scale.set(orbScale, orbScale, orbScale);

      // Ring glow / platform response
      const ring = document.querySelector('a-torus');
      if (ring) {
        ring.setAttribute('material', 'emissiveIntensity', 0.6 + (this.charge / this.maxCharge) * 1.4);
      }

      // Subtle pre-levitation lift
      this.targetY = (this.charge / this.maxCharge) * 0.35;
      this.currentY += (this.targetY - this.currentY) * 2.2 * dt;
      rigPos.y = this.currentY;

      if (this.charge >= this.maxCharge) {
        this.levitating = true;
        this.flightMode = false;
        this.targetY = 2.2;
        this.updateHUD();
      }
    } else {
      // LEVITATION IDLE
      if (!this.flightMode) {
        const idleFloat = Math.sin(this.floatTime * 1.5) * 0.05;
        this.currentY += ((this.targetY + idleFloat) - this.currentY) * 1.8 * dt;
        rigPos.y = this.currentY;
      }
    }

    // FLIGHT MODE
    if (this.levitating && this.flightMode) {
      const direction = new THREE.Vector3();
      camObj.getWorldDirection(direction);
      direction.y = 0;
      direction.normalize();

      const right = new THREE.Vector3(direction.z, 0, -direction.x);

      const move = new THREE.Vector3();

      if (this.keys['KeyW']) move.add(direction);
      if (this.keys['KeyS']) move.sub(direction);
      if (this.keys['KeyA']) move.sub(right);
      if (this.keys['KeyD']) move.add(right);
      if (this.keys['KeyQ']) rigPos.y += 1.6 * dt;
      if (this.keys['KeyE']) rigPos.y -= 1.6 * dt;

      if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(2.2 * dt);
        rigPos.add(move);
      }

      // Gentle hover
      rigPos.y += Math.sin(this.floatTime * 2.2) * 0.004;
    }

    // Clamp minimum height
    if (rigPos.y < 0) rigPos.y = 0;

    // PARTICLE ANIMATION
    const particles = this.particles.children;
    const chargeRatio = this.charge / this.maxCharge;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const pos = p.object3D.position;
      const phase = (time * 0.001) + i;

      pos.y += Math.sin(phase) * 0.0015;
      p.setAttribute('material', 'opacity', 0.18 + chargeRatio * 0.65);

      const scale = 0.8 + chargeRatio * 1.4 + Math.sin(phase * 2.0) * 0.08;
      p.object3D.scale.set(scale, scale, scale);
    }

    // Hand glow intensifies with charge
    const handGlow = 0.4 + chargeRatio * 2.0;
    const leftSphere = this.leftHand.querySelector('a-sphere');
    const rightSphere = this.rightHand.querySelector('a-sphere');
    if (leftSphere) leftSphere.setAttribute('material', 'emissiveIntensity', handGlow);
    if (rightSphere) rightSphere.setAttribute('material', 'emissiveIntensity', handGlow);

    // Keep HUD fresh while charging
    if (!this.levitating) {
      this.updateHUD();
    }
  }
});
