import * as THREE from '../../vendor/three.module.min.js';
import { GLTFLoader } from '../../vendor/three-addons/GLTFLoader.js';
import { DRACOLoader } from '../../vendor/three-addons/DRACOLoader.js';

function createSoftGlowSprite() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.25, 'rgba(145, 220, 255, 0.85)');
  g.addColorStop(0.65, 'rgba(70, 145, 255, 0.25)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/**
 * Loads NASA's real public-domain Ares 1 3D Rocket GLB model with Draco decoding,
 * centers its exact post-scale bounding box onto the ship pivot, attaches a
 * Mach-diamond exhaust plume tightly to the base nozzle, and pilots it smoothly
 * as the Act 02 -> Act 08 escort guide.
 */
export function createRocketRig() {
  const root = new THREE.Group();
  const ship = new THREE.Group();
  root.add(ship);

  const modelPivot = new THREE.Group();
  ship.add(modelPivot);

  const targetHeight = 2.6;

  // Holographic cyan telemetry scan ring during Act 02 pre-launch
  const scanRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.007, 12, 64),
    new THREE.MeshBasicMaterial({ color: '#b8dcff', transparent: true, opacity: 0.78 })
  );
  scanRing.rotation.x = Math.PI / 2;
  ship.add(scanRing);

  // Realistic Multi-Layer Mach-Diamond Exhaust Plume anchored at rocket base nozzle
  const plumeGroup = new THREE.Group();
  plumeGroup.position.set(0, -targetHeight * 0.5, 0);
  ship.add(plumeGroup);

  const outerPlumeGeo = new THREE.ConeGeometry(0.14, 1.35, 32, 1, true);
  outerPlumeGeo.translate(0, -0.675, 0);
  const outerPlumeMat = new THREE.MeshBasicMaterial({
    color: '#5ec8ff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const outerPlume = new THREE.Mesh(outerPlumeGeo, outerPlumeMat);
  plumeGroup.add(outerPlume);

  const glowTex = createSoftGlowSprite();
  const diamonds = [];
  for (let d = 0; d < 4; d++) {
    const dm = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    dm.position.y = -0.12 - d * 0.24;
    const sz = 0.28 - d * 0.045;
    dm.scale.set(sz, sz * 1.4, 1);
    diamonds.push(dm);
    plumeGroup.add(dm);
  }

  const exCount = 200;
  const exPos = new Float32Array(exCount * 3);
  const exLife = new Float32Array(exCount);
  for (let i = 0; i < exCount; i++) exLife[i] = Math.random();
  const exGeo = new THREE.BufferGeometry();
  exGeo.setAttribute('position', new THREE.BufferAttribute(exPos, 3));
  const exMat = new THREE.PointsMaterial({
    map: glowTex,
    color: '#9ee0ff',
    size: 0.1,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const exPoints = new THREE.Points(exGeo, exMat);
  plumeGroup.add(exPoints);

  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('./vendor/draco/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);

  loader.load('./assets/models/ares-rocket.glb', (gltf) => {
    // NASA's ares-rocket.glb contains <3DSRoot> (properly rotated upright) plus 4 stray
    // unrotated duplicate cone nodes at z=9.4 outside <3DSRoot>. Extract only <3DSRoot>/ares1!
    const rootNode = gltf.scene.getObjectByName('<3DSRoot>') || gltf.scene.getObjectByName('ares1') || gltf.scene;
    const rocketModel = new THREE.Group();
    rocketModel.add(rootNode);
    rocketModel.updateMatrixWorld(true);

    let box = new THREE.Box3().setFromObject(rocketModel);
    let size = new THREE.Vector3();
    box.getSize(size);

    // Ensure longest axis is vertical (+Y)
    if (size.z > size.y && size.z > size.x) {
      rocketModel.rotation.x = Math.PI / 2;
    } else if (size.x > size.y && size.x > size.z) {
      rocketModel.rotation.z = Math.PI / 2;
    }

    rocketModel.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(rocketModel);
    box.getSize(size);

    const scale = targetHeight / (size.y || 1);
    rocketModel.scale.setScalar(scale);
    rocketModel.updateMatrixWorld(true);

    // Center exact geometric axis (X=0, Y=0, Z=0) onto ship pivot so spin/plume/ring never drift!
    const scaledBox = new THREE.Box3().setFromObject(rocketModel);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    rocketModel.position.sub(scaledCenter);
    rocketModel.updateMatrixWorld(true);

    const finalBox = new THREE.Box3().setFromObject(rocketModel);
    plumeGroup.position.set(0, finalBox.min.y + 0.04, 0);

    rocketModel.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        obj.material.envMapIntensity = 1.5;
        if (typeof obj.material.metalness === 'number') {
          obj.material.metalness = Math.max(obj.material.metalness, 0.25);
        }
        obj.material.needsUpdate = true;
      }
    });

    modelPivot.add(rocketModel);
  });

  let smoothX = 0;
  let smoothY = 0;
  let smoothPitch = 0;
  let smoothRoll = 0;

  return {
    root,
    ship,
    update(time, globalProgress, rocketActProgress, scrollVel, cameraZ, aspect = 1.3) {
      const isVisible = globalProgress >= 0.095;
      root.visible = isVisible;
      if (!isVisible) return 0;

      const entry = THREE.MathUtils.smoothstep(globalProgress, 0.095, 0.16);
      const ignition = THREE.MathUtils.smoothstep(globalProgress, 0.16, 0.25);
      const cruising = THREE.MathUtils.smoothstep(globalProgress, 0.25, 0.34);

      // Keep lateral travel cleanly inside the visible frustum even on ~1:1 viewports
      const safeSpanX = Math.min(1.85, Math.max(1.15, aspect * 1.45));

      let tx = 0;
      let ty = 0.05;
      let tz = cameraZ - 6.6;
      let pitch = 0;
      let roll = 0;
      let scale = 1.0;

      if (cruising < 0.98) {
        const lift = THREE.MathUtils.smoothstep(rocketActProgress, 0.45, 1.0);
        tx = THREE.MathUtils.lerp(0, safeSpanX * 0.85, cruising);
        ty = THREE.MathUtils.lerp(0.08, 0.45, lift) * (1 - cruising) + 0.35 * cruising;
        tz = cameraZ - THREE.MathUtils.lerp(6.4, 7.0, cruising);
        pitch = THREE.MathUtils.lerp(0, -1.05, cruising);
        roll = -cruising * 0.22;
        scale = THREE.MathUtils.lerp(0.55, 1.02, entry) * THREE.MathUtils.lerp(1.0, 0.72, cruising);
      } else {
        const journeyT = (globalProgress - 0.28) / 0.72;
        const endHover = THREE.MathUtils.smoothstep(globalProgress, 0.88, 1.0);

        // Keep rocket gliding gracefully in upper/flank sky lanes so Act 05 Filmy Rollcap never hides it
        const weaveX = Math.sin(journeyT * Math.PI * 2.2) * safeSpanX;
        const weaveY = 0.85 + Math.cos(journeyT * Math.PI * 2.6) * 0.42;

        tx = THREE.MathUtils.lerp(weaveX, safeSpanX * 0.88, endHover);
        ty = THREE.MathUtils.lerp(weaveY, 1.18, endHover);
        tz = cameraZ - THREE.MathUtils.lerp(7.0, 6.6, endHover);

        pitch = THREE.MathUtils.lerp(-1.08, -0.45, endHover) - Math.min(0.22, Math.abs(scrollVel) * 0.012);
        roll = -Math.cos(journeyT * Math.PI * 2.4) * 0.32;
        scale = THREE.MathUtils.lerp(0.68, 0.78, endHover);
      }

      smoothX += (tx - smoothX) * 0.14;
      smoothY += (ty - smoothY) * 0.14;
      smoothPitch += (pitch - smoothPitch) * 0.12;
      smoothRoll += (roll - smoothRoll) * 0.12;

      // Keep Z locked directly to cameraZ distance so MENU jumps never lag the rocket behind/ahead!
      ship.position.set(smoothX, smoothY, tz);
      ship.rotation.set(smoothPitch, 0, smoothRoll);
      modelPivot.rotation.y = time * 0.42;
      ship.scale.setScalar(scale);

      scanRing.position.y = Math.sin(time * 2.4) * 1.1;
      scanRing.material.opacity = (1 - cruising) * 0.78;

      const thrustLevel = Math.max(ignition * 0.9, cruising * (0.58 + Math.min(0.42, Math.abs(scrollVel) * 0.025)));
      outerPlumeMat.opacity = thrustLevel * (0.68 + Math.sin(time * 32) * 0.12);
      outerPlume.scale.set(0.85 + thrustLevel * 0.25, 0.55 + thrustLevel * 0.95, 0.85 + thrustLevel * 0.25);

      diamonds.forEach((dm, idx) => {
        dm.material.opacity = thrustLevel * (0.9 - idx * 0.16);
      });

      exMat.opacity = thrustLevel * 0.85;
      const arr = exGeo.attributes.position.array;
      for (let i = 0; i < exCount; i++) {
        exLife[i] += 0.04 + thrustLevel * 0.05;
        if (exLife[i] > 1) exLife[i] = 0;
        const t = exLife[i];
        const spread = 0.035 + t * 0.24;
        arr[i * 3] = Math.sin(i * 11.7 + time * 12) * spread;
        arr[i * 3 + 1] = -0.05 - t * (0.9 + thrustLevel * 1.35);
        arr[i * 3 + 2] = Math.cos(i * 7.1 + time * 12) * spread;
      }
      exGeo.attributes.position.needsUpdate = true;

      return thrustLevel;
    }
  };
}
