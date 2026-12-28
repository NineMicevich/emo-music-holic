window.MH = (() => {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const GENRES = {
    'emo-rap': { label: 'emo-rap', color: '#b26bff', ex: 'CUPSIZE, Кишлак, Owar1' },
    'hyperpop': { label: 'hyperpop', color: '#e879f9', ex: 'emosl4t696, Sqwore, wifiskeleton' },
    'hoodtrap': { label: 'hoodtrap / plugg', color: '#7aa2f7', ex: 'euro91, BLAZER 993, qwzbtw0' },
    'emo-trap': { label: 'emo-trap · канон', color: '#d9a05b', ex: 'Lil Peep, Lil Tracy, Cold Hart' },
    'indie': { label: 'indie', color: '#7fbf9e', ex: 'Surf Curse, Wisp, girl in red' },
    'phonk-trap': { label: 'phonk + RU-трэп', color: '#f47db6', ex: 'DVRST, MORGENSHTERN, LOVV66' },
    'other': { label: 'прочее', color: '#8a8a90', ex: 'piri & tommy, Basement Jaxx' },
    'scene': { label: 'scene', color: '#9a8791', ex: 'микро-артисты без разметки' },
    'edits': { label: 'edits · слой', color: '#c9b8c4', ex: 'speed up, nightcore, mashup' }
  };

  function cssVar(name) {
    return getComputedStyle(document.body).getPropertyValue(name).trim();
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  async function loadData() {
    const res = await fetch('src/data/data.json');
    if (!res.ok) throw new Error('data.json не загрузился');
    return res.json();
  }

  function searchUrls(t) {
    const q = `${t.artists.join(', ')} ${t.title}`;
    return {
      'Я.Музыка': 'https://music.yandex.ru/search?text=' + encodeURIComponent(q),
      'Spotify': 'https://open.spotify.com/search/' + encodeURIComponent(q),
      'YouTube': 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q),
      'SoundCloud': 'https://soundcloud.com/search?q=' + encodeURIComponent(q)
    };
  }

  function animateCount(el, target) {
    if (reduced) { el.textContent = target; return; }
    const t0 = performance.now();
    const dur = 700;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * e);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function buildMarquee(container, tracks) {
    const titles = tracks.slice(0, 40).map((t) => t.title);
    const half = titles.map((t) => `<span>${esc(t)}</span><span class="star">⚸</span>`).join('');
    container.innerHTML = half + half;
  }

  /* стрелка ↑ в подвале: надёжный скролл наверх на обеих страницах */
  document.querySelectorAll('.to-top').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }));

  return { esc, GENRES, reduced, loadData, searchUrls, animateCount, buildMarquee, cssVar };
})();
