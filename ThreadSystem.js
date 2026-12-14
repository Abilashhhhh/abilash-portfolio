export function initThreadSystem() {
  const docGroup = document.getElementById('thread-doc-group');
  const mainPath = document.getElementById('thread-main-path');
  const glowPath = document.getElementById('thread-glow-path');
  const head = document.getElementById('thread-head');
  const headRing = document.getElementById('thread-head-ring');

  const intentDiagram = document.querySelector('.intent-diagram');
  const principleItems = Array.from(document.querySelectorAll('[data-thread-node]'));

  const sigWrap = document.querySelector('[data-thread-anchor="sigWrap"]');
  const anchors = [
    { el: document.querySelector('[data-thread-anchor="hero"]'), side: 0.72, yRatio: 0.52 },
    { el: document.querySelector('[data-thread-anchor="hero"]'), side: 0.24, yRatio: 0.98 },
    { el: document.querySelector('[data-thread-anchor="intent"]'), side: 0.82, yRatio: 0.45 },
    { el: document.querySelector('[data-thread-anchor="worksTop"]'), side: 0.14, yRatio: 0.5 },
    { el: document.querySelector('[data-thread-anchor="worksMid"]'), side: 0.86, yRatio: 0.5 },
    { el: document.querySelector('[data-thread-anchor="worksBot"]'), side: 0.16, yRatio: 0.5 },
    { el: document.querySelector('[data-thread-anchor="portrait"]'), side: 0.78, yRatio: 0.45 },
    { el: document.querySelector('[data-thread-anchor="skillsTop"]'), side: 0.2, yRatio: 0.5 },
    { el: document.querySelector('[data-thread-anchor="skillsBot"]'), side: 0.82, yRatio: 0.5 },
    { el: document.querySelector('[data-thread-anchor="certsTop"]'), side: 0.18, yRatio: 0.5 },
    { el: document.querySelector('[data-thread-anchor="certsBot"]'), side: 0.8, yRatio: 0.5 },
    { el: document.querySelector('[data-thread-anchor="hobbies"]'), side: 0.22, yRatio: 0.5 },
    { el: document.querySelector('[data-thread-anchor="knot"]'), side: 0.5, yRatio: 0.08 }
  ].filter((a) => a.el);

  let docPts = [];
  let totalLen = 1;
  let minStartLen = 0;
  let vh = window.innerHeight;
  let docMax = 1;

  // Pre-sampled lookup table so scroll frames never touch DOM getPointAtLength or getBoundingClientRect
  const SAMPLES = 240;
  let lutLen = new Float32Array(SAMPLES + 1);
  let lutX = new Float32Array(SAMPLES + 1);
  let lutY = new Float32Array(SAMPLES + 1);
  let intentDocTop = 0;
  let principleDocTops = [];
  let lastIntentReached = false;

  function buildDocumentPath() {
    if (!mainPath || !sigWrap || anchors.length < 2) return;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const vw = window.innerWidth;
    vh = window.innerHeight;
    docMax = Math.max(1, document.documentElement.scrollHeight - vh);

    const sigRect = sigWrap.getBoundingClientRect();
    const sigLeft = { x: sigRect.left + 4, y: sigRect.bottom + scrollY + 4 };
    const sigRight = { x: sigRect.right + 18, y: sigRect.bottom + scrollY + 2 };

    docPts = [
      sigLeft,
      sigRight,
      ...anchors.map((item) => {
        const r = item.el.getBoundingClientRect();
        return {
          x: r.left + r.width * item.side,
          y: r.top + scrollY + r.height * item.yRatio
        };
      })
    ];

    let d = `M ${sigLeft.x.toFixed(1)} ${sigLeft.y.toFixed(1)} C ${(sigLeft.x + sigRect.width * 0.35).toFixed(1)} ${(sigLeft.y - 10).toFixed(1)}, ${(sigRight.x - sigRect.width * 0.25).toFixed(1)} ${(sigRight.y - 8).toFixed(1)}, ${sigRight.x.toFixed(1)} ${sigRight.y.toFixed(1)}`;

    const clampX = (x) => Math.max(14, Math.min(vw - 14, x));

    for (let i = 1; i < docPts.length - 1; i++) {
      const a = docPts[i];
      const b = docPts[i + 1];
      const dy = b.y - a.y;
      const swing = (i % 2 === 0 ? 1 : -1) * (vw < 768 ? Math.min(48, vw * 0.1) : Math.min(180, vw * 0.14));
      const c1x = clampX(a.x + (i === 1 ? (vw < 768 ? 36 : 120) : swing * 0.45));
      const c2x = clampX(b.x - swing * 0.45);
      const c1y = a.y + (i === 1 ? 18 : dy * 0.48);
      const c2y = b.y - dy * 0.48;
      d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${clampX(b.x).toFixed(1)} ${b.y.toFixed(1)}`;
    }

    mainPath.setAttribute('d', d);
    glowPath.setAttribute('d', d);
    totalLen = mainPath.getTotalLength() || 1;
    minStartLen = Math.min(totalLen, sigRect.width + 210);

    mainPath.style.strokeDasharray = `${totalLen}`;
    glowPath.style.strokeDasharray = `${totalLen}`;

    for (let s = 0; s <= SAMPLES; s++) {
      const len = (s / SAMPLES) * totalLen;
      const pt = mainPath.getPointAtLength(len);
      lutLen[s] = len;
      lutX[s] = pt.x;
      lutY[s] = pt.y;
    }

    if (intentDiagram) {
      intentDocTop = intentDiagram.getBoundingClientRect().top + scrollY;
    }
    principleDocTops = principleItems.map((el) => el.getBoundingClientRect().top + scrollY);

    update(scrollY);
  }

  function samplePointAtY(targetY) {
    let lo = 0;
    let hi = SAMPLES;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (lutY[mid] < targetY) lo = mid + 1;
      else hi = mid;
    }
    const idx = Math.max(1, lo);
    const y0 = lutY[idx - 1];
    const y1 = lutY[idx];
    const frac = y1 !== y0 ? Math.max(0, Math.min(1, (targetY - y0) / (y1 - y0))) : 0;

    return {
      len: Math.max(minStartLen, lutLen[idx - 1] + (lutLen[idx] - lutLen[idx - 1]) * frac),
      x: lutX[idx - 1] + (lutX[idx] - lutX[idx - 1]) * frac,
      y: y0 + (y1 - y0) * frac
    };
  }

  function update(scrollY) {
    if (!mainPath || !docGroup || docPts.length < 2) return;
    const progress = Math.max(0, Math.min(1, scrollY / docMax));

    // GPU-composited translation (zero SVG geometry reflow)
    docGroup.style.transform = `translate3d(0, ${(-scrollY).toFixed(1)}px, 0)`;

    const startDocY = docPts[1].y + 80;
    const endDocY = docPts[docPts.length - 1].y;
    const activeViewportRatio = 0.34 + progress * 0.5;
    const targetDocY =
      progress >= 0.98
        ? endDocY
        : Math.min(endDocY, Math.max(startDocY, scrollY + vh * activeViewportRatio));

    const sampled = progress >= 0.98
      ? { len: totalLen, x: lutX[SAMPLES], y: lutY[SAMPLES] }
      : samplePointAtY(targetDocY);

    const dashOffset = Math.max(0, totalLen - sampled.len).toFixed(1);
    mainPath.style.strokeDashoffset = dashOffset;
    glowPath.style.strokeDashoffset = dashOffset;

    const tx = sampled.x.toFixed(1);
    const ty = sampled.y.toFixed(1);
    head.setAttribute('cx', tx);
    head.setAttribute('cy', ty);
    headRing.setAttribute('cx', tx);
    headRing.setAttribute('cy', ty);

    if (intentDiagram) {
      const reached = intentDocTop - scrollY < vh * 0.72;
      if (reached !== lastIntentReached) {
        lastIntentReached = reached;
        intentDiagram.classList.toggle('is-reached', reached);
      }
    }

    for (let i = 0; i < principleItems.length; i++) {
      const reached = principleDocTops[i] - scrollY < vh * 0.78;
      principleItems[i].classList.toggle('is-reached', reached);
    }
  }

  window.addEventListener('resize', buildDocumentPath);
  buildDocumentPath();

  // Contact Knot Toggleable Untangle / Re-Tangle Interaction
  const knotStage = document.getElementById('knot-stage');
  const untangleBtn = document.getElementById('btn-untangle');
  const knotLabel = document.getElementById('knot-label');
  const reveal = document.getElementById('contact-reveal');

  if (untangleBtn && knotStage && reveal) {
    let isUntangled = false;
    let busy = false;

    untangleBtn.addEventListener('click', () => {
      if (busy) return;
      busy = true;

      if (!isUntangled) {
        isUntangled = true;
        knotLabel.textContent = 'UNTANGLING...';
        knotStage.classList.add('is-untangled');
        setTimeout(() => {
          knotLabel.textContent = 'PULL TO CLOSE ↑';
          reveal.classList.add('is-open');
          busy = false;
          setTimeout(buildDocumentPath, 450);
        }, 360);
      } else {
        isUntangled = false;
        knotLabel.textContent = 'RE-TANGLING...';
        reveal.classList.remove('is-open');
        knotStage.classList.remove('is-untangled');
        setTimeout(() => {
          knotLabel.textContent = 'PULL TO UNTANGLE';
          busy = false;
          setTimeout(buildDocumentPath, 450);
        }, 360);
      }
    });
  }

  return { refresh: buildDocumentPath, update };
}
