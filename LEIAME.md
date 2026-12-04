# Checkpoint — rede social de jogos da família Steam

Um "Letterboxd/Backlogged" privado para você e seus amigos da família Steam.

**Para ver antes de tudo:** abra `dist/index.html` no navegador. Sem configuração ele roda em **modo demonstração**, com amigos e jogos de exemplo.

## O que tem

| Área | O que faz |
|---|---|
| **Feed** | Tudo que a família faz: registros, reviews, sessões e **horas jogadas na Steam detectadas automaticamente**. Filtros, curtidas, comentários e reações (👍 👎 😂 🤯). Atualiza em tempo real. |
| **Registrar** | Status (Jogando, Quero jogar, Pausado, Zerado, 100%, Abandonei), nota de ½ a 5 estrelas, review com spoiler, favorito. Busca na loja Steam (atalho `/` ou `Ctrl+K`) e jogos **fora da Steam** (Switch, PlayStation, etc.). |
| **Sortear** | "O que a gente joga hoje?": escolha quem vai jogar e as regras (todos têm o jogo, só co-op, ninguém terminou, nunca aberto, gênero) e o site sorteia. |
| **Página do jogo** | Gêneros, co-op, Metacritic, preço/promoção, nota da família, quem tem e quantas horas, **conquistas de cada um** (com sugestão de marcar 100%), quem quer na wishlist, sessões. Botões: registrar, anotar sessão, recomendar, pôr em lista. |
| **Perfil** | Estatísticas (inclusive *jogos já abertos × comprados* e *horas nas últimas 2 semanas*), compatibilidade de gosto com você, favoritos, selos e abas: Diário, Backlog, Jogados, **Pilha da vergonha**, Listas, Steam, Selos. |
| **Família** | Biblioteca somada, **desafios em grupo** com placar, "Para jogar juntos", **promoções da wishlist**, horas por pessoa, almas gêmeas e todos os jogos com filtros. |
| **Listas** | Coleções e rankings ("Melhores co-ops da família"), com reordenação. |
| **Notificações** | Curtidas, reações, comentários, recomendações, reviews de jogos que você tem e promoções da sua wishlist. |
| **App instalável** | Ícone na tela inicial do celular/computador (PWA). |
| **Discord** (opcional) | Posta no canal de vocês quando alguém termina um jogo ou escreve review. |
| **Sincronização diária** (opcional) | Atualiza as horas da Steam de todo mundo sozinha, toda manhã. |

## O que tem na pasta

| Caminho | Para quê |
|---|---|
| `dist/` | **O site pronto.** É só esta pasta que vai para a internet. |
| `supabase/schema.sql` | Cria o banco de dados, gatilhos e regras de segurança |
| `supabase/steam-function.ts` | Função que conversa com a Steam (sua chave fica escondida nela) |
| `supabase/extras.sql` | Opcionais: Discord e sincronização diária |
| `src/` | Código-fonte do site (só precisa mexer se quiser mudar algo) |

Tudo é grátis: Supabase (banco e contas) + Netlify (hospedagem). Leva uns 25 minutos, sem instalar nada.

---

## Passo a passo

### 1. Criar o projeto no Supabase
1. Crie uma conta em https://supabase.com e clique em **New project**.
2. Região **South America (São Paulo)**, uma senha de banco qualquer (guarde-a).

### 2. Criar o banco de dados
**SQL Editor** → **New query** → cole todo o `supabase/schema.sql` → **Run**.
(Se já tinha a versão anterior, pode rodar por cima: nada é apagado.)

### 3. Login sem confirmação de e-mail
**Authentication** → **Sign In / Providers** → **Email** → desligue **Confirm email** → salve.

### 4. Chave da API da Steam
Em https://steamcommunity.com/dev/apikey (domínio: qualquer nome), copie a chave.
⚠ Nunca coloque essa chave no site nem mande para ninguém.

### 5. Publicar a função da Steam
1. **Edge Functions** → **Deploy a new function** → **Via Editor** → nome **`steam`**.
   (Se já existe da versão anterior, abra a função → aba **Code**.)
2. Cole todo o `supabase/steam-function.ts` → **Deploy**.
3. Na função, vá em **Details** e **desligue "Enforce JWT verification"** → salve. A função confere o login por conta própria; isso é necessário para a sincronização diária funcionar.
4. **Edge Functions** → **Secrets** → adicione `STEAM_API_KEY` com a chave do passo 4.

### 5b. Preços do IsThereAnyDeal (lista de desejos)
1. Crie uma conta em https://isthereanydeal.com e registre um app em https://isthereanydeal.com/apps/my/ para receber a **API key**.
2. No Supabase: **Edge Functions → Secrets** → adicione `ITAD_API_KEY` com essa chave.
3. Se você já tinha publicado a função antes, cole de novo o `supabase/steam-function.ts` atualizado e clique em **Deploy**.
Sem essa chave o site funciona normalmente, só não mostra preços.

### 6. Conectar o site ao Supabase
1. **Project Settings** → **API Keys**: copie a **Project URL** e a chave **publishable** (ou **anon public**).
2. Abra `dist/index.html` num editor de texto e preencha no topo:
   ```js
   window.CHECKPOINT_CONFIG = {
     SUPABASE_URL: "https://abcd1234.supabase.co",
     SUPABASE_KEY: "sb_publishable_xxxxxxxx",
     APP_NAME: "Checkpoint",   // pode trocar o nome
   };
   ```

### 7. Colocar no ar
1. Conta grátis em https://app.netlify.com → **Add new site** → **Deploy manually**.
2. Arraste a **pasta `dist`**. Pronto: você recebe um link `https://….netlify.app`.
   Para atualizar depois: **Deploys** → arraste a pasta de novo.

### 8. Chamar a família
1. Cada um abre o link → **Criar conta**.
2. **Conta** (avatar no canto) → cola o link do perfil Steam → **Vincular** → **Sincronizar agora**.
3. Na Steam, cada um deixa **Detalhes do jogo** como **Público** (Perfil → Editar perfil → Configurações de privacidade). Para promoções da wishlist, a **Lista de desejos** também precisa ser pública.
4. No celular: abra o site e use **Adicionar à tela inicial** para instalar como app.

### 9. Fechar a porta
Quando todos tiverem conta: **Authentication** → **Sign In / Providers** → desligue **Allow new users to sign up**.

---

## Atualizando uma instalação que já existe
Quando o código ganhar tabelas novas (como a lista de desejos), rode de novo o `supabase/schema.sql` inteiro no **SQL Editor**: ele é feito para rodar por cima, sem apagar nada. Se a função `steam` mudou, cole o `supabase/steam-function.ts` de novo e faça **Deploy**.

## Opcionais (`supabase/extras.sql`)

### Discord
1. No Discord: **Configurações do servidor → Integrações → Webhooks → Novo webhook** → escolha o canal → **Copiar URL**.
2. No bloco 1 do `extras.sql`, troque a URL do webhook e o endereço do site → rode no SQL Editor.

### Sincronização diária automática
1. **Edge Functions → Secrets** → crie `CRON_SECRET` com uma senha longa qualquer.
2. No bloco 2 do `extras.sql`, troque `SEU-PROJETO` (o código na URL do Supabase) e `A_MESMA_SENHA` → rode.
   Todo dia às 6h ele atualiza horas, wishlist e promoções de todo mundo, gera os posts automáticos no feed e avisa sobre promoções.

---

## Como algumas coisas funcionam

- **Posts automáticos da Steam:** a cada sincronização, o site compara as horas de cada jogo com a sincronização anterior; diferenças de 30 min ou mais viram um post ("Rafa jogou 6 h de Valheim"). Na primeira importação não há comparação, então só aparece "importou a biblioteca".
- **Detalhes dos jogos** (gênero, co-op, Metacritic, preço) vêm da loja Steam. A loja limita o ritmo de consultas, então cada sincronização completa ~20 jogos; abrir a página de um jogo completa aquele na hora.
- **Conquistas** são buscadas quando alguém toca em **Atualizar** no painel de conquistas do jogo.
- **Biblioteca da família:** a Steam não tem API pública para a biblioteca compartilhada; o site junta as bibliotecas que cada um sincroniza.
- **Tempo para zerar:** não incluído, porque o HowLongToBeat não tem API pública.
- **Segurança:** ninguém faz login com a Steam. A chave da Steam fica só nos secrets do Supabase. Cada pessoa só altera o que é dela; notificações são privadas.

## Mudar o código

O site é escrito em módulos em `src/` e "compilado" para `dist/index.html`:
```bash
npm install
npm run build
```
Ao recompilar, a configuração do passo 6 volta a ficar vazia: preencha de novo em `dist/index.html` (ou em `src/index.html`, para ficar permanente).

## Se algo der errado

| Problema | Solução |
|---|---|
| "Não consegui falar com a função 'steam'" | Confira se a função se chama `steam`, foi publicada e está com **Enforce JWT verification desligado** (passo 5.3). |
| "Falta o secret STEAM_API_KEY" | Passo 5.4. |
| "A Steam não mostrou seus jogos" | Deixe "Detalhes do jogo" público (passo 8.3) e espere alguns minutos. |
| "A Steam pediu uma pausa" | Limite da loja Steam. Tente de novo em alguns minutos. |
| Erro mencionando `SUPABASE_SERVICE_ROLE_KEY` | Em **Project Settings → API Keys**, copie a chave **secret** e crie o secret `SERVICE_KEY` com ela na função. |
| "Conta criada, mas o Supabase pediu confirmação" | Passo 3. |
| "Sua conta existe, mas o perfil não foi criado" | O `schema.sql` não rodou antes do cadastro. Rode, apague o usuário em **Authentication → Users** e cadastre de novo. |
| Discord não posta | Confira a URL em `private.settings` (bloco 1 do `extras.sql`). |
| Sincronização diária não roda | `select * from cron.job_run_details order by start_time desc limit 5;` no SQL Editor mostra o resultado. Confira `CRON_SECRET`. |
