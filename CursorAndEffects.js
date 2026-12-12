export function initCustomCursor({ onShock }) {
  const cursor = document.getElementById('custom-cursor');
  const label = document.getElementById('cursor-label');
  if (!cursor) return;

  let tx = -100;
  let ty = -100;
  let cx = -100;
  let cy = -100;

  const updateCursorFromPoint = (x, y) => {
    const el = document.elementFromPoint(x, y);
    const target = el?.closest?.('[data-cursor], a, button');
    if (target) {
      const hint = target.getAttribute('data-cursor') || 'OPEN';
      label.textContent = hint;
      cursor.classList.add('is-active');
      cursor.classList.toggle('is-touch', hint === 'TOUCH');
    } else {
      cursor.classList.remove('is-active', 'is-touch');
    }
  };

  window.addEventListener('pointermove', (e) => {
    tx = e.clientX;
    ty = e.clientY;
    updateCursorFromPoint(tx, ty);
  });

  window.addEventListener(
    'scroll',
    () => {
      if (tx >= 0 && ty >= 0) {
        updateCursorFromPoint(tx, ty);
      }
    },
    { passive: true }
  );

  window.addEventListener('pointerdown', (e) => {
    const wave = document.createElement('div');
    wave.className = 'click-shockwave';
    wave.style.left = `${e.clientX}px`;
    wave.style.top = `${e.clientY}px`;
    document.body.appendChild(wave);
    setTimeout(() => wave.remove(), 760);
    onShock?.();
  });

  function render() {
    cx += (tx - cx) * 0.22;
    cy += (ty - cy) * 0.22;
    cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    requestAnimationFrame(render);
  }
  render();
}

/**
 * CRZ.STUDIO-inspired Heading Liquid Chromatic Ripple + Character Font-Morph on Cursor Touch
 */
export function initCrzHeadingEffects() {
  const headings = Array.from(document.querySelectorAll('.crz-heading'));
  const displaceEl = document.getElementById('crz-displace');
  const turbEl = document.getElementById('crz-turbulence');

  // Split text nodes inside headings into word-wrapped .crz-word + .crz-char spans so words never break mid-word
  const wrapTextNodes = (node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child.textContent;
        if (!text.trim() && text.length > 0) return;
        const frag = document.createDocumentFragment();
        const tokens = text.split(/(\s+)/);
        for (const token of tokens) {
          if (!token) continue;
          if (/^\s+$/.test(token)) {
            frag.appendChild(document.createTextNode(' '));
          } else {
            const wordEl = document.createElement('span');
            wordEl.className = 'crz-word';
            wordEl.style.display = 'inline-block';
            wordEl.style.whiteSpace = 'nowrap';
            for (const ch of token) {
              const span = document.createElement('span');
              span.className = 'crz-char';
              span.textContent = ch;
              wordEl.appendChild(span);
            }
            frag.appendChild(wordEl);
          }
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && !child.classList.contains('swash-cap')) {
        wrapTextNodes(child);
      }
    });
  };

  headings.forEach((h) => wrapTextNodes(h));

  let lastX = 0;
  let lastY = 0;
  let ripplePower = 0;
  let activeHeading = null;

  headings.forEach((heading) => {
    const chars = Array.from(heading.querySelectorAll('.crz-char'));

    heading.addEventListener('pointerenter', () => {
      activeHeading = heading;
      heading.classList.add('is-chromatic');
      ripplePower = Math.max(ripplePower, 14);
    });

    heading.addEventListener('pointermove', (e) => {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const speed = Math.min(36, Math.hypot(dx, dy));
      ripplePower = Math.max(ripplePower, 10 + speed * 0.85);

      chars.forEach((ch) => {
        const r = ch.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
        ch.classList.toggle('is-morphed', dist < 64);
      });
    });

    heading.addEventListener('pointerleave', () => {
      if (activeHeading === heading) activeHeading = null;
      heading.classList.remove('is-chromatic');
      chars.forEach((ch) => ch.classList.remove('is-morphed'));
    });
  });

  // Smoothly decay liquid displacement wake when cursor rests
  function animateLiquid() {
    ripplePower *= 0.88;
    if (displaceEl && turbEl) {
      displaceEl.setAttribute('scale', ripplePower.toFixed(2));
      if (ripplePower > 0.4) {
        const freq = 0.012 + Math.sin(performance.now() * 0.008) * 0.005;
        turbEl.setAttribute('baseFrequency', `${freq.toFixed(4)} 0.045`);
      }
    }
    requestAnimationFrame(animateLiquid);
  }
  animateLiquid();
}

export function initPortraitMicroShake() {
  const frame = document.getElementById('portrait-frame');
  const shakeLayer = document.getElementById('portrait-shake-layer');
  if (!frame || !shakeLayer) return;

  frame.addEventListener('pointerenter', () => {
    frame.classList.add('is-shaking');
  });

  frame.addEventListener('pointermove', (e) => {
    const rect = frame.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    frame.style.transform = `perspective(800px) rotateY(${nx * 2.2}deg) rotateX(${-ny * 2.2}deg)`;
  });

  frame.addEventListener('pointerleave', () => {
    frame.classList.remove('is-shaking');
    frame.style.transform = 'perspective(800px) rotateY(0deg) rotateX(0deg)';
  });
}

export function initConstellationMenu(jumpToAct) {
  const menu = document.getElementById('constellation-menu');
  const btn = document.getElementById('btn-menu-toggle');
  const btnText = document.getElementById('menu-btn-text');
  const canvas = document.getElementById('constellation-canvas');
  const links = Array.from(document.querySelectorAll('.menu-link'));

  if (!menu || !btn || !canvas) return;
  const ctx = canvas.getContext('2d');

  const drawLines = () => {
    if (!menu.classList.contains('is-open')) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const pts = links.map((link) => {
      const r = link.getBoundingClientRect();
      return { x: r.left + 20, y: r.top + r.height / 2 };
    });

    ctx.strokeStyle = 'rgba(216, 180, 140, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();

    pts.forEach((p) => {
      ctx.fillStyle = '#d8b48c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  const toggle = (forceState) => {
    const open = typeof forceState === 'boolean' ? forceState : !menu.classList.contains('is-open');
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    btn.setAttribute('aria-expanded', String(open));
    btnText.textContent = open ? 'CLOSE' : 'MENU';
    if (open) {
      requestAnimationFrame(drawLines);
    }
  };

  btn.addEventListener('click', () => toggle());
  window.addEventListener('resize', drawLines);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('is-open')) {
      toggle(false);
    }
  });

  links.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const idx = Number(link.getAttribute('data-act-jump') || 0);
      toggle(false);
      jumpToAct(idx);
    });
  });

  return { toggle };
}
