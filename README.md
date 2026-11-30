# Finanças (PWA)

App de finanças pessoais com **divisão de despesas entre pessoas**. Multiusuário: cada conta só
enxerga os próprios dados; compartilhar é sempre uma ação do próprio usuário (imagem ou link).

```
web/   React + Vite + PWA (servido por nginx, que também repassa /api)
api/   Node + Hono + Better Auth (e-mail/senha e, opcional, Google)
db/    migrations SQL (Postgres 16) — aplicadas automaticamente no start da API
```

## Deploy na VM (Docker + Cloudflare Tunnel)

```
Cloudflare ──tunnel──► cloudflared ──(rede "tunnel")──► web:80 (nginx)
                                                         ├─ /        → PWA
                                                         └─ /api/*   → api:3000 ──► db:5432
```

Nenhuma porta fica aberta na VM. `db` e `api` ficam só na rede interna do projeto; apenas o `web`
entra na rede do túnel.

1. **Rede do túnel** (uma vez, se o seu cloudflared ainda não estiver numa rede nomeada):
   ```bash
   docker network create tunnel
   docker network connect tunnel <container-do-cloudflared>
   ```
   Se o cloudflared roda **direto no host**, descomente `ports:` do serviço `web` no
   `docker-compose.yml` e aponte o túnel para `http://localhost:8083`.

2. **Segredos:**
   ```bash
   cp .env.example .env
   openssl rand -base64 32   # use para AUTH_SECRET e as duas senhas do banco
   ```

3. **Subir:**
   ```bash
   docker compose up -d --build
   docker compose logs -f api   # deve mostrar "[migrate] ok" e "[api] ouvindo na porta 3000"
   ```

4. **Cloudflare** → Zero Trust → Networks → Tunnels → seu túnel → *Public Hostname*:
   - Subdomínio: `financas` · Domínio: o seu
   - Service: `HTTP` · URL: `financas-web-1:80` (nome do container; confira com `docker ps`)

   O `PUBLIC_URL` do `.env` tem que ser exatamente esse endereço (`https://financas.seudominio...`),
   senão o login recusa a origem.

5. Abra no celular → Compartilhar → **Adicionar à Tela de Início**.

### Login com Google (opcional)
Google Cloud Console → APIs e serviços → Credenciais → ID do cliente OAuth (Aplicativo da Web):
- Origem autorizada: `https://financas.seudominio.com.br`
- URI de redirecionamento: `https://financas.seudominio.com.br/api/auth/callback/google`

Preencha `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` no `.env` e `docker compose up -d api`.
O botão aparece sozinho na tela de login.

### Backup
```bash
docker compose exec -T db pg_dump -U financas_admin financas | gzip > backup-$(date +%F).sql.gz
```

## Testar no Mac antes de subir (Docker/OrbStack)

Mesmos 3 containers da VM, sem o túnel:

```bash
docker compose --env-file .env.local -f docker-compose.yml -f docker-compose.local.yml up --build
```

- App: http://localhost:8080
- Banco (DbGate/DBeaver): `localhost:5433`, usuário `financas_admin`, senha `local-admin`, base `financas`
- Parar: `Ctrl+C` · Zerar os dados: `docker compose -f docker-compose.yml -f docker-compose.local.yml down -v`

## Desenvolvimento local (com hot reload)

```bash
# Postgres local qualquer; depois:
cd api && npm i
export DATABASE_ADMIN_URL=postgres://postgres@localhost:5432/financas
export DATABASE_URL=postgres://financas_api:dev@localhost:5432/financas
export AUTH_SECRET=$(openssl rand -base64 32) PUBLIC_URL=http://localhost:5173
npm run migrate && npm run dev

cd ../web && npm i && npm run dev     # Vite repassa /api para localhost:3000
npm test                              # testes da lógica de divisão
```

## Como o dinheiro é modelado

Um **lançamento** (`transactions`) tem 1..N **partes** (`transaction_splits`):

| Restaurante R$ 300 no cartão | person_id | amount |
|---|---|---|
| parte do usuário | `NULL` | 100,00 |
| Ana | uuid | 100,00 |
| Bia | uuid | 100,00 |

- **Fatura** = soma dos totais do cartão naquele mês de fatura.
- **Gasto real** = só as partes com `person_id IS NULL` (`v_my_spending`).
- **A receber** = partes de outras pessoas ainda não quitadas (`v_open_balances`).

Garantido no banco, não só no front:
- soma das partes = total (constraint trigger checada no commit);
- RLS em todas as tabelas. A API conecta com um usuário **sem** superuser/bypass e, a cada
  requisição, define `app.user_id` na transação (`asUser()` em `api/src/db.ts`); as policies usam
  `auth.uid()`;
- FKs compostas `(id, user_id)`: ninguém aponta para conta ou pessoa de outro usuário;
- mês da fatura calculado por trigger (compra no dia do fechamento ou depois → fatura seguinte).

## Compartilhar cobrança

- **Imagem**: gera o PNG do card e abre o compartilhar do celular (WhatsApp etc.) com texto + Pix.
- **Link** `/c/<token>`: quem abre vê **só** os itens em aberto daquela pessoa. Expira em 30 dias
  e "some" sozinho quando tudo é quitado.

## Próximos passos

- Editar lançamento; parcelamento (10x); divisão por valor fixo na UI (`splitWithFixed` já existe)
- Relatório por categoria (gasto real) e histórico de quem já pagou
- Esqueci a senha (precisa de envio de e-mail — ex.: Resend no plano grátis)
