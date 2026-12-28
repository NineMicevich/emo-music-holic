/* Интерактив: крутить волну, стартер-пак, квиз, совпадение вкусов, прогресс. */
(async () => {
  const { esc, loadData, searchUrls, cssVar } = window.MH;
  let data;
  try { data = await loadData(); } catch { return; }
  const $ = (s) => document.querySelector(s);

  const searchBtns = (t) => {
    const urls = searchUrls(t);
    return Object.entries(urls).map(([name, url]) =>
      `<a class="btn btn-quiet" href="${url}" target="_blank" rel="noopener">${esc(name)}</a>`).join('');
  };

  /* ---------- крутить волну (hero) ---------- */
  $('#spin').addEventListener('click', () => {
    const t = data.tracks[Math.floor(Math.random() * data.tracks.length)];
    const panel = $('#starter-panel');
    panel.hidden = false;
    panel.innerHTML = `<div class="starter-item">
      <span><span class="t">${esc(t.title)}</span> <span class="a">${esc(t.artists.join(', '))}</span></span>
      <span>${searchBtns(t)}</span>
    </div><p class="method-note">волна крутит случайный трек из ${data.meta.tracks}</p>`;
  });

  /* ---------- стартер-пак: ровно 3 трека ---------- */
  const starterBtn = $('#starter-btn');
  const starterPanel = $('#starter-panel');
  starterBtn.addEventListener('click', () => {
    if (!starterPanel.hidden) { starterPanel.hidden = true; return; }
    const items = data.curated?.starterPack || [];
    starterPanel.hidden = false;
    starterPanel.innerHTML = items.map((t, i) =>
      `<div class="starter-item">
        <span><span class="t">${i + 1}. ${esc(t.title)}</span> <span class="a">${esc(t.artists.join(', '))}</span></span>
        <span>${searchBtns(t)}</span>
      </div>`).join('');
  });

  /* ---------- квиз «угадай артиста» ---------- */
  const quizState = { q: -1, score: 0, questions: [] };
  function startQuiz() {
    const pool = data.tracks.filter(t => t.artists.length === 1);
    const names = [...new Set(data.artists.map(a => a.name))];
    quizState.questions = [];
    const used = new Set();
    while (quizState.questions.length < 10 && used.size < pool.length) {
      const idx = Math.floor(Math.random() * pool.length);
      if (used.has(idx)) continue;
      used.add(idx);
      const t = pool[idx];
      const opts = [t.artists[0]];
      const candidates = names.filter(n => n !== t.artists[0]);
      while (opts.length < 4) {
        const n = candidates[Math.floor(Math.random() * candidates.length)];
        if (!opts.includes(n)) opts.push(n);
      }
      quizState.questions.push({ t, opts: opts.sort(() => Math.random() - 0.5) });
    }
    quizState.q = -1; quizState.score = 0;
    $('[data-quiz-out]').hidden = true;
    nextQuestion();
  }
  function nextQuestion() {
    quizState.q++;
    const qs = quizState.questions;
    if (quizState.q >= qs.length) {
      const s = quizState.score;
      const verdict = s >= 8 ? 'ты знаешь мою сцену почти целиком' : s >= 5 ? 'ты знаешь мою сцену на ' + s + '/10' : 'тебе ещё изучать мой ДНК';
      $('[data-quiz-progress]').textContent = `${s}/10`;
      $('[data-quiz-q]').textContent = `Результат: ${s}/10 — ${verdict}`;
      $('#quiz-opts').innerHTML = '';
      const out = $('[data-quiz-out]');
      out.hidden = false;
      out.textContent = `поделиться: «ты знаешь мою сцену на ${s}/10» ⚸`;
      out.onclick = async () => {
        try { await navigator.clipboard.writeText(`emo://music.holic · угадай артиста: ${s}/10`); } catch {}
      };
      return;
    }
    const { t, opts } = qs[quizState.q];
    $('[data-quiz-progress]').textContent = `вопрос ${quizState.q + 1}/10 · счёт ${quizState.score}`;
    $('[data-quiz-q]').innerHTML = `чей трек «${esc(t.title)}»?`;
    $('#quiz-opts').innerHTML = opts.map(o =>
      `<button class="btn btn-quiet" data-name="${esc(o)}" type="button">${esc(o)}</button>`).join('');
  }
  $('#quiz-btn').addEventListener('click', startQuiz);
  $('#quiz-opts').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-name]');
    if (!btn) return;
    const cur = quizState.questions[quizState.q];
    const correct = btn.dataset.name === cur.t.artists[0];
    btn.style.borderColor = correct ? cssVar('--accent') : '#ff3b3b';
    if (correct) quizState.score++;
    setTimeout(nextQuestion, 600);
  });

  /* ---------- совпадение вкусов: 5 отдельных полей ---------- */
  const norm = (s) => s.toLowerCase().replace(/[!?.@]/g, '').trim();
  function lev(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }
  function similarity(input, name) {
    const a = norm(input), b = norm(name);
    if (a === b) return 1;
    if (a && b && (a.includes(b) || b.includes(a))) return 0.8;
    const d = lev(a, b);
    return Math.max(0, 1 - d / Math.max(a.length, b.length, 1));
  }
  $('#match-btn').addEventListener('click', () => {
    const names = [];
    for (let i = 0; i < 5; i++) {
      const v = norm(document.getElementById('match-' + i).value);
      if (v) names.push(v);
    }
    if (!names.length) return;
    const all = data.artists.map(a => a.name);
    let total = 0;
    const hits = names.map(n => {
      let best = 0, bestName = '';
      for (const a of all) { const s = similarity(n, a); if (s > best) { best = s; bestName = a; } }
      total += best;
      return `${n} → ${bestName} (${(best * 100).toFixed(0)}%)`;
    });
    const pct = Math.round(total / names.length * 100);
    const verdict = pct >= 70 ? 'ты из моей сцены ⚸' : pct >= 40 ? 'мы почти пересекаемся' : 'мы почти не пересекаемся';
    const out = $('[data-match-out]');
    out.hidden = false;
    out.innerHTML = `<span class="pct">${pct}%</span> — ${verdict}<br><span style="font-size:12px;color:var(--muted)">${hits.map(esc).join('<br>')}<br>алиасы (cupsiziki ≠ CUPSIZE и т.п.) автоматически не сливаются</span>`;
  });

  /* ---------- прогресс коллекции ---------- */
  const GOAL = 1000;
  $('#progress-fill').style.width = Math.min(100, data.meta.tracks / GOAL * 100).toFixed(1) + '%';
  $('#progress-label').innerHTML = `<span class="mono">${data.meta.tracks} / ${GOAL}</span> треков — игровая цель, обновляется со снапшотами`;
})();