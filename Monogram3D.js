import * as THREE from '../../vendor/three.module.min.js';

export function initMonogram3D(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(96, 96, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 20);
  camera.position.set(0, 0, 4.2);

  scene.add(new THREE.AmbientLight('#ffffff', 0.6));
  const light = new THREE.DirectionalLight('#d8b48c', 2.4);
  light.position.set(2, 3, 4);
  scene.add(light);

  const emblem = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#17181d',
    metalness: 0.85,
    roughness: 0.25
  });
  const wireMat = new THREE.LineBasicMaterial({ color: '#d8b48c', transparent: true, opacity: 0.85 });

  // Build stylized twin "A" monolith bars
  const makeA = (offsetX) => {
    const g = new THREE.Group();
    const legGeo = new THREE.BoxGeometry(0.18, 1.35, 0.22);
    const leftLeg = new THREE.Mesh(legGeo, mat);
    leftLeg.position.set(-0.24, 0, 0);
    leftLeg.rotation.z = -0.22;
    leftLeg.add(new THREE.LineSegments(new THREE.EdgesGeometry(legGeo), wireMat));

    const rightLeg = new THREE.Mesh(legGeo, mat);
    rightLeg.position.set(0.24, 0, 0);
    rightLeg.rotation.z = 0.22;
    rightLeg.add(new THREE.LineSegments(new THREE.EdgesGeometry(legGeo), wireMat));

    const barGeo = new THREE.BoxGeometry(0.46, 0.14, 0.22);
    const bar = new THREE.Mesh(barGeo, mat);
    bar.position.set(0, -0.1, 0);
    bar.add(new THREE.LineSegments(new THREE.EdgesGeometry(barGeo), wireMat));

    g.add(leftLeg, rightLeg, bar);
    g.position.x = offsetX;
    return g;
  };

  emblem.add(makeA(-0.46), makeA(0.46));
  scene.add(emblem);

  function loop() {
    requestAnimationFrame(loop);
    const t = performance.now() * 0.001;
    emblem.rotation.y = t * 0.9;
    emblem.rotation.x = Math.sin(t * 0.6) * 0.18;
    renderer.render(scene, camera);
  }
  loop();
}
