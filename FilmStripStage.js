import * as THREE from '../../vendor/three.module.min.js';

function createProjectFrameTexture(project) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');

  // Dark cinema film frame
  ctx.fillStyle = '#090a0e';
  ctx.fillRect(0, 0, 640, 440);

  // Film borders & sprocket holes top/bottom
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, 640, 46);
  ctx.fillRect(0, 394, 640, 46);

  ctx.fillStyle = '#1b1d24';
  for (let x = 20; x < 620; x += 36) {
    ctx.fillRect(x, 14, 18, 16);
    ctx.fillRect(x, 410, 18, 16);
  }

  // Champagne-gold inner frame border
  ctx.strokeStyle = project.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 56, 592, 326);

  // Stylized UI preview screen inside the film frame
  const grad = ctx.createLinearGradient(24, 56, 616, 382);
  grad.addColorStop(0, '#121521');
  grad.addColorStop(1, '#0b0c10');
  ctx.fillStyle = grad;
  ctx.fillRect(26, 58, 588, 322);

  // Mock browser top bar
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(26, 58, 588, 34);
  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((dot, i) => {
    ctx.fillStyle = dot;
    ctx.beginPath();
    ctx.arc(48 + i * 16, 75, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Status badge
  ctx.fillStyle = project.accent;
  ctx.font = '600 14px "Chillax", sans-serif';
  ctx.fillText(`${project.code} // ${project.status}`, 52, 132);

  // Big bold title
  ctx.fillStyle = '#f0ede8';
  ctx.font = '400 32px "Azonix", sans-serif';
  ctx.fillText(project.shortTitle, 52, 186);

  // Subtitle
  ctx.fillStyle = '#9b958c';
  ctx.font = '500 18px "Chillax", sans-serif';
  ctx.fillText(project.subtitle, 52, 222);

  // Visual UI bar accents representing modules
  ctx.fillStyle = 'rgba(216, 180, 140, 0.14)';
  ctx.fillRect(52, 252, 240, 90);
  ctx.fillRect(310, 252, 260, 40);
  ctx.fillRect(310, 302, 260, 40);

  ctx.fillStyle = project.secondary;
  ctx.fillRect(52, 252, 6, 90);

  ctx.fillStyle = '#f0ede8';
  ctx.font = '500 13px "Chillax", sans-serif';
  ctx.fillText(project.stack.slice(0, 3).join(' · '), 72, 290);
  ctx.fillStyle = project.accent;
  ctx.fillText(project.liveUrl ? 'LIVE ON RENDER ↗' : 'CLICK TO INSPECT ↗', 72, 320);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class FilmStripStage {
  constructor(canvas, projects, { onSelectChange, onInspect }) {
    this.canvas = canvas;
    this.projects = projects;
    this.onSelectChange = onSelectChange;
    this.onInspect = onInspect;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 50);
    this.camera.position.set(0, 0.25, 6.4);

    this.targetRotation = 0;
    this.currentRotation = 0;
    this.activeIndex = 0;
    this.isUserOverriding = false;
    this.overrideTimer = null;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastX = 0;

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();

    this._setupScene();
    this._bindEvents();
    this.resize();
    this.animate();
  }

  _setupScene() {
    this.scene.add(new THREE.AmbientLight('#ffffff', 0.85));
    const dir = new THREE.DirectionalLight('#ffe4c4', 2.0);
    dir.position.set(3, 5, 4);
    this.scene.add(dir);

    // Central dark obsidian orb (lorenzolottici.it "THE SHAPE")
    const orbGeo = new THREE.SphereGeometry(1.18, 42, 42);
    const orbMat = new THREE.MeshStandardMaterial({
      color: '#0c0d11',
      metalness: 0.9,
      roughness: 0.18
    });
    this.orb = new THREE.Mesh(orbGeo, orbMat);
    this.scene.add(this.orb);

    // Golden orbital equator ring around the orb
    const eqGeo = new THREE.TorusGeometry(1.52, 0.015, 12, 96);
    const eqMat = new THREE.MeshBasicMaterial({
      color: '#d8b48c',
      transparent: true,
      opacity: 0.48
    });
    this.equator = new THREE.Mesh(eqGeo, eqMat);
    this.equator.rotation.x = Math.PI / 2.25;
    this.scene.add(this.equator);

    // Curved Cinema Film-Strip Carousel (4 curved panels arranged on a 360° film reel)
    this.reelGroup = new THREE.Group();
    this.frames = [];
    const radius = 2.75;
    const total = this.projects.length;

    this.projects.forEach((proj, i) => {
      const arcAngle = 0.88;
      const geo = new THREE.CylinderGeometry(radius, radius, 1.85, 24, 1, true, -arcAngle / 2, arcAngle);

      const mat = new THREE.MeshBasicMaterial({
        map: createProjectFrameTexture(proj),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.96
      });

      const mesh = new THREE.Mesh(geo, mat);
      const stepAngle = (i / total) * Math.PI * 2;
      mesh.rotation.y = stepAngle;
      mesh.userData = { index: i, stepAngle };

      this.frames.push(mesh);
      this.reelGroup.add(mesh);
    });

    // Continuous dark translucent film-band backing ring connecting all frames
    const bandGeo = new THREE.CylinderGeometry(radius - 0.04, radius - 0.04, 1.92, 64, 1, true);
    const bandMat = new THREE.MeshBasicMaterial({
      color: '#181613',
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      wireframe: false
    });
    this.reelGroup.add(new THREE.Mesh(bandGeo, bandMat));

    this.reelGroup.rotation.z = -0.06;
    this.scene.add(this.reelGroup);
  }

  _bindEvents() {
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.dragMoved = false;
      this.lastX = e.clientX;
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      this._markUserOverride();
      const dx = e.clientX - this.lastX;
      if (Math.abs(dx) > 3) this.dragMoved = true;
      this.targetRotation += dx * 0.008;
      this.lastX = e.clientX;
      this._syncNearestIndex();
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      if (!this.dragMoved) {
        const rect = el.getBoundingClientRect();
        this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNDC, this.camera);
        const hits = this.raycaster.intersectObjects(this.frames);
        if (hits.length > 0) {
          const hitIdx = hits[0].object.userData.index;
          if (hitIdx === this.activeIndex) {
            this.onInspect?.(this.projects[hitIdx]);
          } else {
            this.focusIndex(hitIdx);
          }
        }
      }
    });

    window.addEventListener('resize', () => this.resize());
  }

  _syncNearestIndex() {
    const total = this.projects.length;
    const step = (Math.PI * 2) / total;
    // Normalize targetRotation so frame i faces front (angle 0)
    const norm = ((-this.targetRotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const nearest = Math.round(norm / step) % total;
    if (nearest !== this.activeIndex) {
      this.activeIndex = nearest;
      this.onSelectChange?.(this.projects[nearest], nearest);
    }
  }

  _markUserOverride() {
    this.isUserOverriding = true;
    clearTimeout(this.overrideTimer);
    this.overrideTimer = setTimeout(() => {
      this.isUserOverriding = false;
    }, 3500);
  }

  focusIndex(index, silent = false) {
    if (!silent) this._markUserOverride();
    const total = this.projects.length;
    const step = (Math.PI * 2) / total;
    this.activeIndex = ((index % total) + total) % total;
    this.targetRotation = -this.activeIndex * step;
    this.onSelectChange?.(this.projects[this.activeIndex], this.activeIndex, silent);
  }

  step(delta) {
    this._markUserOverride();
    this.focusIndex(this.activeIndex + delta, false);
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const t = performance.now() * 0.001;

    this.currentRotation += (this.targetRotation - this.currentRotation) * 0.08;
    this.reelGroup.rotation.y = this.currentRotation;

    this.orb.rotation.y = t * 0.25;
    this.equator.rotation.z = t * 0.35;

    this.renderer.render(this.scene, this.camera);
  }
}
