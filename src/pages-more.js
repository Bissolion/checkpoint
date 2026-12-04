// Páginas: família, sorteio, listas, notificações, conta.
import { S } from "./state.js";
import { STATUS, DONE, REACTIONS, esc, nf, hours, starsText, avg, ago, plural, brl, money, ic, cover, avatar, empty, L, P, gname, poster, bars, $, $$, hue } from "./ui.js";
import { compat, challengeProgress, CHALLENGE_KINDS, drawPool, badgeData, earned } from "./logic.js";
import { saleRows, saleItem, listCard, recRow } from "./pages-core.js";

// ------------------------------------------------------------ família
let FAMILY = null;
export async function pageFamily() {
  const [lib, ents, games, wish, challenges, acts, sess] = await Promise.all([
    S.api.allLibrary(), S.api.entries({}), S.api.allGames(), S.api.wants(), S.api.challenges(),
    S.api.activity({ kinds: ["status", "played"] }), S.api.sessions({}),
  ]);
  for (const g of games) S.games.set(g.appid, g);
  // atualiza os preços da lista de desejos (espera no máximo 4 s; o resto aparece na próxima visita)
  if (wish.length) {
    const upd = S.api.prices([...new Set(wish.map((w) => w.appid))]).then((gs) => gs.forEach((g) => S.games.set(g.appid, { ...S.games.get(g.appid), ...g }))).catch(() => {});
    await Promise.race([upd, new Promise((r) => setTimeout(r, 4000))]);
  }
  const map = new Map();
  for (const l of lib) {
    if (!map.has(l.appid)) map.set(l.appid, { appid: l.appid, name: gname(l.appid), owners: new Map(), minutes: 0, ratings: [], done: 0, logs: 0 });
    const g = map.get(l.appid); g.owners.set(l.user_id, l.minutes); g.minutes += l.minutes || 0;
  }
  for (const e of ents) { const g = map.get(e.appid); if (!g) continue; g.logs++; if (e.rating) g.ratings.push(e.rating); if (DONE.includes(e.status)) g.done++; }
  FAMILY = [...map.values()];
  const per = new Map(); for (const l of lib) per.set(l.user_id, (per.get(l.user_id) || 0) + (l.minutes || 0));
  const perL = [...per.entries()].sort((a, b) => b[1] - a[1]), pmx = perL[0]?.[1] || 1;
  const together = FAMILY.filter((g) => g.owners.size >= 2 && !g.done && (S.games.get(g.appid)?.coop || S.games.get(g.appid)?.multiplayer))
    .sort((a, b) => b.owners.size - a.owners.size || a.minutes - b.minutes).slice(0, 12);
  const total = FAMILY.reduce((a, g) => a + g.minutes, 0);
  const ids = Object.keys(S.P);
  const pairs = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const c = compat(ids[i], ids[j], ents); if (c.score != null) pairs.push({ a: ids[i], b: ids[j], ...c }); }
  pairs.sort((x, y) => y.score - x.score || y.n - x.n);
  const sales = saleRows(wish);
  const data = { activity: acts, sessions: sess, entries: ents };
  const genres = [...new Set(FAMILY.flatMap((g) => S.games.get(g.appid)?.genres || []))].sort();
  const chal = challenges.map((c) => ({ c, p: challengeProgress(c, data) }));
  return `<section class="fam-top">
    <div><h1>Biblioteca da família</h1>
      <p class="muted lead">Tudo que a família importou da Steam, junto: <b>${plural(FAMILY.length, "jogo", "jogos")}</b> e <b>${nf(total / 60)} horas</b> somadas.</p>
      <h2 style="margin-top:26px">Desafios <small>${chal.filter((x) => x.p.active).length} ativos</small> <button class="btn sm ghost" data-act="chal-new" style="margin-left:auto">${ic("plus")} Novo desafio</button></h2>
      ${chal.length ? `<div class="chals">${chal.map(({ c, p }) => challengeCard(c, p)).join("")}</div>` : empty("Nenhum desafio ainda. Que tal “zerar 10 jogos do backlog até o fim do mês”?")}
    </div>
    <div class="side" style="position:static">
      <div class="panel"><h3>Horas por pessoa</h3>${perL.length ? bars(perL.map(([u, m]) => ({ label: `<a href="${L.user(u, "steam")}" class="row nm" style="gap:8px">${avatar(P(u), "xs")} ${esc(P(u)?.display_name)}</a>`, pct: (m / pmx) * 100, value: `${nf(m / 60)} h` }))) : `<p class="muted" style="margin:0">Ninguém importou ainda.</p>`}</div>
      ${pairs.length ? `<div class="panel"><h3>${ic("heart")} Almas gêmeas</h3>${pairs.slice(0, 3).map((x) => `<div class="pair"><span class="avs">${avatar(P(x.a), "md")}${avatar(P(x.b), "md")}</span><div><b>${esc(P(x.a)?.display_name)} e ${esc(P(x.b)?.display_name)}</b><small>${plural(x.n, "jogo avaliado", "jogos avaliados")} em comum</small></div><span class="pct">${x.score}%</span></div>`).join("")}</div>` : ""}
    </div>
  </section>
  ${together.length ? `<h2>Para jogar juntos <small>multijogador, mais de um tem, ninguém terminou</small></h2><div class="shelf sm">${together.map((g) => poster(g.appid, g.name, { cap: `<span class="avs">${[...g.owners.keys()].slice(0, 4).map((u) => avatar(P(u), "xs")).join("")}</span>`, right: hours(g.minutes) })).join("")}</div>` : ""}
  ${wishShelf(wish, map)}
  ${sales.length ? `<h2 style="margin-top:30px">Promoções na lista de desejos</h2><div class="panel"><div class="plist sales">${sales.map(saleItem).join("")}</div></div>` : ""}
  <h2 style="margin-top:34px">Todos os jogos</h2>
  <div class="row filters">
    <input type="search" id="fam-q" placeholder="Filtrar por nome" data-chg="fam">
    <select id="fam-sort" data-chg="fam" aria-label="Ordenar"><option value="horas">Mais jogados</option><option value="donos">Mais donos</option><option value="nota">Melhor nota</option><option value="nome">Nome (A a Z)</option></select>
    <select id="fam-filter" data-chg="fam" aria-label="Filtrar"><option value="todos">Todos</option><option value="intocados">Ninguém jogou ainda</option><option value="semreg">Sem registro na rede</option><option value="zerados">Alguém terminou</option><option value="coop">Co-op / multijogador</option></select>
    <select id="fam-genre" data-chg="fam" aria-label="Gênero"><option value="">Todos os gêneros</option>${genres.map((g) => `<option>${esc(g)}</option>`).join("")}</select>
  </div>
  <div id="fam-list"></div>`;
}
// Wishlist coletiva: tudo que alguém da família quer, ordenado por quantas pessoas querem
function wishShelf(wish, owned) {
  const by = new Map();
  for (const w of wish) { if (!by.has(w.appid)) by.set(w.appid, []); if (!by.get(w.appid).includes(w.user_id)) by.get(w.appid).push(w.user_id); }
  if (!by.size) return `<h2 style="margin-top:30px">Lista de desejos da família</h2>${empty("Ninguém quer nada ainda. Abra um jogo e toque em “Quero”.")}`;
  const rows = [...by.entries()].map(([appid, who]) => ({ appid, who, g: S.games.get(appid), have: owned.get(appid)?.owners.size || 0 }))
    .sort((a, b) => b.who.length - a.who.length || (b.g?.itad_cut || b.g?.discount_percent || 0) - (a.g?.itad_cut || a.g?.discount_percent || 0) || gname(a.appid).localeCompare(gname(b.appid)));
  const price = (g) => !g ? "" : g.is_free ? "Grátis"
    : g.itad_price != null ? `${g.itad_cut ? `<span class="disc">-${g.itad_cut}%</span> ` : ""}${money(g.itad_price, g.itad_currency)}`
    : g.discount_percent ? `<span class="disc">-${g.discount_percent}%</span> ${brl(g.price_final)}` : g.price_final != null ? brl(g.price_final) : "";
  return `<h2 style="margin-top:30px">Lista de desejos da família <small>${plural(rows.length, "jogo", "jogos")} · toque em “Quero” na página de um jogo para adicionar</small></h2>
  <div class="shelf sm">${rows.map((x) => poster(x.appid, x.g?.name, {
    cap: `<span class="avs" title="${esc(x.who.map((u) => P(u)?.display_name).join(", "))} ${x.who.length > 1 ? "querem" : "quer"}${x.have ? ` · ${x.have} já tem` : ""}">${x.who.slice(0, 4).map((u) => avatar(P(u), "xs")).join("")}</span>`,
    right: price(x.g),
  })).join("")}</div>`;
}
export function renderFamilyList() {
  if (!FAMILY || !$("#fam-list")) return;
  const q = ($("#fam-q")?.value || "").toLowerCase(), sort = $("#fam-sort")?.value, f = $("#fam-filter")?.value, gen = $("#fam-genre")?.value;
  let l = FAMILY.filter((g) => g.name.toLowerCase().includes(q));
  const meta = (g) => S.games.get(g.appid) || {};
  if (f === "intocados") l = l.filter((g) => g.minutes === 0 && !g.logs);
  if (f === "semreg") l = l.filter((g) => !g.logs);
  if (f === "zerados") l = l.filter((g) => g.done);
  if (f === "coop") l = l.filter((g) => meta(g).coop || meta(g).multiplayer);
  if (gen) l = l.filter((g) => (meta(g).genres || []).includes(gen));
  const by = { horas: (a, b) => b.minutes - a.minutes, donos: (a, b) => b.owners.size - a.owners.size || b.minutes - a.minutes,
    nota: (a, b) => avg(b.ratings) - avg(a.ratings) || b.ratings.length - a.ratings.length, nome: (a, b) => a.name.localeCompare(b.name) };
  l.sort(by[sort] || by.horas);
  const shown = l.slice(0, 300);
  $("#fam-list").innerHTML = l.length ? `<div class="posters">${shown.map((g) => poster(g.appid, g.name, {
      cap: `<span class="avs">${[...g.owners.keys()].slice(0, 4).map((u) => avatar(P(u), "xs")).join("")}</span>`,
      right: g.ratings.length ? `<span class="stars">★ ${nf(avg(g.ratings), 1)}</span>` : hours(g.minutes) })).join("")}</div>
      ${l.length > shown.length ? `<p class="muted">Mostrando 300 de ${l.length}. Use os filtros para achar os outros.</p>` : ""}`
    : empty(FAMILY.length ? "Nada encontrado." : "Ninguém importou a biblioteca ainda.", FAMILY.length ? "" : `<a class="btn pri" href="#conta">Vincular minha Steam</a>`);
}
function challengeCard(c, p) {
  const k = CHALLENGE_KINDS[c.kind];
  const done = p.total >= c.goal;
  return `<div class="chal ${p.active ? "" : "past"} ${done ? "won" : ""}">
    <div class="row" style="justify-content:space-between;align-items:start"><div><b>${esc(c.title)}</b><small>${k.label} · criado por ${esc(P(c.created_by)?.display_name)}</small></div>
      ${c.created_by === S.me.id ? `<button class="lnk" data-act="chal-del" data-id="${esc(c.id)}">apagar</button>` : ""}</div>
    <div class="chal-num"><b>${nf(p.total, c.kind === "horas" ? 0 : 0)}</b><span>de ${nf(c.goal)} ${k.unit}</span><em>${done ? "Meta batida!" : p.active ? `${plural(p.daysLeft, "dia restante", "dias restantes")}` : p.daysLeft > 0 ? "Ainda não começou" : "Encerrado"}</em></div>
    <div class="tr big"><div style="width:${Math.max(2, p.pct)}%"></div></div>
    ${p.by.length ? `<div class="contrib">${p.by.slice(0, 5).map(([u, n]) => `<span>${avatar(P(u), "xs")} ${esc(P(u)?.display_name)} <b>${nf(n)}</b></span>`).join("")}</div>` : `<small class="muted">Ninguém pontuou ainda.</small>`}
  </div>`;
}

// ------------------------------------------------------------ sorteio
let DRAW = { people: null, mode: "todos", mp: true, unfinished: true, unplayed: false, genre: "" };
let DRAW_DATA = null;
export async function pageDraw() {
  const [library, games, entries] = await Promise.all([S.api.allLibrary(), S.api.allGames(), S.api.entries({})]);
  for (const g of games) S.games.set(g.appid, g);
  DRAW_DATA = { library, games: S.games, entries };
  if (!DRAW.people) DRAW.people = [S.me.id];
  const genres = [...new Set(library.flatMap((l) => S.games.get(l.appid)?.genres || []))].sort();
  return `<section class="draw">
    <div class="draw-ctl">
      <h1>O que a gente joga hoje?</h1>
      <p class="muted lead">Escolha quem vai jogar e o tipo de jogo. Eu sorteio da biblioteca da família.</p>
      <label class="f">Quem vai jogar</label>
      <div class="people">${Object.values(S.P).map((p) => `<button class="person ${DRAW.people.includes(p.id) ? "on" : ""}" data-act="draw-person" data-id="${esc(p.id)}" aria-pressed="${DRAW.people.includes(p.id)}">${avatar(p, "md")}<span>${esc(p.display_name)}</span></button>`).join("")}</div>
      <label class="f">Regras</label>
      <div class="toggles">
        ${tog("mode", DRAW.mode === "todos", "Cada um precisa ter o jogo", "Desligado: basta um ter (biblioteca compartilhada, uma pessoa por vez)")}
        ${tog("mp", DRAW.mp, "Só multijogador ou co-op", "")}
        ${tog("unfinished", DRAW.unfinished, "Ninguém do grupo terminou", "")}
        ${tog("unplayed", DRAW.unplayed, "Nunca aberto pelo grupo", "Bom para atacar a pilha da vergonha")}
      </div>
      <label class="f" for="draw-genre">Gênero</label>
      <select id="draw-genre" data-chg="draw"><option value="">Qualquer um</option>${genres.map((g) => `<option ${DRAW.genre === g ? "selected" : ""}>${esc(g)}</option>`).join("")}</select>
    </div>
    <div class="draw-stage">
      <div class="reel" id="reel"><div class="reel-strip" id="strip"></div></div>
      <div id="draw-out"></div>
      <div class="row" style="justify-content:center;margin-top:16px"><button class="btn pri big" data-act="draw-go">${ic("dice")} Sortear</button></div>
      <p class="muted center" id="draw-count"></p>
    </div>
  </section>`;
}
const tog = (k, on, label, hint) => `<button class="tog ${on ? "on" : ""}" data-act="draw-tog" data-k="${k}" role="switch" aria-checked="${on}"><span class="sw"></span><span><b>${label}</b>${hint ? `<small>${hint}</small>` : ""}</span></button>`;
export function drawState() { return DRAW; }
export function updateDrawCount() {
  if (!DRAW_DATA || !$("#draw-count")) return [];
  const pool = drawPool(DRAW, DRAW_DATA);
  $("#draw-count").textContent = pool.length ? `${plural(pool.length, "jogo combina", "jogos combinam")} com essas regras` : "Nenhum jogo combina. Afrouxe alguma regra.";
  if (!$("#strip").innerHTML) $("#strip").innerHTML = pool.slice(0, 1).map((g) => `<div class="reel-item">${cover(g.appid, gname(g.appid, g.name), "lg")}</div>`).join("") || `<div class="reel-item">${cover(1, "?", "lg")}</div>`;
  return pool;
}
export async function runDraw() {
  const pool = updateDrawCount();
  if (!pool.length) return;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const strip = $("#strip"), reel = $("#reel");
  const n = S.reduce ? 1 : 18;
  const seq = Array.from({ length: n - 1 }, () => pool[Math.floor(Math.random() * pool.length)]).concat([pick]);
  strip.style.transition = "none"; strip.style.transform = "translateY(0)";
  strip.innerHTML = seq.map((g) => `<div class="reel-item">${cover(g.appid, gname(g.appid, g.name), "lg")}</div>`).join("");
  $("#draw-out").innerHTML = "";
  if (n > 1) {
    void strip.offsetHeight;
    const h = reel.clientHeight;
    strip.style.transition = "transform 2.2s cubic-bezier(.12,.75,.15,1)";
    strip.style.transform = `translateY(${-(n - 1) * h}px)`;
    await new Promise((r) => setTimeout(r, 2250));
  }
  const g = S.games.get(pick.appid) || {};
  $("#draw-out").innerHTML = `<div class="draw-res"><h2>${esc(gname(pick.appid, pick.name))}</h2>
    <div class="chips-s">${(g.genres || []).slice(0, 3).map((x) => `<span class="chip-s">${esc(x)}</span>`).join("")}${g.coop ? `<span class="chip-s good">Co-op</span>` : g.multiplayer ? `<span class="chip-s good">Multijogador</span>` : ""}${g.is_free ? `<span class="chip-s good">Grátis</span>` : ""}</div>
    <p class="muted">Quem tem: ${pick.owners.map((u) => esc(P(u)?.display_name)).join(", ")} · o grupo já jogou ${hours(pick.minutes)}</p>
    <div class="row" style="justify-content:center"><a class="btn" href="${L.game(pick.appid)}">Ver jogo</a><button class="btn pri" data-act="draw-play" data-appid="${pick.appid}">Bora! Marcar como jogando</button></div></div>`;
}

// ------------------------------------------------------------ listas
export async function pageLists() {
  const lists = await S.api.lists({});
  const mine = lists.filter((l) => l.user_id === S.me.id);
  return `<div class="page-head"><div><h1>Listas</h1><p class="muted lead">Rankings, coleções e recomendações da família.</p></div><button class="btn pri" data-act="list-new">${ic("plus")} Nova lista</button></div>
    ${lists.length ? `<div class="lists">${lists.map(listCard).join("")}</div>` : empty("Nenhuma lista ainda. Comece com “Melhores co-ops da família”.")}
    ${!mine.length && lists.length ? `<p class="muted center" style="margin-top:24px">Você ainda não tem listas.</p>` : ""}`;
}
export async function pageList(id) {
  const l = await S.api.list(id);
  if (!l) return empty("Lista não encontrada.");
  const p = P(l.user_id), m = l.user_id === S.me.id;
  return `<section class="list-head"><div class="stack-cv big">${l.items.slice(0, 5).map((i) => cover(i.appid, gname(i.appid, i.game_name), "sm")).join("")}</div>
    <div><h1>${esc(l.title)}</h1><p class="muted">${avatar(p, "xs")} <a href="${L.user(l.user_id, "listas")}">${esc(p?.display_name)}</a> · ${plural(l.items.length, "jogo", "jogos")} · atualizada ${ago(l.updated_at)}</p>
      ${l.description ? `<p class="lead">${esc(l.description)}</p>` : ""}
      ${m ? `<div class="row"><button class="btn" data-act="list-edit" data-id="${esc(l.id)}">${ic("edit")} Editar lista</button></div>` : ""}</div></section>
    ${l.items.length ? `<ol class="list-items ${l.ranked ? "ranked" : ""}">${l.items.map((i, n) => `<li>${l.ranked ? `<span class="rank">${n + 1}</span>` : ""}${poster(i.appid, i.game_name)}${i.note ? `<p class="small muted">${esc(i.note)}</p>` : ""}</li>`).join("")}</ol>`
      : empty("Lista vazia.", m ? `<button class="btn pri" data-act="list-edit" data-id="${esc(l.id)}">Adicionar jogos</button>` : "")}`;
}

// ------------------------------------------------------------ notificações
const NOTIF = {
  like: (n) => `curtiu seu registro de <b>${esc(n.g)}</b>`,
  comment: (n) => `comentou no registro de <b>${esc(n.g)}</b>${n.extra ? `: “${esc(n.extra)}”` : ""}`,
  reaction: (n) => `reagiu ${REACTIONS[n.extra]?.e || ""} à sua review de <b>${esc(n.g)}</b>`,
  rec: (n) => `recomendou <b>${esc(n.g)}</b> para você${n.extra ? `: “${esc(n.extra)}”` : ""}`,
  review_owned: (n) => `escreveu sobre <b>${esc(n.g)}</b>, que você também tem`,
  sale: (n) => `<b>${esc(n.g)}</b> está com ${esc(n.extra || "")} de desconto. Está na sua lista de desejos.`,
};
export async function pageNotifs() {
  const list = await S.api.notifications();
  const html = `<div class="page-head"><div><h1>Notificações</h1></div></div>
    ${list.length ? `<div class="notifs">${list.map((n) => { const g = gname(n.appid, n.game_name);
      return `<a class="notif ${n.read ? "" : "unread"}" href="${n.appid != null ? L.game(n.appid) : "#"}">${n.actor_id ? avatar(P(n.actor_id), "md") : `<span class="av md sys">${ic(n.kind === "sale" ? "tag" : "bell")}</span>`}
        <div><p>${n.actor_id ? `<b>${esc(P(n.actor_id)?.display_name)}</b> ` : ""}${(NOTIF[n.kind] || (() => ""))({ ...n, g })}</p><time>${ago(n.created_at)}</time></div>
        ${n.appid != null ? cover(n.appid, g, "xs") : ""}</a>`; }).join("")}</div>` : empty("Nada por aqui ainda.")}`;
  if (list.some((n) => !n.read)) setTimeout(() => S.api.markAllRead().then(() => { S.unread = 0; S.paintBell?.(); }), 1200);
  return html;
}

// ------------------------------------------------------------ conta
export async function pageAccount() {
  const p = P(S.me.id) || {};
  return `<div class="acct">
    <div style="grid-column:1/-1"><h1>Sua conta</h1></div>
    <section class="panel"><h3>Perfil</h3>
      <form data-form="profile">
        <label class="f" for="pf-name">Nome</label><input type="text" id="pf-name" name="display_name" value="${esc(p.display_name)}" maxlength="40" required>
        <label class="f" for="pf-bio">Bio</label><input type="text" id="pf-bio" name="bio" value="${esc(p.bio)}" maxlength="160" placeholder="Que tipo de jogo você curte?">
        <div class="row" style="margin-top:18px"><button class="btn pri">Salvar</button></div>
      </form></section>
    <section class="panel"><h3>Steam</h3>
      ${p.steam_id ? `<p style="margin:0 0 12px">Vinculada a <b>${esc(p.steam_name || p.steam_id)}</b>${p.library_synced_at ? `. Última sincronização ${ago(p.library_synced_at)}` : ""}.</p>
        <button class="btn pri" data-act="sync">${ic("sync")} ${p.library_synced_at ? "Sincronizar agora" : "Importar jogos e horas"}</button>
        <p class="muted small">A sincronização importa jogos e horas, cria posts automáticos no feed com o que você jogou, traz sua lista de desejos com os preços e completa gêneros e co-op dos jogos.</p>` : ""}
      <form data-form="steam">
        <label class="f" for="st-url">${p.steam_id ? "Trocar perfil Steam" : "Link do seu perfil Steam"}</label>
        <div class="row"><input type="text" id="st-url" name="steam" placeholder="steamcommunity.com/id/seunome" style="flex:1;min-width:180px" required><button class="btn">Buscar</button></div>
        <div id="steam-found"></div>
      </form>
      <p class="muted small">Você nunca faz login com a Steam aqui. Basta deixar <b>Detalhes do jogo</b> (e, se quiser, a lista de desejos) como públicos em Perfil, Editar perfil, Configurações de privacidade.</p></section>
    <section class="panel"><h3>${ic("download")} Instalar como app</h3>
      <p class="muted small" style="margin-top:0">Coloque o ${esc(S.config.APP_NAME)} na tela inicial do celular ou do computador, com ícone próprio e em tela cheia.</p>
      <button class="btn" data-act="install" id="install-btn">${ic("download")} Instalar</button>
      <p class="muted small" id="install-hint">No iPhone: abra no Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.</p></section>
    <div style="grid-column:1/-1"><button class="btn warn" data-act="logout">${S.demo ? "Reiniciar demonstração" : "Sair da conta"}</button></div>
  </div>`;
}
