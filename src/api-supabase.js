// Camada de dados real: Supabase + função "steam".
export function supaApi(sb) {
  let me = null;
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  async function all(build) {
    let out = [], from = 0;
    for (;;) {
      const rows = ok(await build().range(from, from + 999));
      out = out.concat(rows);
      if (rows.length < 1000) return out;
      from += 1000;
    }
  }
  const N = (x) => (x == null ? x : Number(x));
  const normEntry = (e) => {
    const reactions = {};
    for (const r of e.reactions || []) (reactions[r.kind] ||= []).push(r.user_id);
    return { ...e, appid: N(e.appid), rating: e.rating == null ? null : Number(e.rating), game_name: e.games?.name,
      likes: (e.likes || []).map((l) => l.user_id), reactions, comment_count: e.comments?.[0]?.count ?? 0 };
  };
  const withName = (r) => ({ ...r, appid: N(r.appid), game_name: r.games?.name });
  async function upsertGames(list) {
    for (let i = 0; i < list.length; i += 500) ok(await sb.from("games").upsert(list.slice(i, i + 500), { onConflict: "appid", ignoreDuplicates: true }));
  }
  async function steam(action, payload = {}) {
    const { data, error } = await sb.functions.invoke("steam", { body: { action, ...payload } });
    if (error) throw new Error("Não consegui falar com a função 'steam' do Supabase. Ela foi publicada e está com 'Enforce JWT verification' desligado? (" + error.message + ")");
    if (data?.error) throw new Error(data.error);
    return data;
  }

  return {
    // ---------------- conta
    async me() { const { data } = await sb.auth.getSession(); me = data.session?.user || null; return me; },
    onAuth(cb) { sb.auth.onAuthStateChange((ev) => cb(ev)); },
    async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
    async signUp(email, password, display_name) {
      const d = ok(await sb.auth.signUp({ email, password, options: { data: { display_name } } }));
      if (!d.session) throw new Error('Conta criada, mas o Supabase pediu confirmação por e-mail. Confirme pelo e-mail ou desligue "Confirm email" (veja o LEIAME).');
    },
    async signOut() { await sb.auth.signOut(); },
    async profiles() { return ok(await sb.from("profiles").select("*").order("display_name")); },
    async updateProfile(patch) { ok(await sb.from("profiles").update(patch).eq("id", me.id)); },

    // ---------------- registros
    async entries({ user_id, appid, status, limit } = {}) {
      const q = () => {
        let b = sb.from("entries").select("*, games(name), likes(user_id), reactions(user_id, kind), comments(count)").order("updated_at", { ascending: false }).order("id");
        if (user_id) b = b.eq("user_id", user_id);
        if (appid) b = b.eq("appid", appid);
        if (status) b = b.eq("status", status);
        return b;
      };
      return (limit ? ok(await q().limit(limit)) : await all(q)).map(normEntry);
    },
    async myEntry(appid) { return (await this.entries({ user_id: me.id, appid }))[0] || null; },
    async saveEntry({ appid, name, ...f }) {
      await upsertGames([{ appid, name }]);
      ok(await sb.from("entries").upsert({ user_id: me.id, appid, ...f, auto_finish: null, updated_at: new Date().toISOString() }, { onConflict: "user_id,appid" }));
    },
    async deleteEntry(id) { ok(await sb.from("entries").delete().eq("id", id)); },
    async like(entry_id, on) {
      if (on) ok(await sb.from("likes").upsert({ user_id: me.id, entry_id }, { ignoreDuplicates: true }));
      else ok(await sb.from("likes").delete().eq("user_id", me.id).eq("entry_id", entry_id));
    },
    async react(entry_id, kind, on) {
      if (on) ok(await sb.from("reactions").upsert({ user_id: me.id, entry_id, kind }, { ignoreDuplicates: true }));
      else ok(await sb.from("reactions").delete().eq("user_id", me.id).eq("entry_id", entry_id).eq("kind", kind));
    },
    async comments(entry_id) { return ok(await sb.from("comments").select("*").eq("entry_id", entry_id).order("created_at")); },
    async addComment(entry_id, body) { ok(await sb.from("comments").insert({ entry_id, body, user_id: me.id })); },
    async deleteComment(id) { ok(await sb.from("comments").delete().eq("id", id)); },

    // ---------------- jogos
    async allGames() { return (await all(() => sb.from("games").select("*").order("appid"))).map((g) => ({ ...g, appid: N(g.appid) })); },
    async game(appid) { const g = ok(await sb.from("games").select("*").eq("appid", appid).maybeSingle()); return g && { ...g, appid: N(g.appid) }; },
    async gameDetails(appid) {
      const g = await this.game(appid);
      if (appid > 0 && (!g || !g.details_at)) {
        try { const r = await steam("details", { appids: [appid] }); const x = r.games?.[0]; if (x) return { ...x, appid: N(x.appid) }; } catch (_) {}
      }
      return g;
    },
    async ensureGame(appid, name) { await upsertGames([{ appid, name }]); },
    async createCustomGame(name, platform) {
      const appid = -Math.floor(Date.now() % 1e12 + Math.random() * 1000);
      ok(await sb.from("games").insert({ appid, name, platform, details_at: new Date().toISOString() }));
      return appid;
    },

    // ---------------- Steam
    async library(user_id) {
      return (await all(() => sb.from("library").select("appid, playtime_minutes, playtime_2weeks, last_played, games(name)").eq("user_id", user_id).order("playtime_minutes", { ascending: false }).order("appid")))
        .map((r) => ({ user_id, appid: N(r.appid), name: r.games?.name, minutes: r.playtime_minutes, minutes_2w: r.playtime_2weeks, last_played: r.last_played }));
    },
    async allLibrary() {
      return (await all(() => sb.from("library").select("user_id, appid, playtime_minutes, playtime_2weeks").order("user_id").order("appid")))
        .map((r) => ({ user_id: r.user_id, appid: N(r.appid), minutes: r.playtime_minutes, minutes_2w: r.playtime_2weeks }));
    },
    async libraryForGame(appid) {
      return ok(await sb.from("library").select("user_id, playtime_minutes, playtime_2weeks, last_played").eq("appid", appid).order("playtime_minutes", { ascending: false }))
        .map((r) => ({ user_id: r.user_id, minutes: r.playtime_minutes, minutes_2w: r.playtime_2weeks, last_played: r.last_played }));
    },
    steamResolve: (input) => steam("resolve", { input }),
    steamSync: () => steam("sync"),
    async search(term) { return (await steam("search", { term })).items; },
    async achievements(appid, refresh = false) {
      if (refresh && appid > 0) return (await steam("achievements", { appid })).achievements;
      return ok(await sb.from("achievements").select("*").eq("appid", appid));
    },
    // lista de desejos do Checkpoint + preços do IsThereAnyDeal
    async wants() { return (await all(() => sb.from("wants").select("user_id, appid, note, created_at").order("created_at", { ascending: false }).order("appid"))).map((r) => ({ ...r, appid: N(r.appid) })); },
    async setWant(appid, name, on) {
      if (on) { await upsertGames([{ appid, name }]); ok(await sb.from("wants").upsert({ user_id: me.id, appid }, { onConflict: "user_id,appid" })); }
      else ok(await sb.from("wants").delete().eq("user_id", me.id).eq("appid", appid));
    },
    async covers(appids) { return ((await steam("covers", { appids })).covers || []).map((c) => ({ ...c, appid: N(c.appid) })); },
    async prices(appids) { return ((await steam("prices", { appids })).games || []).map((g) => ({ ...g, appid: N(g.appid) })); },
    async wishlistAll() { return (await all(() => sb.from("wishlist").select("user_id, appid, priority, added_at").order("user_id").order("appid"))).map((r) => ({ ...r, appid: N(r.appid) })); },

    // ---------------- atividade e sessões
    async activity({ user_id, since, kinds, limit } = {}) {
      const q = () => {
        let b = sb.from("activity").select("*, games(name)").order("created_at", { ascending: false }).order("id");
        if (user_id) b = b.eq("user_id", user_id);
        if (since) b = b.gte("created_at", since);
        if (kinds) b = b.in("kind", kinds);
        return b;
      };
      return (limit ? ok(await q().limit(limit)) : await all(q)).map(withName);
    },
    async sessions({ user_id, appid, limit } = {}) {
      const q = () => {
        let b = sb.from("sessions").select("*, games(name)").order("played_on", { ascending: false }).order("created_at", { ascending: false });
        if (user_id) b = b.eq("user_id", user_id);
        if (appid) b = b.eq("appid", appid);
        return b;
      };
      return (limit ? ok(await q().limit(limit)) : await all(q)).map(withName);
    },
    async addSession({ appid, name, played_on, minutes, note }) {
      await upsertGames([{ appid, name }]);
      ok(await sb.from("sessions").insert({ user_id: me.id, appid, played_on, minutes, note }));
    },
    async deleteSession(id) { ok(await sb.from("sessions").delete().eq("id", id)); },

    // ---------------- notificações e recomendações
    async notifications() { return ok(await sb.from("notifications").select("*, games(name)").eq("user_id", me.id).order("created_at", { ascending: false }).limit(60)).map(withName); },
    async unreadCount() { const { count } = await sb.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", me.id).eq("read", false); return count || 0; },
    async markAllRead() { ok(await sb.from("notifications").update({ read: true }).eq("user_id", me.id).eq("read", false)); },
    async recommend(to_user, appid, name, note) { await upsertGames([{ appid, name }]); ok(await sb.from("recommendations").insert({ from_user: me.id, to_user, appid, note })); },
    async recsFor(uid) { return ok(await sb.from("recommendations").select("*, games(name)").eq("to_user", uid).eq("status", "pendente").order("created_at", { ascending: false })).map(withName); },
    async setRec(id, status) { ok(await sb.from("recommendations").update({ status }).eq("id", id)); },

    // ---------------- listas
    async lists({ user_id } = {}) {
      let b = sb.from("lists").select("*, list_items(appid, position, note, games(name))").order("updated_at", { ascending: false });
      if (user_id) b = b.eq("user_id", user_id);
      return ok(await b).map((l) => ({ ...l, items: (l.list_items || []).map(withName).sort((a, b) => a.position - b.position) }));
    },
    async list(id) {
      const l = ok(await sb.from("lists").select("*, list_items(appid, position, note, games(name))").eq("id", id).maybeSingle());
      return l && { ...l, items: (l.list_items || []).map(withName).sort((a, b) => a.position - b.position) };
    },
    async saveList({ id, title, description, ranked, items }) {
      const row = { title, description, ranked, updated_at: new Date().toISOString() };
      if (id) ok(await sb.from("lists").update(row).eq("id", id));
      else id = ok(await sb.from("lists").insert({ ...row, user_id: me.id }).select("id").single()).id;
      if (items) {
        await upsertGames(items.map((i) => ({ appid: i.appid, name: i.name })));
        ok(await sb.from("list_items").delete().eq("list_id", id));
        if (items.length) ok(await sb.from("list_items").insert(items.map((i, n) => ({ list_id: id, appid: i.appid, position: n, note: i.note || null }))));
      }
      return id;
    },
    async deleteList(id) { ok(await sb.from("lists").delete().eq("id", id)); },
    async toggleListItem(list_id, appid, name, on) {
      if (on) {
        await upsertGames([{ appid, name }]);
        const { count } = await sb.from("list_items").select("appid", { count: "exact", head: true }).eq("list_id", list_id);
        ok(await sb.from("list_items").upsert({ list_id, appid, position: count || 0 }, { onConflict: "list_id,appid" }));
      } else ok(await sb.from("list_items").delete().eq("list_id", list_id).eq("appid", appid));
      ok(await sb.from("lists").update({ updated_at: new Date().toISOString() }).eq("id", list_id));
    },

    // ---------------- desafios
    async challenges() { return ok(await sb.from("challenges").select("*").order("ends_at", { ascending: false })); },
    async saveChallenge(c) { ok(await sb.from("challenges").insert({ ...c, created_by: me.id })); },
    async deleteChallenge(id) { ok(await sb.from("challenges").delete().eq("id", id)); },

    // ---------------- tempo real
    subscribe(cb) {
      const ch = sb.channel("familia");
      for (const t of ["entries", "comments", "likes", "reactions", "sessions", "activity", "notifications", "recommendations"]) {
        ch.on("postgres_changes", { event: "INSERT", schema: "public", table: t }, (p) => cb(t, p.new));
      }
      ch.subscribe();
    },
  };
}
