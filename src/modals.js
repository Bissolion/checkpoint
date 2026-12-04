// Janelas: registrar, buscar, sessão, recomendar, listas, desafio.
import { S } from "./state.js";
import { STATUS, PLATFORMS, esc, nf, ic, cover, avatar, gname, P, $, $$, openModal, closeModal, toast, L } from "./ui.js";
import { CHALLENGE_KINDS } from "./logic.js";

const nameOf = async (appid) => S.names[appid] || S.games.get(appid)?.name || (await S.api.game(appid))?.name || `Jogo ${appid}`;

// ------------------------------------------------------------ registrar
export async function openLog(appid, preset = {}) {
  const name = await nameOf(appid);
  const e = { ...((await S.api.myEntry(appid)) || {}), ...preset };
  openModal(`<div class="lhead">${cover(appid, name, "sm")}<div><small>${e.id ? "Editar registro" : "Novo registro"}</small><h3>${esc(name)}</h3></div></div>
    <form data-form="log" data-appid="${appid}" data-name="${esc(name)}" data-id="${esc(e.id || "")}">
      <label class="f">Status</label>
      <div class="spick">
        <label style="--c:var(--mute)"><input type="radio" name="status" value="" ${!e.status ? "checked" : ""}><span>Sem status</span></label>
        ${Object.entries(STATUS).map(([k, s]) => `<label style="--c:${s.c}"><input type="radio" name="status" value="${k}" ${e.status === k ? "checked" : ""}><span>${s.label}</span></label>`).join("")}
      </div>
      <label class="f">Nota</label>
      <div class="row" style="gap:0"><div class="sin" data-value="${e.rating || 0}" role="slider" aria-label="Nota de 0 a 5" aria-valuemin="0" aria-valuemax="5" tabindex="0">${[1, 2, 3, 4, 5].map((i) => `<span class="si"><b data-act="star" data-v="${i - 0.5}"></b>★<b data-act="star" data-v="${i}"></b></span>`).join("")}</div><span class="rv" id="rv"></span>
        <button type="button" class="btn sm ghost" data-act="clear-stars" style="margin-left:auto">Limpar</button></div>
      <label class="f" for="lg-rev">Review</label>
      <textarea id="lg-rev" name="review" maxlength="10000" placeholder="O que você achou? (opcional)">${esc(e.review)}</textarea>
      <div class="row" style="gap:18px;margin-top:6px">
        <label class="chk"><input type="checkbox" name="spoiler" ${e.spoiler ? "checked" : ""}> Contém spoilers</label>
        <label class="chk"><input type="checkbox" name="favorite" ${e.favorite ? "checked" : ""}> Favorito</label>
      </div>
      <div class="row" style="margin-top:20px;justify-content:space-between">
        ${e.id ? `<button type="button" class="btn warn ghost" data-act="del-entry">Apagar registro</button>` : "<span></span>"}
        <button class="btn pri">Salvar</button>
      </div>
    </form>`, "Registrar jogo");
  paintStars();
}
export function paintStars(preview) {
  const box = $(".sin"); if (!box) return;
  const v = preview ?? Number(box.dataset.value);
  [...box.children].forEach((s, i) => { s.className = "si" + (v >= i + 1 ? " f" : v >= i + 0.5 ? " h" : ""); });
  const rv = $("#rv"); if (rv) rv.textContent = v ? nf(v, 1) : "";
  box.setAttribute("aria-valuenow", Number(box.dataset.value));
}

// ------------------------------------------------------------ buscar (com teclado)
export function gameSearch(input, results, onPick) {
  let timer, seq = 0, sel = -1;
  const items = () => $$("a,button", results).filter((x) => x.dataset.pick);
  const mark = () => items().forEach((a, i) => a.classList.toggle("sel", i === sel));
  input.addEventListener("keydown", (ev) => {
    const n = items().length; if (!n) return;
    if (ev.key === "ArrowDown") { sel = (sel + 1) % n; mark(); ev.preventDefault(); }
    if (ev.key === "ArrowUp") { sel = (sel - 1 + n) % n; mark(); ev.preventDefault(); }
    if (ev.key === "Enter") { const it = items()[Math.max(0, sel)]; if (it) { ev.preventDefault(); onPick(Number(it.dataset.pick), it); } }
  });
  results.addEventListener("click", (ev) => { const it = ev.target.closest("[data-pick]"); if (it) { ev.preventDefault(); onPick(Number(it.dataset.pick), it); } });
  input.addEventListener("input", () => {
    clearTimeout(timer); const term = input.value.trim();
    timer = setTimeout(async () => {
      const my = ++seq; sel = -1;
      if (term.length < 2) { results.innerHTML = ""; return; }
      results.innerHTML = `<div class="skel" style="height:52px"></div><div class="skel" style="height:52px"></div>`;
      const t = term.toLowerCase();
      const local = [...S.games.values()].filter((g) => g.appid < 0 && g.name.toLowerCase().includes(t)).slice(0, 4);
      try {
        const r = [...local, ...(await S.api.search(term))];
        if (my !== seq) return;
        results.innerHTML = r.length ? r.map((i) => { S.names[i.appid] = i.name;
          return `<a href="${L.game(i.appid)}" data-pick="${i.appid}" role="option">${cover(i.appid, "", "xs")}<div><b>${esc(i.name)}</b><br><small>${i.appid < 0 ? esc(i.platform || "Fora da Steam") : "Steam"}</small></div><span class="k">${ic("right")}</span></a>`; }).join("")
          : `<p class="muted">Nada encontrado para “${esc(term)}”.</p>`;
      } catch (err) { results.innerHTML = `<p class="err">${esc(err.message)}</p>`; }
    }, 300);
  });
}
export function openSearch() {
  openModal(`<h3 class="mt">Buscar jogo</h3>
    <input type="search" id="q" placeholder="Nome do jogo na loja Steam" autofocus autocomplete="off" aria-label="Nome do jogo" style="margin-top:14px">
    <div class="res" id="results" role="listbox"><p class="muted">Digite pelo menos 2 letras. Setas e Enter escolhem.</p></div>
    <details class="custom"><summary>Jogo fora da Steam? Adicione manualmente</summary>
      <form data-form="custom" class="row" style="margin-top:12px;align-items:end">
        <div style="flex:2;min-width:180px"><label class="f" for="cg-name">Nome</label><input type="text" id="cg-name" name="name" required maxlength="120"></div>
        <div style="flex:1;min-width:150px"><label class="f" for="cg-plat">Plataforma</label><select id="cg-plat" name="platform">${PLATFORMS.map((p) => `<option>${p}</option>`).join("")}</select></div>
        <button class="btn pri">Adicionar</button>
      </form></details>`, "Buscar jogo");
  gameSearch($("#q"), $("#results"), async (appid) => {
    closeModal(); try { await S.api.ensureGame(appid, S.names[appid]); } catch {}
    location.hash = L.game(appid);
  });
}

// ------------------------------------------------------------ sessão
export async function openSession(appid) {
  const name = await nameOf(appid);
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  openModal(`<div class="lhead">${cover(appid, name, "sm")}<div><small>Anotar sessão</small><h3>${esc(name)}</h3></div></div>
    <form data-form="session" data-appid="${appid}" data-name="${esc(name)}">
      <div class="row" style="align-items:end">
        <div style="flex:1;min-width:140px"><label class="f" for="ss-day">Quando</label><input type="date" id="ss-day" name="day" value="${today}" max="${today}" required></div>
        <div style="flex:1;min-width:140px"><label class="f">Quanto tempo</label><div class="dur">${[30, 60, 90, 120, 180, 240].map((m, i) => `<label><input type="radio" name="min" value="${m}" ${i === 1 ? "checked" : ""}><span>${m < 60 ? m + " min" : nf(m / 60, 1) + " h"}</span></label>`).join("")}</div></div>
      </div>
      <label class="f" for="ss-note">Nota rápida</label>
      <textarea id="ss-note" name="note" maxlength="2000" placeholder="O que rolou? (opcional)" style="min-height:80px"></textarea>
      <div class="row" style="justify-content:flex-end;margin-top:18px"><button class="btn pri">Salvar sessão</button></div>
    </form>`, "Anotar sessão");
}

// ------------------------------------------------------------ recomendar
export async function openRecommend(appid) {
  const name = await nameOf(appid);
  const others = Object.values(S.P).filter((p) => p.id !== S.me.id);
  openModal(`<div class="lhead">${cover(appid, name, "sm")}<div><small>Recomendar</small><h3>${esc(name)}</h3></div></div>
    <form data-form="rec" data-appid="${appid}" data-name="${esc(name)}">
      <label class="f">Para quem</label>
      <div class="people">${others.map((p) => `<label class="person"><input type="checkbox" name="to" value="${esc(p.id)}">${avatar(p, "md")}<span>${esc(p.display_name)}</span></label>`).join("")}</div>
      <label class="f" for="rc-note">Por que essa pessoa deveria jogar?</label>
      <textarea id="rc-note" name="note" maxlength="500" placeholder="Opcional" style="min-height:80px"></textarea>
      <div class="row" style="justify-content:flex-end;margin-top:18px"><button class="btn pri">${ic("send")} Enviar</button></div>
    </form>`, "Recomendar jogo");
}

// ------------------------------------------------------------ listas
let EDIT = null;
export async function openListEditor(id) {
  const l = id ? await S.api.list(id) : null;
  EDIT = { id: l?.id || null, items: (l?.items || []).map((i) => ({ appid: i.appid, name: gname(i.appid, i.game_name), note: i.note })) };
  openModal(`<h3 class="mt">${l ? "Editar lista" : "Nova lista"}</h3>
    <form data-form="list">
      <label class="f" for="ls-title">Título</label><input type="text" id="ls-title" name="title" value="${esc(l?.title)}" required maxlength="120" placeholder="Melhores co-ops da família">
      <label class="f" for="ls-desc">Descrição</label><textarea id="ls-desc" name="description" maxlength="2000" style="min-height:70px">${esc(l?.description)}</textarea>
      <label class="chk"><input type="checkbox" name="ranked" ${l?.ranked ? "checked" : ""}> É um ranking (numerado)</label>
      <label class="f" for="ls-q">Adicionar jogos</label>
      <input type="search" id="ls-q" placeholder="Buscar jogo" autocomplete="off">
      <div class="res small" id="ls-res"></div>
      <ol class="edit-items" id="ls-items"></ol>
      <div class="row" style="justify-content:space-between;margin-top:18px">${l ? `<button type="button" class="btn warn ghost" data-act="list-del" data-id="${esc(l.id)}">Apagar lista</button>` : "<span></span>"}<button class="btn pri">Salvar lista</button></div>
    </form>`, "Editar lista", true);
  paintListItems();
  gameSearch($("#ls-q"), $("#ls-res"), (appid) => {
    if (!EDIT.items.some((i) => i.appid === appid)) EDIT.items.push({ appid, name: S.names[appid] });
    $("#ls-q").value = ""; $("#ls-res").innerHTML = ""; paintListItems(); $("#ls-q").focus();
  });
}
export function paintListItems() {
  const ol = $("#ls-items"); if (!ol) return;
  ol.innerHTML = EDIT.items.length ? EDIT.items.map((i, n) => `<li>${cover(i.appid, i.name, "xs")}<b>${esc(i.name)}</b>
    <span class="row" style="gap:2px;margin-left:auto"><button type="button" class="icon-btn" data-act="li-move" data-n="${n}" data-d="-1" aria-label="Subir" ${n === 0 ? "disabled" : ""}>${ic("up")}</button><button type="button" class="icon-btn" data-act="li-move" data-n="${n}" data-d="1" aria-label="Descer" ${n === EDIT.items.length - 1 ? "disabled" : ""}>${ic("down")}</button><button type="button" class="icon-btn" data-act="li-del" data-n="${n}" aria-label="Remover">${ic("x")}</button></span></li>`).join("")
    : `<li class="muted" style="justify-content:center">Nenhum jogo ainda.</li>`;
}
export const listEdit = () => EDIT;

export async function openAddToList(appid) {
  const name = await nameOf(appid);
  const lists = await S.api.lists({ user_id: S.me.id });
  openModal(`<div class="lhead">${cover(appid, name, "sm")}<div><small>Adicionar a uma lista</small><h3>${esc(name)}</h3></div></div>
    <div class="tolist">${lists.map((l) => { const on = l.items.some((i) => i.appid === appid);
      return `<label class="chk row-chk"><input type="checkbox" data-act="list-toggle" data-list="${esc(l.id)}" data-appid="${appid}" data-name="${esc(name)}" ${on ? "checked" : ""}> <b>${esc(l.title)}</b> <small class="muted">${l.items.length} jogos</small></label>`; }).join("") || `<p class="muted">Você ainda não tem listas.</p>`}</div>
    <form data-form="quick-list" data-appid="${appid}" data-name="${esc(name)}" class="row" style="margin-top:14px"><input type="text" name="title" placeholder="Nova lista com este jogo" required maxlength="120" style="flex:1"><button class="btn">${ic("plus")} Criar</button></form>`, "Adicionar a uma lista");
}

// ------------------------------------------------------------ desafio
export function openChallenge() {
  const d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  openModal(`<h3 class="mt">Novo desafio da família</h3>
    <form data-form="challenge">
      <label class="f" for="ch-title">Nome</label><input type="text" id="ch-title" name="title" required maxlength="120" placeholder="Zerar 10 jogos do backlog até o Natal">
      <div class="row" style="align-items:end">
        <div style="flex:2;min-width:180px"><label class="f" for="ch-kind">Tipo</label><select id="ch-kind" name="kind">${Object.entries(CHALLENGE_KINDS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select></div>
        <div style="flex:1;min-width:100px"><label class="f" for="ch-goal">Meta</label><input type="number" id="ch-goal" name="goal" min="1" max="100000" value="10" required></div>
      </div>
      <div class="row" style="align-items:end">
        <div style="flex:1;min-width:140px"><label class="f" for="ch-start">Começa</label><input type="date" id="ch-start" name="starts_at" value="${d(0)}" required></div>
        <div style="flex:1;min-width:140px"><label class="f" for="ch-end">Termina</label><input type="date" id="ch-end" name="ends_at" value="${d(30)}" required></div>
      </div>
      <p class="muted small">O placar conta automaticamente o que a família registra (status, sessões e horas da Steam) entre as datas.</p>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn pri">Criar desafio</button></div>
    </form>`, "Novo desafio");
}
