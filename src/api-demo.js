// Modo demonstração: mesma interface do Supabase, com dados de exemplo guardados no navegador.
const K = "checkpoint-demo-v3";

// [appid, nome, gêneros, multijogador, co-op, metacritic, lançamento]
const GAMES = [
  [1145360, "Hades", ["Ação", "Roguelike", "Indie"], false, false, 93, "17 set. 2020"],
  [367520, "Hollow Knight", ["Ação", "Aventura", "Indie"], false, false, 87, "24 fev. 2017"],
  [413150, "Stardew Valley", ["Simulação", "RPG", "Indie"], true, true, 89, "26 fev. 2016"],
  [504230, "Celeste", ["Plataforma", "Indie"], false, false, 88, "25 jan. 2018"],
  [1245620, "ELDEN RING", ["Ação", "RPG"], true, true, 94, "24 fev. 2022"],
  [1086940, "Baldur's Gate 3", ["RPG", "Estratégia"], true, true, 96, "3 ago. 2023"],
  [620, "Portal 2", ["Puzzle", "Ação"], true, true, 95, "18 abr. 2011"],
  [105600, "Terraria", ["Ação", "Aventura", "Indie"], true, true, 83, "16 mai. 2011"],
  [2379780, "Balatro", ["Estratégia", "Cartas", "Indie"], false, false, 90, "20 fev. 2024"],
  [1091500, "Cyberpunk 2077", ["RPG", "Ação"], false, false, 86, "9 dez. 2020"],
  [1174180, "Red Dead Redemption 2", ["Ação", "Aventura"], true, false, 93, "5 dez. 2019"],
  [632470, "Disco Elysium", ["RPG"], false, false, 91, "15 out. 2019"],
  [1426210, "It Takes Two", ["Aventura", "Plataforma"], true, true, 88, "26 mar. 2021"],
  [753640, "Outer Wilds", ["Aventura", "Exploração", "Indie"], false, false, 85, "18 jun. 2020"],
  [1794680, "Vampire Survivors", ["Ação", "Roguelike", "Indie"], true, true, 86, "20 out. 2022"],
  [646570, "Slay the Spire", ["Estratégia", "Cartas", "Roguelike"], false, false, 89, "23 jan. 2019"],
  [548430, "Deep Rock Galactic", ["Ação", "Tiro"], true, true, 85, "13 mai. 2020"],
  [1145350, "Hades II", ["Ação", "Roguelike", "Indie"], false, false, 95, "25 set. 2025"],
  [892970, "Valheim", ["Sobrevivência", "Aventura", "Indie"], true, true, null, "2 fev. 2021"],
  [1868140, "DAVE THE DIVER", ["Aventura", "Simulação", "Indie"], false, false, 90, "28 jun. 2023"],
  [588650, "Dead Cells", ["Ação", "Roguelike", "Indie"], false, false, 89, "7 ago. 2018"],
  [1150690, "OMORI", ["RPG", "Indie"], false, false, null, "25 dez. 2020"],
  [2050650, "Resident Evil 4", ["Ação", "Terror"], false, false, 93, "24 mar. 2023"],
  // só em listas de desejos
  [2358720, "Black Myth: Wukong", ["Ação", "RPG"], false, false, 81, "20 ago. 2024"],
  [1903340, "Clair Obscur: Expedition 33", ["RPG"], false, false, 92, "24 abr. 2025"],
  [2246340, "Monster Hunter Wilds", ["Ação", "RPG"], true, true, 89, "28 fev. 2025"],
];
const WISH_ONLY = new Set([2358720, 1903340, 2246340]);
const PRICES = { 2358720: [22999, 30], 1903340: [19999, 15], 2246340: [34900, 0], 1086940: [19999, 20] };

function seed() {
  const H = (n) => new Date(Date.now() - n * 3600e3).toISOString();
  const D = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  let s = 11; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  const games = {};
  for (const [appid, name, genres, mp, coop, meta, rel] of GAMES) {
    const [price, disc] = PRICES[appid] || [null, 0];
    games[appid] = { appid, name, genres, multiplayer: mp, coop, metacritic: meta, release_date: rel, is_free: false,
      price_initial: price, price_final: price ? Math.round(price * (1 - disc / 100)) : null, discount_percent: disc, details_at: H(48), description: null };
  }
  const profiles = [
    { id: "me", display_name: "Você", steam_id: "76561190000000000", steam_name: "voce", library_synced_at: H(5), bio: null },
    { id: "lia", display_name: "Lia", steam_id: "76561190000000001", steam_name: "liazinha", library_synced_at: H(5), bio: "Metroidvania, cozy games e tudo que tenha trilha boa." },
    { id: "rafa", display_name: "Rafa", steam_id: "76561190000000002", steam_name: "rafagamer", library_synced_at: H(5), bio: "Se tem co-op, eu tô dentro." },
    { id: "duda", display_name: "Duda", steam_id: "76561190000000003", steam_name: "duda_br", library_synced_at: H(5), bio: "Roguelike até as 4 da manhã." },
    { id: "theo", display_name: "Théo", steam_id: "76561190000000004", steam_name: "theozera", library_synced_at: H(5), bio: "Mundo aberto e 100% de conquistas." },
  ];
  const users = profiles.map((p) => p.id);
  const owned = GAMES.map((g) => g[0]).filter((a) => !WISH_ONLY.has(a));
  const library = [];
  for (const u of users) for (const a of owned) if (rnd() > 0.36) {
    const m = rnd() > 0.2 ? Math.floor(rnd() * rnd() * 14000) : 0;
    library.push({ user_id: u, appid: a, minutes: m, minutes_2w: m && rnd() > 0.75 ? Math.floor(rnd() * 900) : 0, last_played: H(Math.floor(rnd() * 900)) });
  }
  const own = (u, a) => library.find((l) => l.user_id === u && l.appid === a);
  const ensure = (u, a, min = 600) => { if (!own(u, a)) library.push({ user_id: u, appid: a, minutes: min, minutes_2w: 0, last_played: H(50) }); };

  const entries = [], activity = [];
  let eid = 0;
  const E = (u, a, status, rating, review, hrs, x = {}) => {
    ensure(u, a);
    const e = { id: "e" + ++eid, user_id: u, appid: a, status, rating, review, spoiler: false, favorite: false, created_at: H(hrs), updated_at: H(hrs), ...x };
    entries.push(e);
    if (status) {
      if (x.from) activity.push({ id: "a" + activity.length, user_id: u, appid: a, kind: "status", from_status: null, to_status: x.from, created_at: H(hrs + 400 + rnd() * 900) });
      activity.push({ id: "a" + activity.length, user_id: u, appid: a, kind: "status", from_status: x.from || null, to_status: status, created_at: H(hrs) });
    }
    delete e.from;
    return e;
  };
  E("lia", 1145360, "zerado", 5, "Cada morte dá vontade de tentar de novo. A trilha sonora é absurda e a Megera merecia um jogo só dela.", 1.5, { favorite: true, from: "jogando" });
  E("theo", 1245620, "jogando", null, "Malenia me derrubou 37 vezes. Amanhã eu volto.", 3);
  E("duda", 413150, "platinado", 4.5, "Casei com o Shane, plantei 400 morangos, chorei no centro comunitário. Terapia em forma de fazenda.", 7, { favorite: true, from: "quero" });
  E("rafa", 367520, "abandonado", 3, "Lindo, mas me perdi no mapa umas 40 vezes. Volto um dia… talvez.", 20, { from: "jogando" });
  E("lia", 753640, "zerado", 5, "O final amarra tudo que acontece nos loops do sistema solar. Joguem sem ler nada antes.", 26, { spoiler: true, favorite: true, from: "quero" });
  E("duda", 2379780, "jogando", 4, "Só mais uma rodada. Já são 3 da manhã.", 31);
  E("rafa", 1086940, "quero", null, null, 44);
  E("lia", 1426210, "zerado", 4.5, "Joguei com a Duda e quase terminamos a amizade na fase do relógio.", 60, { from: "quero" });
  E("duda", 1426210, "zerado", 4, "A culpa da fase do relógio foi da Lia.", 61, { from: "quero" });
  E("rafa", 548430, "jogando", 4, "Rock and stone! Melhor co-op da biblioteca da família.", 80, { favorite: true });
  E("theo", 1174180, "platinado", 5, "Cem por cento depois de 160 horas. O epílogo é longo, mas eu não queria que acabasse.", 96, { favorite: true, from: "jogando" });
  E("theo", 1091500, "zerado", 4, "Depois das atualizações virou outro jogo. Night City à noite com chuva é lindo demais.", 120, { from: "pausado" });
  E("me", 504230, "zerado", 4.5, "Chorei no capítulo da montanha. Jogo curto e perfeito.", 140, { favorite: true, from: "quero" });
  E("duda", 646570, "platinado", 5, "Ascensão 20 com o Silent. Não me pergunte quantas horas.", 170, { favorite: true, from: "jogando" });
  E("rafa", 892970, "pausado", 3.5, "Paramos depois do segundo chefe. Alguém topa voltar?", 200);
  E("lia", 1150690, "quero", null, null, 230);
  E("theo", 632470, "jogando", null, null, 260);
  E("me", 1145360, "jogando", 4.5, null, 280);
  E("duda", 1794680, "zerado", 3.5, "Viciante por uma semana, depois cansou.", 300, { from: "jogando" });
  E("me", 620, "zerado", 5, "Joguei o co-op com o Rafa. Ainda rio da gente se jogando no ácido.", 420, { favorite: true });
  // histórico ao longo do ano (sem review)
  const done = new Set(entries.map((e) => e.user_id + ":" + e.appid));
  for (const u of users) for (const a of owned) {
    if (done.has(u + ":" + a) || rnd() > 0.32) continue;
    const st = pick(["zerado", "zerado", "zerado", "platinado", "abandonado", "quero", "quero", "pausado"]);
    const r = st === "quero" ? null : pick([2.5, 3, 3.5, 4, 4, 4.5, 5]);
    E(u, a, st, r, null, 500 + Math.floor(rnd() * 7400), DONE_S.has(st) && rnd() > 0.4 ? { from: "quero" } : {});
  }
  // horas detectadas na Steam (atividade automática)
  for (let i = 0; i < 16; i++) {
    const u = pick(users), l = library.filter((x) => x.user_id === u && x.minutes > 300);
    if (!l.length) continue;
    const at = H(2 + i * 9 + rnd() * 6);
    for (const g of [pick(l), pick(l)]) activity.push({ id: "p" + i + g.appid, user_id: u, appid: g.appid, kind: "played", minutes: 30 + Math.floor(rnd() * 420), created_at: at });
  }
  for (let m = 1; m < 11; m++) for (const u of users) if (rnd() > 0.4) {
    const l = library.filter((x) => x.user_id === u && x.minutes > 300); if (!l.length) continue;
    activity.push({ id: `pm${m}${u}`, user_id: u, appid: pick(l).appid, kind: "played", minutes: 120 + Math.floor(rnd() * 1500), created_at: H(24 * 30 * m + rnd() * 200) });
  }
  const sessions = [];
  const notes = ["Finalmente passei daquele chefe.", "Sessão curta antes de dormir.", "Jogamos em três, foi caótico.", null, null, "Descobri um atalho escondido no mapa.", null, "Só farmando material."];
  for (let i = 0; i < 26; i++) {
    const u = pick(users), l = library.filter((x) => x.user_id === u); if (!l.length) continue;
    sessions.push({ id: "s" + i, user_id: u, appid: pick(l).appid, played_on: D(Math.floor(i * 1.3 + rnd() * 2)), minutes: 30 + Math.floor(rnd() * 8) * 30, note: pick(notes), created_at: H(i * 30 + 1) });
  }
  const ent = (u, a) => entries.find((e) => e.user_id === u && e.appid === a)?.id;
  const likes = [["rafa", "e1"], ["duda", "e1"], ["theo", "e1"], ["lia", "e3"], ["theo", "e3"], ["lia", "e11"], ["rafa", "e14"], ["duda", "e8"], ["lia", ent("me", 504230)], ["rafa", ent("me", 504230)], ["rafa", ent("me", 620)]]
    .map(([user_id, entry_id]) => ({ user_id, entry_id }));
  const reactions = [["duda", "e1", "concordo"], ["theo", "e1", "concordo"], ["rafa", "e4", "haha"], ["lia", "e9", "discordo"], ["theo", "e9", "haha"], ["rafa", "e3", "uau"], ["duda", "e11", "uau"], ["lia", ent("me", 504230), "concordo"]]
    .map(([user_id, entry_id, kind]) => ({ user_id, entry_id, kind }));
  const comments = [
    { id: "c1", entry_id: "e1", user_id: "duda", body: "A Megera é a melhor, concordo demais", created_at: H(1) },
    { id: "c2", entry_id: "e8", user_id: "duda", body: "a culpa foi SUA", created_at: H(58) },
    { id: "c3", entry_id: "e15", user_id: "theo", body: "eu topo! sexta à noite?", created_at: H(190) },
    { id: "c4", entry_id: ent("me", 504230), user_id: "lia", body: "O lado B é ainda melhor, vai fundo", created_at: H(130) },
  ];
  const recommendations = [{ id: "r1", from_user: "lia", to_user: "me", appid: 753640, note: "Confia. Não pesquisa nada, só joga.", status: "pendente", created_at: H(20) }];
  const notifications = [
    { id: "n1", user_id: "me", actor_id: "lia", kind: "rec", appid: 753640, extra: "Confia. Não pesquisa nada, só joga.", read: false, created_at: H(20) },
    { id: "n2", user_id: "me", actor_id: "rafa", kind: "like", entry_id: ent("me", 620), appid: 620, read: false, created_at: H(30) },
    { id: "n3", user_id: "me", kind: "sale", appid: 2358720, extra: "30%", read: false, created_at: H(40) },
    { id: "n4", user_id: "me", actor_id: "lia", kind: "comment", entry_id: ent("me", 504230), appid: 504230, extra: "O lado B é ainda melhor, vai fundo", read: true, created_at: H(130) },
  ];
  const lists = [
    { id: "l1", user_id: "lia", title: "Co-ops pra sexta à noite", description: "Testados e aprovados pela família. Todos rodam bem em chamada no Discord.", ranked: false, created_at: H(300), updated_at: H(60), items: [1426210, 548430, 892970, 413150, 105600, 620] },
    { id: "l2", user_id: "duda", title: "Roguelikes do melhor ao pior", description: "Opinião minha e indiscutível.", ranked: true, created_at: H(500), updated_at: H(170), items: [646570, 1145360, 2379780, 1145350, 588650, 1794680] },
    { id: "l3", user_id: "theo", title: "Mundos para se perder", description: null, ranked: false, created_at: H(700), updated_at: H(96), items: [1174180, 1245620, 1091500, 753640, 1086940] },
  ].map((l) => ({ ...l, items: l.items.map((appid, position) => ({ appid, position, note: null })) }));
  const wishlist = [["me", 2358720], ["me", 1903340], ["rafa", 2246340], ["theo", 2246340], ["lia", 1903340], ["duda", 1086940]].map(([user_id, appid], i) => ({ user_id, appid, priority: i, added_at: H(400) }));
  const achievements = [];
  for (const l of library) {
    if (!l.minutes) continue;
    const total = 20 + (l.appid % 60), e = entries.find((x) => x.user_id === l.user_id && x.appid === l.appid);
    achievements.push({ user_id: l.user_id, appid: l.appid, total, unlocked: e?.status === "platinado" ? total : Math.min(total, Math.floor(total * Math.min(1, l.minutes / 4000) * (0.4 + rnd() * 0.6))), updated_at: H(5) });
  }
  // você jogou Celeste até o fim: 100% nas conquistas, mas o status ainda está "Zerado"
  const cel = achievements.find((a) => a.user_id === "me" && a.appid === 504230); if (cel) cel.unlocked = cel.total;
  const challenges = [
    { id: "ch1", title: "Zerar 15 jogos até o Natal", kind: "terminar", goal: 15, starts_at: D(30), ends_at: D(-24), created_by: "theo", created_at: H(720) },
    { id: "ch2", title: "200 horas juntos em dezembro", kind: "horas", goal: 200, starts_at: D(14), ends_at: D(-30), created_by: "rafa", created_at: H(340) },
    { id: "ch3", title: "Desencalhar o backlog", kind: "backlog", goal: 6, starts_at: D(60), ends_at: D(-10), created_by: "lia", created_at: H(1440) },
  ];
  return { profiles, games, library, entries, activity, sessions, likes, reactions, comments, recommendations, notifications, lists, wishlist, achievements, challenges, simulated: false };
}
const DONE_S = new Set(["zerado", "platinado"]);

export function demoApi() {
  let db; try { db = JSON.parse(localStorage.getItem(K)) || seed(); } catch { db = seed(); }
  const save = () => { try { localStorage.setItem(K, JSON.stringify(db)); } catch {} };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
  const wait = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), 40));
  const now = () => new Date().toISOString();
  const name = (a) => db.games[a]?.name;
  const subs = [];
  const emit = (t, row) => subs.forEach((cb) => cb(t, row));
  const notify = (n) => { const row = { id: uid(), read: false, created_at: now(), ...n }; db.notifications.push(row); if (row.user_id === "me") emit("notifications", row); };
  const full = (e) => {
    const reactions = {};
    for (const r of db.reactions.filter((r) => r.entry_id === e.id)) (reactions[r.kind] ||= []).push(r.user_id);
    return { ...e, game_name: name(e.appid), likes: db.likes.filter((l) => l.entry_id === e.id).map((l) => l.user_id), reactions, comment_count: db.comments.filter((c) => c.entry_id === e.id).length };
  };
  const ensureGame = (appid, n) => { if (!db.games[appid]) db.games[appid] = { appid, name: n, genres: [], details_at: null }; };
  const byDate = (k) => (a, b) => String(b[k]).localeCompare(String(a[k]));

  // uma "visita" simulada: mostra notificações e o feed em tempo real
  function simulate() {
    if (db.simulated) return;
    setTimeout(() => {
      db.simulated = true;
      const s = { id: uid(), user_id: "rafa", appid: 548430, played_on: now().slice(0, 10), minutes: 90, note: "Missão nível 5 com a Duda. Quase.", created_at: now() };
      db.sessions.push(s); emit("sessions", s);
      const mine = db.entries.find((e) => e.user_id === "me" && e.review);
      if (mine) { db.reactions.push({ user_id: "duda", entry_id: mine.id, kind: "uau" }); notify({ user_id: "me", actor_id: "duda", kind: "reaction", entry_id: mine.id, appid: mine.appid, extra: "uau" }); }
      save();
    }, 25000);
  }

  return {
    async me() { simulate(); return { id: "me" }; },
    onAuth() {},
    async signOut() { db = seed(); save(); },
    async profiles() { return wait(db.profiles); },
    async updateProfile(p) { Object.assign(db.profiles.find((x) => x.id === "me"), p); save(); },

    async entries({ user_id, appid, status, limit } = {}) {
      let r = db.entries.slice().sort(byDate("updated_at"));
      if (user_id) r = r.filter((e) => e.user_id === user_id);
      if (appid) r = r.filter((e) => e.appid === appid);
      if (status) r = r.filter((e) => e.status === status);
      if (limit) r = r.slice(0, limit);
      return wait(r.map(full));
    },
    async myEntry(appid) { return (await this.entries({ user_id: "me", appid }))[0] || null; },
    async saveEntry({ appid, name: n, ...f }) {
      ensureGame(appid, n);
      const x = db.entries.find((e) => e.user_id === "me" && e.appid === appid);
      const prev = x?.status || null;
      if (x) Object.assign(x, f, { updated_at: now() });
      else db.entries.push({ id: uid(), user_id: "me", appid, ...f, created_at: now(), updated_at: now() });
      if (f.status && f.status !== prev) db.activity.push({ id: uid(), user_id: "me", appid, kind: "status", from_status: prev, to_status: f.status, created_at: now() });
      save();
    },
    async deleteEntry(id) { db.entries = db.entries.filter((e) => e.id !== id); save(); },
    async like(entry_id, on) { db.likes = db.likes.filter((l) => !(l.entry_id === entry_id && l.user_id === "me")); if (on) db.likes.push({ user_id: "me", entry_id }); save(); },
    async react(entry_id, kind, on) { db.reactions = db.reactions.filter((r) => !(r.entry_id === entry_id && r.user_id === "me" && r.kind === kind)); if (on) db.reactions.push({ user_id: "me", entry_id, kind }); save(); },
    async comments(entry_id) { return wait(db.comments.filter((c) => c.entry_id === entry_id).sort((a, b) => a.created_at.localeCompare(b.created_at))); },
    async addComment(entry_id, body) { db.comments.push({ id: uid(), entry_id, user_id: "me", body, created_at: now() }); save(); },
    async deleteComment(id) { db.comments = db.comments.filter((c) => c.id !== id); save(); },

    async allGames() { return wait(Object.values(db.games)); },
    async game(appid) { return wait(db.games[appid] || null); },
    async gameDetails(appid) { return wait(db.games[appid] || null); },
    async ensureGame(appid, n) { ensureGame(appid, n); save(); },
    async createCustomGame(n, platform) { const appid = -Math.floor(Date.now() % 1e9); db.games[appid] = { appid, name: n, platform, genres: [], details_at: now() }; save(); return appid; },

    async library(user_id) { return wait(db.library.filter((l) => l.user_id === user_id).map((l) => ({ ...l, name: name(l.appid) })).sort((a, b) => b.minutes - a.minutes)); },
    async allLibrary() { return wait(db.library); },
    async libraryForGame(appid) { return wait(db.library.filter((l) => l.appid === appid).sort((a, b) => b.minutes - a.minutes)); },
    async steamResolve(input) { return wait({ steamid: "76561190000000000", name: String(input).split("/").filter(Boolean).pop() || "voce", avatar: null, public: true }); },
    async steamSync() {
      let played = 0;
      for (const l of db.library.filter((x) => x.user_id === "me" && x.minutes > 0)) {
        if (Math.random() > 0.8) { const m = 30 + Math.floor(Math.random() * 300); l.minutes += m; l.minutes_2w += m; played++;
          db.activity.push({ id: uid(), user_id: "me", appid: l.appid, kind: "played", minutes: m, created_at: now() }); }
      }
      Object.assign(db.profiles.find((x) => x.id === "me"), { library_synced_at: now() });
      save(); return { count: db.library.filter((l) => l.user_id === "me").length, played, wishlist: db.wishlist.filter((w) => w.user_id === "me").length };
    },
    async search(term) { const t = term.toLowerCase(); return wait(Object.values(db.games).filter((g) => g.appid > 0 && g.name.toLowerCase().includes(t)).map((g) => ({ appid: g.appid, name: g.name }))); },
    async achievements(appid) { return wait(db.achievements.filter((a) => a.appid === appid)); },
    async wishlistAll() { return wait(db.wishlist); },
    async wants() {
      db.wants ||= db.wishlist.map((w) => ({ user_id: w.user_id, appid: w.appid, note: null, created_at: w.added_at }));
      return wait(db.wants.slice().sort(byDate("created_at")));
    },
    async setWant(appid, n, on) {
      await this.wants(); ensureGame(appid, n);
      db.wants = db.wants.filter((w) => !(w.user_id === "me" && w.appid === appid));
      if (on) db.wants.push({ user_id: "me", appid, note: null, created_at: now() });
      save();
    },
    async covers() { return []; },
    async prices(appids) {
      // preços de exemplo, no formato que a função devolve
      for (const a of appids) {
        const g = db.games[a]; if (!g || g.itad_at) continue;
        const base = g.price_initial ? g.price_initial / 100 : 49.99 + (Math.abs(a) % 150);
        const cut = Math.abs(a) % 3 === 0 ? 0 : [20, 35, 50, 75][Math.abs(a) % 4];
        Object.assign(g, { itad_price: +(base * (1 - cut / 100)).toFixed(2), itad_regular: base, itad_cut: cut, itad_shop: ["Steam", "Nuuvem", "GOG", "Green Man Gaming"][Math.abs(a) % 4],
          itad_low: +(base * 0.4).toFixed(2), itad_low_shop: "Steam", itad_currency: "BRL", itad_url: null, itad_at: now() });
      }
      save(); return wait(appids.map((a) => db.games[a]).filter(Boolean));
    },

    async activity({ user_id, since, kinds, limit } = {}) {
      let r = db.activity.slice().sort(byDate("created_at"));
      if (user_id) r = r.filter((a) => a.user_id === user_id);
      if (since) r = r.filter((a) => a.created_at >= since);
      if (kinds) r = r.filter((a) => kinds.includes(a.kind));
      if (limit) r = r.slice(0, limit);
      return wait(r.map((a) => ({ ...a, game_name: name(a.appid) })));
    },
    async sessions({ user_id, appid, limit } = {}) {
      let r = db.sessions.slice().sort((a, b) => b.played_on.localeCompare(a.played_on) || b.created_at.localeCompare(a.created_at));
      if (user_id) r = r.filter((x) => x.user_id === user_id);
      if (appid) r = r.filter((x) => x.appid === appid);
      if (limit) r = r.slice(0, limit);
      return wait(r.map((x) => ({ ...x, game_name: name(x.appid) })));
    },
    async addSession({ appid, name: n, played_on, minutes, note }) { ensureGame(appid, n); db.sessions.push({ id: uid(), user_id: "me", appid, played_on, minutes, note, created_at: now() }); save(); },
    async deleteSession(id) { db.sessions = db.sessions.filter((x) => x.id !== id); save(); },

    async notifications() { return wait(db.notifications.filter((n) => n.user_id === "me").sort(byDate("created_at")).map((n) => ({ ...n, game_name: name(n.appid) }))); },
    async unreadCount() { return db.notifications.filter((n) => n.user_id === "me" && !n.read).length; },
    async markAllRead() { db.notifications.forEach((n) => { if (n.user_id === "me") n.read = true; }); save(); },
    async recommend(to_user, appid, n, note) { ensureGame(appid, n); db.recommendations.push({ id: uid(), from_user: "me", to_user, appid, note, status: "pendente", created_at: now() }); save(); },
    async recsFor(u) { return wait(db.recommendations.filter((r) => r.to_user === u && r.status === "pendente").map((r) => ({ ...r, game_name: name(r.appid) }))); },
    async setRec(id, status) { const r = db.recommendations.find((x) => x.id === id); if (r) r.status = status; save(); },

    async lists({ user_id } = {}) {
      let r = db.lists.slice().sort(byDate("updated_at"));
      if (user_id) r = r.filter((l) => l.user_id === user_id);
      return wait(r.map((l) => ({ ...l, items: l.items.map((i) => ({ ...i, game_name: name(i.appid) })) })));
    },
    async list(id) { const l = db.lists.find((x) => x.id === id); return wait(l ? { ...l, items: l.items.map((i) => ({ ...i, game_name: name(i.appid) })) } : null); },
    async saveList({ id, title, description, ranked, items }) {
      let l = db.lists.find((x) => x.id === id);
      if (!l) { l = { id: uid(), user_id: "me", created_at: now(), items: [] }; db.lists.push(l); }
      Object.assign(l, { title, description, ranked, updated_at: now() });
      if (items) { items.forEach((i) => ensureGame(i.appid, i.name)); l.items = items.map((i, position) => ({ appid: i.appid, position, note: i.note || null })); }
      save(); return l.id;
    },
    async deleteList(id) { db.lists = db.lists.filter((l) => l.id !== id); save(); },
    async toggleListItem(listId, appid, n, on) {
      const l = db.lists.find((x) => x.id === listId); if (!l) return;
      ensureGame(appid, n);
      l.items = l.items.filter((i) => i.appid !== appid);
      if (on) l.items.push({ appid, position: l.items.length, note: null });
      l.updated_at = now(); save();
    },

    async challenges() { return wait(db.challenges.slice().sort(byDate("ends_at"))); },
    async saveChallenge(c) { db.challenges.push({ id: uid(), ...c, created_by: "me", created_at: now() }); save(); },
    async deleteChallenge(id) { db.challenges = db.challenges.filter((c) => c.id !== id); save(); },

    subscribe(cb) { subs.push(cb); },
  };
}
