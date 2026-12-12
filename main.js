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
  runSignatureIntro(() => {
    threadSys.refresh();
  });

  // 2. Lenis Smooth Scroll
  const LenisCtor = window.Lenis;
  const lenis = LenisCtor
    ? new LenisCtor({
        lerp: 0.085,
        smoothWheel: true,
        wheelMultiplier: 0.95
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

  // Forward Z-Depth Exploration Controller for #skills & #certifications decks
  function createForwardDeck(sectionId, stageId, counterId, dotsId) {
    const section = document.getElementById(sectionId);
    const stage = document.getElementById(stageId);
    const counter = document.getElementById(counterId);
    const dots = Array.from(document.querySelectorAll(`#${dotsId} .deck-dot`));
    if (!section || !stage) return () => {};

    const cards = Array.from(stage.querySelectorAll('[data-z-card]'));
    const total = cards.length;

    const renderDeck = (floatPos) => {
      const clamped = Math.max(0, Math.min(total - 1, floatPos));
      const nearest = Math.round(clamped);

      if (counter) {
        counter.textContent = `${String(nearest + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      }
      dots.forEach((d, idx) => d.classList.toggle('is-active', idx === nearest));

      cards.forEach((card, i) => {
        const delta = clamped - i; // < 0 ahead in deep Z; 0 focused; > 0 passed forward
        const absD = Math.abs(delta);
        if (absD > 1.3) {
          card.style.opacity = '0';
          card.style.visibility = 'hidden';
          card.classList.remove('is-focus');
          return;
        }
        card.style.visibility = 'visible';
        const sideSign = i % 2 === 0 ? -1 : 1;
        const zPx = delta < 0 ? delta * 460 : delta * 320;
        const xPx = delta < 0 ? sideSign * absD * 70 : sideSign * delta * 180;
        const scale = delta < 0 ? Math.max(0.65, 1 + delta * 0.25) : 1 + delta * 0.22;
        const blurPx = Math.max(0, (absD - 0.16) * 6.5);
        const opacity = Math.max(0, 1 - Math.pow(absD / 0.85, 1.7));

        card.style.transform = `translate3d(${xPx.toFixed(1)}px, 0, ${zPx.toFixed(1)}px) scale(${scale.toFixed(3)})`;
        card.style.filter = blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
        card.style.opacity = opacity.toFixed(3);
        card.classList.toggle('is-focus', absD < 0.42);
      });
    };

    dots.forEach((dot) => {
      dot.addEventListener('click', () => {
        const idx = Number(dot.getAttribute('data-step') || 0);
        const sectionTop = section.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0);
        const travel = Math.max(1, section.offsetHeight - window.innerHeight);
        const targetY = sectionTop + (idx / Math.max(1, total - 1)) * travel;
        if (lenis) lenis.scrollTo(targetY, { duration: 1.0 });
        else window.scrollTo({ top: targetY, behavior: 'smooth' });
      });
    });

    renderDeck(0);

    return () => {
      const rect = section.getBoundingClientRect();
      const travel = Math.max(1, section.offsetHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, -rect.top / travel));
      renderDeck(p * (total - 1));
    };
  }

  const updateSkillsDeck = createForwardDeck('skills', 'skills-stage', 'skills-counter', 'skills-dots');
  const updateCertsDeck = createForwardDeck('certifications', 'certs-stage', 'certs-counter', 'certs-dots');

  // Sync Paper Roll, Skills Deck, and Certifications Deck cleanly with scroll
  let lastY = window.scrollY || 0;
  window.addEventListener(
    'scroll',
    () => {
      const sy = window.scrollY || window.pageYOffset || 0;
      const vel = sy - lastY;
      lastY = sy;

      if (worksSection) {
        const rect = worksSection.getBoundingClientRect();
        const travel = Math.max(1, worksSection.offsetHeight - window.innerHeight);
        const p = Math.max(0, Math.min(1, -rect.top / travel));
        paperRoll.setScrollProgress(p, vel);
      }

      updateSkillsDeck();
      updateCertsDeck();
    },
    { passive: true }
  );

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
