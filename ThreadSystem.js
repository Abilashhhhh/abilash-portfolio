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
    { el: document.querySelector('[data-thread-anchor="knot"]'), side: 0.5, yRatio: 0.08 }
  ].filter((a) => a.el);

  let docPts = [];
  let totalLen = 1;
  let minStartLen = 0;

  function buildDocumentPath() {
    if (!mainPath || !sigWrap || anchors.length < 2) return;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const vw = window.innerWidth;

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
    updateThreadOnScroll();
  }

  function updateThreadOnScroll() {
    if (!mainPath || !docGroup || docPts.length < 2) return;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const vh = window.innerHeight;
    const docMax = Math.max(1, document.documentElement.scrollHeight - vh);
    const progress = Math.max(0, Math.min(1, scrollY / docMax));

    docGroup.setAttribute('transform', `translate(0, ${(-scrollY).toFixed(1)})`);

    const startDocY = docPts[1].y + 80;
    const endDocY = docPts[docPts.length - 1].y;
    const activeViewportRatio = 0.34 + progress * 0.5;
    const targetDocY =
      progress >= 0.98
        ? endDocY
        : Math.min(endDocY, Math.max(startDocY, scrollY + vh * activeViewportRatio));

    let lo = minStartLen;
    let hi = totalLen;
    for (let iter = 0; iter < 16; iter++) {
      const mid = (lo + hi) * 0.5;
      const pt = mainPath.getPointAtLength(mid);
      if (pt.y < targetDocY) lo = mid;
      else hi = mid;
    }
    const activeLen = Math.max(minStartLen, (lo + hi) * 0.5);

    mainPath.style.strokeDasharray = `${totalLen}`;
    mainPath.style.strokeDashoffset = `${Math.max(0, totalLen - activeLen)}`;
    glowPath.style.strokeDasharray = `${totalLen}`;
    glowPath.style.strokeDashoffset = `${Math.max(0, totalLen - activeLen)}`;

    const tip = mainPath.getPointAtLength(activeLen);
    head.setAttribute('cx', tip.x.toFixed(1));
    head.setAttribute('cy', tip.y.toFixed(1));
    headRing.setAttribute('cx', tip.x.toFixed(1));
    headRing.setAttribute('cy', tip.y.toFixed(1));

    if (intentDiagram) {
      const ir = intentDiagram.getBoundingClientRect();
      intentDiagram.classList.toggle('is-reached', ir.top < vh * 0.72);
    }

    principleItems.forEach((node) => {
      const nr = node.getBoundingClientRect();
      node.classList.toggle('is-reached', nr.top < vh * 0.78);
    });
  }

  window.addEventListener('scroll', updateThreadOnScroll, { passive: true });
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

  return { refresh: buildDocumentPath };
}
