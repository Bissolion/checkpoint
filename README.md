# Checkpoint

**Uma rede social de jogos para a família Steam: o Letterboxd/Backlogged dos seus amigos.**

O Checkpoint é um site privado onde um grupo de amigos que divide a **biblioteca da família Steam** registra o que está jogando, dá nota, escreve reviews, organiza o backlog e acompanha o que todo mundo anda fazendo. A biblioteca e as horas de cada um vêm direto da Steam, sem ninguém precisar fazer login com a conta Steam.

---

## Por que existe

A Steam mostra o que cada um tem e quantas horas jogou, mas não é um lugar para conversar sobre jogos. O Letterboxd faz isso para filmes, e o Backlogged para jogos em geral, mas nenhum dos dois conhece a sua família Steam. O Checkpoint junta as duas coisas num espaço só da turma:

- O que cada um achou de cada jogo
- O que tem na biblioteca compartilhada e ninguém abriu ainda
- O que dá para jogar junto hoje à noite

---

## Funcionalidades

### Registro e avaliação
- **Status de backlog:** Jogando, Quero jogar, Pausado, Zerado, 100% e Abandonei
- **Nota de ½ a 5 estrelas**, review com **aviso de spoiler** e marcação de favorito
- **Diário de sessões** ("joguei 2 h hoje", com uma nota rápida)
- Busca na loja Steam (atalho `/` ou `Ctrl+K`) e cadastro de **jogos fora da Steam** (Switch, PlayStation, Xbox etc.)

### Social
- **Feed da família** com registros, reviews, sessões e **horas jogadas detectadas automaticamente pela Steam**
- Curtidas, comentários e **reações** (👍 👎 😂 🤯)
- **Recomendações:** sugerir um jogo para alguém, que vai para o backlog da pessoa com um toque
- **Notificações** de curtidas, reações, comentários, recomendações, reviews de jogos que você também tem e promoções da sua wishlist
- **Compatibilidade de gosto** entre duas pessoas, calculada pelas notas
- **Listas e rankings** ("Melhores co-ops da família")
- Atualização em **tempo real**

### Steam
- Importa **todos os jogos, as horas jogadas e as horas das últimas 2 semanas** de cada pessoa
- **Biblioteca da família** somada, com filtros por gênero, co-op, "ninguém jogou ainda" e outros
- **Pilha da vergonha:** jogos comprados e nunca abertos
- **Detalhes da loja:** gêneros, co-op/multijogador, Metacritic, data de lançamento e preço
- **Conquistas** de cada membro por jogo, com sugestão automática de marcar 100%
- **Wishlist e promoções:** avisa quando um jogo da lista de desejos de alguém entra em promoção e mostra quem da família já tem o jogo
- **Sincronização diária** automática (opcional)

### Diversão
- **"O que a gente joga hoje?":** escolha quem vai jogar e as regras (todos têm o jogo, só co-op, ninguém terminou, nunca aberto, gênero), e uma roleta de capas sorteia o jogo
- **Desafios em grupo** com placar ("zerar 15 jogos até o Natal")
- **12 selos** por conquistas na própria rede (Finalizador, Caçador de 100%, Maratonista…)
- **Retrospectiva anual:** jogos terminados, horas, jogo do ano, mês a mês, gênero do ano, review mais curtida e alma gêmea de jogos, por pessoa ou da família toda

### Extras
- **App instalável** (PWA) no celular e no computador
- **Integração com Discord:** posta no canal quando alguém termina um jogo ou escreve uma review
- **Modo demonstração:** sem configuração nenhuma, o site roda com amigos e jogos de exemplo

---

## Como funciona

```
┌──────────────────────┐      ┌───────────────────────────────┐      ┌──────────────┐
│  Site (dist/)        │◄────►│  Supabase                      │◄────►│  Steam       │
│  HTML + JS + CSS     │      │  • Postgres + RLS              │      │  Web API     │
│  hospedado no        │      │  • Auth (e-mail e senha)       │      │  + loja      │
│  Netlify             │      │  • Realtime                    │      └──────────────┘
└──────────────────────┘      │  • Edge Function "steam"  ─────┼──────────►
                              │  • Gatilhos: notificações,     │      ┌──────────────┐
                              │    histórico, Discord ─────────┼─────►│  Discord     │
                              │  • pg_cron: sync diário        │      └──────────────┘
                              └───────────────────────────────┘
```

- **Front-end:** JavaScript puro em módulos (`src/`), compilado com **esbuild** num único `dist/index.html`. Sem framework. Usa View Transitions, CSS moderno (`color-mix`, `:has`, container de scroll-snap) e um service worker para funcionar como app.
- **Banco:** Supabase Postgres com **Row Level Security**: todos da família leem tudo, cada um só altera o que é seu, e as notificações são privadas.
- **Gatilhos no banco:** geram as notificações, o histórico de mudanças de status (usado em desafios e retrospectiva) e as mensagens para o Discord via `pg_net`.
- **Edge Function `steam`** (Deno): sincroniza bibliotecas, calcula a diferença de horas para criar os posts automáticos, busca wishlist, preços, detalhes da loja e conquistas. A chave da Steam fica só nela.
- **Capas:** usa as capas oficiais da Steam. Por baixo, cada jogo tem uma **arte gerada** própria, que aparece quando não há capa (jogos fora da Steam ou sem imagem).

---

## Segurança e privacidade

- **Ninguém faz login com a Steam.** O site lê apenas dados públicos pelo link do perfil.
- A **chave da API Steam** fica só nos *secrets* do Supabase e nunca chega ao navegador.
- Contas próprias por **e-mail e senha**. Depois que a família entra, novos cadastros podem ser fechados.
- **RLS** em todas as tabelas. Configurações sensíveis (como o webhook do Discord) ficam num schema privado.
- Exige apenas que cada um deixe **"Detalhes do jogo"** público na Steam, e a wishlist também, se quiser os avisos de promoção.

---

## Estrutura

```
checkpoint/
├── dist/                    ← o site pronto (é isto que vai para o Netlify)
├── src/
│   ├── app.js               rotas, ações, formulários, tempo real, boot
│   ├── pages-core.js        feed, página do jogo, perfil
│   ├── pages-more.js        família, sorteio, listas, retrospectiva, notificações, conta
│   ├── modals.js            registrar, buscar, sessão, recomendar, listas, desafio
│   ├── logic.js             compatibilidade, selos, desafios, sorteio, retrospectiva
│   ├── api-supabase.js      camada de dados real
│   ├── api-demo.js          camada de dados de demonstração
│   ├── ui.js                ícones, capas geradas, formatação, componentes
│   ├── styles.css
│   └── index.html           template
├── public/                  manifest, service worker e ícones do app
├── supabase/
│   ├── schema.sql           tabelas, gatilhos, RLS, tempo real
│   ├── steam-function.ts    Edge Function "steam"
│   └── extras.sql           Discord e sincronização diária (opcionais)
├── build.mjs
└── LEIAME.md                passo a passo de instalação
```

---

## Começando

**Só para ver:** abra `dist/index.html` no navegador. O site roda em modo demonstração.

**Para usar com a família:** siga o [LEIAME.md](LEIAME.md). Leva uns 25 minutos, tudo gratuito (Supabase + Netlify) e sem instalar nada:
1. Criar o projeto no Supabase e rodar `schema.sql`
2. Pegar uma chave da API Steam
3. Publicar a função `steam`
4. Colocar a URL e a chave pública do Supabase no topo de `dist/index.html`
5. Arrastar a pasta `dist/` para o Netlify e mandar o link para a família

**Para mexer no código:**
```bash
npm install
npm run build   # gera dist/
```

---

## Limitações conhecidas

- A **biblioteca compartilhada da família** não tem API pública na Steam. O site a monta juntando as bibliotecas que cada membro sincroniza.
- **Tempo médio para zerar** não está incluído, porque o HowLongToBeat não tem API pública.
- A loja Steam limita o ritmo de consultas, então os detalhes dos jogos (gêneros, co-op, preço) são completados aos poucos, cerca de 20 por sincronização.
- A Steam não sabe se você "zerou" um jogo: o status é sempre marcado por cada pessoa. As conquistas só ajudam a sugerir o 100%.
