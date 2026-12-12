import * as THREE from './three.module.min.js';

function createPaperSheetTexture(project) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  // Warm editorial paper surface (beige/obsidian contrast matching Daksh + Animaticss)
  const isLight = project.id === 'agrosmart' || project.id === 'orvionar';
  ctx.fillStyle = isLight ? '#f1eee6' : '#141414';
  ctx.fillRect(0, 0, 1024, 640);

  // Subtle top editorial border & red stamp
  ctx.strokeStyle = isLight ? 'rgba(17,16,15,0.18)' : 'rgba(241,238,230,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 976, 592);

  // Red signal accent bar
  ctx.fillStyle = '#ff3b12';
  ctx.fillRect(48, 52, 84, 5);

  ctx.fillStyle = '#ff3b12';
  ctx.font = '500 18px "Chillax", sans-serif';
  ctx.fillText(`${project.code}  //  ${project.status}`, 48, 92);

  // Giant Kenoky heading on the paper sheet
  ctx.fillStyle = isLight ? '#11100f' : '#f1eee6';
  ctx.font = '300 66px "Kenoky", Georgia, serif';
  ctx.fillText(project.shortTitle, 48, 186);

  // Coffekan script subtitle
  ctx.fillStyle = '#ff3b12';
  ctx.font = '400 36px "Coffekan", cursive, serif';
  ctx.fillText(project.subtitle, 48, 242);

  // Mockup editorial preview grid inside the sheet
  ctx.fillStyle = isLight ? 'rgba(17,16,15,0.06)' : 'rgba(241,238,230,0.05)';
  ctx.fillRect(48, 286, 560, 270);
  ctx.fillRect(632, 286, 344, 126);
  ctx.fillRect(632, 430, 344, 126);

  ctx.fillStyle = '#ff3b12';
  ctx.fillRect(48, 286, 8, 270);

  ctx.fillStyle = isLight ? '#11100f' : '#f1eee6';
  ctx.font = '500 19px "Chillax", sans-serif';
  ctx.fillText('STACK ARCHITECTURE', 80, 336);

  ctx.fillStyle = isLight ? '#66625b' : '#aaa79f';
  ctx.font = '400 18px "Chillax", sans-serif';
  ctx.fillText(project.stack.join(' · '), 80, 376);

  ctx.fillStyle = isLight ? '#11100f' : '#f1eee6';
  ctx.fillText(project.bullets[0].slice(0, 52) + '…', 80, 436);
  ctx.fillText(project.bullets[1].slice(0, 52) + '…', 80, 472);

  ctx.fillStyle = '#ff3b12';
  ctx.font = '600 18px "Chillax", sans-serif';
  ctx.fillText(project.liveUrl ? 'LIVE ON RENDER ↗' : 'HOVER TO PEEL · CLICK TO VIEW ↗', 654, 354);
  ctx.fillStyle = isLight ? '#11100f' : '#f1eee6';
  ctx.fillText('[VIEW PROJECT]', 654, 498);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Animaticss.com-inspired 3D Helical Paper-Roll Project Explorer:
 * - Tilted helical cylinder ribbon (uLead)
 * - Scroll-velocity parabolic shear + gentle paper flutter
 * - Dark matte reverse backside shading (!gl_FrontFacing)
 * - Horizontal peel wave uncurling & flattening hovered sheet toward viewer
 */
export class PaperRollStage {
  constructor(canvas, projects, { onSelectChange, onInspect }) {
    this.canvas = canvas;
    this.projects = projects;
    this.onSelectChange = onSelectChange;
    this.onInspect = onInspect;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.1, 30);
    this.camera.position.set(0, 0, 2.35);

    this.targetPos = 0;
    this.currentPos = 0;
    this.velocity = 0;
    this.activeIndex = 0;
    this.hoveredIndex = -1;
    this.isInView = true;

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2(-10, -10);

    this.cards = [];
    this._setupCards();
    this._bindEvents();
    this._setupVisibilityObserver();
    this.resize();
    this.animate();
  }

  _setupVisibilityObserver() {
    if (!('IntersectionObserver' in window)) return;
    const obs = new IntersectionObserver(
      (entries) => {
        this.isInView = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: '200px 0px' }
    );
    obs.observe(this.canvas);
  }

  _setupCards() {
    const geo = new THREE.PlaneGeometry(1.18, 0.74, 36, 24);

    const vertexShader = `
      uniform float uOffset;
      uniform float uRadius;
      uniform float uLead;
      uniform float uVelocity;
      uniform float uTime;
      uniform float uHover;
      uniform float uStep;
      uniform float uFlatScale;

      varying vec2 vUv;
      varying float vHover;

      void main() {
        vUv = uv;
        vHover = uHover;

        float along = position.x + uOffset * uStep;
        float edge = position.x * 2.0;

        // Scroll velocity shear along the ribbon
        along += uVelocity * 0.22 * edge * edge;

        // Organic floating paper wave
        float rWave = uRadius + sin(uTime * 1.7 + along * 3.4) * 0.025 + abs(uVelocity) * 0.035;

        // Helical cylinder transform (animaticss.com paper roll math)
        float axial  = along * cos(uLead) - position.y * sin(uLead);
        float around = along * sin(uLead) + position.y * cos(uLead);
        float angle  = around / rWave;
        vec3 rolled  = vec3(axial, sin(angle) * rWave, cos(angle) * rWave - rWave * 0.45);

        // Smooth horizontal peel wave flattens & scales sheet toward viewer on hover
        float peel = smoothstep(0.0, 1.0, clamp((uHover * 1.45 - uv.x * 0.45), 0.0, 1.0));
        vec3 flatCard = vec3(position.x * uFlatScale, position.y * uFlatScale, 0.72);
        vec3 finalPos = mix(rolled, flatCard, peel);

        gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 1.0);
      }
    `;

    const fragmentShader = `
      uniform sampler2D uMap;
      uniform float uDim;
      uniform float uHover;
      varying vec2 vUv;
      varying float vHover;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        // Dark matte paper reverse side when curled away
        vec3 col = gl_FrontFacing ? tex.rgb : tex.rgb * 0.15;
        col *= mix(uDim, 1.0, vHover);
        gl_FragColor = vec4(col, 1.0);
      }
    `;

    this.projects.forEach((proj, idx) => {
      const mat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: {
          uMap: { value: createPaperSheetTexture(proj) },
          uOffset: { value: idx },
          uRadius: { value: 0.92 },
          uLead: { value: 0.88 },
          uVelocity: { value: 0 },
          uTime: { value: 0 },
          uHover: { value: 0 },
          uDim: { value: 1 },
          uStep: { value: 1.38 },
          uFlatScale: { value: 1.48 }
        },
        vertexShader,
        fragmentShader
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData = { index: idx };
      this.cards.push({ mesh, mat, hoverVal: 0 });
      this.scene.add(mesh);
    });
  }

  _bindEvents() {
    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.cards.map((c) => c.mesh));
      const newHover = hits.length > 0 ? hits[0].object.userData.index : -1;

      if (newHover !== this.hoveredIndex) {
        this.hoveredIndex = newHover;
        this.canvas.setAttribute('data-cursor', newHover >= 0 ? 'PEEL' : 'ROLL');
      }
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.hoveredIndex = -1;
      this.canvas.setAttribute('data-cursor', 'ROLL');
    });

    this.canvas.addEventListener('click', () => {
      if (this.hoveredIndex >= 0) {
        this.onInspect?.(this.projects[this.hoveredIndex]);
      } else {
        this.onInspect?.(this.projects[this.activeIndex]);
      }
    });

    window.addEventListener('resize', () => this.resize());
  }

  setScrollProgress(p, velocity = 0) {
    const clamped = Math.max(0, Math.min(1, p));
    this.targetPos = clamped * (this.projects.length - 1);
    this.velocity += (Math.max(-1.5, Math.min(1.5, velocity * 0.03)) - this.velocity) * 0.18;

    const nearest = Math.round(this.targetPos);
    if (nearest !== this.activeIndex) {
      this.activeIndex = nearest;
      this.onSelectChange?.(this.projects[nearest], nearest);
    }
  }

  focusIndex(idx) {
    const clamped = Math.max(0, Math.min(this.projects.length - 1, idx));
    this.activeIndex = clamped;
    this.targetPos = clamped;
    this.onSelectChange?.(this.projects[clamped], clamped);
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth || window.innerWidth;
    const h = parent.clientHeight || window.innerHeight;
    const aspect = w / h;
    this.camera.aspect = aspect;

    // Pull camera back & tighten flat/lead geometry on narrow portrait mobile screens so sheets never clip edges
    const isPortrait = aspect < 0.85;
    this.camera.position.z = isPortrait ? Math.min(3.55, 1.52 / Math.max(0.42, aspect)) : 2.35;
    this.cards.forEach((c) => {
      c.mat.uniforms.uLead.value = isPortrait ? 0.56 : 0.88;
      c.mat.uniforms.uFlatScale.value = isPortrait ? 1.14 : 1.48;
      c.mat.uniforms.uStep.value = isPortrait ? 1.44 : 1.38;
    });

    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    if (!this.isInView) return;
    const t = performance.now() * 0.001;

    this.currentPos += (this.targetPos - this.currentPos) * 0.14;
    this.velocity *= 0.9;

    const hasHover = this.hoveredIndex >= 0;

    this.cards.forEach((card, idx) => {
      const targetHover = this.hoveredIndex === idx ? 1 : 0;
      card.hoverVal += (targetHover - card.hoverVal) * 0.12;

      card.mat.uniforms.uOffset.value = idx - this.currentPos;
      card.mat.uniforms.uTime.value = t;
      card.mat.uniforms.uVelocity.value = this.velocity;
      card.mat.uniforms.uHover.value = card.hoverVal;
      card.mat.uniforms.uDim.value = hasHover ? 0.36 : 1.0;

      // Render hovered sheet on top
      card.mesh.renderOrder = this.hoveredIndex === idx ? 10 : 0;
    });

    this.renderer.render(this.scene, this.camera);
  }
}
