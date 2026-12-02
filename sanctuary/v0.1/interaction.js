// Local, reusable WebXR controls. All positions use metres; all gains start silent.
(() => {
  'use strict';
  const THREE = AFRAME.THREE;
  const stations = {arrival: [0, 0], deck: [0, -3.5], passage: [3.2, 0]};
  const levels = [0, 0.2, 0.45, 0.7, 1];
  const prefs = {shelter: true, motion: false, navigation: false, wind: 0, water: 0, station: 'arrival', glowing: false};
  let experience;
  let sound;
  const worldPosition = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const up = new THREE.Vector3();
  const orientation = new THREE.Quaternion();
  const otherEye = new THREE.Vector3();

  function notify() {
    experience?.drawPanel();
    document.dispatchEvent(new CustomEvent('sanctuary-change', {detail: {...prefs}}));
  }

  // Closed-loop environmental beds. Keep direct current out and crossfade gain changes.
  function createAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    const context = new AudioContextClass();
    const layers = {};
    for (const [name, cutoff, location] of [
      ['water', 2100, [-3.75, 1, -2.8]],
      ['wind', 520, [6, 4, -10]]
    ]) {
      const length = context.sampleRate * 6;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const samples = buffer.getChannelData(0);
      // Periodic overlap eliminates the seam at the end of the noise buffer.
      const overlap = Math.floor(context.sampleRate / 8);
      const noise = new Float32Array(length + overlap);
      let brown = 0;
      for (let i = 0; i < noise.length; i++) {
        const white = (Math.random() * 2 - 1);
        brown = (brown + white * 0.045) / 1.019;
        noise[i] = name === 'water' ? 0.42 * white + brown : brown * 3.4;
      }
      for (let i = 0; i < length; i++) {
        const mix = Math.min(1, i / overlap);
        samples[i] = i < overlap ? noise[length + i] * (1 - mix) + noise[i] * mix : noise[i];
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const lowpass = context.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = cutoff;
      const panner = context.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 4;
      panner.rolloffFactor = 0.55;
      panner.setPosition(...location);
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(lowpass).connect(panner).connect(gain).connect(context.destination);
      source.start();
      layers[name] = gain;
    }
    return {context, layers};
  }

  function refreshAudio() {
    if (!sound && (prefs.water || prefs.wind)) {
      try { sound = createAudio(); } catch (error) { console.warn('Audio unavailable', error); }
    }
    if (!sound) return;
    const {context, layers} = sound;
    if ((prefs.water || prefs.wind) && context.state === 'suspended') context.resume().catch(() => {});
    for (const layer of ['water', 'wind']) {
      layers[layer].gain.setTargetAtTime(document.hidden ? 0 : prefs[layer] * 0.24, context.currentTime, 0.22);
    }
  }
  for (const type of ['pointerdown', 'keydown', 'visibilitychange']) {
    document.addEventListener(type, () => { if (sound) refreshAudio(); });
  }

  const controls = window.SanctuaryControls = {
    get state() { return {...prefs}; },
    set(key, value) {
      if (key === 'wind' || key === 'water') {
        const volume = Number(value);
        if (!Number.isFinite(volume)) return false;
        prefs[key] = Math.min(1, Math.max(0, volume));
        refreshAudio();
      } else if (['navigation', 'shelter', 'motion'].includes(key)) {
        prefs[key] = value === true;
        if (key === 'shelter') window.setShelter?.(prefs.shelter);
        if (key === 'motion') window.setWaterMotion?.(prefs.motion);
      } else { return false; }
      notify();
      return true;
    },
    go(station) {
      if (!Object.hasOwn(stations, station) || (!prefs.navigation && station !== 'arrival') || !experience) return false;
      experience.move(station);
      prefs.station = station;
      notify();
      return true;
    },
    touchStone() {
      prefs.glowing = !prefs.glowing;
      experience?.applyGlow();
      notify();
    },
    resetStone() { experience?.recallStone(); }
  };

  function entity(parent, tag, attributes) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    parent.appendChild(element);
    return element;
  }

  function nextLevel(key) {
    controls.set(key, levels.find(level => level > prefs[key] + 0.001) ?? 0);
  }

  const panelWidth = 640;
  const rowHeight = 67;
  const headerHeight = 88;
  const pretty = name => name[0].toUpperCase() + name.slice(1);

  // Keep the tested A-Frame pinch/ownership logic, using local WebXR joint poses.
  // Two draws per hand replace the default remotely downloaded skinned hand model.
  AFRAME.registerComponent('sanctuary-hand', {
    dependencies: ['hand-tracking-grab-controls'],
    after: ['hand-tracking-controls'],
    init() {
      const el = this.el;
      this.tracker = el.components['hand-tracking-controls'];
      el.setAttribute('hand-tracking-controls', 'modelStyle', 'dots');
      el.setAttribute('obb-collider', 'trackedObject3D', 'components.hand-tracking-controls.jointEls.9.object3D');
      el.parentElement.object3D.add(this.tracker.wristObject3D);
      this.matrix = new THREE.Matrix4();
      this.scale = new THREE.Vector3();
      this.noRotation = new THREE.Quaternion();
      this.markers = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5),
        new THREE.MeshBasicMaterial({color: 0xb4ded2}), 25);
      this.markers.frustumCulled = false;
      this.markers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.parents = [0, 0,1,2,3, 0,5,6,7,8, 0,10,11,12,13, 0,15,16,17,18, 0,20,21,22,23];
      const lineGeometry = new THREE.BufferGeometry();
      this.endpoints = new THREE.BufferAttribute(new Float32Array(24 * 6), 3);
      this.endpoints.setUsage(THREE.DynamicDrawUsage);
      lineGeometry.setAttribute('position', this.endpoints);
      this.lines = new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({color: 0x89b5a4}));
      this.lines.frustumCulled = false;
      this.symbol = new THREE.Group();
      this.symbol.add(this.markers, this.lines);
      this.symbol.visible = false;
      el.object3D.add(this.symbol);
    },
    tick() {
      const joints = this.tracker.jointEls;
      const tracked = this.tracker.hasPoses && this.el.sceneEl.is('vr-mode') &&
        this.el.components['tracked-controls']?.controller?.hand;
      this.symbol.visible = !!tracked;
      if (!tracked || joints.length !== 25) return;
      if (!this.jointsReady) {
        // Joint coordinates are already in the reference space of the rig.
        for (const joint of joints) {
          this.el.object3D.add(joint.object3D);
          joint.removeAttribute('geometry');
        }
        this.jointsReady = true;
      }
      for (let i = 0; i < 25; i++) {
        const joint = joints[i].object3D;
        this.scale.setScalar(Math.max(0.0035, this.tracker.jointRadii[i] * 0.78));
        this.markers.setMatrixAt(i, this.matrix.compose(joint.position, this.noRotation, this.scale));
        if (i === 0) continue;
        const parent = joints[this.parents[i]].object3D.position;
        const here = joint.position;
        this.endpoints.setXYZ((i-1)*2, parent.x, parent.y, parent.z);
        this.endpoints.setXYZ((i-1)*2+1, here.x, here.y, here.z);
      }
      this.markers.material.color.setHex(this.el.components['hand-tracking-grab-controls'].collidedEl ? 0xf3cd86 : 0xb4ded2);
      this.markers.instanceMatrix.needsUpdate = true;
      this.endpoints.needsUpdate = true;
    },
    remove() {
      this.el.object3D.remove(this.symbol);
      for (const mesh of [this.markers, this.lines]) { mesh.geometry.dispose(); mesh.material.dispose(); }
      this.markers.dispose();
    }
  });

  AFRAME.registerComponent('sanctuary-interaction', {
    init() {
      experience = this;
      this.scene = this.el.sceneEl;
      this.ray = new THREE.Raycaster();
      this.point = new THREE.Vector3();
      this.panelOpen = false;
      this.focus = -1;
      this.blockUntil = 0;
      this.home = new THREE.Vector3(-0.12, 0.898, -0.53);
      this.createStone();
      this.createPanel();
      this.onEnter = () => {
        this.repositionPanel = true;
        this.panelOpen = false;
        this.focus = -1;
        this.drawPanel();
        this.panelGroup.visible = true;
        const session = this.scene.renderer.xr.getSession();
        this.session = session;
        session?.addEventListener('selectstart', this.onSelect);
      };
      this.onExit = () => {
        this.session?.removeEventListener('selectstart', this.onSelect);
        this.session = null;
        this.panelGroup.visible = false;
      };
      this.onSelect = (event) => {
        if (!event.inputSource.hand) this.activateFocused();
      };
      this.onPinch = (event) => {
        const grab = event.target.components?.['hand-tracking-grab-controls'];
        if (!grab?.collidedEl && !grab?.grabbedEl) this.activateFocused();
      };
      this.onGrab = event => {
        if (event.detail.grabbedEl === this.stone && !prefs.glowing) controls.touchStone();
      };
      this.el.addEventListener('pinchstarted', this.onPinch);
      this.el.addEventListener('grabstarted', this.onGrab);
      this.scene.addEventListener('enter-vr', this.onEnter);
      this.scene.addEventListener('exit-vr', this.onExit);
      notify();
    },

    createStone() {
      // The stone stays in this physical room when visitors move to another station.
      this.table = entity(this.scene, 'a-cylinder', {
        position: '-0.12 0.42 -0.53', radius: '0.115', height: '0.84',
        material: 'color:#554236; roughness:0.82', 'segments-radial': '28'
      });
      this.lip = entity(this.scene, 'a-cylinder', {
        position: '-0.12 0.845 -0.53', radius: '0.19', height: '0.042',
        material: 'color:#9a7853; roughness:0.72', 'segments-radial': '36'
      });
      this.stone = entity(this.scene, 'a-entity', {
        id: 'sanctuary-stone', class: 'sanctuary-target',
        position: this.home.toArray().join(' '),
        geometry: 'primitive:sphere;radius:0.034;segmentsWidth:20;segmentsHeight:12',
        grabbable: '',
        material: 'color:#e2eae3; roughness:0.45;metalness:0.12'
      });
      // gltf-model replaces the primitive's mesh only once the local model is ready.
      // A-Frame's grabbable component recentres the imported bounds on model-loaded.
      this.stone.addEventListener('model-loaded', () => this.applyGlow());
      this.stone.setAttribute('gltf-model', 'url(assets/moss-stone.glb)');
      this.stone.addEventListener('click', controls.touchStone);
      this.applyGlow();
    },

    applyGlow() {
      this.stone.getObject3D('mesh')?.traverse(node => {
        if (!node.isMesh) return;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        for (const material of materials) {
          if (!material.emissive) continue;
          material.emissive.set(prefs.glowing ? '#348b74' : '#000000');
          material.emissiveIntensity = prefs.glowing ? 0.8 : 0;
        }
      });
    },

    recallStone() {
      for (const hand of this.el.querySelectorAll('[hand-tracking-grab-controls]')) {
        const grab = hand.components['hand-tracking-grab-controls'];
        if (grab?.grabbedEl === this.stone) grab.releaseGrabbedEntity();
      }
      this.stone.object3D.position.copy(this.home);
      this.stone.object3D.quaternion.identity();
      this.stone.object3D.scale.set(1, 1, 1);
    },

    cameraPose() {
      const cam = this.scene.renderer?.xr.isPresenting ? this.scene.renderer.xr.getCamera() : this.scene.camera;
      if (!cam) return false;
      if (cam.isArrayCamera && cam.cameras.length === 2) {
        cam.cameras[0].getWorldPosition(worldPosition);
        cam.cameras[1].getWorldPosition(otherEye);
        worldPosition.add(otherEye).multiplyScalar(0.5);
      } else {
        cam.getWorldPosition(worldPosition);
      }
      cam.getWorldQuaternion(orientation);
      forward.set(0, 0, -1).applyQuaternion(orientation);
      up.set(0, 1, 0).applyQuaternion(orientation);
      return true;
    },

    move(station) {
      if (!this.cameraPose()) return;
      const [x, z] = stations[station];
      // Compensate for a seated user offset from the Quest's reference-space origin.
      const pos = this.el.object3D.position;
      pos.x += x - worldPosition.x;
      pos.z += z - worldPosition.z;
      this.el.object3D.updateMatrixWorld(true);
      this.repositionPanel = true;
    },

    rows() {
      if (!this.panelOpen) return [['Open room controls', () => { this.panelOpen = true; }]];
      return [
        [prefs.shelter ? 'View    •    sheltered' : 'View    •    open', () => controls.set('shelter', !prefs.shelter)],
        [prefs.motion ? 'Water motion    •    on' : 'Water motion    •    off', () => controls.set('motion', !prefs.motion)],
        ['Water sound    •    ' + Math.round(prefs.water * 100) + '%', () => nextLevel('water')],
        ['Wind sound    •    ' + Math.round(prefs.wind * 100) + '%', () => nextLevel('wind')],
        ['Stone    •    ' + (prefs.glowing ? 'dim light' : 'wake light'), controls.touchStone],
        ['Return stone to stand', controls.resetStone],
        ['Travel    •    ' + (prefs.navigation ? 'enabled' : 'stationary'), () => controls.set('navigation', !prefs.navigation)],
        ...(prefs.navigation ? Object.keys(stations).map(station =>
          [pretty(station) + (prefs.station === station ? '    •    here' : ''), () => controls.go(station)]) :
          (prefs.station !== 'arrival' ? [['Return to arrival', () => controls.go('arrival')]] : [])),
        ['Close controls', () => { this.panelOpen = false; }]
      ];
    },

    createPanel() {
      this.canvas = document.createElement('canvas');
      this.canvas.width = panelWidth;
      this.ctx = this.canvas.getContext('2d');
      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.colorSpace = THREE.SRGBColorSpace;
      this.texture.generateMipmaps = false;
      this.texture.minFilter = THREE.LinearFilter;
      this.panel = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({map: this.texture, toneMapped: false}));
      this.dot = new THREE.Mesh(new THREE.RingGeometry(0.004, 0.007, 18),
        new THREE.MeshBasicMaterial({color: 0xffce87, depthTest: false}));
      this.dot.renderOrder = 5;
      this.panelGroup = new THREE.Group();
      this.panelGroup.add(this.panel, this.dot);
      this.scene.object3D.add(this.panelGroup);
      this.panelGroup.visible = false;
      this.drawPanel();
    },

    placePanel() {
      // Place this small room control to the right of the view, then leave it world-locked.
      const heading = Math.atan2(-forward.x, -forward.z);
      const offset = this.point.set(0.64, -0.11, -0.79);
      offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, heading);
      this.panelGroup.position.copy(worldPosition).add(offset);
      this.panelGroup.lookAt(worldPosition);
      this.panelGroup.updateMatrixWorld(true);
    },

    drawPanel() {
      if (!this.canvas) return;
      const rows = this.rows();
      this.rowCount = rows.length;
      const height = headerHeight + rows.length * rowHeight + 12;
      const ctx = this.ctx;
      // A canvas texture must be replaced when its dimensions change after upload.
      if (this.canvas.height !== height) {
        this.canvas.height = height;
        this.texture.dispose();
      }
      const widthMetres = this.panelOpen ? 0.56 : 0.37;
      this.panel.scale.set(widthMetres, widthMetres * height / panelWidth, 1);
      ctx.fillStyle = '#183431'; ctx.fillRect(0, 0, panelWidth, height);
      ctx.font = 'bold 27px sans-serif'; ctx.fillStyle = '#f6e8cc';
      ctx.fillText(this.panelOpen ? 'Raincourt • room controls' : 'Raincourt', 24, 38);
      ctx.font = '21px sans-serif'; ctx.fillStyle = '#cee0d3';
      ctx.fillText('Look at a row to select, or look and pinch', 24, 68);
      rows.forEach(([label], index) => {
        const y = headerHeight + index * rowHeight;
        ctx.fillStyle = index === this.focus ? '#44675d' : '#25463e';
        ctx.fillRect(10, y + 2, panelWidth - 20, rowHeight - 4);
        ctx.font = 'bold 26px sans-serif'; ctx.fillStyle = '#fff3dc';
        ctx.fillText(label, 26, y + 42);
      });
      this.texture.needsUpdate = true;
    },

    activateFocused() {
      if (!this.panelGroup.visible || this.focus < 0 || performance.now() < this.blockUntil) return;
      const row = this.rows()[this.focus];
      if (!row) return;
      this.blockUntil = performance.now() + 450;
      this.latched = true;
      row[1]();
      this.drawPanel();
    },

    tick(time) {
      if (!this.cameraPose()) return;
      if (sound && (prefs.wind || prefs.water)) {
        const listener = sound.context.listener;
        if (listener.positionX) {
          for (const axis of ['X', 'Y', 'Z']) {
            const k = axis.toLowerCase();
            listener['position' + axis].value = worldPosition[k];
            listener['forward' + axis].value = forward[k];
            listener['up' + axis].value = up[k];
          }
        } else {
          listener.setPosition(worldPosition.x, worldPosition.y, worldPosition.z);
          listener.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
        }
      }
      if (!this.panelGroup.visible) return;
      if (this.repositionPanel) { this.placePanel(); this.repositionPanel = false; }
      this.ray.set(worldPosition, forward);
      const hit = this.ray.intersectObject(this.panel, false)[0];
      const px = hit ? (1 - hit.uv.y) * this.canvas.height : -1;
      const row = Math.floor((px - headerHeight) / rowHeight);
      const index = row >= 0 && row < this.rowCount ? row : -1;
      this.dot.visible = !!hit;
      if (hit) {
        this.dot.position.copy(this.panelGroup.worldToLocal(hit.point));
        this.dot.position.z += 0.002;
      }
      if (index !== this.focus) {
        this.focus = index; this.entered = time; this.latched = false; this.drawPanel();
      } else if (index >= 0 && !this.latched && time - this.entered >= 1600) {
        this.activateFocused();
      }
    },

    remove() {
      this.onExit();
      this.el.removeEventListener('pinchstarted', this.onPinch);
      this.el.removeEventListener('grabstarted', this.onGrab);
      this.scene.removeEventListener('enter-vr', this.onEnter);
      this.scene.removeEventListener('exit-vr', this.onExit);
      this.scene.object3D.remove(this.panelGroup);
      for (const mesh of [this.panel, this.dot]) { mesh.geometry.dispose(); mesh.material.dispose(); }
      this.texture.dispose();
      for (const el of [this.stone, this.table, this.lip]) el.remove();
      if (sound) { sound.context.close(); sound = null; }
      experience = null;
    }
  });
})();
