// Cálculos puros: compatibilidade, selos, desafios, sorteio, retrospectiva.
import { DONE, avg } from "./ui.js";

// Compatibilidade de gosto: quanto as notas de duas pessoas se parecem nos jogos que ambas avaliaram.
export function compat(a, b, entries) {
  const ra = new Map(entries.filter((e) => e.user_id === a && e.rating).map((e) => [e.appid, e.rating]));
  const pairs = entries.filter((e) => e.user_id === b && e.rating && ra.has(e.appid)).map((e) => [ra.get(e.appid), e.rating]);
  if (pairs.length < 2) return { score: null, n: pairs.length };
  const diff = avg(pairs.map(([x, y]) => Math.abs(x - y)));
  return { score: Math.round(100 * (1 - diff / 4.5)), n: pairs.length };
}
export function bestMatch(uid, others, entries) {
  return others.filter((o) => o !== uid).map((o) => ({ id: o, ...compat(uid, o, entries) }))
    .filter((x) => x.score != null).sort((a, b) => b.score - a.score || b.n - a.n)[0] || null;
}

// Selos: cada um tem uma regra simples calculada a partir dos dados da pessoa
export const BADGES = [
  { id: "review1",   name: "Primeira crítica",      desc: "Escreveu a primeira review",                 icon: "edit",    c: "#8fd0ff", test: (d) => d.reviews >= 1 },
  { id: "critico",   name: "Crítico de plantão",    desc: "10 reviews escritas",                        icon: "chat",    c: "#5ab8ff", test: (d) => d.reviews >= 10, prog: (d) => [d.reviews, 10] },
  { id: "final",     name: "Finalizador",           desc: "Terminou 10 jogos",                          icon: "flag",    c: "#4fd18b", test: (d) => d.done >= 10, prog: (d) => [d.done, 10] },
  { id: "plat",      name: "Caçador de 100%",       desc: "Fez 100% em 3 jogos",                        icon: "trophy",  c: "#ffc53d", test: (d) => d.plat >= 3, prog: (d) => [d.plat, 3] },
  { id: "maratona",  name: "Maratonista",           desc: "Mais de 100 h num único jogo",               icon: "clock",   c: "#ff8a5c", test: (d) => d.maxMin >= 6000 },
  { id: "colecao",   name: "Colecionador",          desc: "100 jogos na biblioteca Steam",              icon: "gamepad", c: "#c59bff", test: (d) => d.owned >= 100, prog: (d) => [d.owned, 100] },
  { id: "generos",   name: "Explorador de gêneros", desc: "Terminou jogos de 5 gêneros diferentes",     icon: "sparkle", c: "#7ee0c3", test: (d) => d.genres >= 5, prog: (d) => [d.genres, 5] },
  { id: "desencalha",name: "Desencalhador",         desc: "Tirou 5 jogos do backlog e terminou",        icon: "check",   c: "#4fd18b", test: (d) => d.fromBacklog >= 5, prog: (d) => [d.fromBacklog, 5] },
  { id: "popular",   name: "Popular",               desc: "Recebeu 10 curtidas",                        icon: "heart",   c: "#ff5d4b", test: (d) => d.likes >= 10, prog: (d) => [d.likes, 10] },
  { id: "diario",    name: "Diário em dia",         desc: "Anotou 10 sessões de jogo",                  icon: "list",    c: "#a9b1bb", test: (d) => d.sessions >= 10, prog: (d) => [d.sessions, 10] },
  { id: "dupla",     name: "Dupla dinâmica",        desc: "Terminou um jogo que outra pessoa da família também terminou", icon: "users", c: "#ff8a5c", test: (d) => d.sharedDone >= 1 },
  { id: "largou",    name: "Sem culpa",             desc: "Abandonou 3 jogos (a vida é curta)",         icon: "x",       c: "#ff6b5e", test: (d) => d.dropped >= 3 },
];
export function badgeData(uid, { entries, library, sessions, activity, games }) {
  const mine = entries.filter((e) => e.user_id === uid);
  const doneIds = new Set(mine.filter((e) => DONE.includes(e.status)).map((e) => e.appid));
  const othersDone = new Set(entries.filter((e) => e.user_id !== uid && DONE.includes(e.status)).map((e) => e.appid));
  const genres = new Set();
  for (const a of doneIds) for (const g of games.get(a)?.genres || []) genres.add(g);
  const lib = library.filter((l) => l.user_id === uid);
  return {
    reviews: mine.filter((e) => e.review).length,
    done: doneIds.size,
    plat: mine.filter((e) => e.status === "platinado").length,
    dropped: mine.filter((e) => e.status === "abandonado").length,
    maxMin: Math.max(0, ...lib.map((l) => l.minutes || 0)),
    owned: lib.length,
    genres: genres.size,
    fromBacklog: activity.filter((a) => a.user_id === uid && a.kind === "status" && DONE.includes(a.to_status) && ["quero", "pausado"].includes(a.from_status)).length,
    likes: mine.reduce((n, e) => n + e.likes.length, 0),
    sessions: sessions.filter((s) => s.user_id === uid).length,
    sharedDone: [...doneIds].filter((a) => othersDone.has(a)).length,
  };
}
export const earned = (d) => BADGES.filter((b) => b.test(d));

// Desafios em grupo
export const CHALLENGE_KINDS = {
  terminar: { label: "Terminar jogos",           unit: "jogos" },
  backlog:  { label: "Terminar jogos do backlog", unit: "jogos" },
  horas:    { label: "Horas jogadas",            unit: "horas" },
  reviews:  { label: "Escrever reviews",         unit: "reviews" },
};
export function challengeProgress(ch, { activity, sessions, entries }) {
  const start = new Date(ch.starts_at + "T00:00:00").getTime(), end = new Date(ch.ends_at + "T23:59:59").getTime();
  const inside = (iso) => { const t = new Date(iso).getTime(); return t >= start && t <= end; };
  const by = new Map(); const add = (u, n) => by.set(u, (by.get(u) || 0) + n);
  if (ch.kind === "terminar" || ch.kind === "backlog") {
    const seen = new Set();
    for (const a of activity) {
      if (a.kind !== "status" || !DONE.includes(a.to_status) || !inside(a.created_at)) continue;
      if (ch.kind === "backlog" && !["quero", "pausado"].includes(a.from_status)) continue;
      const k = a.user_id + ":" + a.appid; if (seen.has(k)) continue; seen.add(k); add(a.user_id, 1);
    }
  } else if (ch.kind === "horas") {
    for (const a of activity) if (a.kind === "played" && inside(a.created_at)) add(a.user_id, a.minutes / 60);
    for (const s of sessions) if (inside(s.played_on + "T12:00:00")) add(s.user_id, s.minutes / 60);
  } else if (ch.kind === "reviews") {
    for (const e of entries) if (e.review && inside(e.created_at)) add(e.user_id, 1);
  }
  const total = [...by.values()].reduce((a, b) => a + b, 0);
  const daysLeft = Math.ceil((end - Date.now()) / 864e5);
  return { total, pct: Math.min(100, (total / ch.goal) * 100), by: [...by.entries()].sort((a, b) => b[1] - a[1]), daysLeft, active: Date.now() >= start && Date.now() <= end };
}

// Sorteio: quais jogos servem para quem vai jogar
export function drawPool({ people, mode, mp, unfinished, unplayed, genre }, { library, games, entries }) {
  const owners = new Map();
  for (const l of library) {
    if (!owners.has(l.appid)) owners.set(l.appid, new Map());
    owners.get(l.appid).set(l.user_id, l.minutes || 0);
  }
  const sel = new Set(people);
  const out = [];
  for (const [appid, o] of owners) {
    const g = games.get(appid) || {};
    const have = people.filter((p) => o.has(p));
    if (mode === "todos" ? !(have.length === people.length || g.is_free) : have.length === 0) continue;
    if (mp && !(g.multiplayer || g.coop)) continue;
    if (genre && !(g.genres || []).includes(genre)) continue;
    if (unfinished && entries.some((e) => e.appid === appid && sel.has(e.user_id) && DONE.includes(e.status))) continue;
    const mins = people.reduce((n, p) => n + (o.get(p) || 0), 0);
    if (unplayed && mins > 0) continue;
    out.push({ appid, name: g.name, have, owners: [...o.keys()], minutes: mins, coop: g.coop, multiplayer: g.multiplayer, genres: g.genres || [], is_free: g.is_free });
  }
  return out;
}

// Retrospectiva do ano
export function retro(uids, year, { entries, activity, sessions, library, games }) {
  const U = new Set(uids);
  const inY = (iso) => iso && new Date(iso).getFullYear() === year;
  const mine = (x) => U.has(x.user_id);
  const seen = new Set();
  const finished = activity.filter((a) => mine(a) && a.kind === "status" && DONE.includes(a.to_status) && inY(a.created_at))
    .filter((a) => { const k = a.user_id + ":" + a.appid; if (seen.has(k)) return false; seen.add(k); return true; });
  const started = activity.filter((a) => mine(a) && a.kind === "status" && a.to_status === "jogando" && inY(a.created_at));
  const reviews = entries.filter((e) => mine(e) && e.review && inY(e.created_at));
  const rated = entries.filter((e) => mine(e) && e.rating && inY(e.updated_at));
  const played = activity.filter((a) => mine(a) && a.kind === "played" && inY(a.created_at));
  const sess = sessions.filter((s) => mine(s) && inY(s.played_on + "T12:00:00"));
  const minutes = played.reduce((n, a) => n + a.minutes, 0) + sess.reduce((n, s) => n + s.minutes, 0);
  const months = Array.from({ length: 12 }, () => 0);
  for (const a of activity) if (mine(a) && a.kind === "status" && inY(a.created_at)) months[new Date(a.created_at).getMonth()]++;
  for (const s of sess) months[new Date(s.played_on + "T12:00:00").getMonth()]++;
  const perGame = new Map();
  for (const a of played) perGame.set(a.appid, (perGame.get(a.appid) || 0) + a.minutes);
  for (const s of sess) perGame.set(s.appid, (perGame.get(s.appid) || 0) + s.minutes);
  let topPlayed = [...perGame.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([appid, m]) => ({ appid, minutes: m }));
  const fromLifetime = !topPlayed.length;
  if (fromLifetime) topPlayed = library.filter(mine).sort((a, b) => b.minutes - a.minutes).slice(0, 5).map((l) => ({ appid: l.appid, minutes: l.minutes }));
  const rating = (u, a) => entries.find((e) => e.user_id === u && e.appid === a)?.rating || 0;
  const goty = finished.map((f) => ({ ...f, rating: rating(f.user_id, f.appid) })).sort((a, b) => b.rating - a.rating)[0] || null;
  const gc = new Map();
  for (const f of finished) for (const g of games.get(f.appid)?.genres || []) gc.set(g, (gc.get(g) || 0) + 2);
  for (const [a, m] of perGame) for (const g of games.get(a)?.genres || []) gc.set(g, (gc.get(g) || 0) + m / 600);
  const genres = [...gc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);
  const topReview = reviews.slice().sort((a, b) => b.likes.length - a.likes.length)[0] || null;
  const bestMonth = months.indexOf(Math.max(...months));
  return { finished, started, reviews, rated, minutes, months, bestMonth, topPlayed, fromLifetime, goty, genres, topReview,
    avgRating: avg(rated.map((e) => e.rating)), sessions: sess.length };
}
