// Checkpoint — função "steam" do Supabase (Edge Function), versão 2.
// Cole em: Edge Functions → steam → Code (ou Deploy a new function → Via Editor, nome: steam).
// Em Details, DESLIGUE "Enforce JWT verification": a função confere o login por conta própria.
// Secrets necessários: STEAM_API_KEY. Opcional: CRON_SECRET (sincronização diária).
//
// Ações (POST com JSON {action, ...}):
//   resolve {input}      acha o perfil Steam a partir do link
//   search {term}        busca jogos na loja Steam
//   sync                 importa a biblioteca de quem chamou, gera atividade, wishlist, promoções e detalhes
//   details {appids}     preenche gêneros, co-op, Metacritic, preço (até 10 jogos)
//   achievements {appid} conquistas de cada membro da família que tem o jogo
//   (sync também marca "Zerado" quando acha a conquista de final do jogo — veja checkFinishes)
//   covers {appids}      endereço certo das capas na Steam (jogos novos usam endereço com código)
//   prices {appids}      preços do IsThereAnyDeal (preço atual, menor histórico, link) — precisa de ITAD_API_KEY
//   sync_all             (cron, com header x-cron-secret) sincroniza todo mundo e atualiza preços da lista de desejos

import { createClient } from "npm:@supabase/supabase-js@2";

const KEY = Deno.env.get("STEAM_API_KEY");
const CRON_SECRET = Deno.env.get("CRON_SECRET");
const ITAD_KEY = Deno.env.get("ITAD_API_KEY");
const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SERVICE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();

async function getJSON(url: string) {
  const r = await fetch(url, { headers: { "Accept-Language": "pt-BR" } });
  if (r.status === 403) throw new Error("403");
  if (r.status === 429) throw new Error("429");
  if (!r.ok) throw new Error(`A Steam respondeu com erro ${r.status}.`);
  return r.json();
}
function must<T>({ data, error }: { data: T; error: any }): T {
  if (error) throw new Error(error.message);
  return data;
}
async function all(build: () => any) {
  let out: any[] = [], from = 0;
  for (;;) {
    const rows = must(await build().range(from, from + 999)) as any[];
    out = out.concat(rows);
    if (rows.length < 1000) return out;
    from += 1000;
  }
}
const chunks = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

async function userFrom(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("Faça login de novo.");
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new Error("Sessão expirada. Faça login de novo.");
  return data.user;
}

async function resolveSteamId(input: string): Promise<string> {
  const text = String(input || "").trim();
  const id = text.match(/(7656\d{13})/);
  if (id) return id[1];
  const m = text.match(/steamcommunity\.com\/id\/([^\/?#]+)/i);
  const vanity = (m ? m[1] : text).replace(/\/+$/, "");
  if (!vanity) throw new Error("Cole o link do seu perfil Steam.");
  const d = await getJSON(`https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=${KEY}&vanityurl=${encodeURIComponent(vanity)}`);
  if (d?.response?.success !== 1) throw new Error("Não encontrei esse perfil Steam. Confira o link.");
  return d.response.steamid;
}

// ------------------------------------------------------------ detalhes da loja
const MP = new Set([1, 27, 36, 47, 49]);       // multijogador, PvP
const COOP = new Set([9, 38, 39, 44, 48]);     // co-op, co-op online/local, Remote Play Together

async function fetchDetails(appids: number[]) {
  const ok: any[] = [], failed: number[] = [];
  for (const appid of appids) {
    try {
      const d = await getJSON(`https://store.steampowered.com/api/appdetails?appids=${appid}&l=brazilian&cc=br`);
      const g = d?.[appid]?.success ? d[appid].data : null;
      if (!g) { failed.push(appid); continue; }
      const ids = new Set<number>((g.categories || []).map((c: any) => c.id));
      ok.push({
        appid, name: g.name,
        genres: (g.genres || []).map((x: any) => x.description),
        categories: (g.categories || []).map((x: any) => x.description),
        multiplayer: [...ids].some((i) => MP.has(i) || COOP.has(i)),
        coop: [...ids].some((i) => COOP.has(i)),
        metacritic: g.metacritic?.score ?? null,
        description: g.short_description ?? null,
        release_date: g.release_date?.date ?? null,
        is_free: !!g.is_free,
        price_final: g.price_overview?.final ?? null,
        price_initial: g.price_overview?.initial ?? null,
        discount_percent: g.price_overview?.discount_percent ?? 0,
        price_updated_at: now(), details_at: now(),
      });
      await sleep(250);
    } catch (e) {
      if (String(e).includes("429")) break; // limite da loja: tenta de novo na próxima sincronização
      failed.push(appid);
    }
  }
  if (ok.length) must(await db.from("games").upsert(ok, { onConflict: "appid" }));
  if (failed.length) must(await db.from("games").update({ details_at: now() }).in("appid", failed));
  return ok;
}

async function updatePrices(appids: number[]) {
  if (!appids.length) return;
  const before = new Map((await all(() => db.from("games").select("appid, discount_percent").in("appid", appids).order("appid")))
    .map((r: any) => [Number(r.appid), r.discount_percent || 0]));
  for (const part of chunks(appids, 40)) {
    let d: any;
    try { d = await getJSON(`https://store.steampowered.com/api/appdetails?appids=${part.join(",")}&filters=price_overview&cc=br`); }
    catch { break; }
    for (const appid of part) {
      const x = d?.[appid];
      if (!x?.success) continue;
      const po = Array.isArray(x.data) ? null : x.data?.price_overview;
      const disc = po?.discount_percent ?? 0;
      must(await db.from("games").update({
        price_final: po?.final ?? null, price_initial: po?.initial ?? null, discount_percent: disc, price_updated_at: now(),
      }).eq("appid", appid));
      if (disc > 0 && !(before.get(appid) > 0)) {
        const who = must(await db.from("wishlist").select("user_id").eq("appid", appid)) as any[];
        if (who.length) {
          must(await db.from("notifications").insert(who.map((w) => ({ user_id: w.user_id, kind: "sale", appid, extra: `${disc}%` }))));
        }
      }
    }
    await sleep(300);
  }
}

// ------------------------------------------------------------ capas
// A Steam guarda as capas de jogos mais novos em endereços com código (…/apps/ID/HASH/library_600x900.jpg).
// O IStoreBrowseService devolve o endereço certo de cada uma, sem precisar de chave.
const ASSETS = "https://shared.akamai.steamstatic.com/store_item_assets/";
async function fetchCovers(appids: number[]) {
  const ids = [...new Set(appids.map(Number).filter((n) => n > 0))];
  const out: any[] = [];
  for (const part of chunks(ids, 100)) {
    const input = { ids: part.map((appid) => ({ appid })), context: { language: "brazilian", country_code: "BR" }, data_request: { include_assets: true } };
    let d: any;
    try { d = await getJSON(`https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`); }
    catch { break; }
    const got = new Set<number>();
    for (const it of d?.response?.store_items || []) {
      const a = it.assets; const appid = Number(it.appid ?? it.id); if (!appid) continue;
      got.add(appid);
      const url = (f?: string) => (a?.asset_url_format && f ? ASSETS + a.asset_url_format.replace("${FILENAME}", f) : null);
      out.push({ appid, cover_url: url(a?.library_capsule_2x || a?.library_capsule), header_url: url(a?.header), assets_at: now() });
    }
    for (const appid of part) if (!got.has(appid)) out.push({ appid, cover_url: null, header_url: null, assets_at: now() });
    await sleep(200);
  }
  for (const r of out) await db.from("games").update({ cover_url: r.cover_url, header_url: r.header_url, assets_at: r.assets_at }).eq("appid", r.appid);
  return out;
}

// ------------------------------------------------------------ "zerado" pela conquista de final
// A Steam não diz quem terminou um jogo. Mas quase todo jogo com história tem uma conquista
// do tipo "Complete the game" / "Beat the final boss". Lemos as conquistas em inglês e procuramos essas frases.
const END_RX = [
  /\b(complete|completed|finish|finished|beat|beaten|clear|cleared)\b[^.]{0,25}\b(the |main |entire |whole )*(game|story|main story|campaign|main campaign|storyline|adventure|journey|main quest|final chapter|last chapter)\b/i,
  /\b(defeat|defeated|beat|kill|killed)\b[^.]{0,20}\b(the )?final boss\b/i,
  /\b(roll|see|reach|watch|saw|reached)\b[^.]{0,15}\b(the )?(end credits|credits|ending|true ending|good ending|bad ending|final ending)\b/i,
  /\b(achieve|achieved|reach|reached|get|got|unlock|unlocked|obtain|obtained|see|saw)\b[^.]{0,40}\bending\b/i,
  /^(the end|game complete|game completed|story complete|campaign complete|credits|finale|fin)$/i,
];
const NOT_END = /\b(chapter|act|episode|mission|level|stage|world|tutorial|prologue|demo|dlc|side ?quest|daily|weekly)\s*\d|\b(first|1st|second|2nd|third|3rd)\s+(chapter|act|mission|level|stage|area)\b|\btutorial\b|\bprologue\b/i;
function endingAch(list: any[]) {
  const hits = list.filter((a) => a.achieved === 1 && !NOT_END.test(`${a.name || ""} ${a.description || ""}`) &&
    END_RX.some((rx) => rx.test(a.name || "") || rx.test(a.description || "")));
  hits.sort((a, b) => (a.unlocktime || 0) - (b.unlocktime || 0)); // a primeira vez que terminou
  return hits[0] || null;
}
async function checkFinishes(userId: string, steamId: string, limit = 40) {
  // jogos com pelo menos 1 h que nunca foram checados ou ganharam 30 min desde a última checagem
  const lib = await all(() => db.from("library").select("appid, playtime_minutes, ach_checked_minutes").eq("user_id", userId).gte("playtime_minutes", 60).order("appid")) as any[];
  const todo = lib.filter((l) => l.ach_checked_minutes == null || l.playtime_minutes - l.ach_checked_minutes >= 30)
    .sort((a, b) => b.playtime_minutes - a.playtime_minutes).slice(0, limit);
  if (!todo.length) return 0;
  const ents = must(await db.from("entries").select("id, appid, status").eq("user_id", userId).in("appid", todo.map((t) => t.appid))) as any[];
  const byApp = new Map(ents.map((e) => [Number(e.appid), e]));
  let found = 0;
  for (const l of todo) {
    const appid = Number(l.appid);
    try {
      const d = await getJSON(`https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/?key=${KEY}&steamid=${steamId}&appid=${appid}&l=english`);
      const list = (d?.playerstats?.achievements || []) as any[];
      if (list.length) {
        must(await db.from("achievements").upsert({ user_id: userId, appid, total: list.length, unlocked: list.filter((a) => a.achieved === 1).length, updated_at: now() }, { onConflict: "user_id,appid" }));
        const end = endingAch(list);
        const e = byApp.get(appid);
        if (end && (!e || [null, "quero", "jogando", "pausado"].includes(e.status))) {
          const when = end.unlocktime ? new Date(end.unlocktime * 1000).toISOString() : now();
          if (e) must(await db.from("entries").update({ status: "zerado", auto_finish: end.name || end.apiname, updated_at: when }).eq("id", e.id));
          else must(await db.from("entries").insert({ user_id: userId, appid, status: "zerado", auto_finish: end.name || end.apiname, created_at: when, updated_at: when }));
          found++;
        }
      }
    } catch (_) { /* jogo sem conquistas ou perfil com conquistas privadas */ }
    await db.from("library").update({ ach_checked_minutes: l.playtime_minutes }).eq("user_id", userId).eq("appid", appid);
    await sleep(120);
  }
  return found;
}

// ------------------------------------------------------------ sincronização
async function syncUser(p: { id: string; steam_id: string | null }) {
  if (!p.steam_id) throw new Error("Vincule seu perfil Steam primeiro (em Conta).");
  const d = await getJSON(
    `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${KEY}&steamid=${p.steam_id}&include_appinfo=1&include_played_free_games=1&format=json`,
  );
  const games = d?.response?.games as any[] | undefined;
  if (!games) {
    throw new Error('A Steam não mostrou seus jogos. No Steam: Perfil → Editar perfil → Configurações de privacidade → deixe "Detalhes do jogo" como Público e tente de novo.');
  }

  const prevRows = await all(() => db.from("library").select("appid, playtime_minutes").eq("user_id", p.id).order("appid"));
  const prev = new Map(prevRows.map((r: any) => [Number(r.appid), r.playtime_minutes as number]));
  const firstImport = prev.size === 0;

  // nomes (sem apagar detalhes já salvos)
  for (const part of chunks(games.map((g) => ({ appid: g.appid, name: g.name || `App ${g.appid}` })), 500)) {
    must(await db.from("games").upsert(part, { onConflict: "appid" }));
  }
  const rows = games.map((g) => ({
    user_id: p.id, appid: g.appid,
    playtime_minutes: g.playtime_forever || 0, playtime_2weeks: g.playtime_2weeks || 0,
    last_played: g.rtime_last_played ? new Date(g.rtime_last_played * 1000).toISOString() : null,
  }));
  for (const part of chunks(rows, 500)) must(await db.from("library").upsert(part, { onConflict: "user_id,appid" }));

  // atividade automática: compara as horas com a última sincronização
  const acts: any[] = [];
  if (firstImport) acts.push({ user_id: p.id, kind: "import", minutes: games.length });
  else {
    for (const g of games) {
      const delta = (g.playtime_forever || 0) - (prev.get(g.appid) ?? 0);
      if (delta >= 30) acts.push({ user_id: p.id, appid: g.appid, kind: "played", minutes: delta });
    }
  }
  if (acts.length) must(await db.from("activity").insert(acts));

  // lista de desejos (precisa estar pública na Steam)
  let wishCount = 0;
  try {
    const w = await getJSON(`https://api.steampowered.com/IWishlistService/GetWishlist/v1/?key=${KEY}&steamid=${p.steam_id}`);
    const items = (w?.response?.items || []) as any[];
    const ids = items.map((i) => Number(i.appid));
    if (ids.length) {
      const known = new Set((await all(() => db.from("games").select("appid").in("appid", ids).order("appid"))).map((r: any) => Number(r.appid)));
      const missing = ids.filter((i) => !known.has(i));
      if (missing.length) {
        must(await db.from("games").upsert(missing.map((appid) => ({ appid, name: `Jogo ${appid}` })), { onConflict: "appid", ignoreDuplicates: true }));
        await fetchDetails(missing.slice(0, 15));
      }
    }
    must(await db.from("wishlist").delete().eq("user_id", p.id));
    if (items.length) {
      must(await db.from("wishlist").insert(items.map((i) => ({
        user_id: p.id, appid: Number(i.appid), priority: i.priority ?? null,
        added_at: i.date_added ? new Date(i.date_added * 1000).toISOString() : null,
      }))));
    }
    wishCount = items.length;
    await updatePrices(ids);
  } catch (_) { /* wishlist privada ou indisponível: segue sem ela */ }

  // detalhes da loja para os jogos mais jogados que ainda não têm
  const pending = must(await db.from("library").select("appid, playtime_minutes, games!inner(details_at)")
    .eq("user_id", p.id).is("games.details_at", null).order("playtime_minutes", { ascending: false }).limit(20)) as any[];
  await fetchDetails(pending.map((r) => Number(r.appid)));

  // capas que ainda não foram buscadas (até 600 por sincronização)
  const noCover = must(await db.from("library").select("appid, games!inner(assets_at)").eq("user_id", p.id).is("games.assets_at", null).limit(600)) as any[];
  await fetchCovers(noCover.map((r) => Number(r.appid)));

  // jogos terminados, pela conquista de final (até 40 jogos por sincronização)
  let finished = 0;
  try { finished = await checkFinishes(p.id, p.steam_id); } catch (_) { /* segue sem */ }

  must(await db.from("profiles").update({ library_synced_at: now() }).eq("id", p.id));
  return { count: games.length, played: acts.filter((a) => a.kind === "played").length, wishlist: wishCount, finished };
}

async function achievements(appid: number) {
  const owners = must(await db.from("library").select("user_id, playtime_minutes, profiles!inner(steam_id)").eq("appid", appid)) as any[];
  const out: any[] = [];
  for (const o of owners) {
    const sid = o.profiles?.steam_id;
    if (!sid) continue;
    try {
      const d = await getJSON(`https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/?key=${KEY}&steamid=${sid}&appid=${appid}`);
      const list = d?.playerstats?.achievements as any[] | undefined;
      out.push({ user_id: o.user_id, appid, total: list?.length ?? 0, unlocked: (list || []).filter((a) => a.achieved === 1).length, updated_at: now() });
    } catch (_) {
      // jogo sem conquistas ou perfil privado
      out.push({ user_id: o.user_id, appid, total: 0, unlocked: 0, updated_at: now() });
    }
  }
  if (out.length) must(await db.from("achievements").upsert(out, { onConflict: "user_id,appid" }));
  return out;
}

// ------------------------------------------------------------ IsThereAnyDeal
const ITAD = "https://api.isthereanydeal.com";
async function itadGet(path: string, params: Record<string, string>) {
  const q = new URLSearchParams({ ...params, key: ITAD_KEY! });
  const r = await fetch(`${ITAD}${path}?${q}`);
  if (r.status === 401 || r.status === 403) throw new Error("O IsThereAnyDeal recusou a chave. Confira o secret ITAD_API_KEY.");
  if (r.status === 429) throw new Error("O IsThereAnyDeal pediu uma pausa. Tente de novo em alguns minutos.");
  if (!r.ok) return null;
  return r.json();
}
async function itadPrices(appids: number[], force = false) {
  if (!ITAD_KEY) throw new Error("Falta o secret ITAD_API_KEY na função do Supabase (veja o LEIAME).");
  const ids = [...new Set(appids.map(Number).filter((n) => n !== 0))].slice(0, 60);
  if (!ids.length) return [];
  const rows = must(await db.from("games").select("appid, name, itad_id, itad_at").in("appid", ids)) as any[];
  const fresh = new Date(Date.now() - 6 * 3600e3).toISOString();
  const todo = rows.filter((g) => force || !g.itad_at || g.itad_at < fresh);
  // 1. descobre o ID do jogo no IsThereAnyDeal (pela Steam ou pelo nome)
  const idOf = new Map<string, number>();
  for (const g of todo) {
    let id = g.itad_id;
    if (!id) {
      const appid = Number(g.appid);
      const d = await itadGet("/games/lookup/v1", appid > 0 ? { appid: String(appid) } : { title: g.name });
      const game = d?.found ? d.game : null;
      if (!game) { await db.from("games").update({ itad_at: now() }).eq("appid", g.appid); continue; }
      id = game.id;
      await db.from("games").update({ itad_id: id, itad_url: game.slug ? `https://isthereanydeal.com/game/${game.slug}/info/` : null }).eq("appid", g.appid);
    }
    idOf.set(id, Number(g.appid));
  }
  // 2. preço atual e menor preço histórico no Brasil
  const list = [...idOf.keys()];
  for (let i = 0; i < list.length; i += 100) {
    const chunk = list.slice(i, i + 100);
    const r = await fetch(`${ITAD}/games/overview/v2?country=BR&key=${ITAD_KEY}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(chunk),
    });
    if (!r.ok) throw new Error(`O IsThereAnyDeal respondeu com erro ${r.status}.`);
    const d = await r.json();
    for (const p of d?.prices || []) {
      const appid = idOf.get(p.id); if (appid == null) continue;
      const cur = p.current, low = p.lowest;
      const patch: Record<string, unknown> = {
        itad_price: cur?.price?.amount ?? null, itad_regular: cur?.regular?.amount ?? null, itad_cut: cur?.cut ?? null,
        itad_shop: cur?.shop?.name ?? null, itad_deal_url: cur?.url ?? null,
        itad_low: low?.price?.amount ?? null, itad_low_shop: low?.shop?.name ?? null,
        itad_currency: cur?.price?.currency ?? low?.price?.currency ?? null, itad_at: now(),
      };
      if (p.urls?.game) patch.itad_url = p.urls.game;
      await db.from("games").update(patch).eq("appid", appid);
    }
    for (const id of chunk) if (!(d?.prices || []).some((p: any) => p.id === id)) await db.from("games").update({ itad_at: now() }).eq("appid", idOf.get(id)!);
  }
  return must(await db.from("games").select("*").in("appid", ids));
}

// ------------------------------------------------------------ roteador
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    if (!KEY && body.action !== "prices") return json({ error: "Falta o secret STEAM_API_KEY na função do Supabase." });

    if (body.action === "sync_all") {
      if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return json({ error: "Não autorizado." }, 401);
      const people = must(await db.from("profiles").select("id, steam_id").not("steam_id", "is", null)) as any[];
      const results: any[] = [];
      for (const p of people) {
        try { results.push({ id: p.id, ...(await syncUser(p)) }); }
        catch (e) { results.push({ id: p.id, error: String((e as Error).message) }); }
      }
      if (ITAD_KEY) {
        try {
          const w = must(await db.from("wants").select("appid")) as any[];
          await itadPrices(w.map((x) => Number(x.appid)), true);
        } catch (e) { results.push({ itad_error: String((e as Error).message) }); }
      }
      return json({ results });
    }

    const user = await userFrom(req);

    if (body.action === "resolve") {
      const steamid = await resolveSteamId(body.input);
      const s = await getJSON(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${KEY}&steamids=${steamid}`);
      const p = s?.response?.players?.[0];
      if (!p) throw new Error("Perfil Steam não encontrado.");
      return json({ steamid, name: p.personaname, avatar: p.avatarfull, profileurl: p.profileurl, public: p.communityvisibilitystate === 3 });
    }

    if (body.action === "search") {
      const term = String(body.term || "").trim().slice(0, 100);
      if (!term) return json({ items: [] });
      const d = await getJSON(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(term)}&l=brazilian&cc=BR`);
      return json({ items: (d?.items || []).filter((i: any) => !i.type || i.type === "app").map((i: any) => ({ appid: i.id, name: i.name })) });
    }

    if (body.action === "sync") {
      const p = must(await db.from("profiles").select("id, steam_id").eq("id", user.id).single());
      return json(await syncUser(p as any));
    }

    if (body.action === "details") {
      const ids = (Array.isArray(body.appids) ? body.appids : []).map(Number).filter((n: number) => n > 0).slice(0, 10);
      const week = new Date(Date.now() - 7 * 864e5).toISOString();
      const stale = must(await db.from("games").select("appid, details_at").in("appid", ids)) as any[];
      const todo = ids.filter((id: number) => { const g = stale.find((s) => Number(s.appid) === id); return !g || !g.details_at || g.details_at < week; });
      await fetchDetails(todo);
      return json({ games: must(await db.from("games").select("*").in("appid", ids)) });
    }

    if (body.action === "covers") {
      const ids = (Array.isArray(body.appids) ? body.appids : []).map(Number).filter((n: number) => n > 0).slice(0, 200);
      return json({ covers: await fetchCovers(ids) });
    }

    if (body.action === "prices") {
      return json({ games: await itadPrices(Array.isArray(body.appids) ? body.appids : []) });
    }

    if (body.action === "achievements") {
      const appid = Number(body.appid);
      if (!(appid > 0)) throw new Error("Jogo inválido.");
      return json({ achievements: await achievements(appid) });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (e) {
    const m = String((e as Error)?.message || e);
    return json({ error: m === "403" ? "A Steam recusou a chave de API. Confira o secret STEAM_API_KEY." : m === "429" ? "A Steam pediu uma pausa. Tente de novo em alguns minutos." : m });
  }
});
