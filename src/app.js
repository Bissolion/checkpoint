// Checkpoint: inicialização, rotas, ações e formulários.
import { S } from "./state.js";
import { $, $$, esc, ic, LOGO, avatar, toast, closeModal, empty, skel, L, P, plural } from "./ui.js";
import { demoApi } from "./api-demo.js";
import { supaApi } from "./api-supabase.js";
import { pageFeed, renderFeed, pageGame, pageUser, TABS } from "./pages-core.js";
import { pageFamily, renderFamilyList, pageDraw, drawState, updateDrawCount, runDraw, pageLists, pageList, pageRetro, pageNotifs, pageAccount } from "./pages-more.js";
import { openLog, paintStars, openSearch, openSession, openRecommend, openListEditor, paintListItems, listEdit, openAddToList, openChallenge } from "./modals.js";

const CONFIG = Object.assign({ SUPABASE_URL: "", SUPABASE_KEY: "", APP_NAME: "Checkpoint" }, window.CHECKPOINT_CONFIG || {});
S.config = CONFIG;
S.demo = !CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_KEY;
document.title = CONFIG.APP_NAME;

// ------------------------------------------------------------ rotas (#nome simples)
function parseHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  let m;
  if ((m = h.match(/^jogo-(-?\d+)$/))) return { page: "jogo", appid: Number(m[1]) };
  if ((m = h.match(/^u-(.+?)(?:-(diario|backlog|jogados|pilha|listas|steam|selos))?$/))) return { page: "u", id: m[1], tab: m[2] || "diario" };
  if ((m = h.match(/^lista-(.+)$/))) return { page: "lista", id: m[1] };
  if ((m = h.match(/^retro(?:-(.+?))?(?:-(\d{4}))?$/))) return { page: "retro", who: m[1] || S.me.id, year: m[2] ? Number(m[2]) : null };
  if (["familia", "conta", "sortear", "listas", "notificacoes"].includes(h)) return { page: h };
  return { page: "feed" };
}
let routeSeq = 0, CUR = { page: "feed" };
async function route() {
  if (!S.me) return;
  const r = parseHash(), my = ++routeSeq;
  CUR = r;
  const key = r.page === "u" && r.id === S.me.id ? "me" : r.page === "lista" ? "listas" : r.page;
  $$("[data-r]").forEach((a) => a.classList.toggle("on", a.dataset.r === key));
  if (!$("#view").innerHTML.trim()) $("#view").innerHTML = skel(3);
  let html;
  try {
    html = r.page === "jogo" ? await pageGame(r.appid)
      : r.page === "u" ? await pageUser(r.id, TABS[r.tab] ? r.tab : "diario")
      : r.page === "familia" ? await pageFamily()
      : r.page === "sortear" ? await pageDraw()
      : r.page === "listas" ? await pageLists()
      : r.page === "lista" ? await pageList(r.id)
      : r.page === "retro" ? await pageRetro(r.who, r.year)
      : r.page === "notificacoes" ? await pageNotifs()
      : r.page === "conta" ? await pageAccount()
      : await pageFeed();
  } catch (err) {
    console.error(err);
    html = empty(`Algo deu errado: ${esc(err.message || err)}`, `<button class="btn" onclick="location.reload()">Recarregar</button>`);
  }
  if (my !== routeSeq) return;
  const apply = () => {
    $("#view").innerHTML = html;
    if (r.page === "familia") renderFamilyList();
    if (r.page === "sortear") updateDrawCount();
    if (r.page === "conta") paintInstall();
    window.scrollTo(0, 0);
  };
  if (document.startViewTransition && !S.reduce) { try { document.startViewTransition(apply); } catch { apply(); } } else apply();
}
S.route = route;
window.addEventListener("hashchange", route);

// ------------------------------------------------------------ casca
function renderShell() {
  $("#app").innerHTML = `${S.demo ? `<div class="demo">Modo demonstração com dados de exemplo, guardados só neste navegador.</div>` : ""}
    <header class="top"><div class="in">
      <a class="logo" href="#">${LOGO}<span class="hide-s">${esc(CONFIG.APP_NAME)}</span></a>
      <nav class="nav"><a href="#" data-r="feed">${ic("home")} Feed</a><a href="#familia" data-r="familia">${ic("users")} Família</a><a href="#sortear" data-r="sortear">${ic("dice")} Sortear</a><a href="#listas" data-r="listas">${ic("list")} Listas</a><a href="${L.user(S.me.id)}" data-r="me">${ic("user")} Perfil</a></nav>
      <button class="sbox" data-act="search" aria-label="Buscar jogo">${ic("search")}<span>Buscar jogo</span><kbd>/</kbd></button>
      <button class="btn pri hide-s" data-act="search">${ic("plus")} Registrar</button>
      <a class="bell" href="#notificacoes" data-r="notificacoes" aria-label="Notificações">${ic("bell")}<span class="dot" id="bell-n" hidden></span></a>
      <a class="me-link" href="#conta" aria-label="Sua conta">${avatar(P(S.me.id), "md")}</a>
    </div></header>
    <main id="view"></main>
    <nav class="bnav"><a href="#" data-r="feed">${ic("home")}Feed</a><a href="#familia" data-r="familia">${ic("users")}Família</a><a href="#" data-act="search" class="plus" aria-label="Registrar">${ic("plus")}</a><a href="#sortear" data-r="sortear">${ic("dice")}Sortear</a><a href="${L.user(S.me.id)}" data-r="me">${ic("user")}Perfil</a></nav>`;
  paintBell();
}
function paintBell() {
  const b = $("#bell-n"); if (!b) return;
  b.hidden = !S.unread; b.textContent = S.unread > 9 ? "9+" : S.unread;
}
S.paintBell = paintBell;

// ------------------------------------------------------------ ações
const entryOf = (t) => t.closest("[data-entry]");
const ACTS = {
  close: closeModal,
  "close-bg": (t, ev) => { if (ev.target === t) closeModal(); },
  search: (t, ev) => { ev.preventDefault(); openSearch(); },
  reveal: (t) => { const p = document.createElement("p"); p.className = "rev"; p.innerHTML = t.querySelector(".rev").innerHTML; t.replaceWith(p); },
  log: (t) => openLog(Number(t.dataset.appid)),
  session: (t) => openSession(Number(t.dataset.appid)),
  recommend: (t) => openRecommend(Number(t.dataset.appid)),
  "to-list": (t) => openAddToList(Number(t.dataset.appid)),
  shelf: (t) => { const s = $("#shelf"); if (s) s.scrollBy({ left: Number(t.dataset.d) * s.clientWidth * 0.8, behavior: S.reduce ? "auto" : "smooth" }); },
  ff: (t) => { S.feedFilter = t.dataset.k; $$('[data-act="ff"]').forEach((c) => c.classList.toggle("on", c === t)); $("#feed").innerHTML = renderFeed(); },
  refresh: () => route(),
  star: (t, ev) => { ev.preventDefault(); const box = t.closest(".sin"), v = Number(t.dataset.v); box.dataset.value = Number(box.dataset.value) === v ? 0 : v; paintStars(); },
  "clear-stars": () => { $(".sin").dataset.value = 0; paintStars(); },
  "del-entry": async (t) => {
    if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "Toque de novo para apagar"; return; }
    await S.api.deleteEntry($('form[data-form="log"]').dataset.id); closeModal(); toast("Registro apagado"); route();
  },
  like: async (t) => {
    const on = !t.classList.contains("liked"), n = $("span", t);
    t.classList.toggle("liked", on); t.setAttribute("aria-pressed", on);
    n.textContent = Math.max(0, (parseInt(n.textContent) || 0) + (on ? 1 : -1)) || "";
    await S.api.like(entryOf(t).dataset.entry, on);
  },
  react: async (t) => {
    const on = !t.classList.contains("on"), b = $("b", t), c = Math.max(0, (parseInt(b?.textContent) || 0) + (on ? 1 : -1));
    t.classList.toggle("on", on); t.setAttribute("aria-pressed", on);
    if (b) b.textContent = c || ""; else if (c) t.insertAdjacentHTML("beforeend", `<b>${c}</b>`);
    await S.api.react(entryOf(t).dataset.entry, t.dataset.k, on);
  },
  comments: async (t) => {
    const card = entryOf(t), box = $(".coms", card);
    if (!box.hidden) { box.hidden = true; return; }
    box.hidden = false; await renderComments(card.dataset.entry, box);
  },
  "del-comment": async (t) => { const card = entryOf(t); await S.api.deleteComment(t.dataset.id); await renderComments(card.dataset.entry, $(".coms", card)); },
  "del-session": async (t) => { await S.api.deleteSession(t.dataset.id); toast("Sessão apagada"); route(); },
  logout: async () => { await S.api.signOut(); if (S.demo) { toast("Demonstração reiniciada"); location.hash = ""; await boot(); } },
  sync: async (t) => {
    t.disabled = true; t.innerHTML = `${ic("sync", "spin")} Sincronizando…`;
    try { const r = await S.api.steamSync(); await loadProfiles(); toast(`${plural(r.count, "jogo", "jogos")} · ${r.played ? plural(r.played, "jogo com horas novas", "jogos com horas novas") : "nenhuma hora nova"}${r.wishlist ? ` · ${r.wishlist} na wishlist` : ""}`, 5000); route(); }
    catch (err) { t.disabled = false; t.innerHTML = `${ic("sync")} Tentar de novo`; toast(err.message, 7000); }
  },
  "steam-link": async (t) => {
    const d = JSON.parse(t.dataset.info); t.disabled = true;
    try { await S.api.updateProfile({ steam_id: d.steamid, steam_name: d.name, ...(d.avatar ? { avatar_url: d.avatar } : {}) });
      await loadProfiles(); renderShell(); toast("Steam vinculada. Agora sincronize seus jogos."); route(); }
    catch (err) { t.disabled = false; toast(err.message, 6000); }
  },
  "rec-ok": async (t) => {
    const appid = Number(t.dataset.appid), mine = await S.api.myEntry(appid);
    if (!mine?.status) await S.api.saveEntry({ appid, name: S.names[appid] || `Jogo ${appid}`, status: "quero", rating: mine?.rating ?? null, review: mine?.review ?? null, spoiler: !!mine?.spoiler, favorite: !!mine?.favorite });
    await S.api.setRec(t.dataset.id, "aceita"); toast("Foi para o seu backlog"); t.closest(".rec")?.remove();
  },
  "rec-no": async (t) => { await S.api.setRec(t.dataset.id, "dispensada"); t.closest(".rec")?.remove(); },
  "quick-backlog": async (t, ev) => {
    ev.preventDefault(); const appid = Number(t.dataset.appid);
    await S.api.saveEntry({ appid, name: S.names[appid], status: "quero", rating: null, review: null, spoiler: false, favorite: false });
    t.replaceWith(Object.assign(document.createElement("span"), { textContent: "no backlog", className: "muted" }));
  },
  mark100: async (t) => {
    const appid = Number(t.dataset.appid), e = (await S.api.myEntry(appid)) || {};
    await S.api.saveEntry({ appid, name: S.names[appid], status: "platinado", rating: e.rating ?? null, review: e.review ?? null, spoiler: !!e.spoiler, favorite: !!e.favorite });
    toast("100%! Parabéns."); route();
  },
  ach: async (t) => { t.disabled = true; t.innerHTML = `${ic("sync", "spin")} Buscando…`; try { await S.api.achievements(Number(t.dataset.appid), true); route(); } catch (err) { t.disabled = false; toast(err.message, 6000); } },
  "list-new": () => openListEditor(null),
  "list-edit": (t) => openListEditor(t.dataset.id),
  "list-del": async (t) => {
    if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "Toque de novo para apagar"; return; }
    await S.api.deleteList(t.dataset.id); closeModal(); toast("Lista apagada"); location.hash = "#listas";
  },
  "li-move": (t) => { const E = listEdit(), n = Number(t.dataset.n), d = Number(t.dataset.d); [E.items[n], E.items[n + d]] = [E.items[n + d], E.items[n]]; paintListItems(); },
  "li-del": (t) => { listEdit().items.splice(Number(t.dataset.n), 1); paintListItems(); },
  "list-toggle": async (t) => { await S.api.toggleListItem(t.dataset.list, Number(t.dataset.appid), t.dataset.name, t.checked); toast(t.checked ? "Adicionado à lista" : "Removido da lista"); },
  "chal-new": () => openChallenge(),
  "chal-del": async (t) => {
    if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "confirmar"; return; }
    await S.api.deleteChallenge(t.dataset.id); route();
  },
  "draw-person": (t) => {
    const D = drawState(), id = t.dataset.id;
    D.people = D.people.includes(id) ? D.people.filter((x) => x !== id) : [...D.people, id];
    if (!D.people.length) D.people = [S.me.id];
    $$('[data-act="draw-person"]').forEach((b) => { const on = D.people.includes(b.dataset.id); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    if (D.people.length > 1 && !D.mp) { D.mp = true; syncTogs(); }
    updateDrawCount();
  },
  "draw-tog": (t) => {
    const D = drawState(), k = t.dataset.k;
    if (k === "mode") D.mode = D.mode === "todos" ? "um" : "todos"; else D[k] = !D[k];
    syncTogs(); updateDrawCount();
  },
  "draw-go": () => runDraw(),
  "draw-play": async (t) => {
    const appid = Number(t.dataset.appid), e = (await S.api.myEntry(appid)) || {};
    await S.api.saveEntry({ appid, name: S.names[appid], status: "jogando", rating: e.rating ?? null, review: e.review ?? null, spoiler: !!e.spoiler, favorite: !!e.favorite });
    toast("Bom jogo!"); location.hash = L.game(appid);
  },
  install: async () => {
    if (window.__installPrompt) { window.__installPrompt.prompt(); await window.__installPrompt.userChoice.catch(() => {}); window.__installPrompt = null; paintInstall(); }
    else toast("Use o menu do navegador: Instalar app / Adicionar à tela inicial.", 5000);
  },
};
function syncTogs() {
  const D = drawState();
  $$('[data-act="draw-tog"]').forEach((b) => { const k = b.dataset.k, on = k === "mode" ? D.mode === "todos" : !!D[k]; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); });
}
function paintInstall() {
  const b = $("#install-btn"); if (!b) return;
  const standalone = matchMedia("(display-mode: standalone)").matches;
  if (standalone) { b.disabled = true; b.textContent = "Já instalado"; }
}
async function renderComments(entryId, box) {
  box.innerHTML = `<div class="skel" style="height:30px;margin:4px 0"></div>`;
  const list = await S.api.comments(entryId);
  box.innerHTML = list.map((c) => `<div class="com">${avatar(P(c.user_id), "xs")}<div><b>${esc(P(c.user_id)?.display_name)}</b>${esc(c.body)}
      ${c.user_id === S.me.id ? `<button class="lnk" data-act="del-comment" data-id="${esc(c.id)}">apagar</button>` : ""}</div></div>`).join("") +
    `<form class="cform" data-form="comment"><input type="text" name="body" placeholder="Escreva um comentário" maxlength="2000" required aria-label="Comentário"><button class="btn sm pri">Enviar</button></form>`;
  $("input", box).focus();
}

// ------------------------------------------------------------ formulários
const keep = (e = {}) => ({ rating: e.rating ?? null, review: e.review ?? null, spoiler: !!e.spoiler, favorite: !!e.favorite });
const FORMS = {
  async log(f) {
    const fd = new FormData(f), rating = Number($(".sin", f).dataset.value) || null, status = fd.get("status") || null, review = (fd.get("review") || "").trim() || null;
    if (!status && !rating && !review) { toast("Escolha um status, dê uma nota ou escreva algo."); return; }
    $("button.pri", f).disabled = true;
    await S.api.saveEntry({ appid: Number(f.dataset.appid), name: f.dataset.name, status, rating, review, spoiler: !!fd.get("spoiler"), favorite: !!fd.get("favorite") });
    closeModal(); toast(status === "zerado" || status === "platinado" ? "Parabéns pelo jogo terminado!" : "Salvo"); route();
  },
  async comment(f) {
    const body = new FormData(f).get("body").trim(); if (!body) return;
    const card = entryOf(f);
    await S.api.addComment(card.dataset.entry, body);
    await renderComments(card.dataset.entry, $(".coms", card));
    const n = $('[data-act="comments"] span', card); n.textContent = (parseInt(n.textContent) || 0) + 1;
  },
  async profile(f) {
    const fd = new FormData(f);
    await S.api.updateProfile({ display_name: fd.get("display_name").trim(), bio: fd.get("bio").trim() || null });
    await loadProfiles(); renderShell(); toast("Perfil salvo"); route();
  },
  async steam(f) {
    const out = $("#steam-found"); out.innerHTML = `<div class="skel" style="height:56px"></div>`;
    try {
      const d = await S.api.steamResolve(new FormData(f).get("steam"));
      out.innerHTML = `<div class="row found">${avatar({ id: d.steamid, display_name: d.name, avatar_url: d.avatar }, "md")}<div><b>${esc(d.name)}</b><br><small class="muted">${d.public ? "Perfil público" : "Perfil privado: a importação pode falhar"}</small></div>
        <button type="button" class="btn pri sm" data-act="steam-link" data-info="${esc(JSON.stringify(d))}" style="margin-left:auto">Vincular</button></div>`;
    } catch (err) { out.innerHTML = `<p class="err">${esc(err.message)}</p>`; }
  },
  async custom(f) {
    const fd = new FormData(f), name = fd.get("name").trim(); if (!name) return;
    const appid = await S.api.createCustomGame(name, fd.get("platform"));
    S.names[appid] = name; S.games.set(appid, { appid, name, platform: fd.get("platform"), genres: [] });
    closeModal(); location.hash = L.game(appid); setTimeout(() => openLog(appid), 400);
  },
  async session(f) {
    const fd = new FormData(f);
    await S.api.addSession({ appid: Number(f.dataset.appid), name: f.dataset.name, played_on: fd.get("day"), minutes: Number(fd.get("min")), note: (fd.get("note") || "").trim() || null });
    closeModal(); toast("Sessão anotada"); route();
  },
  async rec(f) {
    const fd = new FormData(f), to = fd.getAll("to"), note = (fd.get("note") || "").trim() || null;
    if (!to.length) { toast("Escolha pelo menos uma pessoa."); return; }
    for (const u of to) await S.api.recommend(u, Number(f.dataset.appid), f.dataset.name, note);
    closeModal(); toast(to.length > 1 ? "Recomendações enviadas" : `Recomendado para ${P(to[0])?.display_name}`);
  },
  async list(f) {
    const fd = new FormData(f), E = listEdit();
    const id = await S.api.saveList({ id: E.id, title: fd.get("title").trim(), description: (fd.get("description") || "").trim() || null, ranked: !!fd.get("ranked"), items: E.items });
    closeModal(); toast("Lista salva"); if (location.hash === L.list(id)) route(); else location.hash = L.list(id);
  },
  async "quick-list"(f) {
    const title = new FormData(f).get("title").trim(); if (!title) return;
    const appid = Number(f.dataset.appid);
    const id = await S.api.saveList({ title, description: null, ranked: false, items: [{ appid, name: f.dataset.name }] });
    closeModal(); toast("Lista criada"); location.hash = L.list(id);
  },
  async challenge(f) {
    const fd = new FormData(f), c = Object.fromEntries(fd);
    if (c.ends_at < c.starts_at) { toast("A data final precisa ser depois do início."); return; }
    await S.api.saveChallenge({ title: c.title.trim(), kind: c.kind, goal: Number(c.goal), starts_at: c.starts_at, ends_at: c.ends_at });
    closeModal(); toast("Desafio criado. Boa sorte, família!"); route();
  },
  async login(f) {
    const fd = new FormData(f), err = $(".err", f), btn = $("button.pri", f);
    err.textContent = ""; btn.disabled = true;
    try {
      if (f.dataset.mode === "signup") await S.api.signUp(fd.get("email").trim(), fd.get("password"), fd.get("name").trim());
      else await S.api.signIn(fd.get("email").trim(), fd.get("password"));
      await boot();
    } catch (e) {
      const m = String(e.message || e);
      err.textContent = /Invalid login/i.test(m) ? "E-mail ou senha incorretos." : /already registered/i.test(m) ? "Esse e-mail já tem conta. Use Entrar." : /Signups not allowed/i.test(m) ? "Novos cadastros estão fechados. Fale com quem criou o site." : m;
      btn.disabled = false;
    }
  },
};

// ------------------------------------------------------------ eventos globais
const fail = (err) => { console.error(err); toast(err?.message || String(err), 6000); };
document.addEventListener("click", (ev) => {
  const link = ev.target.closest('a[href^="#jogo-"]');
  if (link && !S.reduce) { $$(".cv").forEach((c) => (c.style.viewTransitionName = "")); const c = link.querySelector(".cv"); if (c && !link.closest(".hero")) c.style.viewTransitionName = "cover"; }
  const t = ev.target.closest("[data-act]"); if (!t || !ACTS[t.dataset.act]) return;
  if (t.tagName === "A" && t.dataset.act !== "close-bg") ev.preventDefault();
  Promise.resolve(ACTS[t.dataset.act](t, ev)).catch(fail);
});
document.addEventListener("submit", (ev) => {
  const f = ev.target.closest("[data-form]"); if (!f || !FORMS[f.dataset.form]) return;
  ev.preventDefault();
  Promise.resolve(FORMS[f.dataset.form](f)).catch((e) => { $$("button:disabled", f).forEach((b) => (b.disabled = false)); fail(e); });
});
document.addEventListener("input", (ev) => { if (ev.target.closest('[data-chg="fam"]')) renderFamilyList(); });
document.addEventListener("change", (ev) => {
  const t = ev.target;
  if (t.closest('[data-chg="fam"]')) renderFamilyList();
  if (t.id === "draw-genre") { drawState().genre = t.value; updateDrawCount(); }
  if (t.closest('[data-chg="retro"]')) location.hash = `#retro-${$("#retro-who").value}-${$("#retro-year").value}`;
});
document.addEventListener("pointerover", (ev) => { const b = ev.target.closest(".sin b"); if (b) paintStars(Number(b.dataset.v)); });
document.addEventListener("pointerout", (ev) => { if (ev.target.closest(".sin")) paintStars(); });
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && $("#modal").innerHTML) closeModal();
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (S.me && !typing && (ev.key === "/" || ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k"))) { ev.preventDefault(); openSearch(); }
  const sin = ev.target.closest?.(".sin");
  if (sin && (ev.key === "ArrowRight" || ev.key === "ArrowLeft")) { ev.preventDefault(); sin.dataset.value = Math.min(5, Math.max(0, Number(sin.dataset.value) + (ev.key === "ArrowRight" ? 0.5 : -0.5))); paintStars(); }
  if (ev.key === "Enter" && ev.target.matches?.('[data-act="reveal"]')) ev.target.click();
});

// ------------------------------------------------------------ tempo real
function onLive(table, row) {
  if (table === "notifications") {
    if (row.user_id !== S.me.id) return;
    S.unread++; paintBell();
    const who = P(row.actor_id)?.display_name;
    toast(who ? `${who} interagiu com você` : "Nova notificação");
    return;
  }
  if (row.user_id === S.me.id || row.from_user === S.me.id) return;
  if (CUR.page === "feed") { const pill = $("#new-pill"); if (pill) pill.hidden = false; }
}

// ------------------------------------------------------------ PWA
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); window.__installPrompt = e; });
function registerSW() {
  try {
    if (S.demo && window.top !== window) return;
    if ("serviceWorker" in navigator && location.protocol === "https:" && window.top === window) navigator.serviceWorker.register("sw.js").catch(() => {});
  } catch (_) {}
}

// ------------------------------------------------------------ login e boot
async function loadProfiles() { S.P = {}; for (const p of await S.api.profiles()) S.P[p.id] = p; }
function loginScreen(mode = "login") {
  $("#app").innerHTML = `<div class="login panel">
    <div class="logo">${LOGO}${esc(CONFIG.APP_NAME)}</div>
    <p class="muted center" style="margin:0 0 8px">Os jogos da família, num lugar só.</p>
    <form data-form="login" data-mode="${mode}">
      ${mode === "signup" ? `<label class="f" for="lg-name">Seu nome</label><input type="text" id="lg-name" name="name" required maxlength="40" autocomplete="nickname">` : ""}
      <label class="f" for="lg-email">E-mail</label><input type="email" id="lg-email" name="email" required autocomplete="email">
      <label class="f" for="lg-pass">Senha</label><input type="password" id="lg-pass" name="password" required minlength="6" autocomplete="${mode === "signup" ? "new-password" : "current-password"}">
      <button class="btn pri" style="width:100%;margin-top:20px">${mode === "signup" ? "Criar conta" : "Entrar"}</button>
      <div class="err" role="alert"></div>
    </form>
    <p class="muted center" style="font-size:15px;margin:18px 0 0">${mode === "signup" ? "Já tem conta?" : "Primeira vez?"} <a href="#" id="sw" style="color:var(--acc);font-weight:700">${mode === "signup" ? "Entrar" : "Criar conta"}</a></p>
  </div>`;
  $("#sw").onclick = (e) => { e.preventDefault(); loginScreen(mode === "signup" ? "login" : "signup"); };
}
let subscribed = false;
async function boot() {
  S.me = await S.api.me();
  if (!S.me) { loginScreen(); return; }
  await loadProfiles();
  if (!P(S.me.id)) {
    $("#app").innerHTML = `<div class="login panel"><p>Sua conta existe, mas o perfil não foi criado. O schema.sql foi executado no Supabase antes do cadastro?</p><button class="btn" data-act="logout">Sair</button></div>`;
    return;
  }
  const games = await S.api.allGames().catch(() => []);
  for (const g of games) { S.games.set(g.appid, g); S.names[g.appid] = g.name; }
  S.unread = await S.api.unreadCount().catch(() => 0);
  renderShell();
  if (!subscribed) { subscribed = true; try { S.api.subscribe(onLive); } catch (_) {} }
  await route();
}

(async () => {
  try {
    if (S.demo) S.api = demoApi();
    else {
      const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm");
      S.api = supaApi(createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY));
      S.api.onAuth((ev) => { if (ev === "SIGNED_OUT") { S.me = null; loginScreen(); } });
    }
    registerSW();
    await boot();
  } catch (err) {
    console.error(err);
    $("#app").innerHTML = `<div class="login panel"><p class="err">Não consegui iniciar: ${esc(err.message || err)}</p><p class="muted">Confira SUPABASE_URL e SUPABASE_KEY no topo do index.html.</p></div>`;
  }
})();
