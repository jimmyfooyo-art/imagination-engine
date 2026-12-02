
AFRAME.registerComponent('watersmith', {
  init() {
    const T = AFRAME.THREE;
    this.hands = {};

    for (const side of ['left', 'right']) {
      const orb = new T.Mesh(
        new T.SphereGeometry(1, 32, 24),
        new T.MeshPhysicalMaterial({
          color: 0x65cfcf,
          transparent: true,
          opacity: 0.65,
          roughness: 0.14,
          metalness: 0.08,
          clearcoat: 1,
          clearcoatRoughness: 0.08
        })
      );

      orb.visible = false;
      this.el.object3D.add(orb);

      this.hands[side] = {
        orb,
        charge: 0,
        previous: null
      };
    }
  },

  tick(time, delta) {
    const T = AFRAME.THREE;
    const dt = Math.min(delta || 16, 50) / 1000;
    const rig = document.getElementById('rig');

    if (!rig) return;

    for (const side of ['left', 'right']) {
      const water = this.hands[side];

      const entity = document.querySelector(
        '[court-hand="hand:' + side + '"]'
      );

      const hand = entity?.components['court-hand'];

      if (!hand || !hand.root.visible ||
          ![0, 5, 9, 10, 14, 20].every(i => hand.valid[i])) {
        water.orb.visible = false;
        water.charge = 0;
        water.previous = null;
        continue;
      }

      const wrist = hand.joints[0];
      const index = hand.joints[5];
      const pinky = hand.joints[20];

      const normal = index.clone().sub(wrist)
        .cross(pinky.clone().sub(wrist))
        .normalize();

      if (side === 'left') normal.negate();

      const palm = wrist.clone()
        .lerp(hand.joints[10], 0.65);

      rig.object3D.updateWorldMatrix(true, false);
      rig.object3D.localToWorld(palm);
      normal.transformDirection(rig.object3D.matrixWorld);

      const speed = water.previous
        ? palm.distanceTo(water.previous) / dt
        : 0;

      water.previous = palm.clone();

      const palmUp = normal.y > 0.65;
      const open = hand.joints[14].distanceTo(wrist) >
        hand.joints[10].distanceTo(wrist) * 1.5;

      if (palmUp && open && speed < 0.35) {
        water.charge += dt * 0.85;
      } else if (!palmUp || !open) {
        water.charge -= dt * 1.2;
      }

      water.charge = Math.max(
        0, Math.min(1, water.charge)
      );

      water.orb.visible = water.charge > 0.08;

      water.orb.position.copy(palm)
        .addScaledVector(normal, 0.085);

      const size = water.charge * 0.065;
      const pulse = Math.sin(time * 0.003) * 0.025;

      water.orb.scale.set(
        size * (1 + pulse),
        size * (1 - pulse),
        size
      );
    }
  }
});
