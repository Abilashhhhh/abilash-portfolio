/**
 * Gray Sunderland (graysunderland.com)-inspired Vector Pen & Eyedropper Cursor
 * + mix-blend-mode: difference Ink Canvas (quadratic Bezier trail, 6x6 anchor squares,
 * 44px tangent handle, and 2 staggered concentric click-ripple rings).
 */
export function initGrayCursor({ paperCanvas }) {
  const cursorEl = document.getElementById('custom-cursor');
  const inkCanvas = document.getElementById('ink-canvas');
  const swatchHex = document.getElementById('cursor-swatch-hex');
  const swatchBox = document.getElementById('cursor-swatch-box');

  if (!cursorEl || !inkCanvas) return;

  const isFine = window.matchMedia('(pointer: fine)').matches;
  if (!isFine) return;
  document.documentElement.classList.add('has-cursor');

  const ctx = inkCanvas.getContext('2d');
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const resizeInk = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    inkCanvas.width = Math.floor(window.innerWidth * dpr);
    inkCanvas.height = Math.floor(window.innerHeight * dpr);
  };
  resizeInk();
  window.addEventListener('resize', resizeInk);

  let mouseX = -100;
  let mouseY = -100;
  let currentTool = 'pen';
  let frameCount = 0;

  // Pen trail state (max 160 points, 520ms lifetime)
  const pts = [];
  const MAX_PTS = 160;
  const TRAIL_LIFE = 520;

  // Concentric click-ripple rings (max 3 active rings, 900ms lifetime)
  const rings = [];

  const setTool = (tool) => {
    if (tool === currentTool) return;
    currentTool = tool;
    cursorEl.setAttribute('data-tool', tool);
    if (tool !== 'pen') {
      pts.length = 0;
    }
  };

  const sampleColorAtCursor = (x, y) => {
    // Check background surface or WebGL canvas pixel cleanly
    if (paperCanvas && document.elementFromPoint(x, y) === paperCanvas) {
      try {
        const gl = paperCanvas.getContext('webgl2') || paperCanvas.getContext('webgl');
        if (gl) {
          const rect = paperCanvas.getBoundingClientRect();
          const px = Math.floor(((x - rect.left) / rect.width) * paperCanvas.width);
          const py = Math.floor((1 - (y - rect.top) / rect.height) * paperCanvas.height);
          const buf = new Uint8Array(4);
          gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
          const hex = `#${[buf[0], buf[1], buf[2]].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
          if (swatchHex && swatchBox) {
            swatchHex.textContent = hex;
            swatchBox.style.background = hex;
          }
          return;
        }
      } catch {
        // fallback below
      }
    }
    const el = document.elementFromPoint(x, y);
    const portraitImg = el?.closest?.('#portrait-frame')?.querySelector?.('img');
    if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
      try {
        const r = portraitImg.getBoundingClientRect();
        const sx = Math.max(0, Math.min(portraitImg.naturalWidth - 1, Math.floor(((x - r.left) / r.width) * portraitImg.naturalWidth)));
        const sy = Math.max(0, Math.min(portraitImg.naturalHeight - 1, Math.floor(((y - r.top) / r.height) * portraitImg.naturalHeight)));
        const tmp = sampleColorAtCursor._tmp || (sampleColorAtCursor._tmp = document.createElement('canvas').getContext('2d', { willReadFrequently: true }));
        tmp.canvas.width = 1;
        tmp.canvas.height = 1;
        tmp.drawImage(portraitImg, sx, sy, 1, 1, 0, 0, 1, 1);
        const [pr, pg, pb] = tmp.getImageData(0, 0, 1, 1).data;
        const hex = `#${[pr, pg, pb].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
        if (swatchHex && swatchBox) {
          swatchHex.textContent = hex;
          swatchBox.style.background = hex;
        }
        return;
      } catch {
        // fallback below
      }
    }
    const inBeige = el?.closest?.('.section-beige');
    const hex = inBeige ? '#F1EEE6' : '#050505';
    if (swatchHex && swatchBox) {
      swatchHex.textContent = hex;
      swatchBox.style.background = hex;
    }
  };

  const evaluateTool = (x, y) => {
    const el = document.elementFromPoint(x, y);
    if (!el) return setTool('pen');

    if (el.closest('input, textarea, select')) {
      return setTool('none');
    }
    if (el === paperCanvas || el.closest('#portrait-frame')) {
      return setTool('drop');
    }
    if (el.closest('a, button, [data-cursor]')) {
      return setTool('add');
    }
    return setTool('pen');
  };

  window.addEventListener('pointermove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;

    // Zero-lag cursor tracking (graysunderland.com)
    cursorEl.classList.add('is-on');
    cursorEl.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;

    evaluateTool(mouseX, mouseY);

    if (currentTool === 'pen') {
      pts.push({ x: mouseX, y: mouseY, t: performance.now() });
      if (pts.length > MAX_PTS) pts.shift();
    }
  });

  window.addEventListener('pointerleave', () => {
    cursorEl.classList.remove('is-on');
  });

  window.addEventListener('pointerdown', (e) => {
    if (e.target.closest('input, textarea, select')) return;
    rings.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    if (rings.length > 3) rings.shift();
  });

  window.addEventListener(
    'scroll',
    () => {
      if (mouseX >= 0 && mouseY >= 0) evaluateTool(mouseX, mouseY);
    },
    { passive: true }
  );

  function drawInkFrame(now) {
    requestAnimationFrame(drawInkFrame);
    frameCount++;

    if (currentTool === 'drop' && frameCount % 4 === 0) {
      sampleColorAtCursor(mouseX, mouseY);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    // 1. Prune expired pen trail points (> 520ms)
    while (pts.length > 0 && now - pts[0].t > TRAIL_LIFE) {
      pts.shift();
    }

    if (pts.length > 2) {
      // Quadratic Bezier trail segments fading linearly
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < pts.length - 1; i++) {
        const age = (now - pts[i].t) / TRAIL_LIFE;
        const alpha = Math.max(0, (1 - age) * 0.9);
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const mx1 = (p0.x + p1.x) * 0.5;
        const my1 = (p0.y + p1.y) * 0.5;
        const mx2 = (p1.x + p2.x) * 0.5;
        const my2 = (p1.y + p2.y) * 0.5;

        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(mx1, my1);
        ctx.quadraticCurveTo(p1.x, p1.y, mx2, my2);
        ctx.stroke();
      }

      // Walk backwards drawing 6x6 vector anchor squares every 72px + 44px tangent handle on newest node
      let distAcc = 0;
      let firstNodeDrawn = false;
      for (let i = pts.length - 1; i > 0; i--) {
        const dx = pts[i].x - pts[i - 1].x;
        const dy = pts[i].y - pts[i - 1].y;
        const segLen = Math.hypot(dx, dy);
        distAcc += segLen;

        if (distAcc >= 72) {
          distAcc = 0;
          const node = pts[i];
          const age = (now - node.t) / TRAIL_LIFE;
          const alpha = Math.max(0, 1 - age);

          if (!firstNodeDrawn && segLen > 0.5) {
            firstNodeDrawn = true;
            const tx = (dx / segLen) * 22;
            const ty = (dy / segLen) * 22;

            ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.85).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(node.x - tx, node.y - ty);
            ctx.lineTo(node.x + tx, node.y + ty);
            ctx.stroke();

            ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
            [
              [node.x - tx, node.y - ty],
              [node.x + tx, node.y + ty]
            ].forEach(([hx, hy]) => {
              ctx.beginPath();
              ctx.arc(hx, hy, 2.4, 0, Math.PI * 2);
              ctx.fill();
            });
          }

          ctx.fillStyle = '#000000';
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.fillRect(node.x - 3, node.y - 3, 6, 6);
          ctx.strokeRect(node.x - 3, node.y - 3, 6, 6);
        }
      }
    }

    // 2. Concentric Click Ink Ripples (2 staggered rings + shrinking center dot)
    for (let r = rings.length - 1; r >= 0; r--) {
      const ring = rings[r];
      const elapsed = now - ring.t;
      if (elapsed > 900) {
        rings.splice(r, 1);
        continue;
      }

      // Shrinking center ink dot (380ms)
      if (elapsed < 380) {
        const dt = elapsed / 380;
        const rad = 10 * Math.pow(1 - dt, 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${(1 - dt).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2 staggered expanding rings (0ms and 90ms)
      [
        { delay: 0, scale: 1.0 },
        { delay: 90, scale: 0.56 }
      ].forEach(({ delay, scale }) => {
        const local = elapsed - delay;
        if (local <= 0 || local > 760) return;
        const a = local / 760;
        const ease = 1 - Math.pow(1 - a, 4);
        const radius = 6 + 175 * scale * ease;
        const alpha = (1 - a) * 0.95;

        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 3.2 - 2.6 * a;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      });
    }
  }

  requestAnimationFrame(drawInkFrame);
}
