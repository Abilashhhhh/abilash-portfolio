import * as THREE from '../../vendor/three.module.min.js';
import { GLTFLoader } from '../../vendor/three-addons/GLTFLoader.js';

function createRadialGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255, 252, 240, 1)');
  grad.addColorStop(0.22, 'rgba(255, 224, 150, 0.78)');
  grad.addColorStop(0.55, 'rgba(156, 210, 255, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Loads real anatomical WebXR rigged hand GLB models (left.glb & right.glb),
 * aligns each hand mathematically via its wrist -> index-tip bone vector so
 * both reach horizontally toward the center like Creation of Adam, and illuminates
 * them with custom Fresnel studio rim lighting.
 */
export function createHandsRig() {
  const group = new THREE.Group();

  const leftWrapper = new THREE.Group();
  const rightWrapper = new THREE.Group();
  group.add(leftWrapper, rightWrapper);

  const leftRim = new THREE.Color('#9cd4ff');
  const rightRim = new THREE.Color('#ffda82');

  const makeStudioHandMaterial = (isLeft) => {
    const rim = isLeft ? leftRim : rightRim;
    const base = isLeft ? new THREE.Color('#182336') : new THREE.Color('#271e15');
    const mat = new THREE.MeshPhysicalMaterial({
      color: base,
      roughness: 0.34,
      metalness: 0.22,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22,
      sheen: 0.5,
      sheenColor: rim,
      emissive: rim,
      emissiveIntensity: 0.09,
      transparent: true,
      opacity: 1
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: rim };
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uRimColor;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), 2.4);
         gl_FragColor.rgb += uRimColor * fresnel * 1.15;
         #include <dithering_fragment>`
      );
    };
    return mat;
  };

  const leftMat = makeStudioHandMaterial(true);
  const rightMat = makeStudioHandMaterial(false);

  const poseFingers = (root) => {
    root.traverse((obj) => {
      if (!obj.isBone) return;
      const n = obj.name.toLowerCase();
      if (n.includes('middle') && (n.includes('proximal') || n.includes('intermediate'))) {
        obj.rotation.x += 0.25;
      } else if (n.includes('ring') && (n.includes('proximal') || n.includes('intermediate'))) {
        obj.rotation.x += 0.42;
      } else if (n.includes('pinky') && (n.includes('proximal') || n.includes('intermediate'))) {
        obj.rotation.x += 0.56;
      } else if (n.includes('thumb') && n.includes('proximal')) {
        obj.rotation.x += 0.2;
      } else if (n.includes('index') && n.includes('intermediate')) {
        obj.rotation.x += 0.06;
      }
    });
  };

  const orientHandHorizontal = (model, isLeft) => {
    model.updateMatrixWorld(true);

    // Inspect bones so orientation is exact regardless of GLB native axes
    let wristBone = null;
    let indexTipBone = null;
    let indexMetaBone = null;
    let pinkyMetaBone = null;

    model.traverse((obj) => {
      if (!obj.isBone) return;
      const n = obj.name.toLowerCase();
      if (n === 'wrist' || n.includes('wrist')) wristBone = wristBone || obj;
      if (n.includes('index') && n.includes('tip')) indexTipBone = obj;
      if (n.includes('index') && n.includes('metacarpal')) indexMetaBone = obj;
      if (n.includes('pinky') && n.includes('metacarpal')) pinkyMetaBone = obj;
    });

    const pWrist = new THREE.Vector3();
    const pTip = new THREE.Vector3();
    const pIndex = new THREE.Vector3();
    const pPinky = new THREE.Vector3();

    if (wristBone && indexTipBone && indexMetaBone && pinkyMetaBone) {
      wristBone.getWorldPosition(pWrist);
      indexTipBone.getWorldPosition(pTip);
      indexMetaBone.getWorldPosition(pIndex);
      pinkyMetaBone.getWorldPosition(pPinky);

      // Local hand axes
      const fLocal = pTip.clone().sub(pWrist).normalize(); // wrist -> fingertips
      const thumbSideLocal = pIndex.clone().sub(pPinky).normalize(); // pinky -> index/thumb edge
      const dorsalLocal = new THREE.Vector3().crossVectors(fLocal, thumbSideLocal).normalize();
      const orthoSide = new THREE.Vector3().crossVectors(dorsalLocal, fLocal).normalize();

      // Target world axes for Creation-of-Adam horizontal reach:
      // Left hand: fingers point +X (with slight upward tilt), thumb edge faces +Y (up), palm faces slightly toward -Y/viewer
      // Right hand: fingers point -X (with slight downward tilt), thumb edge faces +Y (up)
      const fTarget = new THREE.Vector3(isLeft ? 1 : -1, isLeft ? 0.06 : -0.06, 0).normalize();
      const sideTarget = new THREE.Vector3(0, 0.88, 0.47).normalize(); // thumb edge slightly up & toward camera
      const dTarget = new THREE.Vector3().crossVectors(fTarget, sideTarget).normalize();
      const orthoSideTarget = new THREE.Vector3().crossVectors(dTarget, fTarget).normalize();

      const mFrom = new THREE.Matrix4().makeBasis(fLocal, orthoSide, dorsalLocal);
      const mTo = new THREE.Matrix4().makeBasis(fTarget, orthoSideTarget, dTarget);
      const rotMat = new THREE.Matrix4().multiplyMatrices(mTo, mFrom.clone().transpose());

      model.quaternion.setFromRotationMatrix(rotMat);
    } else {
      model.rotation.set(0, isLeft ? -Math.PI / 2 : Math.PI / 2, 0);
    }

    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = 2.45 / (Math.max(size.x, size.y, size.z) || 1);

    const pivot = new THREE.Group();
    model.scale.setScalar(scale);
    model.updateMatrixWorld(true);

    // Shift model so the index fingertip sits right at local x = 0!
    if (indexTipBone) {
      indexTipBone.getWorldPosition(pTip);
      model.position.set(-pTip.x, -pTip.y, -pTip.z);
    } else {
      const c = new THREE.Vector3();
      new THREE.Box3().setFromObject(model).getCenter(c);
      model.position.set(-c.x, -c.y, -c.z);
    }

    pivot.add(model);
    return pivot;
  };

  const loader = new GLTFLoader();
  loader.load('./assets/models/left-hand.glb', (gltf) => {
    const model = gltf.scene;
    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.material = leftMat;
        obj.frustumCulled = false;
      }
    });
    poseFingers(model);
    leftWrapper.add(orientHandHorizontal(model, true));
  });

  loader.load('./assets/models/right-hand.glb', (gltf) => {
    const model = gltf.scene;
    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.material = rightMat;
        obj.frustumCulled = false;
      }
    });
    poseFingers(model);
    rightWrapper.add(orientHandHorizontal(model, false));
  });

  const leftLight = new THREE.PointLight('#88ccff', 5.2, 12);
  leftLight.position.set(-2.4, 1.4, 2.2);
  const rightLight = new THREE.PointLight('#ffd27d', 5.2, 12);
  rightLight.position.set(2.4, 1.4, 2.2);

  const glowTex = createRadialGlowTexture();
  const sparkCount = 80;
  const sparkPos = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) {
    sparkPos[i * 3] = (Math.random() - 0.5) * 0.9;
    sparkPos[i * 3 + 1] = (Math.random() - 0.5) * 0.24;
    sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 0.24;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: '#ffe9b8',
    size: 0.045,
    map: glowTex,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);

  const flashSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );

  group.add(leftLight, rightLight, sparks, flashSprite);

  return {
    group,
    update(time, progress, cameraZ) {
      const approach = THREE.MathUtils.smoothstep(progress, 0, 0.56);
      const passThrough = THREE.MathUtils.smoothstep(progress, 0.62, 1.0);

      // Because fingertip sits at local x=0, gap=0.58 -> apart, gap=0.02 -> fingertips touch at center!
      const tipGap = THREE.MathUtils.lerp(0.62, 0.025, approach) + passThrough * 2.1;

      leftWrapper.position.set(-tipGap, -0.18 + Math.sin(time * 0.7) * 0.025, 0);
      rightWrapper.position.set(tipGap, -0.14 - Math.sin(time * 0.7) * 0.025, 0);

      const opacity = 1 - passThrough;
      leftMat.opacity = opacity;
      rightMat.opacity = opacity;

      const touchPeak = Math.exp(-Math.pow((progress - 0.58) / 0.12, 2));
      flashSprite.position.set(0, -0.16, 0.1);
      flashSprite.material.opacity = touchPeak * 0.92 * opacity;
      const fs = 0.35 + touchPeak * 2.2;
      flashSprite.scale.set(fs, fs, 1);

      sparks.position.set(0, -0.16, 0);
      sparks.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.25, approach));
      sparks.rotation.x = time * 0.4;
      sparkMat.opacity = 0.78 * opacity;

      // Stay cleanly framed ahead of camera until hands touch, then glide past as camera flies forward!
      group.position.z = cameraZ - 5.2 + passThrough * 5.8;
      group.visible = opacity > 0.02;
    }
  };
}
