// Páginas principais: feed, jogo e perfil.
import { S } from "./state.js";
import { hue, STATUS, DONE, REACTIONS, esc, nl, nf, hours, starsText, avg, ago, dayLabel, plural, brl, money, itadLink, ic, cover, art, avatar, tag, badge, empty, L, P, userLink, gname, poster, bars, CDN, headerSrc } from "./ui.js";
import { compat, badgeData, earned, BADGES } from "./logic.js";

// ------------------------------------------------------------ cartões do feed
export function entryCard(e, { showGame = true } = {}) {
  const p = P(e.user_id), name = gname(e.appid, e.game_name);
  S.names[e.appid] = name;
  const verb = e.status ? STATUS[e.status].verb : e.review ? "escreveu sobre" : "avaliou";
  const liked = e.likes.includes(S.me.id);
  const rev = e.review ? (e.spoiler
    ? `<div class="spo" data-act="reveal" role="button" tabindex="0"><p class="rev">${nl(e.review)}</p><span>Spoiler: toque para ler</span></div>`
    : `<p class="rev">${nl(e.review)}</p>`) : "";
  const reacts = e.review ? `<div class="reacts">${Object.entries(REACTIONS).map(([k, r]) => {
    const who = e.reactions?.[k] || []; const on = who.includes(S.me.id);
    return `<button data-act="react" data-k="${k}" class="${on ? "on" : ""}" aria-pressed="${on}" title="${r.label}${who.length ? ": " + who.map((u) => P(u)?.display_name).join(", ") : ""}"><span aria-hidden="true">${r.e}</span>${who.length ? `<b>${who.length}</b>` : ""}</button>`; }).join("")}</div>` : "";
  return `<article class="entry ${showGame ? "" : "nog"}" data-entry="${esc(e.id)}">
    ${showGame ? `<a href="${L.game(e.appid)}" aria-label="${esc(name)}">${cover(e.appid, name, "sm")}</a>` : ""}
    <div>
      <div class="meta">${avatar(p, "xs")} ${userLink(p)} <span>${verb}</span> ${showGame ? `<a class="g" href="${L.game(e.appid)}">${esc(name)}</a>` : ""}
        ${e.rating ? `<span class="stars" aria-label="${nf(e.rating, 1)} estrelas">${starsText(e.rating)}</span>` : ""}
        ${e.favorite ? `<span class="heart" title="Favorito">${ic("heart", "fill")}</span>` : ""}
        <time datetime="${esc(e.updated_at)}">${ago(e.updated_at)}</time></div>
      ${e.auto_finish ? `<p class="auto-fin">${ic("trophy")} Detectado pela conquista “${esc(e.auto_finish)}”</p>` : ""}
      ${rev}
      <div class="acts">
        <button data-act="like" class="${liked ? "liked" : ""}" aria-pressed="${liked}" aria-label="Curtir">${ic("heart")}<span>${e.likes.length || ""}</span></button>
        <button data-act="comments" aria-label="Comentários">${ic("chat")}<span>${e.comment_count || ""}</span></button>
        ${reacts}
        ${e.user_id === S.me.id ? `<button data-act="log" data-appid="${e.appid}">${ic("edit")} Editar</button>` : ""}
      </div>
      <div class="coms" hidden></div>
    </div>
  </article>`;
}
export function sessionCard(s, { showGame = true } = {}) {
  const p = P(s.user_id), name = gname(s.appid, s.game_name);
  return `<article class="entry mini ${showGame ? "" : "nog"}">
    ${showGame ? `<a href="${L.game(s.appid)}" aria-label="${esc(name)}">${cover(s.appid, name, "xs")}</a>` : ""}
    <div><div class="meta">${avatar(p, "xs")} ${userLink(p)} <span>jogou</span> <b class="hl">${hours(s.minutes)}</b> ${showGame ? `<span>de</span> <a class="g" href="${L.game(s.appid)}">${esc(name)}</a>` : ""} <time>${dayLabel(s.played_on)}</time>
      ${s.user_id === S.me.id ? `<button class="lnk" data-act="del-session" data-id="${esc(s.id)}">apagar</button>` : ""}</div>
      ${s.note ? `<p class="rev small">${nl(s.note)}</p>` : ""}</div></article>`;
}
function playedCard(group) {
  const p = P(group[0].user_id);
  if (group[0].kind === "import") return `<article class="entry mini nog"><div><div class="meta">${avatar(p, "xs")} ${userLink(p)} <span>importou a biblioteca Steam:</span> <b class="hl">${plural(group[0].minutes, "jogo", "jogos")}</b> <time>${ago(group[0].created_at)}</time></div></div></article>`;
  const g = group.slice().sort((a, b) => b.minutes - a.minutes);
  const total = g.reduce((n, a) => n + a.minutes, 0);
  const named = g.slice(0, 2).map((a) => `<a class="g" href="${L.game(a.appid)}">${esc(gname(a.appid, a.game_name))}</a> <span class="muted">(${hours(a.minutes)})</span>`).join(", ");
  return `<article class="entry mini steam-act">
    <a href="${L.game(g[0].appid)}" aria-hidden="true" tabindex="-1">${cover(g[0].appid, gname(g[0].appid, g[0].game_name), "xs")}</a>
    <div><div class="meta">${avatar(p, "xs")} ${userLink(p)} <span>jogou</span> <b class="hl">${hours(total)}</b> <span>na Steam:</span> ${named}${g.length > 2 ? ` <span>e mais ${g.length - 2}</span>` : ""} <time>${ago(g[0].created_at)}</time></div>
      <p class="src">${ic("sync")} detectado automaticamente pela Steam</p></div></article>`;
}
export function groupPlayed(acts) {
  const m = new Map();
  for (const a of acts) { const k = a.user_id + a.created_at.slice(0, 15); if (!m.has(k)) m.set(k, []); m.get(k).push(a); }
  return [...m.values()];
}

// "Jogando" automático: 2 h ou mais nas últimas 2 semanas na Steam (a Steam só informa 2 semanas).
// Fica de fora quem já marcou o jogo como Jogando (já conta), Zerado, 100% ou Abandonei.
export const RECENT_MIN = 120;
export function steamPlaying(lib, ents) {
  const st = new Map(ents.map((e) => [e.user_id + ":" + e.appid, e.status]));
  return lib.filter((l) => (l.minutes_2w || 0) >= RECENT_MIN && [undefined, null, "quero", "pausado"].includes(st.get(l.user_id + ":" + l.appid)))
    .sort((a, b) => b.minutes_2w - a.minutes_2w);
}

// ------------------------------------------------------------ feed
let FEED = [];
export async function pageFeed() {
  const [allEnts, sess, acts, recs, wish, challenges, lib] = await Promise.all([
    S.api.entries({}), S.api.sessions({ limit: 40 }),
    S.api.activity({ kinds: ["played", "import"], limit: 80 }), S.api.recsFor(S.me.id), S.api.wants(), S.api.challenges(),
    S.api.allLibrary().catch(() => []),
  ]);
  const ents = allEnts.slice(0, 60);
  const playing = [
    ...allEnts.filter((e) => e.status === "jogando").map((e) => ({ user_id: e.user_id, appid: e.appid, name: e.game_name, sub: ago(e.updated_at), k: 1e12 + Date.parse(e.updated_at) })),
    ...steamPlaying(lib, allEnts).map((l) => ({ user_id: l.user_id, appid: l.appid, sub: `${hours(l.minutes_2w)} em 2 semanas`, k: l.minutes_2w })),
  ].sort((a, b) => b.k - a.k);
  FEED = [
    ...ents.map((e) => ({ t: "entry", at: e.updated_at, e })),
    ...sess.map((s) => ({ t: "session", at: s.created_at, s })),
    ...groupPlayed(acts).map((g) => ({ t: "played", at: g[0].created_at, g })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 90);
  const people = Object.values(S.P);
  const sales = saleRows(wish).slice(0, 4);
  const active = challenges.find((c) => new Date(c.ends_at + "T23:59:59") >= new Date());
  return `
  <section class="shelf-wrap">
    <div class="shelf-head"><div><h1>Jogando agora</h1><p>${playing.length ? `${plural(playing.length, "jogo", "jogos")} na tela da família` : "Ninguém está jogando nada agora"}</p></div>
      <div class="row"><div class="shelf-nav"><button data-act="shelf" data-d="-1" aria-label="Anterior">${ic("left")}</button><button data-act="shelf" data-d="1" aria-label="Próximo">${ic("right")}</button></div>
      <a class="btn" href="#sortear">${ic("dice")} O que a gente joga hoje?</a></div></div>
    ${playing.length ? `<div class="shelf" id="shelf" tabindex="0">${playing.map((e) => `<a href="${L.game(e.appid)}">${cover(e.appid, gname(e.appid, e.name), "lg")}
      <div class="who">${avatar(P(e.user_id), "md")}<div><b>${esc(P(e.user_id)?.display_name)}</b><small>${e.sub}</small></div></div></a>`).join("")}</div>`
      : empty("Marque um jogo como Jogando, ou jogue 2 h na Steam, para aparecer aqui.")}
  </section>
  <div class="cols">
    <section>
      <div class="new-pill" id="new-pill" hidden><button class="btn sm pri" data-act="refresh">${ic("sync")} Novidades na família</button></div>
      <h2>Atividade da família</h2>
      <div class="chips">${[["tudo", "Tudo"], ["reviews", "Reviews"], ["terminados", "Terminados"], ["steam", "Steam"], ["backlog", "Backlog"]].map(([k, l]) => `<button class="chip ${S.feedFilter === k ? "on" : ""}" data-act="ff" data-k="${k}">${l}</button>`).join("")}</div>
      <div id="feed">${renderFeed()}</div>
    </section>
    <aside class="side">
      ${recs.length ? `<div class="panel hot"><h3>${ic("gift")} Recomendados para você</h3>${recs.map(recRow).join("")}</div>` : ""}
      ${active ? `<a class="panel chal-mini" href="#familia">${ic("trophy")}<div><b>${esc(active.title)}</b><small>Desafio da família · veja o placar</small></div></a>` : ""}
      ${sales.length ? `<div class="panel"><h3>${ic("tag")} Promoção na lista de desejos</h3><div class="plist">${sales.map(saleItem).join("")}</div></div>` : ""}
      <div class="panel"><h3>Família · ${people.length}</h3><div class="plist">${people.map((p) => `<a href="${L.user(p.id)}">${avatar(p, "md")}<div><b>${esc(p.display_name)}${p.id === S.me.id ? " (você)" : ""}</b><small>${p.steam_name ? "Steam: " + esc(p.steam_name) : "Steam não vinculada"}</small></div></a>`).join("")}</div></div>
    </aside>
  </div>`;
}
export function renderFeed() {
  const F = {
    tudo: () => true,
    reviews: (x) => x.t === "entry" && x.e.review,
    terminados: (x) => x.t === "entry" && ["zerado", "platinado", "abandonado"].includes(x.e.status),
    steam: (x) => x.t === "played",
    sessoes: (x) => x.t === "session",
    backlog: (x) => x.t === "entry" && ["quero", "pausado"].includes(x.e.status),
  }[S.feedFilter] || (() => true);
  if (!FEED.length) return empty("Ninguém registrou nada ainda.", `<button class="btn pri" data-act="search">${ic("plus")} Registrar o primeiro jogo</button>`);
  const list = FEED.filter(F);
  return list.length ? list.map((x) => (x.t === "entry" ? entryCard(x.e) : x.t === "session" ? sessionCard(x.s) : playedCard(x.g))).join("") : empty("Nada nesse filtro por enquanto.");
}
export function recRow(r) {
  return `<div class="rec" data-rec="${esc(r.id)}"><a href="${L.game(r.appid)}">${cover(r.appid, gname(r.appid, r.game_name), "xs")}</a>
    <div><div class="meta">${avatar(P(r.from_user), "xs")} <b>${esc(P(r.from_user)?.display_name)}</b> <span>recomendou</span> <a class="g" href="${L.game(r.appid)}">${esc(gname(r.appid, r.game_name))}</a></div>
    ${r.note ? `<p class="rev small">“${esc(r.note)}”</p>` : ""}
    <div class="row" style="margin-top:8px"><button class="btn sm pri" data-act="rec-ok" data-id="${esc(r.id)}" data-appid="${r.appid}">Pôr no backlog</button><button class="btn sm ghost" data-act="rec-no" data-id="${esc(r.id)}">Dispensar</button></div></div></div>`;
}
// Promoções da lista de desejos do Checkpoint (preço do IsThereAnyDeal; se não houver, o da Steam)
export const saleOf = (g) => !g ? null
  : g.itad_cut > 0 ? { cut: g.itad_cut, price: money(g.itad_price, g.itad_currency), shop: g.itad_shop }
  : g.discount_percent > 0 ? { cut: g.discount_percent, price: brl(g.price_final), shop: "Steam" } : null;
export function saleRows(wants) {
  const by = new Map();
  for (const w of wants) { const g = S.games.get(w.appid); const s = saleOf(g); if (!s) continue; if (!by.has(w.appid)) by.set(w.appid, { g, s, who: [] }); by.get(w.appid).who.push(w.user_id); }
  return [...by.values()].sort((a, b) => b.s.cut - a.s.cut);
}
export function saleItem({ g, s, who }) {
  return `<a href="${L.game(g.appid)}">${cover(g.appid, g.name, "xs")}<div><b>${esc(g.name)}</b><small>${who.map((u) => esc(P(u)?.display_name)).join(", ")} ${who.length > 1 ? "querem" : "quer"}${s.shop ? ` · ${esc(s.shop)}` : ""}</small></div>
    <span class="r"><span class="disc">-${s.cut}%</span><small>${s.price}</small></span></a>`;
}
// Caixa de preços do IsThereAnyDeal, no topo da página do jogo (ao lado da nota da família)
export function itadBox(g, name) {
  const has = g?.itad_price != null || g?.itad_low != null;
  const shop = g?.itad_shop ? (g.itad_deal_url ? `<a href="${esc(g.itad_deal_url)}" target="_blank" rel="noopener">${esc(g.itad_shop)}</a>` : esc(g.itad_shop)) : "";
  return `<div class="score pricebox" id="itad-box" data-appid="${g?.appid ?? ""}" ${has || S.itadErr ? "" : 'data-loading="1"'}><div class="muted" style="font-size:13px;font-weight:600">Melhor preço</div>
    ${has ? `${g.itad_price != null ? `<div class="big">${money(g.itad_price, g.itad_currency)}</div>
        <p class="pl">${g.itad_cut ? `<span class="disc">-${g.itad_cut}%</span> ` : ""}${shop ? `na ${shop}` : ""}</p>` : ""}
      ${g.itad_low != null ? `<p class="pl muted">Menor da história: <b>${money(g.itad_low, g.itad_currency)}</b>${g.itad_low_shop ? ` (${esc(g.itad_low_shop)})` : ""}</p>` : ""}`
      : `<p class="pl muted">${S.itadErr ? esc(S.itadErr) : "Buscando preços…"}</p>`}
    <p class="pl"><a href="${esc(itadLink(g, name))}" target="_blank" rel="noopener">${ic("ext")} Histórico no IsThereAnyDeal</a></p></div>`;
}
export async function loadItad(appid, name) {
  try { const [g] = await S.api.prices([appid]); if (g) S.games.set(appid, { ...S.games.get(appid), ...g }); S.itadErr = g && g.itad_price == null && g.itad_low == null ? "O IsThereAnyDeal não tem preço para este jogo." : null; }
  catch (e) { S.itadErr = e.message; }
  // a página pode ser desenhada depois desta resposta: espera a caixa aparecer (até 6 s) e troca o "Buscando…"
  for (let i = 0; i < 30; i++) {
    const box = document.getElementById("itad-box");
    if (box && box.dataset.loading && Number(box.dataset.appid) === appid) box.outerHTML = itadBox({ appid, ...S.games.get(appid) }, name);
    else if (box && !box.dataset.loading && Number(box.dataset.appid) === appid && i > 5) return;
    await new Promise((r) => setTimeout(r, 200));
  }
}

// ------------------------------------------------------------ página do jogo
export async function pageGame(appid) {
  const [ents, owners, g, sess, ach, wish, myLists] = await Promise.all([
    S.api.entries({ appid }), S.api.libraryForGame(appid), S.api.gameDetails(appid), S.api.sessions({ appid, limit: 20 }),
    S.api.achievements(appid), S.api.wants(), S.api.lists({ user_id: S.me.id }),
  ]);
  if (g) S.games.set(appid, g);
  const name = gname(appid, g?.name || ents[0]?.game_name);
  S.names[appid] = name;
  const mine = ents.find((e) => e.user_id === S.me.id);
  const ratings = ents.filter((e) => e.rating).map((e) => e.rating);
  const bins = Array.from({ length: 10 }, (_, i) => ratings.filter((r) => r === (i + 1) / 2).length);
  const mx = Math.max(1, ...bins), totalMin = owners.reduce((a, o) => a + (o.minutes || 0), 0);
  const a = art(appid), omx = owners[0]?.minutes || 1;
  const achBy = new Map(ach.map((x) => [x.user_id, x]));
  const myAch = achBy.get(S.me.id);
  const suggest100 = myAch && myAch.total > 0 && myAch.unlocked === myAch.total && mine?.status !== "platinado";
  const wants = wish.filter((w) => w.appid === appid).map((w) => w.user_id);
  const iWant = wants.includes(S.me.id);
  S.itadErr = null; loadItad(appid, name);
  const inLists = myLists.filter((l) => l.items.some((i) => i.appid === appid)).length;
  const chips = [
    g?.platform ? `<span class="chip-s">${esc(g.platform)}</span>` : "",
    ...(g?.genres || []).slice(0, 4).map((x) => `<span class="chip-s">${esc(x)}</span>`),
    g?.coop ? `<span class="chip-s good">Co-op</span>` : g?.multiplayer ? `<span class="chip-s good">Multijogador</span>` : g?.details_at && appid > 0 ? `<span class="chip-s">Um jogador</span>` : "",
    g?.metacritic ? `<span class="chip-s meta" title="Metacritic">${g.metacritic}</span>` : "",
    g?.release_date ? `<span class="chip-s">${esc(g.release_date)}</span>` : "",
  ].join("");
  return `<section class="hero"><div class="bg" style="background:${a.bg}">${a.svg}${appid > 0 ? `<img src="${headerSrc(appid)}" alt="" onerror="this.remove()">` : ""}</div>
    <div class="in">${cover(appid, name, "lg")}
      <div><h1>${esc(name)}</h1>
        ${chips ? `<div class="chips-s">${chips}</div>` : ""}
        ${g?.description ? `<p class="desc">${esc(g.description)}</p>` : ""}
        <div class="row"><button class="btn pri" data-act="log" data-appid="${appid}">${mine ? ic("edit") + " Editar registro" : ic("plus") + " Registrar"}</button>
          <button class="btn ghost" data-act="recommend" data-appid="${appid}">${ic("send")} Recomendar</button>
          <button class="btn ${iWant ? "pri" : "ghost"}" data-act="want" data-appid="${appid}" data-on="${iWant ? 0 : 1}">${ic("gift")} ${iWant ? "Na sua lista de desejos" : "Quero"}</button>
          <button class="btn ghost" data-act="to-list" data-appid="${appid}">${ic("list")} ${inLists ? `Em ${inLists} lista${inLists > 1 ? "s" : ""}` : "Lista"}</button>
          ${appid > 0 ? `<a class="btn ghost" href="https://store.steampowered.com/app/${appid}" target="_blank" rel="noopener">${ic("ext")} Steam${g?.discount_percent ? ` <span class="disc">-${g.discount_percent}%</span>` : ""}</a>` : ""}</div>
        ${mine ? `<p style="margin:14px 0 0" class="row">Você: ${tag(mine.status)} <span class="stars">${starsText(mine.rating)}</span></p>` : ""}
        ${suggest100 ? `<div class="suggest">${ic("trophy")} Você tem todas as ${myAch.total} conquistas. <button class="btn sm pri" data-act="mark100" data-appid="${appid}">Marcar como 100%</button></div>` : ""}</div>
      <div class="hero-side"><div class="score"><div class="muted" style="font-size:13px;font-weight:600">Nota da família</div>
        <div class="big">${ratings.length ? nf(avg(ratings), 1) : "—"}${ratings.length ? "<span>★</span>" : ""}</div>
        <div class="hist">${bins.map((b, i) => `<div class="${b ? "h" : ""}" style="height:${(b / mx) * 100}%" title="${(i + 1) / 2} ★: ${b}"></div>`).join("")}</div>
        <div class="hist-l"><span>½</span><span>${plural(ratings.length, "avaliação", "avaliações")}</span><span>5</span></div></div>
        ${itadBox({ appid, ...g }, name)}</div>
    </div></section>
  <div class="cols">
    <section><h2>Registros da família <small>${ents.length}</small></h2>
      ${ents.length ? ents.map((e) => entryCard(e, { showGame: false })).join("") : empty("Ninguém da família registrou este jogo ainda.", `<button class="btn pri" data-act="log" data-appid="${appid}">Ser o primeiro</button>`)}
      ${sess.length ? `<h2 style="margin-top:34px">Sessões <small>${sess.length}</small></h2>${sess.map((s) => sessionCard(s, { showGame: false })).join("")}` : ""}
    </section>
    <aside class="side">
      <div class="panel"><h3>Quem tem na Steam</h3>
        ${owners.length ? bars(owners.map((o) => ({ label: `<a href="${L.user(o.user_id)}" class="row nm" style="gap:8px">${avatar(P(o.user_id), "xs")} ${esc(P(o.user_id)?.display_name)}</a>`, pct: ((o.minutes || 0) / omx) * 100, value: hours(o.minutes) })))
          + `<p class="muted" style="margin:14px 0 0;font-size:14px">Somando a família: <b style="color:var(--ink)">${hours(totalMin)}</b>${owners.some((o) => o.minutes_2w) ? ` · ${hours(owners.reduce((n, o) => n + (o.minutes_2w || 0), 0))} nas últimas 2 semanas` : ""}</p>`
          : `<p class="muted" style="margin:0">Ninguém tem este jogo na Steam${appid < 0 ? " (é um jogo de fora da Steam)" : ""}.</p>`}</div>
      ${appid > 0 && owners.length ? `<div class="panel"><div class="row" style="justify-content:space-between;margin-bottom:12px"><h3 style="margin:0">Conquistas</h3>${S.demo ? "" : `<button class="btn sm ghost" data-act="ach" data-appid="${appid}">${ic("sync")} Atualizar</button>`}</div>
        ${ach.filter((x) => x.total > 0).length ? bars(ach.filter((x) => x.total > 0).sort((a, b) => b.unlocked / b.total - a.unlocked / a.total).map((x) => ({ label: `<span class="row nm" style="gap:8px">${avatar(P(x.user_id), "xs")} ${esc(P(x.user_id)?.display_name)}</span>`, pct: (x.unlocked / x.total) * 100, value: `${x.unlocked}/${x.total}`, color: x.unlocked === x.total ? "var(--gold)" : "" })))
          : `<p class="muted" style="margin:0;font-size:14px">${ach.length ? "Este jogo não tem conquistas, ou os perfis estão privados." : "Toque em Atualizar para buscar as conquistas de quem tem o jogo."}</p>`}</div>` : ""}
      ${wants.length ? `<div class="panel"><h3>${ic("gift")} Na lista de desejos</h3><p style="margin:0">${wants.map((u) => `${avatar(P(u), "xs")} ${esc(P(u)?.display_name)}`).join(" &nbsp; ")}</p>
        ${owners.length ? `<p class="muted" style="margin:10px 0 0;font-size:14px">Dica: ${esc(P(owners[0].user_id)?.display_name)} já tem, então dá para jogar pela biblioteca da família.</p>` : ""}</div>` : ""}
    </aside>
  </div>`;
}

// ------------------------------------------------------------ perfil
export const TABS = { diario: "Diário", backlog: "Backlog", jogados: "Jogados", pilha: "Pilha da vergonha", listas: "Listas", steam: "Steam", selos: "Selos" };
export async function pageUser(id, tab) {
  const p = P(id);
  if (!p) return empty("Perfil não encontrado.");
  const [allEnts, lib, sess, acts, lists, recs, allLib, games] = await Promise.all([
    S.api.entries({}), S.api.library(id), S.api.sessions({}), S.api.activity({ kinds: ["status", "played"] }),
    S.api.lists({ user_id: id }), id === S.me.id ? S.api.recsFor(id) : [], S.api.allLibrary(), S.api.allGames(),
  ]);
  for (const g of games) S.games.set(g.appid, g);
  const ents = allEnts.filter((e) => e.user_id === id);
  const stPlay = steamPlaying(lib.map((l) => ({ ...l, user_id: id })), ents);
  const stSet = new Set(stPlay.map((l) => l.appid));
  const count = (s) => ents.filter((e) => e.status === s && !((s === "quero" || s === "pausado") && stSet.has(e.appid))).length + (s === "jogando" ? stPlay.length : 0);
  const rated = ents.filter((e) => e.rating).map((e) => e.rating);
  const totalMin = lib.reduce((a, l) => a + (l.minutes || 0), 0), min2w = lib.reduce((a, l) => a + (l.minutes_2w || 0), 0);
  const playedN = lib.filter((l) => l.minutes > 0).length;
  const favs = ents.filter((e) => e.favorite).slice(0, 4);
  const withStatus = ents.filter((e) => e.status);
  const logged = new Set(ents.map((e) => e.appid));
  const shame = lib.filter((l) => !l.minutes && !logged.has(l.appid));
  const bd = badgeData(id, { entries: allEnts, library: allLib, sessions: sess, activity: acts, games: S.games });
  const got = earned(bd);
  const cmp = id !== S.me.id ? compat(S.me.id, id, allEnts) : null;
  const mySess = sess.filter((s) => s.user_id === id);
  const T = (k, n) => `<a href="${L.user(id, k)}" class="${tab === k ? "on" : ""}">${TABS[k]}${n ? `&nbsp;<span class="muted">${n}</span>` : ""}</a>`;
  let body = "";
  if (tab === "diario") {
    const items = [...ents.map((e) => ({ at: e.updated_at, h: entryCard(e) })), ...mySess.map((s) => ({ at: s.created_at, h: sessionCard(s) }))].sort((a, b) => b.at.localeCompare(a.at));
    body = items.length ? items.map((x) => x.h).join("") : empty("Nada registrado ainda.");
  } else if (tab === "backlog") {
    body = ["jogando", "quero", "pausado"].map((s) => { const l = [...ents.filter((e) => e.status === s && !((s === "quero" || s === "pausado") && stSet.has(e.appid))),
        ...(s === "jogando" ? stPlay.map((x) => ({ appid: x.appid, game_name: x.name })) : [])];
      return `<h2 style="margin-top:8px">${STATUS[s].label} <small>${l.length}</small></h2>` + (l.length ? `<div class="posters" style="margin-bottom:28px">${l.map((e) => poster(e.appid, e.game_name)).join("")}</div>` : `<p class="muted" style="margin:0 0 28px">Vazio.</p>`); }).join("");
  } else if (tab === "jogados") {
    const l = ents.filter((e) => ["zerado", "platinado", "abandonado"].includes(e.status) || (!e.status && e.rating));
    body = l.length ? `<div class="posters">${l.map((e) => poster(e.appid, e.game_name, { badge: badge(e.status), cap: `<span class="stars">${starsText(e.rating)}</span>` })).join("")}</div>` : empty("Nenhum jogo terminado ainda.");
  } else if (tab === "pilha") {
    body = !lib.length ? empty("Importe a biblioteca Steam para ver a pilha.") : shame.length
      ? `<p class="muted" style="margin-top:0">${plural(shame.length, "jogo comprado e nunca aberto", "jogos comprados e nunca abertos")}. Sem julgamentos. Quase.</p>
         <div class="row" style="margin-bottom:18px"><a class="btn" href="#sortear">${ic("dice")} Sortear um da pilha</a></div>
         <div class="posters">${shame.map((l) => poster(l.appid, l.name, { cap: `<button class="lnk" data-act="quick-backlog" data-appid="${l.appid}">+ backlog</button>` })).join("")}</div>`
      : empty("Pilha zerada: todos os jogos já foram abertos. Respeito.");
  } else if (tab === "listas") {
    body = (id === S.me.id ? `<div class="row" style="margin-bottom:18px"><button class="btn pri" data-act="list-new">${ic("plus")} Nova lista</button></div>` : "") + (lists.length ? `<div class="lists">${lists.map(listCard).join("")}</div>` : empty("Nenhuma lista ainda."));
  } else if (tab === "steam") {
    if (!lib.length) body = empty(id === S.me.id ? "Você ainda não importou sua biblioteca da Steam." : "Biblioteca Steam ainda não importada.", id === S.me.id ? `<a class="btn pri" href="#conta">Vincular Steam</a>` : "");
    else { const mx = lib[0].minutes || 1, recent = lib.filter((l) => l.minutes_2w).sort((a, b) => b.minutes_2w - a.minutes_2w);
      body = `<div class="cols"><div><p class="muted" style="margin-top:0">${plural(lib.length, "jogo", "jogos")} · ${hours(totalMin)} no total${p.library_synced_at ? ` · sincronizado ${ago(p.library_synced_at)}` : ""}</p>
        <div class="posters">${lib.map((l) => poster(l.appid, l.name, { cap: hours(l.minutes), right: logged.has(l.appid) ? ic("check", "sm-i") : "" })).join("")}</div></div>
        <div class="side">
          ${recent.length ? `<div class="panel"><h3>Últimas 2 semanas</h3>${bars(recent.slice(0, 6).map((l) => ({ label: `<a class="nm" href="${L.game(l.appid)}">${esc(l.name)}</a>`, pct: (l.minutes_2w / recent[0].minutes_2w) * 100, value: hours(l.minutes_2w), color: "var(--ice)" })))}</div>` : ""}
          <div class="panel"><h3>Onde foram as horas</h3>${bars(lib.slice(0, 8).map((l) => ({ label: `<a class="nm" href="${L.game(l.appid)}">${esc(l.name)}</a>`, pct: (l.minutes / mx) * 100, value: hours(l.minutes) })))}</div></div></div>`; }
  } else if (tab === "selos") {
    body = `<div class="badges">${BADGES.map((b) => { const on = b.test(bd), pr = b.prog?.(bd);
      return `<div class="bdg-card ${on ? "on" : ""}" style="--c:${b.c}"><span class="bdg-ic">${ic(b.icon)}</span><div><b>${b.name}</b><small>${b.desc}</small>
        ${!on && pr ? `<div class="mini-tr"><div style="width:${Math.min(100, (pr[0] / pr[1]) * 100)}%"></div></div><small>${nf(Math.min(pr[0], pr[1]))} de ${pr[1]}</small>` : ""}</div></div>`; }).join("")}</div>`;
  }
  const order = ["platinado", "zerado", "jogando", "pausado", "quero", "abandonado"];
  return `<section class="phead" style="--pc:hsl(${hue(p.id)} 75% 60%)">${avatar(p, "lg")}
      <div><h1>${esc(p.display_name)}</h1>${p.bio ? `<p>${esc(p.bio)}</p>` : ""}
        <div class="links">${p.steam_id ? `<a href="https://steamcommunity.com/profiles/${esc(p.steam_id)}" target="_blank" rel="noopener">${ic("ext")} Steam: ${esc(p.steam_name || p.steam_id)}</a>` : `<span>Steam não vinculada</span>`}
        ${id === S.me.id ? `<a href="#conta">${ic("gear")} Editar perfil</a>` : ""}</div>
        ${got.length ? `<div class="bdg-row">${got.slice(0, 8).map((b) => `<a href="${L.user(id, "selos")}" class="bdg-dot" style="--c:${b.c}" title="${b.name}: ${b.desc}">${ic(b.icon)}</a>`).join("")}</div>` : ""}</div>
      <div class="stats">
        <div class="stat"><b>${count("zerado") + count("platinado")}</b><span>Terminados</span></div>
        <div class="stat"><b>${count("jogando")}</b><span>Jogando</span></div>
        <div class="stat"><b>${count("quero")}</b><span>Backlog</span></div>
        <div class="stat"><b>${rated.length ? nf(avg(rated), 1) : "—"}</b><span>Nota média</span></div>
        <div class="stat"><b>${lib.length ? `${nf(playedN)}<small>/${nf(lib.length)}</small>` : "—"}</b><span>Jogos já abertos</span></div>
        <div class="stat"><b>${lib.length ? nf(totalMin / 60) : "—"}</b><span>Horas na Steam${min2w ? ` · ${nf(min2w / 60)} h em 2 sem.` : ""}</span></div>
      </div>
      ${withStatus.length ? `<div style="grid-column:1/-1"><div class="split">${order.map((s) => { const n = count(s); return n ? `<div style="width:${(n / withStatus.length) * 100}%;background:${STATUS[s].c}" title="${STATUS[s].label}: ${n}"></div>` : ""; }).join("")}</div>
        <div class="legend">${order.filter(count).map((s) => `<span><i style="background:${STATUS[s].c}"></i>${STATUS[s].label} ${count(s)}</span>`).join("")}</div></div>` : ""}
    </section>
    ${cmp ? `<div class="compat"><div class="ring" style="--p:${cmp.score ?? 0}">${cmp.score != null ? cmp.score + "%" : "?"}</div><div><b>Compatibilidade com você</b><span>${cmp.score != null ? `Baseada em ${plural(cmp.n, "jogo", "jogos")} que vocês dois avaliaram. ${cmp.score >= 80 ? "Gosto quase idêntico." : cmp.score >= 60 ? "Bastante em comum." : "Gostos bem diferentes, ótimo para descobrir coisas novas."}` : `Avaliem pelo menos 2 jogos em comum para medir (hoje: ${cmp.n}).`}</span></div></div>` : ""}
    ${recs.length ? `<div class="panel hot" style="margin-top:22px"><h3>${ic("gift")} Recomendados para você</h3>${recs.map(recRow).join("")}</div>` : ""}
    ${favs.length ? `<h2 style="margin-top:30px">Favoritos</h2><div class="favs">${favs.map((e) => poster(e.appid, e.game_name)).join("")}</div>` : ""}
    <nav class="tabs">${T("diario", ents.length + mySess.length)}${T("backlog", count("jogando") + count("quero") + count("pausado"))}${T("jogados")}${T("pilha", lib.length ? shame.length : 0)}${T("listas", lists.length)}${T("steam", lib.length)}${T("selos", `${got.length}/${BADGES.length}`)}</nav>
    ${body}`;
}
export function listCard(l) {
  const four = l.items.slice(0, 4);
  return `<a class="list-card" href="${L.list(l.id)}"><div class="stack-cv">${four.map((i) => cover(i.appid, gname(i.appid, i.game_name), "sm")).join("")}${"<span class='cv sm ghost'></span>".repeat(Math.max(0, 4 - four.length))}</div>
    <b>${esc(l.title)}</b><small>${avatar(P(l.user_id), "xs")} ${esc(P(l.user_id)?.display_name)} · ${plural(l.items.length, "jogo", "jogos")}${l.ranked ? " · ranking" : ""}</small></a>`;
}
