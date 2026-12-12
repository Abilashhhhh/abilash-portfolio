export function runSignatureIntro(onFinish) {
  const loader = document.getElementById('site-loader');
  const skipBtn = document.getElementById('btn-skip-loader');
  const pen = document.getElementById('loader-pen');
  const paths = Array.from(document.querySelectorAll('#loader-signature .sig-path'));

  if (!loader || paths.length === 0) {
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

  const lengths = paths.map((p) => p.getTotalLength());
  const totalLen = lengths.reduce((a, b) => a + b, 0) || 1;

  paths.forEach((p, idx) => {
    p.style.strokeDasharray = `${lengths[idx]}`;
    p.style.strokeDashoffset = `${lengths[idx]}`;
  });

  const durationMs = 2400;
  const start = performance.now() + 180;

  function step(now) {
    if (finished) return;
    const elapsed = Math.max(0, now - start);
    const t = Math.min(1, elapsed / durationMs);
    const drawnTarget = t * totalLen;

    let acc = 0;
    let penPt = null;

    paths.forEach((p, idx) => {
      const len = lengths[idx];
      const localDrawn = Math.max(0, Math.min(len, drawnTarget - acc));
      p.style.strokeDashoffset = `${len - localDrawn}`;
      if (localDrawn > 0 && localDrawn <= len) {
        penPt = p.getPointAtLength(localDrawn);
      }
      acc += len;
    });

    if (penPt && pen) {
      pen.setAttribute('cx', penPt.x.toFixed(1));
      pen.setAttribute('cy', penPt.y.toFixed(1));
    }

    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      setTimeout(finish, 320);
    }
  }

  requestAnimationFrame(step);
}
