// Estado compartilhado do app.
export const S = {
  api: null,
  demo: false,
  me: null,           // { id }
  P: {},              // perfis por id
  names: {},          // appid -> nome (cache rápido)
  games: new Map(),   // appid -> linha completa da tabela games
  unread: 0,
  feedFilter: "tudo",
  reduce: typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  route: async () => {},
  config: {},
};
