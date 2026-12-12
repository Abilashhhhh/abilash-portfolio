/**
 * Propagande.studio-inspired Heading Hover Effect:
 * - Splits headings into word-wrapped character spans (no mid-word breaks)
 * - Sweeping the cursor across any heading creates:
 *   1) Granular / stippled alpha erosion & dissolve on nearby characters
 *   2) Localized pinch / stretch warp pulling strokes along cursor motion
 *   3) Smooth temporal healing back to crisp letterforms when cursor stops/leaves
 */
export function initPropagandeHeadings() {
  const headings = Array.from(document.querySelectorAll('.propagande-heading'));
  const dispEl = document.getElementById('prop-disp');
  const turbEl = document.getElementById('prop-turb');

  const wrapNodes = (node) => {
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
            const word = document.createElement('span');
            word.className = 'prop-word';
            for (const ch of token) {
              const span = document.createElement('span');
              span.className = 'prop-char';
              span.textContent = ch;
              word.appendChild(span);
            }
            frag.appendChild(word);
          }
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== 'BR') {
        wrapNodes(child);
      }
    });
  };

  headings.forEach((h) => wrapNodes(h));

  let runningLoop = false;

  const wakeHealLoop = () => {
    if (!runningLoop) {
      runningLoop = true;
      requestAnimationFrame(animateHeal);
    }
  };

  // Track active character heal timers so erosion heals smoothly when cursor stops/leaves
  const charStates = [];
  headings.forEach((heading) => {
    const chars = Array.from(heading.querySelectorAll('.prop-char'));
    chars.forEach((el) => {
      charStates.push({ el, heading, energy: 0, dx: 0, dy: 0 });
    });

    heading.addEventListener('pointerenter', () => {
      heading.classList.add('is-eroding');
    });

    heading.addEventListener('pointermove', (e) => {
      heading.classList.add('is-eroding');
      const mx = e.clientX;
      const my = e.clientY;

      chars.forEach((el) => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width * 0.5;
        const cy = r.top + r.height * 0.5;
        const dist = Math.hypot(mx - cx, my - cy);

        if (dist < 105) {
          const strength = 1 - dist / 105;
          const st = charStates.find((s) => s.el === el);
          if (st) {
            st.energy = Math.max(st.energy, strength);
            st.dx = (mx - cx) * 0.16 * strength;
            st.dy = (my - cy) * 0.16 * strength;
          }
        }
      });
      wakeHealLoop();
    });

    heading.addEventListener('pointerleave', () => {
      wakeHealLoop();
    });
  });

  function animateHeal() {
    let maxEnergy = 0;

    for (let i = 0; i < charStates.length; i++) {
      const st = charStates[i];
      if (st.energy > 0.005) {
        st.energy *= 0.91; // Temporal healing decay
        st.dx *= 0.9;
        st.dy *= 0.9;

        const e = st.energy;
        if (e > maxEnergy) maxEnergy = e;

        st.el.classList.toggle('is-pinched', e > 0.12);
        const scaleX = 1 + e * 0.14;
        const scaleY = 1 - e * 0.12;
        const opacity = 1 - e * 0.52;
        st.el.style.transform = `translate3d(${st.dx.toFixed(1)}px, ${st.dy.toFixed(1)}px, 0) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
        st.el.style.opacity = opacity.toFixed(3);
      } else if (st.el.classList.contains('is-pinched')) {
        st.energy = 0;
        st.el.classList.remove('is-pinched');
        st.el.style.transform = '';
        st.el.style.opacity = '';
      }
    }

    // Drive SVG stippled fracture displacement filter globally while any heading is actively healing
    if (dispEl && turbEl) {
      const scaleVal = maxEnergy * 18;
      dispEl.setAttribute('scale', scaleVal.toFixed(2));
      if (maxEnergy > 0.05) {
        const bf = 0.055 + maxEnergy * 0.05;
        turbEl.setAttribute('baseFrequency', `${bf.toFixed(4)} ${(bf * 1.25).toFixed(4)}`);
      }
    }

    headings.forEach((h) => {
      const anyActive = charStates.some((s) => s.heading === h && s.energy > 0.06);
      if (!anyActive) h.classList.remove('is-eroding');
    });

    if (maxEnergy > 0.005) {
      requestAnimationFrame(animateHeal);
    } else {
      runningLoop = false;
    }
  }
}
