// Utilidades de interface: formatação, ícones, capas geradas, avatares, modais.
import { S } from "./state.js";

export const CDN = "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps";

export const STATUS = {
  jogando:   { label: "Jogando",     verb: "está jogando",       c: "#5ab8ff" },
  quero:     { label: "Quero jogar", verb: "pôs no backlog",     c: "#c59bff" },
  pausado:   { label: "Pausado",     verb: "pausou",             c: "#a9b1bb" },
  zerado:    { label: "Zerado",      verb: "zerou",              c: "#4fd18b" },
  platinado: { label: "100%",        verb: "fez 100% em",        c: "#ffc53d" },
  abandonado:{ label: "Abandonei",   verb: "abandonou",          c: "#ff6b5e" },
};
export const DONE = ["zerado", "platinado"];
export const REACTIONS = {
  concordo: { e: "👍", label: "Concordo" },
  discordo: { e: "👎", label: "Discordo" },
  haha:     { e: "😂", label: "Haha" },
  uau:      { e: "🤯", label: "Uau" },
};
export const PLATFORMS = ["Nintendo Switch", "PlayStation", "Xbox / Game Pass", "Epic Games", "GOG", "Celular", "Outro"];

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const nl = (s) => esc(s).replace(/\n/g, "<br>");
export const nf = (n, d = 0) => Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: d });
export const hours = (m) => (!m ? "—" : m < 60 ? `${m} min` : `${nf(m / 60, m < 600 ? 1 : 0)} h`);
export const starsText = (r) => (r ? "★".repeat(Math.floor(r)) + (r % 1 ? "½" : "") : "");
export const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
export const brl = (cents) => (cents == null ? "" : (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
export const money = (v, cur = "BRL") => (v == null ? "" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: cur || "BRL" }));
export const itadLink = (g, name) => g?.itad_url || `https://isthereanydeal.com/search/?q=${encodeURIComponent(name || g?.name || "")}`;
export const plural = (n, one, many) => `${nf(n)} ${n === 1 ? one : many}`;
export function ago(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return "agora";
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 7) return `há ${Math.floor(s / 86400)} d`;
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}
export function dayLabel(d) {
  const t = new Date(); const x = new Date(d + (d.length === 10 ? "T12:00:00" : ""));
  const diff = Math.round((new Date(t.toDateString()) - new Date(x.toDateString())) / 864e5);
  return diff === 0 ? "hoje" : diff === 1 ? "ontem" : x.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}
export function toast(msg, ms = 2800) {
  $$(".toast").forEach((t) => t.remove());
  const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), ms);
}
export function hue(str) { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }

// ------------------------------------------------------------ ícones
const IP = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.7.8 2.8 2.6 3 5.2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  heart: '<path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.4 3.6 4 7 4c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.4 0 5.6 3.4 4.3 6.8C19.5 15.4 12 20 12 20z"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  left: '<path d="M15 18l-6-6 6-6"/>', right: '<path d="M9 18l6-6-6-6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.7-4.4L3 9M4 13a8 8 0 0 0 14.7 4.4L21 15"/><path d="M3 4v5h5M21 20v-5h-5"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><circle cx="16" cy="16" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="16" cy="8" r="1.3" fill="currentColor"/><circle cx="8" cy="16" r="1.3" fill="currentColor"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  gift: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1.5S9 8 12 8zm0 0c2-4 6-4 6-1.5S15 8 12 8z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M10 14h4l1 4H9zM8 21h8"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>',
  send: '<path d="M4 12l16-8-6 16-3-7z"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  gamepad: '<path d="M7 8h10a5 5 0 0 1 4.6 7l-.7 1.6a2.4 2.4 0 0 1-4 .6L15 15H9l-1.9 2.2a2.4 2.4 0 0 1-4-.6L2.4 15A5 5 0 0 1 7 8z"/><path d="M8 11v3M6.5 12.5h3M15.5 12h.01M18 13.5h.01"/>',
};
export const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IP[n] || ""}</svg>`;
export const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="5" width="7" height="22" rx="2" fill="#ff5d4b"/><rect x="12" y="8" width="7" height="19" rx="2" fill="#ffc53d"/><rect x="21.5" y="4" width="7" height="23" rx="2" fill="#8fd0ff" transform="rotate(8 25 15)"/><rect x="1" y="27" width="30" height="2.5" rx="1.2" fill="#f3eee8"/></svg>`;

// ------------------------------------------------------------ capas geradas
const ART = new Map();
export function art(appid) {
  if (ART.has(appid)) return ART.get(appid);
  let s = (Math.abs(Number(appid)) * 2654435761 >>> 0) % 2147483647 || 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r(); r();
  const h = Math.floor(r() * 360), h2 = (h + 30 + Math.floor(r() * 140)) % 360, k = Math.floor(r() * 5);
  let g = "";
  if (k === 0) {
    g += `<circle cx="${28 + r() * 44}" cy="${38 + r() * 16}" r="${15 + r() * 10}" fill="hsl(${h2} 95% 72%)"/>`;
    for (let i = 0; i < 3; i++) { const y = 92 + i * 20; g += `<path d="M0 ${y}L${18 + r() * 25} ${y - 26 - r() * 22}L${45 + r() * 15} ${y - 8}L${68 + r() * 15} ${y - 34 - r() * 18}L100 ${y - 6}V150H0Z" fill="hsl(${h} ${55 - i * 12}% ${32 - i * 9}%)"/>`; }
  } else if (k === 1) {
    for (let i = 6; i > 0; i--) g += `<circle cx="${50 + (r() - .5) * 8}" cy="62" r="${i * 11}" fill="hsl(${i % 2 ? h : h2} 75% ${18 + i * 8}%)"/>`;
  } else if (k === 2) {
    for (let i = 0; i < 9; i++) g += `<rect x="${-70 + i * 24}" y="-40" width="${7 + r() * 12}" height="240" transform="rotate(28 50 75)" fill="hsl(${i % 2 ? h2 : h} 85% ${42 + r() * 26}%)" opacity=".9"/>`;
  } else if (k === 3) {
    for (let x = 0; x < 6; x++) for (let y = 0; y < 9; y++) if (r() > .3) g += `<circle cx="${9 + x * 16.5}" cy="${8 + y * 16}" r="${1.5 + r() * 5.5}" fill="hsl(${r() > .5 ? h : h2} 90% ${55 + r() * 20}%)"/>`;
  } else {
    for (let i = 0; i < 3; i++) g += `<polygon points="${r() * 100},${r() * 90} ${r() * 100},${40 + r() * 100} ${r() * 100},${r() * 150}" fill="hsl(${i % 2 ? h2 : h} 80% ${40 + i * 12}%)" opacity=".85"/>`;
  }
  const out = { h, bg: `linear-gradient(165deg,hsl(${h} 65% 34%),hsl(${h2} 70% 12%))`, svg: `<svg viewBox="0 0 100 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${g}</svg>` };
  ART.set(appid, out); return out;
}
// Capa: 1) endereço guardado (cover_url)  2) endereço padrão da Steam  3) imagem horizontal da loja  4) arte gerada.
// Quando a Steam não tem a capa no endereço padrão, o site pede o endereço certo à função (em lote) e troca a imagem.
const coverSrc = (appid) => S.games.get(appid)?.cover_url || `${CDN}/${appid}/library_600x900.jpg`;
export const headerSrc = (appid) => S.games.get(appid)?.header_url || `${CDN}/${appid}/header.jpg`;
const askCovers = new Set(), askedCovers = new Set();
let coverTimer = null;
function queueCover(appid) {
  if (S.demo || askedCovers.has(appid) || S.games.get(appid)?.assets_at) return;
  askedCovers.add(appid); askCovers.add(appid);
  clearTimeout(coverTimer);
  coverTimer = setTimeout(async () => {
    const ids = [...askCovers]; askCovers.clear();
    try {
      for (const c of await S.api.covers(ids)) {
        S.games.set(c.appid, { ...(S.games.get(c.appid) || { appid: c.appid }), ...c });
        if (!c.cover_url && !c.header_url) continue;
        document.querySelectorAll(`.cv[data-appid="${c.appid}"]`).forEach((cv) => {
          cv.querySelector("img")?.remove();
          cv.insertAdjacentHTML("beforeend", `<img src="${c.cover_url || c.header_url}" alt="" loading="lazy" data-step="9" onerror="this.remove()">`);
        });
      }
    } catch {}
  }, 400);
}
window.__cvErr = (img) => {
  const appid = Number(img.closest(".cv")?.dataset.appid), step = Number(img.dataset.step || 0);
  if (step === 0) { queueCover(appid); img.dataset.step = 1; img.src = headerSrc(appid); return; }
  img.remove();
};
export function cover(appid, name, cls = "") {
  const a = art(appid);
  const img = appid > 0 ? `<img src="${coverSrc(appid)}" alt="" loading="lazy" onerror="__cvErr(this)">` : "";
  return `<span class="cv ${cls}" data-appid="${appid}" style="background:${a.bg}">${a.svg}<span class="t">${esc(name)}</span>${img}</span>`;
}
export function avatar(p, size = "") {
  const ini = esc((p?.display_name || "?").trim().slice(0, 1).toUpperCase());
  return `<span class="av ${size}" style="background:hsl(${hue(p?.id || "?")} 75% 72%)">${ini}${p?.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="" onerror="this.remove()">` : ""}</span>`;
}
export const tag = (s) => (s && STATUS[s] ? `<span class="tag" style="--c:${STATUS[s].c}">${STATUS[s].label}</span>` : "");
export const badge = (s) => (s && STATUS[s] ? `<span class="bdg" style="color:${STATUS[s].c}">${STATUS[s].label}</span>` : "");
export const empty = (msg, btn = "") => `<div class="empty">${msg}${btn}</div>`;
export const skel = (n = 3, h = 110) => Array.from({ length: n }, () => `<div class="skel" style="height:${h}px"></div>`).join("");

// ------------------------------------------------------------ links (rotas em #nome simples)
export const L = {
  game: (a) => `#jogo-${a}`,
  user: (id, t) => `#u-${id}${t && t !== "diario" ? "-" + t : ""}`,
  list: (id) => `#lista-${id}`,
};
export const P = (id) => S.P[id];
export const userLink = (p) => `<a class="u" href="${L.user(p?.id)}">${esc(p?.display_name || "alguém")}</a>`;
export const gname = (appid, fallback) => fallback || S.names[appid] || S.games.get(appid)?.name || `Jogo ${appid}`;

export function poster(appid, name, { badge: b = "", cap = "", right = "" } = {}) {
  name = gname(appid, name); S.names[appid] = name;
  return `<a class="poster" href="${L.game(appid)}" title="${esc(name)}">${cover(appid, name)}${b}
    ${cap || right ? `<div class="cap"><span>${cap}</span><span>${right}</span></div>` : ""}</a>`;
}
export const bars = (rows) => `<div class="bars">${rows.map((r) => `<div class="bar">${r.label}<div class="tr"><div style="width:${Math.max(1.5, r.pct)}%;${r.color ? `background:${r.color}` : ""}"></div></div><span class="v">${r.value}</span></div>`).join("")}</div>`;

// ------------------------------------------------------------ modal
let lastFocus = null;
export function openModal(html, label, wide = false) {
  lastFocus = document.activeElement;
  $("#modal").innerHTML = `<div class="mw" data-act="close-bg"><div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true" aria-label="${esc(label)}" tabindex="-1"><button class="x" data-act="close" aria-label="Fechar">${ic("x")}</button>${html}</div></div>`;
  ($("#modal [autofocus]") || $("#modal .modal"))?.focus?.();
}
export function closeModal() { $("#modal").innerHTML = ""; lastFocus?.focus?.(); }
