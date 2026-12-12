import { PROJECTS } from './projects.js';
import { runSignatureIntro } from './SignatureLoader.js';
import { initThreadSystem } from './ThreadSystem.js';
import { initGrayCursor } from './GrayCursor.js';
import { initPropagandeHeadings } from './PropagandeHeadingFX.js';
import { PaperRollStage } from './PaperRollStage.js';

function initStudioPortraitShake() {
  const frame = document.getElementById('portrait-frame');
  if (!frame) return;

  frame.addEventListener('pointerenter', () => frame.classList.add('is-shaking'));
  frame.addEventListener('pointermove', (e) => {
    const r = frame.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
    frame.style.transform = `perspective(800px) rotateY(${nx * 2}deg) rotateX(${-ny * 2}deg)`;
  });
  frame.addEventListener('pointerleave', () => {
    frame.classList.remove('is-shaking');
    frame.style.transform = 'perspective(800px) rotateY(0deg) rotateX(0deg)';
  });
}

function bootstrap() {
  const paperCanvas = document.getElementById('paper-roll-canvas');
  initGrayCursor({ paperCanvas });
  initPropagandeHeadings();
  initStudioPortraitShake();

  // 1. Intro Signature Preloader ("Abilash A" stroke draw) -> flows into Hero underline thread
  const threadSys = initThreadSystem();
  let remeasureAll = () => threadSys.refresh();
  runSignatureIntro(() => remeasureAll());

  // 2. Lenis Silky Smooth Scroll Engine (desktop + touch inertia)
  const LenisCtor = window.Lenis;
  const lenis = LenisCtor
    ? new LenisCtor({
        lerp: 0.068,
        smoothWheel: true,
        wheelMultiplier: 0.88,
        touchMultiplier: 1.25,
        syncTouch: true
      })
    : null;

  if (lenis) {
    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
  }

  // 3. Animaticss Paper-Roll Project Explorer (#works)
  const rollTitle = document.getElementById('roll-proj-title');
  const rollScript = document.getElementById('roll-proj-script');
  const rollCounter = document.getElementById('roll-counter');
  const rollMarquee = document.getElementById('roll-marquee-track');
  const rollCells = Array.from(document.querySelectorAll('#roll-cells .roll-cell'));
  const worksSection = document.getElementById('works');

  let activeProject = PROJECTS[0];

  const updateWorksUI = (proj, idx) => {
    activeProject = proj;
    rollTitle.textContent = proj.shortTitle;
    rollScript.textContent = `${proj.code} / ${proj.status}`;
    rollCounter.textContent = `${String(idx + 1).padStart(2, '0')}/${String(PROJECTS.length).padStart(2, '0')}`;
    const marqueeLine = `${proj.shortTitle} — ${proj.subtitle.toUpperCase()} · ${proj.stack.slice(0, 3).join(' · ')} ·`;
    rollMarquee.innerHTML = `<span>${marqueeLine}</span><span>${marqueeLine}</span>`;
    rollCells.forEach((cell, cIdx) => cell.classList.toggle('is-active', cIdx === idx));
  };

  // Case Study & Resume Modals
  const projModal = document.getElementById('project-modal');
  const modalStatus = document.getElementById('modal-status');
  const modalTitle = document.getElementById('modal-title');
  const modalSummary = document.getElementById('modal-summary');
  const modalBullets = document.getElementById('modal-bullets');
  const modalStack = document.getElementById('modal-stack');
  const modalNote = document.getElementById('modal-note');
  const modalLinks = document.getElementById('modal-links');

  const openProjectModal = (proj) => {
    modalStatus.textContent = `${proj.code} // ${proj.status}`;
    modalTitle.textContent = proj.title;
    modalSummary.textContent = proj.summary;

    modalBullets.innerHTML = '';
    proj.bullets.forEach((b) => {
      const li = document.createElement('li');
      li.textContent = b;
      modalBullets.appendChild(li);
    });

    modalStack.innerHTML = '';
    proj.stack.forEach((tech) => {
      const span = document.createElement('span');
      span.textContent = tech;
      modalStack.appendChild(span);
    });

    modalNote.textContent = proj.note;
    modalLinks.innerHTML = '';
    if (proj.liveUrl) {
      const a = document.createElement('a');
      a.href = proj.liveUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'btn-view-project';
      a.textContent = 'VISIT LIVE SITE ↗';
      modalLinks.appendChild(a);
    }
    if (proj.repoUrl) {
      const a = document.createElement('a');
      a.href = proj.repoUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'btn-outline-red';
      a.textContent = 'VIEW GITHUB REPO ↗';
      modalLinks.appendChild(a);
    }

    projModal.classList.add('is-open');
    projModal.setAttribute('aria-hidden', 'false');
  };

  const closeModals = () => {
    document.querySelectorAll('.modal-backdrop.is-open').forEach((m) => {
      m.classList.remove('is-open');
      m.setAttribute('aria-hidden', 'true');
    });
  };

  const paperRoll = new PaperRollStage(paperCanvas, PROJECTS, {
    onSelectChange: updateWorksUI,
    onInspect: openProjectModal
  });

  // Forward Z-Depth Exploration Controller (pure GPU transform + opacity, cached metrics on resize)
  function createForwardDeck(sectionId, stageId, counterId, dotsId) {
    const section = document.getElementById(sectionId);
    const stage = document.getElementById(stageId);
    const counter = document.getElementById(counterId);
    const dots = Array.from(document.querySelectorAll(`#${dotsId} .deck-dot`));
    if (!section || !stage) return { update: () => {}, measure: () => {} };

    const cards = Array.from(stage.querySelectorAll('[data-z-card]'));
    const total = cards.length;
    let secTop = 0;
    let secTravel = 1;
    let lastNearest = -1;

    const measure = () => {
      const sy = window.scrollY || window.pageYOffset || 0;
      secTop = section.getBoundingClientRect().top + sy;
      secTravel = Math.max(1, section.offsetHeight - window.innerHeight);
    };

    const renderDeck = (floatPos) => {
      const clamped = Math.max(0, Math.min(total - 1, floatPos));
      const nearest = Math.round(clamped);

      if (nearest !== lastNearest) {
        lastNearest = nearest;
        if (counter) {
          counter.textContent = `${String(nearest + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
        }
        dots.forEach((d, idx) => d.classList.toggle('is-active', idx === nearest));
      }

      cards.forEach((card, i) => {
        const delta = clamped - i;
        const absD = Math.abs(delta);
        if (absD > 1.35) {
          if (card.style.visibility !== 'hidden') {
            card.style.opacity = '0';
            card.style.visibility = 'hidden';
            card.classList.remove('is-focus');
          }
          return;
        }
        card.style.visibility = 'visible';
        const sideSign = i % 2 === 0 ? -1 : 1;
        const zPx = delta < 0 ? delta * 460 : delta * 320;
        const xPx = delta < 0 ? sideSign * absD * 70 : sideSign * delta * 180;
        const scale = delta < 0 ? Math.max(0.65, 1 + delta * 0.25) : 1 + delta * 0.22;
        const opacity = Math.max(0, 1 - Math.pow(absD / 0.85, 1.7));

        card.style.transform = `translate3d(${xPx.toFixed(1)}px, 0, ${zPx.toFixed(1)}px) scale(${scale.toFixed(3)})`;
        card.style.opacity = opacity.toFixed(3);
        card.classList.toggle('is-focus', absD < 0.42);
      });
    };

    dots.forEach((dot) => {
      dot.addEventListener('click', () => {
        const idx = Number(dot.getAttribute('data-step') || 0);
        const targetY = secTop + (idx / Math.max(1, total - 1)) * secTravel;
        if (lenis) lenis.scrollTo(targetY, { duration: 1.0 });
        else window.scrollTo({ top: targetY, behavior: 'smooth' });
      });
    });

    measure();
    renderDeck(0);

    return {
      measure,
      update: (sy) => {
        const p = Math.max(0, Math.min(1, (sy - secTop) / secTravel));
        renderDeck(p * (total - 1));
      }
    };
  }

  const skillsDeck = createForwardDeck('skills', 'skills-stage', 'skills-counter', 'skills-dots');
  const certsDeck = createForwardDeck('certifications', 'certs-stage', 'certs-counter', 'certs-dots');

  // Cache #works bounds on resize so scroll frames avoid getBoundingClientRect
  let worksTop = 0;
  let worksTravel = 1;
  const measureWorks = () => {
    if (!worksSection) return;
    const sy = window.scrollY || window.pageYOffset || 0;
    worksTop = worksSection.getBoundingClientRect().top + sy;
    worksTravel = Math.max(1, worksSection.offsetHeight - window.innerHeight);
  };
  measureWorks();

  window.addEventListener('resize', () => {
    remeasureAll();
  });

  remeasureAll = () => {
    threadSys.refresh();
    measureWorks();
    skillsDeck.measure();
    certsDeck.measure();
    lenis?.resize();
  };

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => remeasureAll());
  }

  // Single unified scroll frame updater driven directly by Lenis (or native scroll fallback)
  let lastY = window.scrollY || 0;
  const onScrollFrame = (sy, vel = 0) => {
    threadSys.update(sy);

    if (worksSection) {
      const p = Math.max(0, Math.min(1, (sy - worksTop) / worksTravel));
      paperRoll.setScrollProgress(p, vel);
    }

    skillsDeck.update(sy);
    certsDeck.update(sy);
  };

  if (lenis) {
    lenis.on('scroll', ({ scroll, velocity }) => {
      onScrollFrame(scroll, velocity);
    });
  } else {
    window.addEventListener(
      'scroll',
      () => {
        const sy = window.scrollY || window.pageYOffset || 0;
        const vel = sy - lastY;
        lastY = sy;
        onScrollFrame(sy, vel);
      },
      { passive: true }
    );
  }

  // Progress bar cells jump cleanly within #works
  rollCells.forEach((cell) => {
    cell.addEventListener('click', () => {
      const idx = Number(cell.getAttribute('data-idx') || 0);
      paperRoll.focusIndex(idx);
    });
  });

  document.getElementById('btn-view-project').addEventListener('click', () => openProjectModal(activeProject));

  // Navigation Smooth Scroll
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const id = anchor.getAttribute('href');
      if (id && id.length > 1) {
        e.preventDefault();
        if (lenis) lenis.scrollTo(id, { duration: 1.4 });
        else document.querySelector(id)?.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  document.getElementById('btn-back-top').addEventListener('click', () => {
    if (lenis) lenis.scrollTo(0, { duration: 1.6 });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Quick Contact Form
  document.getElementById('quick-contact-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('cf-name').value.trim();
    const email = document.getElementById('cf-email').value.trim();
    const msg = document.getElementById('cf-msg').value.trim();
    const subject = encodeURIComponent(`Portfolio Inquiry from ${name}`);
    const body = encodeURIComponent(`From: ${name} (${email})\n\n${msg}`);
    window.location.href = `mailto:abilashofficial3012@gmail.com?subject=${subject}&body=${body}`;
  });

  // Resume Modal & Mobile Nav Drawer
  const resumeModal = document.getElementById('resume-modal');
  const openResume = () => {
    resumeModal.classList.add('is-open');
    resumeModal.setAttribute('aria-hidden', 'false');
  };
  document.getElementById('btn-resume-open').addEventListener('click', openResume);
  document.getElementById('btn-resume-open-mob')?.addEventListener('click', openResume);

  const mobBtn = document.getElementById('btn-mob-menu');
  const mobDrawer = document.getElementById('mobile-nav-drawer');
  if (mobBtn && mobDrawer) {
    const toggleMob = (force) => {
      const open = typeof force === 'boolean' ? force : !mobDrawer.classList.contains('is-open');
      mobDrawer.classList.toggle('is-open', open);
      mobDrawer.setAttribute('aria-hidden', String(!open));
      mobBtn.setAttribute('aria-expanded', String(open));
      mobBtn.textContent = open ? 'CLOSE' : 'MENU';
    };
    mobBtn.addEventListener('click', () => toggleMob());
    mobDrawer.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => toggleMob(false));
    });
  }
  document.getElementById('btn-print-resume').addEventListener('click', () => window.print());
  document.getElementById('modal-close').addEventListener('click', closeModals);
  document.getElementById('resume-close').addEventListener('click', closeModals);

  document.querySelectorAll('.modal-backdrop').forEach((bd) => {
    bd.addEventListener('click', (e) => {
      if (e.target === bd) closeModals();
    });
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModals();
  });
}

window.addEventListener('DOMContentLoaded', bootstrap);
