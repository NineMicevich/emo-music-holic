/* Игры и интерактив: трек дня, крутить волну, стартер-пак, генератор названий,
   бинго + PNG, квиз, совпадение вкусов, share-карточка PNG, плейлисты, прогресс. */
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

  /* ---------- стартер-пак ---------- */
  const starterBtn = $('#starter-btn');
  const starterPanel = $('#starter-panel');
  starterBtn.addEventListener('click', () => {
    if (!starterPanel.hidden) { starterPanel.hidden = true; return; }
    const items = [...data.curated?.starterPack || [], data.curated?.starterPackBridge].filter(Boolean);
    starterPanel.hidden = false;
    starterPanel.innerHTML = items.map((t, i) =>
      `<div class="starter-item">
        <span><span class="t">${i + 1}. ${esc(t.title)}</span> <span class="a">${esc(t.artists.join(', '))}</span></span>
        <span>${searchBtns(t)}</span>
      </div>`).join('') +
      (data.curated?.starterPackBridge ? `<p class="method-note">4-й — мост между emo-ядром и hoodtrap</p>` : '');
  });

  /* ---------- трек дня: seed = дата ---------- */
  const hashStr = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  let dayOffset = 0;
  function renderDay() {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    const ds = d.toISOString().slice(0, 10);
    const t = data.tracks[hashStr(ds) % data.tracks.length];
    $('[data-day-out]').innerHTML =
      `<span class="mono">${ds}</span>: ${esc(t.artists.join(', '))} — ${esc(t.title)}<br>${searchBtns(t)}`;
  }
  renderDay();
  $('#day-again').addEventListener('click', () => { dayOffset++; renderDay(); });
  $('#day-share').addEventListener('click', async () => {
    const d = new Date(); d.setDate(d.getDate() + dayOffset);
    const ds = d.toISOString().slice(0, 10);
    const t = data.tracks[hashStr(ds) % data.tracks.length];
    const text = `emo://music.holic · трек дня ${ds}: ${t.artists.join(', ')} — ${t.title}`;
    try { await navigator.clipboard.writeText(text); $('[data-day-out]').insertAdjacentHTML('afterend', '<p class="fine">скопировано в буфер — вставь в сторис</p>'); }
    catch { alert('Буфер недоступен: ' + text); }
  });

  /* ---------- генератор названий (марковская цепочка) ---------- */
  const SUFFIXES = ['', '', ' (speed up)', ' x hoodtrap', ' x mylancore', ' (demo)', ' ахахах'];
  const artistsPool = [...new Set(data.tracks.map(t => t.artists[0]))];
  function buildChain(order) {
    const chains = {};
    for (const t of data.tracks) {
      const words = t.title.split(/\s+/);
      for (let i = 0; i < words.length - order; i++) {
        const key = words.slice(i, i + order).join(' ');
        (chains[key] ||= []).push(words[i + order]);
      }
    }
    return chains;
  }
  let chain2 = buildChain(2), chain1 = buildChain(1);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function generateTitle() {
    for (let attempt = 0; attempt < 50; attempt++) {
      const startKey = pick(Object.keys(chain2));
      let words = startKey.split(' ');
      for (let i = 0; i < 6; i++) {
        const next = chain2[words.slice(-2).join(' ')] || chain1[words.slice(-1)[0]];
        if (!next) break;
        words.push(pick(next));
      }
      const title = words.slice(0, 8).join(' ');
      if (title.length > 3) return title;
    }
    return 'что-то грустное';
  }
  let lastGen = '';
  $('#gen-btn').addEventListener('click', () => {
    const title = generateTitle();
    const artist = pick(artistsPool);
    lastGen = `${artist} — ${title}${pick(SUFFIXES)}`;
    $('[data-gen-out]').innerHTML = `<span class="mono">${esc(lastGen)}</span>`;
  });
  $('#gen-share').addEventListener('click', async () => {
    if (!lastGen) { alert('Сначала сгенерируй трек'); return; }
    const text = `${lastGen} · сгенерировано на emo://music.holic, не существует ⚸`;
    try { await navigator.clipboard.writeText(text); } catch { alert(text); }
  });

  /* ---------- бинго вкуса ---------- */
  const BINGO = ['таблетки', 'подъезд', 'котики', 'вампир', '17', 'demo', 'XD', 'speed up', 'неответ', 'ночь', 'снег', 'бренд', 'jirai kei', 'SCP', 'кровь', 'одиночество', 'Discord', 'аниме', 'мем', '2010', 'feat', '0/0/0', 'mylancore', 'грусть', 'агрессия'];
  const marked = new Set();
  const bingoEl = $('#bingo');
  function renderBingo() {
    bingoEl.innerHTML = BINGO.map((w, i) =>
      `<button class="bingo-cell${marked.has(i) ? ' on' : ''}" data-i="${i}" type="button" aria-pressed="${marked.has(i)}">${esc(w)}</button>`).join('');
  }
  function checkBingo() {
    const LINES = [];
    for (let r = 0; r < 5; r++) LINES.push([0, 1, 2, 3, 4].map(c => r * 5 + c));
    for (let c = 0; c < 5; c++) LINES.push([0, 1, 2, 3, 4].map(r => r * 5 + c));
    LINES.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
    const hit = LINES.some(line => line.every(i => marked.has(i)));
    $('#bingo-banner').hidden = !hit;
    return hit;
  }
  renderBingo();
  bingoEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.bingo-cell');
    if (!btn) return;
    const i = +btn.dataset.i;
    marked.has(i) ? marked.delete(i) : marked.add(i);
    renderBingo();
    checkBingo();
  });
  $('#bingo-png').addEventListener('click', () => {
    const cv = document.createElement('canvas');
    cv.width = 900; cv.height = 900;
    const ctx = cv.getContext('2d');
    const accent = cssVar('--accent') || '#b26bff';
    const bg = cssVar('--bg') || '#0a0a0b';
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 900, 900);
    ctx.fillStyle = accent; ctx.font = 'bold 30px Unbounded, sans-serif';
    ctx.fillText('БИНГО ВКУСА · emo://music.holic', 40, 60);
    const size = 156, ox = 48, oy = 100;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const i = r * 5 + c;
      ctx.fillStyle = marked.has(i) ? accent : '#1a1a1d';
      ctx.globalAlpha = marked.has(i) ? 0.25 : 1;
      ctx.beginPath(); ctx.roundRect(ox + c * size, oy + r * size, size - 12, size - 12, 10); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = marked.has(i) ? accent : '#a6a4a0';
      ctx.font = '16px Golos Text, sans-serif';
      ctx.fillText(BINGO[i].slice(0, 14), ox + c * size + 12, oy + r * size + size / 2);
    }
    ctx.fillStyle = '#a6a4a0'; ctx.font = '14px JetBrains Mono, monospace';
    ctx.fillText(`отмечено: ${marked.size}/25${checkBingo() ? ' · БИНГО!' : ''}`, 40, 880);
    const a = document.createElement('a');
    a.download = 'bingo.png';
    a.href = cv.toDataURL('image/png');
    a.click();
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

  /* ---------- совпадение вкусов ---------- */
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
    const input = $('#match-input').value;
    const names = norm(input).split(/[,;/]+/).filter(Boolean).slice(0, 5);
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
    out.innerHTML = `<span class="pct">${pct}%</span> — ${verdict}<br><span class="a" style="font-size:12px;color:var(--muted)">${hits.map(esc).join('<br>')}<br>алиасы (cupsiziki ≠ CUPSIZE и т.п.) автоматически не сливаются</span>`;
  });

  /* ---------- share-карточка PNG ---------- */
  $('#share-btn').addEventListener('click', () => {
    const cv = document.createElement('canvas');
    cv.width = 1080; cv.height = 1350;
    const ctx = cv.getContext('2d');
    const accent = cssVar('--accent') || '#b26bff';
    const accent2 = cssVar('--accent-2') || '#f47db6';
    const bg = cssVar('--bg') || '#0a0a0b';
    const text = cssVar('--text') || '#e8e6e3';
    const muted = cssVar('--muted') || '#6e6c69';
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1350);
    ctx.fillStyle = accent; ctx.fillRect(0, 0, 1080, 8);
    ctx.fillStyle = text; ctx.font = 'bold 44px Unbounded, sans-serif';
    ctx.fillText('emo://music.holic', 60, 110);
    ctx.fillStyle = muted; ctx.font = '24px JetBrains Mono, monospace';
    ctx.fillText(`Digital Emo / Underground Romantic · снимок ${data.meta.snapshot}`, 60, 160);
    /* счётчики */
    const stats = [[data.meta.tracks, 'треков'], [data.meta.favoriteArtists, 'любимых артистов'], [data.meta.statsArtists, 'исследовано'], [data.meta.albums, 'альбомов']];
    stats.forEach(([v, label], i) => {
      const x = 60 + i * 250;
      ctx.fillStyle = accent; ctx.font = 'bold 56px JetBrains Mono, monospace';
      ctx.fillText(String(v), x, 280);
      ctx.fillStyle = muted; ctx.font = '20px Golos Text, sans-serif';
      ctx.fillText(label, x, 316);
    });
    /* топ-5 артистов */
    const top = [...data.artists].sort((a, b) => b.trackCount - a.trackCount).slice(0, 5);
    ctx.fillStyle = text; ctx.font = 'bold 28px Unbounded, sans-serif';
    ctx.fillText('ТОП АРТИСТОВ', 60, 420);
    top.forEach((a, i) => {
      const y = 470 + i * 56;
      ctx.fillStyle = accent2; ctx.font = 'bold 26px JetBrains Mono, monospace';
      ctx.fillText(String(i + 1), 60, y);
      ctx.fillStyle = text; ctx.font = '26px Golos Text, sans-serif';
      ctx.fillText(`${a.name} · ${a.trackCount} тр. · ${a.x}/${a.y}/${a.z}`, 100, y);
    });
    /* мини-радар */
    if (data.scales) {
      const vals = data.scales.lenses.A;
      const cx = 540, cy = 1050, R = 180;
      ctx.strokeStyle = muted; ctx.globalAlpha = 0.4;
      for (const ring of [5, 10]) {
        ctx.beginPath();
        for (let i = 0; i <= 10; i++) {
          const a = -Math.PI / 2 + i * Math.PI * 2 / 10;
          const x = cx + R * ring / 10 * Math.cos(a), y = cy + R * ring / 10 * Math.sin(a);
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = accent; ctx.globalAlpha = 0.3;
      ctx.beginPath();
      vals.forEach((v, i) => {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 10;
        const x = cx + R * v / 10 * Math.cos(a), y = cy + R * v / 10 * Math.sin(a);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = muted; ctx.font = '18px JetBrains Mono, monospace';
      ctx.fillText('две линзы — один вкус', 60, 1300);
    }
    const a = document.createElement('a');
    a.download = 'emo-music-holic.png';
    a.href = cv.toDataURL('image/png');
    a.click();
    const out = $('[data-share-out]');
    out.hidden = false;
    out.textContent = 'карточка собрана и скачана — 1080×1350 для сторис';
  });

  /* ---------- ситуативные плейлисты ---------- */
  $('#playlists').innerHTML = (data.curated?.playlists || []).map(p =>
    `<div class="playlist-card">
      <h3>${esc(p.name)}</h3>
      <div class="tr">${p.tracks.map(t =>
        `<a href="${searchUrls(t)['Я.Музыка']}" target="_blank" rel="noopener">
          ${esc(t.title)} <span class="a">${esc(t.artists.join(', '))}</span></a>`).join('')}</div>
    </div>`).join('');

  /* ---------- прогресс коллекции ---------- */
  const GOAL = 1000;
  $('#progress-fill').style.width = Math.min(100, data.meta.tracks / GOAL * 100).toFixed(1) + '%';
  $('#progress-label').innerHTML = `<span class="mono">${data.meta.tracks} / ${GOAL}</span> треков — игровая цель, обновляется со снапшотами`;
})();