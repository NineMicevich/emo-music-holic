/* Темы «жесть ↔ котики», ambient снег/дождь, konami → VHS.
   Состояние темы — в localStorage. prefers-reduced-motion глушит ambient и VHS-полосу. */
(() => {
  const KEY = 'mh-theme';
  const ambientCanvas = document.getElementById('ambient');
  let ambientMode = 'off';
  const savedAmbient = localStorage.getItem('mh-ambient');
  if (savedAmbient === 'snow' || savedAmbient === 'rain') ambientMode = savedAmbient;

  const applyTheme = (theme) => {
    document.body.dataset.theme = theme;
    localStorage.setItem(KEY, theme);
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.textContent = theme === 'koti' ? '♡ котики' : '⚸ жесть';
  };

  applyTheme(localStorage.getItem(KEY) || 'zhest');

  const btn = document.getElementById('theme-toggle');
  if (btn) btn.addEventListener('click', () => {
    applyTheme(document.body.dataset.theme === 'koti' ? 'zhest' : 'koti');
  });

  /* ambient */
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let particles = [];
  let rafId = null;

  function sizeCanvas() {
    if (!ambientCanvas) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    ambientCanvas.width = innerWidth * dpr;
    ambientCanvas.height = innerHeight * dpr;
    ambientCanvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnParticles() {
    const n = ambientMode === 'snow' ? 60 : 80;
    particles = [];
    for (let i = 0; i < n; i++) {
      particles.push({
        x: Math.random() * innerWidth,
        y: Math.random() * innerHeight,
        r: ambientMode === 'snow' ? 1 + Math.random() * 2.5 : 0.6 + Math.random(),
        v: ambientMode === 'snow' ? 0.3 + Math.random() * 0.7 : 6 + Math.random() * 6,
        drift: (Math.random() - 0.5) * 0.6
      });
    }
  }

  function tick() {
    if (!ambientCanvas || ambientMode === 'off' || reduced) return;
    const ctx = ambientCanvas.getContext('2d');
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const isLight = document.body.dataset.theme === 'koti';
    ctx.fillStyle = isLight ? 'rgba(193, 60, 136, 0.35)' : 'rgba(232, 230, 227, 0.5)';
    for (const p of particles) {
      if (ambientMode === 'snow') {
        p.y += p.v;
        p.x += p.drift;
        if (p.y > innerHeight) { p.y = -10; p.x = Math.random() * innerWidth; }
      } else {
        p.y += p.v;
        if (p.y > innerHeight) { p.y = -20; p.x = Math.random() * innerWidth; }
      }
      ctx.beginPath();
      if (ambientMode === 'rain') {
        ctx.rect(p.x, p.y, p.r, p.r * 8);
      } else {
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    rafId = requestAnimationFrame(tick);
  }

  function setAmbient(mode) {
    ambientMode = mode;
    localStorage.setItem('mh-ambient', mode);
    document.querySelectorAll('[data-ambient]').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.ambient === mode)));
    if (ambientMode !== 'off' && !reduced) {
      sizeCanvas();
      spawnParticles();
      if (!rafId) rafId = requestAnimationFrame(tick);
    } else {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      if (ambientCanvas) ambientCanvas.getContext('2d').clearRect(0, 0, innerWidth, innerHeight);
    }
  }

  document.querySelectorAll('[data-ambient]').forEach(b => {
    b.addEventListener('click', () => setAmbient(b.dataset.ambient));
  });
  setAmbient(ambientMode);
  addEventListener('resize', () => { if (ambientMode !== 'off' && !reduced) sizeCanvas(); });

  /* konami → VHS-режим «скинамаринк» */
  const KONAMI = [38, 38, 40, 40, 37, 39, 37, 39, 66, 65];
  let seq = [];
  addEventListener('keydown', (e) => {
    seq.push(e.keyCode);
    if (seq.length > 10) seq.shift();
    if (seq.join(',') === KONAMI.join(',')) {
      document.body.classList.add('vhs');
      if (!reduced) {
        const band = document.createElement('div');
        band.className = 'vhs-band';
        document.body.appendChild(band);
      }
      seq = [];
    }
  });
})();