
AFRAME.registerComponent('watersmith', {
  init() {
    const T = AFRAME.THREE;
    this.hands = {};

    for (const side of ['left', 'right']) {
      const material = new T.MeshPhysicalMaterial({
        color: 0x65cfcf,
        transparent: true,
        opacity: 0.65,
        roughness: 0.14,
        metalness: 0.08,
        clearcoat: 1,
        clearcoatRoughness: 0.08
      });

      const orb = new T.Mesh(
        new T.SphereGeometry(1, 32, 24),
        material
      );

      orb.visible = false;
      this.el.object3D.add(orb);

      const drops = [];

      for (let i = 0; i < 40; i++) {
        const mesh = new T.Mesh(
          new T.SphereGeometry(0.009, 8, 6),
          material
        );

        mesh.visible = false;
        this.el.object3D.add(mesh);

        drops.push({
          mesh,
          velocity: new T.Vector3(),
          life: 0
        });
      }

      this.hands[side] = {
        orb,
        drops,
        charge: 0,
        previous: null,
        pouring: false,
        accumulator: 0
      };
    }
  },

  tick(time, delta) {
    const dt = Math.min(delta || 16, 50) / 1000;
    const rig = document.getElementById('rig');

    if (!rig) return;

    for (const side of ['left', 'right']) {
      const water = this.hands[side];

      // Move existing droplets under gravity.
      for (const drop of water.drops) {
        if (drop.life <= 0) continue;

        drop.life -= dt;
        drop.velocity.y -= 9.81 * dt;

        drop.mesh.position.addScaledVector(
          drop.velocity, dt
        );

        if (drop.life <= 0 ||
            drop.mesh.position.y < 0.13) {
          drop.life = 0;
          drop.mesh.visible = false;
        }
      }

      const entity = document.querySelector(
        '[court-hand="hand:' + side + '"]'
      );

      const hand = entity?.components['court-hand'];

      if (!hand || !hand.root.visible ||
          ![0, 5, 9, 10, 14, 20].every(i => hand.valid[i])) {
        water.orb.visible = false;
        water.charge = 0;
        water.previous = null;
        water.pouring = false;
        water.accumulator = 0;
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

      normal.transformDirection(
        rig.object3D.matrixWorld
      );

      const speed = water.previous
        ? palm.distanceTo(water.previous) / dt
        : 0;

      water.previous = palm.clone();

      const open = hand.joints[14].distanceTo(wrist) >
        hand.joints[10].distanceTo(wrist) * 1.5;

      // Start pouring when the palm tilts.
      if (water.charge > 0.03 &&
          normal.y < 0.50 && open) {
        water.pouring = true;
      }

      // Stop pouring when the palm turns upward.
      if (normal.y > 0.65 ||
          water.charge <= 0.03 || !open) {
        water.pouring = false;
      }

      if (water.pouring) {
        water.charge -= dt * 0.48;
        water.accumulator += dt * 48;

        while (water.accumulator >= 1) {
          water.accumulator -= 1;

          const drop = water.drops.find(
            d => d.life <= 0
          );

          if (!drop) break;

          drop.mesh.position.copy(palm)
            .addScaledVector(normal, 0.085);

          drop.velocity.copy(normal)
            .multiplyScalar(0.32);

          drop.velocity.x +=
            (Math.random() - 0.5) * 0.12;

          drop.velocity.z +=
            (Math.random() - 0.5) * 0.12;

          drop.life = 0.8;
          drop.mesh.visible = true;
        }

      } else if (normal.y > 0.65 &&
                 open && speed < 0.35) {
        water.charge += dt * 0.85;

      } else if (!open) {
        water.charge -= dt * 1.2;
      }

      water.charge = Math.max(
        0, Math.min(1, water.charge)
      );

      water.orb.visible = water.charge > 0.03;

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
