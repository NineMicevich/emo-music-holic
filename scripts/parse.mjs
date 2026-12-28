import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const readJson = (p, fallback) => {
  const f = path.join(root, p);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : fallback;
};

const raw = read('data/collection.txt');
const lines = raw.split(/\r?\n/);
const seps = [];
lines.forEach((l, i) => { if (l.trim() === '-----------') seps.push(i); });
if (seps.length !== 2) throw new Error(`Ожидалось 2 разделителя, найдено ${seps.length}`);

const clean = (arr) => arr.map(s => s.trim()).filter(s => s && s !== '---' && !/^(Любимые треки|Любимые исполнители|Знакомое вам)/.test(s));
const trackLines = clean(lines.slice(0, seps[0]));
const favLines = clean(lines.slice(seps[0] + 1, seps[1]));
const statLines = clean(lines.slice(seps[1] + 1));

const aliases = readJson('data/enrich/aliases.json', { groups: [] });
const genres = readJson('data/enrich/genres.json', {});
const links = readJson('data/enrich/links.json', {});
const eras = readJson('data/enrich/eras.json', null);
const curated = readJson('data/enrich/curated.json', {});
const scales = readJson('data/enrich/scales.json', null);
const manualTags = readJson('data/enrich/tags.json', { tags: {} });
const lastfm = readJson('data/enrich/lastfm.json', null);

const EDIT_RE = /(speed[\s-]?up|sped[\s-]?up|slowed|nightcore|mashup|chopped|screwed|\bdemo\b|демка|hoodtrap|mylancore)/i;
const STRIP_RE = /(\(?\s*(speed[\s-]?up|sped[\s-]?up|slowed(\s+down)?|nightcore(\s+version)?|mashup|chopped\s*(&|and)\s*screwed|demo|демка|remix|original)\s*\)?|x\s+(hoodtrap|mylancore)|\bhoodtrap\b|\bmylancore\b)/gi;
const normBase = (t) => t.toLowerCase().replace(STRIP_RE, ' ').replace(/[()[\]{}«»"']/g, ' ').replace(/\s+/g, ' ').trim();

const report = { unparsedTracks: [], unparsedStats: [], duplicates: [], variantPairs: [], aliasNotes: [], favWithoutStats: [], trackArtistsWithoutStats: [], curatedMissing: [] };

/* Темы по ключевым словам: детерминированный словарь, не «умная разметка».
   Ручные теги из tags.json дописываются поверх. */
const TAG_DICT = [
  ['одиночество', /одиноч|одиноко|lonely|alone|тоск|не слышу|никто/i],
  ['любовь и переписки', /люб|love|переписк|не ответ|ответишь|пиши мне|сообщени|wrong time|влюб/i],
  ['вещества', /таблетк|таблет|опиат|морфин|наркот|мокси|выпил|ке타민|веществ|drank/i],
  ['вампиры и хоррор', /вампир|vampir|хоррор|horror|кровь|blood|мертв|dead|демон|scp|убью|убий/i],
  ['котики', /кот|китти|kitten|meow|cat\b|dog/i],
  ['подъезд', /подъезд|подвал|лестниц|стенки/i],
  ['ночь и зима', /ноч|ночь|фоняр|фонари|неон|снег|зима|метел|зимний|вокал|октябрь|october|night/i],
  ['ирония', /ахаха|ахах|\bxd\b|лол|<\/3|умру ахахах/i],
  ['бренды и люкс', /yohji|hysteric|кейвин|кляйн|oreal|вивитон|dior|gucci|balenci|гламур|люкс/i],
  ['интернет-эстетика', /дискорд|discord|npc|файл|драйвер|error|ошибк|404|scp|плагин|демо\b|демк|демка/i],
  ['город', /москв|питер|североморск|лондон|london|париж|paris|голливуд|hollywood|ангелес|цусим|tsushima|югослав|нуар|город|улиц/i]
];
const JP_RE = /[ぁ-んァ-ン一-龯]/;
const langOf = (title) => {
  if (JP_RE.test(title)) return 'jp';
  const cyr = (title.match(/[а-яё]/gi) || []).length;
  const lat = (title.match(/[a-z]/gi) || []).length;
  return cyr >= lat ? 'ru' : 'en';
};

const tracks = [];
const seenTrack = new Map();
trackLines.forEach((line, i) => {
  const idx = line.indexOf(' - ');
  if (idx < 0) { report.unparsedTracks.push({ line: i + 1, text: line }); return; }
  const artists = line.slice(0, idx).split(', ').map(s => s.trim()).filter(Boolean);
  const title = line.slice(idx + 3).trim();
  const pos = tracks.length + 1;
  const key = line;
  const readded = seenTrack.has(key);
  if (readded) report.duplicates.push({ title, artists, firstPos: seenTrack.get(key), againPos: pos });
  else seenTrack.set(key, pos);
  const isEdit = EDIT_RE.test(title);
  const genre = genres[artists[0]] || genres._default || 'scene';
  const hay = `${title} ${artists.join(' ')}`;
  const tags = TAG_DICT.filter(([, re]) => re.test(hay)).map(([name]) => name);
  const manual = manualTags.tags && manualTags.tags[key];
  if (Array.isArray(manual)) for (const m of manual) if (!tags.includes(m)) tags.push(m);
  tracks.push({
    pos, artists, title, genre, isEdit, readded, tags, lang: langOf(title),
    base: normBase(title),
    variantOf: null,
    links: links[`${artists[0]} - ${title}`] || null
  });
});

const trackByKey = new Map();
for (const t of tracks) trackByKey.set(`${t.artists.join(', ')} - ${t.title}`, t);

const baseGroups = new Map();
for (const t of tracks) {
  if (!t.base) continue;
  if (!baseGroups.has(t.base)) baseGroups.set(t.base, []);
  baseGroups.get(t.base).push(t);
}
for (const group of baseGroups.values()) {
  const originals = group.filter(t => !t.isEdit);
  const edits = group.filter(t => t.isEdit);
  if (originals.length && edits.length) {
    for (const e of edits) {
      e.variantOf = originals[0].pos;
      report.variantPairs.push({ original: `${originals[0].artists.join(', ')} - ${originals[0].title}`, version: `${e.artists.join(', ')} - ${e.title}`, pos: [originals[0].pos, e.pos] });
    }
  }
}
const hasVariant = new Set(tracks.filter(t => t.variantOf !== null).map(t => t.variantOf));
for (const t of tracks) t.hasVariant = hasVariant.has(t.pos);

const favorites = new Set(favLines);

const stats = [];
const statByName = new Map();
for (const line of statLines) {
  const m = line.match(/^(.*) - (\d+)\/(\d+)\/(\d+)$/);
  if (!m) { report.unparsedStats.push(line); continue; }
  const name = m[1].trim();
  const entry = { name, x: +m[2], y: +m[3], z: +m[4] };
  const n = (statByName.get(name) || 0) + 1;
  statByName.set(name, n);
  entry.recordIndex = n;
  stats.push(entry);
}

const trackCount = new Map();
const edges = new Map();
for (const t of tracks) {
  for (const a of t.artists) trackCount.set(a, (trackCount.get(a) || 0) + 1);
  for (let i = 0; i < t.artists.length; i++)
    for (let j = i + 1; j < t.artists.length; j++) {
      const [a, b] = [t.artists[i], t.artists[j]].sort();
      const k = `${a}|||${b}`;
      edges.set(k, (edges.get(k) || 0) + 1);
    }
}

const tierOverride = curated?.tiers || {};
const tierOf = (s) => {
  if (tierOverride.promote?.includes(s.name)) return 'core';
  if (tierOverride.demote?.includes(s.name)) return 'wave';
  if (s.x === 0 && s.y === 0 && s.z === 0) return 'scout';
  if (s.x === 0) return 'collection';
  if (s.x >= 30 && s.y >= 10) return 'core';
  if (s.x >= 20) return 'wave';
  return 'scene';
};

const artists = stats.map(s => ({
  ...s,
  favorite: favorites.has(s.name),
  tier: tierOf(s),
  trackCount: trackCount.get(s.name) || 0,
  genre: genres[s.name] || 'scene'
}));
for (const name of favorites) {
  if (!statByName.has(name)) {
    report.favWithoutStats.push(name);
    artists.push({ name, x: 0, y: 0, z: 0, recordIndex: 1, favorite: true, tier: 'scout', trackCount: trackCount.get(name) || 0, genre: genres[name] || 'scene', inStats: false });
  }
}
for (const [name, count] of trackCount) {
  if (!statByName.has(name) && !favorites.has(name)) {
    report.trackArtistsWithoutStats.push({ name, trackCount: count });
    artists.push({ name, x: 0, y: 0, z: 0, recordIndex: 1, favorite: false, tier: 'scout', trackCount: count, genre: genres[name] || 'scene', inStats: false });
  }
}

for (const g of aliases.groups || []) {
  report.aliasNotes.push({ names: g.names, status: g.status, note: g.note || '', merged: false });
}

const albums = stats.reduce((a, s) => a + s.z, 0);
const artistsWithAlbums = stats.filter(s => s.z > 0).length;
const snapshot = new Date().toISOString().slice(0, 10);

/* Курируемые подборки: ключи → позиции. Нерезолвленные — в отчёт, сайт покажет search-ссылки. */
const resolveKey = (key) => {
  const t = trackByKey.get(key);
  if (!t) { report.curatedMissing.push(key); return null; }
  return { pos: t.pos, artists: t.artists, title: t.title, genre: t.genre, isEdit: t.isEdit };
};
const resolveList = (keys) => keys.map(resolveKey).filter(Boolean);
const curatedData = {
  starterPack: resolveList(curated.starterPack || []),
  starterPackBridge: curated.starterPackBridge ? resolveKey(curated.starterPackBridge) : null,
  playlists: (curated.playlists || []).map(p => ({ name: p.name, tracks: resolveList(p.tracks) })),
  timeline: (curated.timeline || []).map(l => ({
    layer: l.layer, name: l.name, note: l.note, tracks: resolveList(l.tracks)
  })),
  rotation: { note: curated.rotation?.note || '', tracks: resolveList(curated.rotation?.tracks || []) },
  aesthetics: (curated.aesthetics || []).map(a => ({ name: a.name, note: a.note, tracks: resolveList(a.tracks) })),
  blindCandidates: curated.blindCandidates || []
};

const layerOf = (pos) => {
  if (!eras) return null;
  for (const e of eras.layers) if (pos >= e.from && pos <= e.to) return e.id;
  return null;
};
if (eras) for (const t of tracks) t.layer = layerOf(t.pos);

const data = {
  meta: {
    name: 'emo://music.holic',
    snapshot,
    tracks: tracks.length,
    favoriteArtists: favLines.length,
    statsArtists: stats.length,
    albums,
    artistsWithAlbums,
    editTracks: tracks.filter(t => t.isEdit).length,
    hoursEstimate: Math.round(tracks.length * 130 / 3600),
    genreMethod: 'expert-by-artist',
    aliasesMerged: false
  },
  tracks,
  artists,
  edges: [...edges.entries()].map(([k, weight]) => { const [a, b] = k.split('|||'); return { a, b, weight }; }).sort((a, b) => b.weight - a.weight),
  genres: Object.fromEntries(Object.entries(genres).filter(([k]) => !k.startsWith('_'))),
  scales: scales ? { labels: scales.labels, lenses: scales.lenses, method: scales._note || 'субъективная оценка' } : null,
  curated: curatedData,
  lastfm,
  variants: report.variantPairs,
  puzzles: {
    favWithoutStats: report.favWithoutStats,
    duplicates: report.duplicates.map(d => ({ artists: d.artists.join(', '), title: d.title, positions: [d.firstPos, d.againPos] }))
  }
};

fs.mkdirSync(path.join(root, 'src/data'), { recursive: true });
fs.writeFileSync(path.join(root, 'src/data/data.json'), JSON.stringify(data));

const csvEscape = (s) => `"${String(s).replace(/"/g, '""')}"`;
const csv = ['pos,artists,title,genre,isEdit,readded,variantOf'];
for (const t of tracks) csv.push([t.pos, csvEscape(t.artists.join(', ')), csvEscape(t.title), t.genre, t.isEdit, t.readded, t.variantOf ?? ''].join(','));
fs.writeFileSync(path.join(root, 'src/data/collection.csv'), '\uFEFF' + csv.join('\r\n'));

fs.mkdirSync(path.join(root, 'data/snapshots'), { recursive: true });
const snapPath = path.join(root, `data/snapshots/collection-${snapshot}.txt`);
if (!fs.existsSync(snapPath)) fs.writeFileSync(snapPath, raw);

const top100 = [...trackCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 100);
const coverage = top100.reduce((a, [, c]) => a + c, 0);
const md = [];
md.push(`# Отчёт парсера — ${snapshot}`, '');
md.push(`- Треков: ${tracks.length}`);
md.push(`- Любимых исполнителей: ${favLines.length}`);
md.push(`- Записей статистики: ${stats.length}`);
md.push(`- Альбомов: ${albums}; артистов с альбомами: ${artistsWithAlbums}`);
md.push(`- Треков с edit-маркером: ${data.meta.editTracks}`);
md.push(`- Оценка длительности: ~${data.meta.hoursEstimate} ч (736 × ~2:10, оценка)`);
md.push(`- Покрытие жанрами top-100 артистов: ${coverage}/${tracks.length} треков (${Math.round(coverage / tracks.length * 100)}%)`, '');
md.push(`## Нераспознанные строки треков: ${report.unparsedTracks.length}`);
for (const u of report.unparsedTracks) md.push(`- строка ${u.line}: ${u.text}`);
md.push(`## Нераспознанные строки статистики: ${report.unparsedStats.length}`);
for (const u of report.unparsedStats) md.push(`- ${u}`);
md.push(`## Дубли треков (обе позиции сохранены, readded): ${report.duplicates.length}`);
for (const d of report.duplicates) md.push(`- ${d.artists.join(', ')} - ${d.title}: поз. ${d.firstPos} и ${d.againPos}`);
md.push(`## Пары оригинал ↔ версия: ${report.variantPairs.length}`);
for (const p of report.variantPairs) md.push(`- ${p.original} ↔ ${p.version} (поз. ${p.pos.join(' / ')})`);
md.push(`## Алиасы (НЕ сливаются автоматически)`);
for (const a of report.aliasNotes) md.push(`- ${a.names.join(' / ')} — ${a.status}${a.note ? ': ' + a.note : ''}`);
md.push(`## В любимых, но без статистики: ${report.favWithoutStats.length}`);
for (const n of report.favWithoutStats) md.push(`- ${n}`);
md.push(`## Артисты треков без записи статистики: ${report.trackArtistsWithoutStats.length}`);
for (const a of report.trackArtistsWithoutStats) md.push(`- ${a.name} (${a.trackCount} треков)`);
md.push(`## Курируемые ключи не нашлись в коллекции: ${report.curatedMissing.length}`);
for (const k of report.curatedMissing) md.push(`- ${k}`);
md.push(`## Топ-100 артистов по трекам (для genres.json)`);
for (const [name, count] of top100) md.push(`- ${name}: ${count}${genres[name] ? ' → ' + genres[name] : ' → [не размечен]'}`);
fs.writeFileSync(path.join(root, 'data/parse-report.md'), md.join('\n'));

const tagged = tracks.filter(t => t.tags.length).length;
console.log(`tracks=${tracks.length} favs=${favLines.length} stats=${stats.length} albums=${albums} artistsWithAlbums=${artistsWithAlbums} edits=${data.meta.editTracks} variants=${report.variantPairs.length} tagged=${tagged} curatedMissing=${report.curatedMissing.length} unparsed=${report.unparsedTracks.length + report.unparsedStats.length}`);
