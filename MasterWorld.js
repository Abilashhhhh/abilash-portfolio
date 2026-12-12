import * as THREE from '../../vendor/three.module.min.js';
import { RoomEnvironment } from '../../vendor/three-addons/RoomEnvironment.js';
import { PROJECTS } from '../data/projects.js';
import { createHandsRig } from './HandsBuilder.js';
import { createRocketRig } from './RocketBuilder.js';

function createFilmRibbonTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0c0c0f';
  ctx.fillRect(0, 0, 1024, 192);

  ctx.fillStyle = 'rgba(216, 180, 140, 0.55)';
  ctx.fillRect(0, 4, 1024, 2);
  ctx.fillRect(0, 186, 1024, 2);

  ctx.fillStyle = '#030406';
  for (let x = 12; x < 1024; x += 28) {
    ctx.fillRect(x, 12, 14, 10);
    ctx.fillRect(x, 170, 14, 10);
  }

  const labels = ['01 BOOKTIX', '02 AGROSMART', '03 HOTEL WEB', '04 ORVIONAR'];
  for (let i = 0; i < 4; i++) {
    const fx = i * 256 + 14;
    ctx.fillStyle = '#141722';
    ctx.fillRect(fx, 32, 228, 128);
    ctx.strokeStyle = 'rgba(216, 180, 140, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(fx, 32, 228, 128);

    ctx.fillStyle = '#d8b48c';
    ctx.font = '600 18px "Chillax", sans-serif';
    ctx.fillText(labels[i], fx + 18, 102);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCorridorCardTexture(project) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');

  // Deep navy-obsidian glowing card
  const bg = ctx.createLinearGradient(0, 0, 768, 480);
  bg.addColorStop(0, '#091124');
  bg.addColorStop(1, '#07080d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 480);

  // Subtle film perforations along top/bottom edge (hybrid Filmy Rollcap + Sztanki plane)
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 18; x < 750; x += 34) {
    ctx.fillRect(x, 10, 16, 8);
    ctx.fillRect(x, 462, 16, 8);
  }

  // Accent corner glow
  const rad = ctx.createRadialGradient(580, 140, 10, 580, 140, 320);
  rad.addColorStop(0, project.accent + '44');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 768, 480);

  ctx.strokeStyle = project.accent + '99';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 28, 728, 424);

  ctx.fillStyle = project.accent;
  ctx.font = '600 17px "Chillax", sans-serif';
  ctx.fillText(`${project.code} // ${project.status}`, 48, 88);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '400 38px "Azonix", sans-serif';
  ctx.fillText(project.shortTitle, 48, 162);

  ctx.fillStyle = '#b4bfd4';
  ctx.font = '500 21px "Chillax", sans-serif';
  ctx.fillText(project.subtitle, 48, 206);

  // Stylized UI wireframe preview bars
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(48, 246, 672, 126);
  ctx.fillStyle = project.secondary;
  ctx.fillRect(48, 246, 8, 126);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '500 15px "Chillax", sans-serif';
  ctx.fillText(project.stack.join('  ·  '), 76, 302);
  ctx.fillStyle = project.accent;
  ctx.fillText(project.liveUrl ? 'LIVE DEPLOYMENT ↗' : 'IN-CORRIDOR CASE STUDY ↗', 76, 340);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftBloomTexture(hexColor) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, hexColor + '88');
  g.addColorStop(0.45, hexColor + '28');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export class MasterWorld {
  constructor(canvas, onAudioHook) {
    this.canvas = canvas;
    this.onAudioHook = onAudioHook;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#040814', 0.03);

    // Real studio IBL reflection map for photoreal PBR metals & Fresnel hands
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 180);
    this.camera.position.set(0, 0, 5.4);

    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    this.shockPower = 0;
    this.scrollProgress = 0;
    this.smoothProgress = 0;
    this.scrollVelocity = 0;

    this.clock = new THREE.Clock();

    this._setupLights();
    this._setupStarTunnel();
    this._setupDottedGridTunnel();
    this._setupMonolithAndRibbon();
    this._setupStaggeredWorkPlanes();
    this._setupContactFountain();

    this.handsRig = createHandsRig();
    this.scene.add(this.handsRig.group);

    this.rocketRig = createRocketRig();
    this.scene.add(this.rocketRig.root);

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointermove', (e) => {
      this.pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.ty = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    this.animate();
  }

  _setupLights() {
    this.scene.add(new THREE.AmbientLight('#b8dcff', 0.5));

    const keyLight = new THREE.DirectionalLight('#f8efe4', 2.4);
    keyLight.position.set(4, 6, 8);
    this.scene.add(keyLight);
    this.keyLight = keyLight;

    const rimCyan = new THREE.PointLight('#3b82f6', 3.8, 28);
    rimCyan.position.set(-4, -1, 3);
    this.scene.add(rimCyan);
    this.rimCyan = rimCyan;

    const rimGold = new THREE.PointLight('#d8b48c', 3.2, 28);
    rimGold.position.set(4, 2, 2);
    this.scene.add(rimGold);
    this.rimGold = rimGold;
  }

  _setupStarTunnel() {
    const count = 2600;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const r = 1.5 + Math.random() * 17;
      const theta = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(theta) * r;
      pos[i * 3 + 1] = Math.sin(theta) * r * 0.72;
      pos[i * 3 + 2] = 6 - Math.random() * 54;

      const tint = Math.random();
      const c =
        tint > 0.75
          ? new THREE.Color('#ffe27a')
          : tint > 0.25
            ? new THREE.Color('#7dd3fc')
            : new THREE.Color('#f0ede8');
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);
  }

  /**
   * Sztanki.com/work/ signature 3D stippled/dotted perspective corridor grid
   * plus floating obsidian polyhedrons & portal frames along -Z.
   */
  _setupDottedGridTunnel() {
    const dotPositions = [];
    const dotColors = [];
    const cyanCol = new THREE.Color('#60a5fa');
    const goldCol = new THREE.Color('#d8b48c');

    const w = 5.6;
    const h = 3.5;
    // Rectangular cross-section dot frames every 4 units from z = -12 to -142
    for (let z = -12; z >= -142; z -= 4.0) {
      const isWorkZone = z <= -54 && z >= -104;
      const c = isWorkZone ? cyanCol : goldCol;

      // Top & bottom dotted horizontal rails
      for (let x = -w; x <= w; x += 0.38) {
        dotPositions.push(x, h, z, x, -h, z);
        dotColors.push(c.r, c.g, c.b, c.r, c.g, c.b);
      }
      // Left & right dotted vertical rails
      for (let y = -h + 0.38; y < h; y += 0.38) {
        dotPositions.push(-w, y, z, w, y, z);
        dotColors.push(c.r, c.g, c.b, c.r, c.g, c.b);
      }
    }

    // Longitudinal perspective stipple lines along the 4 tunnel corners
    for (let z = -12; z >= -142; z -= 0.7) {
      const c = z <= -54 && z >= -104 ? cyanCol : goldCol;
      [
        [-w, h],
        [w, h],
        [-w, -h],
        [w, -h]
      ].forEach(([cx, cy]) => {
        dotPositions.push(cx, cy, z);
        dotColors.push(c.r, c.g, c.b);
      });
    }

    const tunnelGeo = new THREE.BufferGeometry();
    tunnelGeo.setAttribute('position', new THREE.Float32BufferAttribute(dotPositions, 3));
    tunnelGeo.setAttribute('color', new THREE.Float32BufferAttribute(dotColors, 3));
    const tunnelMat = new THREE.PointsMaterial({
      size: 0.038,
      vertexColors: true,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.gridTunnel = new THREE.Points(tunnelGeo, tunnelMat);
    this.scene.add(this.gridTunnel);

    // Floating obsidian polyhedrons orbiting outside the dotted corridor
    this.cubes = [];
    const cubeMat = new THREE.MeshStandardMaterial({
      color: '#111217',
      metalness: 0.82,
      roughness: 0.24
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: '#d8b48c',
      transparent: true,
      opacity: 0.32
    });

    for (let i = 0; i < 24; i++) {
      const size = 0.24 + (i % 4) * 0.14;
      const geo =
        i % 3 === 0 ? new THREE.OctahedronGeometry(size * 0.78, 0) : new THREE.BoxGeometry(size, size, size);
      const mesh = new THREE.Mesh(geo, cubeMat);
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));

      const angle = (i / 24) * Math.PI * 8;
      const radius = 4.9 + (i % 3) * 1.1;
      mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.65, -18 - i * 5.2);
      mesh.userData = {
        angle,
        radius,
        spin: new THREE.Vector3(0.25 + (i % 3) * 0.12, 0.35 + (i % 2) * 0.18, 0.12)
      };
      this.cubes.push(mesh);
      this.scene.add(mesh);
    }
  }

  _setupMonolithAndRibbon() {
    this.monolithGroup = new THREE.Group();
    const miniGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const miniMat = new THREE.MeshStandardMaterial({
      color: '#15161b',
      metalness: 0.85,
      roughness: 0.22
    });
    const goldEdge = new THREE.LineBasicMaterial({
      color: '#d8b48c',
      transparent: true,
      opacity: 0.45
    });

    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const cube = new THREE.Mesh(miniGeo, miniMat);
          cube.position.set(x * 0.32, y * 0.32, z * 0.32);
          cube.add(new THREE.LineSegments(new THREE.EdgesGeometry(miniGeo), goldEdge));
          cube.userData.basePos = cube.position.clone();
          this.monolithGroup.add(cube);
        }
      }
    }

    const segs = 72;
    const ribbonGeo = new THREE.PlaneGeometry(7.2, 0.52, segs, 2);
    const pos = ribbonGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const angle = px * 0.65;
      const waveZ = Math.sin(angle) * 1.45;
      const twist = px * 0.35;
      const ny = py * Math.cos(twist) + Math.cos(angle * 0.8) * 0.45;
      const nz = waveZ + py * Math.sin(twist);
      pos.setXYZ(i, px, ny, nz);
    }
    ribbonGeo.computeVertexNormals();

    this.ribbonTex = createFilmRibbonTexture();
    const ribbonMat = new THREE.MeshBasicMaterial({
      map: this.ribbonTex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.84
    });
    this.twistedRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    this.twistedRibbon.position.set(0, -1.1, 0.4);
    this.monolithGroup.add(this.twistedRibbon);

    this.monolithGroup.position.set(-2.2, 0.1, -38);
    this.scene.add(this.monolithGroup);
  }

  /**
   * Sztanki-style Staggered X/Y/Z Project Planes gliding along the Work corridor (-60 to -98)
   */
  _setupStaggeredWorkPlanes() {
    this.workPlanes = [];
    const offsets = [
      { x: -1.85, y: 0.42, z: -64 },
      { x: 1.85, y: -0.35, z: -74 },
      { x: -1.75, y: -0.38, z: -84 },
      { x: 1.75, y: 0.42, z: -94 }
    ];

    PROJECTS.forEach((proj, idx) => {
      const group = new THREE.Group();
      const cardGeo = new THREE.PlaneGeometry(2.85, 1.78);
      const cardMat = new THREE.MeshBasicMaterial({
        map: createCorridorCardTexture(proj),
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide
      });
      const card = new THREE.Mesh(cardGeo, cardMat);

      const bloom = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createSoftBloomTexture(proj.accent),
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      bloom.scale.set(4.4, 3.2, 1);
      bloom.position.z = -0.08;

      group.add(bloom, card);
      const off = offsets[idx % offsets.length];
      group.position.set(off.x, off.y, off.z);
      group.userData = { baseX: off.x, baseY: off.y, baseZ: off.z, idx };

      this.workPlanes.push({ group, cardMat, bloom });
      this.scene.add(group);
    });
  }

  /**
   * Sztanki /contact/ upward 3D particle fountain at the Final Horizon (z = -142)
   */
  _setupContactFountain() {
    const count = 420;
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.2 + Math.random() * 2.8;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = -2.4 + Math.random() * 4.8;
      pos[i * 3 + 2] = -142 + Math.sin(a) * r;
      vel[i] = 0.015 + Math.random() * 0.03;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: '#7dd3fc',
      size: 0.06,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.fountain = new THREE.Points(geo, mat);
    this.fountainVel = vel;
    this.scene.add(this.fountain);
  }

  triggerShockwave() {
    this.shockPower = 1.0;
  }

  setScrollState(globalProgress, velocity = 0) {
    this.scrollProgress = globalProgress;
    this.scrollVelocity = velocity;
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const time = this.clock.elapsedTime;

    this.pointer.x += (this.pointer.tx - this.pointer.x) * 0.06;
    this.pointer.y += (this.pointer.ty - this.pointer.y) * 0.06;
    this.shockPower *= 0.91;

    const prevSmooth = this.smoothProgress;
    this.smoothProgress += (this.scrollProgress - this.smoothProgress) * 0.11;
    const forwardDelta = Math.abs(this.smoothProgress - prevSmooth) * 142;

    const cameraZ = THREE.MathUtils.lerp(5.4, -138.0, this.smoothProgress);
    this.camera.position.set(this.pointer.x * 0.34, this.pointer.y * 0.22, cameraZ);
    this.camera.lookAt(this.pointer.x * 0.1, this.pointer.y * 0.1, cameraZ - 12);

    const targetFov = 48 + Math.min(9.5, forwardDelta * 7.5 + this.shockPower * 3);
    this.camera.fov += (targetFov - this.camera.fov) * 0.1;
    this.camera.updateProjectionMatrix();

    this.keyLight.position.set(4, 6, cameraZ + 4);
    this.rimCyan.position.set(-4, -1, cameraZ - 2);
    this.rimGold.position.set(4, 2, cameraZ - 3);

    // 1. Infinite Forward Star Tunnel
    const sArr = this.stars.geometry.attributes.position.array;
    const drift = 0.03 + this.shockPower * 0.12;
    for (let i = 0; i < sArr.length; i += 3) {
      sArr[i + 2] += drift;
      if (sArr[i + 2] > cameraZ + 4) sArr[i + 2] -= 54;
      else if (sArr[i + 2] < cameraZ - 50) sArr[i + 2] += 54;
    }
    this.stars.geometry.attributes.position.needsUpdate = true;
    this.stars.rotation.z = time * 0.012;

    // 2. Act 01: Realistic Sculpted 3D Hands
    const handsProg = THREE.MathUtils.clamp(this.smoothProgress / 0.13, 0, 1);
    this.handsRig.update(time, handsProg, cameraZ);
    if (handsProg >= 0.5 && handsProg <= 0.65) {
      this.onAudioHook?.('touch');
    }

    // 3. Act 02 -> Act 08: Guiding 3D Rocket
    const rocketActProg = THREE.MathUtils.clamp((this.smoothProgress - 0.1) / 0.15, 0, 1);
    const thrust = this.rocketRig.update(
      time,
      this.smoothProgress,
      rocketActProg,
      this.scrollVelocity,
      cameraZ,
      this.camera.aspect
    );
    this.onAudioHook?.('thrust', thrust);

    // 4. Dotted Grid Tunnel visibility & floating cubes
    const tunnelVis = THREE.MathUtils.smoothstep(this.smoothProgress, 0.14, 0.25);
    this.gridTunnel.material.opacity = 0.06 + tunnelVis * 0.28;

    this.cubes.forEach((cube, i) => {
      const d = cube.userData;
      const a = d.angle + time * 0.08;
      const r = d.radius + this.shockPower * 0.85;
      cube.position.x = Math.cos(a) * r;
      cube.position.y = Math.sin(a) * r * 0.65 + Math.sin(time * 0.6 + i) * 0.25;
      cube.rotation.x += d.spin.x * dt + this.shockPower * 0.06;
      cube.rotation.y += d.spin.y * dt + this.shockPower * 0.06;
    });

    // 5. Act 03 Monolith + Twisted 3D Film Ribbon
    this.monolithGroup.rotation.y = time * 0.24 + this.pointer.x * 0.3;
    this.monolithGroup.children.forEach((child, idx) => {
      if (child.userData.basePos) {
        const pulse = 1 + Math.sin(time * 1.4 + idx * 0.4) * 0.08 + this.shockPower * 0.3;
        child.position.copy(child.userData.basePos).multiplyScalar(pulse);
      }
    });
    this.ribbonTex.offset.x = (time * 0.09) % 1;
    this.twistedRibbon.rotation.z = Math.sin(time * 0.4) * 0.06;

    // 6. Sztanki-style Staggered Work Corridor Planes (pull toward center on focus, glide out on pass!)
    this.workPlanes.forEach(({ group, cardMat, bloom }) => {
      const { baseX, baseY, baseZ } = group.userData;
      const dz = baseZ - cameraZ; // negative = ahead of camera, ~ -6 = active focal plane, > 0 = passed behind
      const distFromFocal = dz + 6.5;

      // Ahead: staggered offset; Near focal plane (-6.5): pulls subtly inward; Passed: glides outward to corner!
      const focusPull = Math.exp(-Math.pow(distFromFocal / 4.5, 2));
      const passPush = distFromFocal > 0 ? distFromFocal * 0.45 : 0;

      group.position.x = THREE.MathUtils.lerp(baseX, baseX * 0.72, focusPull) + Math.sign(baseX) * passPush;
      group.position.y = THREE.MathUtils.lerp(baseY, baseY * 0.5, focusPull) + Math.sign(baseY) * passPush * 0.5;
      group.lookAt(this.camera.position.x * 0.4, this.camera.position.y * 0.4, cameraZ + 2);

      const alpha = dz > 1.5 ? 0 : dz < -46 ? 0.12 : THREE.MathUtils.clamp(0.25 + focusPull * 0.75 - Math.max(0, dz + 1.5) * 0.3, 0, 1);
      cardMat.opacity = alpha;
      bloom.material.opacity = focusPull * 0.65;
    });

    // 7. Act 08 Contact Upward Particle Fountain
    const fArr = this.fountain.geometry.attributes.position.array;
    for (let i = 0; i < this.fountainVel.length; i++) {
      fArr[i * 3 + 1] += this.fountainVel[i];
      if (fArr[i * 3 + 1] > 2.6) fArr[i * 3 + 1] = -2.4;
    }
    this.fountain.geometry.attributes.position.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);
  }
}
