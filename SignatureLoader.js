export function runSignatureIntro(onFinish) {
  const loader = document.getElementById('site-loader');
  const skipBtn = document.getElementById('btn-skip-loader');
  const refText = document.getElementById('coffekan-svg-sign');
  const lettersLayer = document.getElementById('sig-letters-layer');
  const flourish = document.getElementById('sig-flourish');
  const pen = document.getElementById('loader-pen');

  if (!loader || !refText || !lettersLayer) {
    document.body.classList.remove('is-loading');
    onFinish?.();
    return;
  }

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    loader.classList.add('is-done');
    document.body.classList.remove('is-loading');
    onFinish?.();
  };

  skipBtn?.addEventListener('click', finish);

  const flourishLen = flourish ? flourish.getTotalLength() : 0;
  if (flourish) {
    flourish.style.strokeDasharray = `${flourishLen}`;
    flourish.style.strokeDashoffset = `${flourishLen}`;
  }

  const startDraw = () => {
    const raw = refText.textContent || 'Abilash A';
    lettersLayer.innerHTML = '';

    const items = [];
    const svgNS = 'http://www.w3.org/2000/svg';

    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (ch === ' ') continue;

      let pos = { x: 220 + i * 70, y: 172 };
      try {
        pos = refText.getStartPositionOfChar(i);
      } catch {
        // fallback position
      }

      const el = document.createElementNS(svgNS, 'text');
      el.setAttribute('class', 'sig-letter');
      el.setAttribute('x', pos.x.toFixed(1));
      el.setAttribute('y', pos.y.toFixed(1));
      el.textContent = ch;

      // Capitals have larger sweeping flourishes; lowercase letters draw slightly brisker
      const isCap = ch === ch.toUpperCase() && ch !== ch.toLowerCase();
      const dash = isCap ? 880 : 380;
      const dur = isCap ? 560 : 300;
      el.style.strokeDasharray = `${dash}`;
      el.style.strokeDashoffset = `${dash}`;

      lettersLayer.appendChild(el);
      items.push({ el, dash, dur, x: pos.x, y: pos.y });
    }

    // Build timeline offsets for sequential letter-by-letter handwriting
    let totalSignMs = 0;
    items.forEach((item) => {
      item.startMs = totalSignMs;
      totalSignMs += item.dur;
    });

    const flourishMs = 560;
    const start = performance.now() + 150;

    function step(now) {
      if (finished) return;
      const elapsed = Math.max(0, now - start);

      // Phase 1: Sign one by one letter at natural handwriting speed
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const local = Math.max(0, Math.min(1, (elapsed - it.startMs) / it.dur));
        const eased = 1 - Math.pow(1 - local, 1.85);
        it.el.style.strokeDashoffset = `${(it.dash * (1 - eased)).toFixed(1)}`;

        if (local >= 0.85) {
          it.el.classList.add('is-filled');
        }

        if (local > 0 && local < 1 && pen) {
          pen.setAttribute('cx', (it.x + eased * 32).toFixed(1));
          pen.setAttribute('cy', (it.y - Math.sin(eased * Math.PI) * 28).toFixed(1));
          pen.setAttribute('opacity', '1');
        }
      }

      // Phase 2: Sweep underline flourish right after the final "A" completes
      if (flourish && elapsed >= totalSignMs) {
        const fElapsed = elapsed - totalSignMs;
        const t2 = Math.min(1, fElapsed / flourishMs);
        const eased2 = 1 - Math.pow(1 - t2, 2.2);
        const drawn = flourishLen * eased2;
        flourish.style.strokeDashoffset = `${(flourishLen - drawn).toFixed(1)}`;

        if (pen && t2 < 1) {
          const pt = flourish.getPointAtLength(drawn);
          pen.setAttribute('cx', pt.x.toFixed(1));
          pen.setAttribute('cy', pt.y.toFixed(1));
          pen.setAttribute('opacity', '1');
        } else if (pen && t2 >= 1) {
          pen.setAttribute('opacity', '0');
        }
      }

      if (elapsed < totalSignMs + flourishMs) {
        requestAnimationFrame(step);
      } else {
        setTimeout(finish, 360);
      }
    }

    requestAnimationFrame(step);
  };

  if (document.fonts?.load) {
    document.fonts.load('400 172px "Bastliga One"').then(startDraw, startDraw);
  } else {
    startDraw();
  }
}
