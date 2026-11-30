-- =====================================================================
-- Finances App — esquema da aplicação (Postgres)
--
-- Princípios:
--  * Cada usuário só enxerga as próprias linhas (RLS em todas as tabelas).
--  * Valores em centavos (bigint) — nada de float com dinheiro.
--  * Um lançamento (transaction) tem 1..N partes (transaction_splits).
--    person_id NULL  = a parte do próprio usuário (gasto real dele).
--    person_id <> NULL = parte de outra pessoa (vira "a receber").
--  * A soma das partes é SEMPRE igual ao total (constraint trigger).
--  * Compartilhamento só por link criado pelo usuário (share_links),
--    lido por uma função que expõe apenas o extrato daquela pessoa.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Perfis
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references public."user"(id) on delete cascade,
  name        text not null default '',
  pix_key     text,                      -- aparece no "print" de cobrança
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Contas e cartões
-- ---------------------------------------------------------------------
create type account_kind as enum ('checking', 'cash', 'credit_card');

create table public.accounts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public."user"(id) on delete cascade,
  name         text not null,
  kind         account_kind not null,
  color        text,
  network      text check (network in ('visa','mastercard','elo','amex','other')),  -- só cartão
  limit_cents  bigint check (limit_cents >= 0),                                    -- só cartão
  initial_balance_cents bigint not null default 0,                                 -- só conta
  closing_day  smallint check (closing_day between 1 and 31),  -- só cartão
  due_day      smallint check (due_day between 1 and 31),      -- só cartão
  archived     boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (id, user_id),
  check (kind <> 'credit_card' or (closing_day is not null and due_day is not null))
);

-- ---------------------------------------------------------------------
-- Categorias
-- ---------------------------------------------------------------------
create type entry_kind as enum ('expense', 'income');

create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public."user"(id) on delete cascade,
  name        text not null,
  kind        entry_kind not null default 'expense',
  icon        text,
  color       text,
  unique (id, user_id)
);

-- ---------------------------------------------------------------------
-- Pessoas (os "contatos" de cada usuário; não são usuários do app)
-- ---------------------------------------------------------------------
create table public.people (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public."user"(id) on delete cascade,
  name        text not null,
  phone       text,                       -- p/ abrir o WhatsApp direto
  archived    boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, name)
);

-- ---------------------------------------------------------------------
-- Lançamentos
-- ---------------------------------------------------------------------
create table public.transactions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references public."user"(id) on delete cascade,
  account_id     uuid not null,
  category_id    uuid,
  kind           entry_kind not null default 'expense',
  description    text not null,
  total_cents    bigint not null check (total_cents > 0),
  occurred_on    date not null default current_date,
  invoice_month  date,          -- 1º dia do mês da fatura (preenchido por trigger p/ cartão)
  notes          text,
  created_at     timestamptz not null default now(),
  unique (id, user_id),
  -- FKs compostas: impedem apontar para conta/categoria de OUTRO usuário
  foreign key (account_id, user_id)  references public.accounts(id, user_id)   on delete restrict,
  foreign key (category_id, user_id) references public.categories(id, user_id) on delete set null (category_id)
);

create index on public.transactions (user_id, occurred_on desc);
create index on public.transactions (account_id, invoice_month);

-- ---------------------------------------------------------------------
-- Partes de cada lançamento
-- ---------------------------------------------------------------------
create table public.transaction_splits (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references public."user"(id) on delete cascade,
  transaction_id  uuid not null,
  person_id       uuid,                  -- NULL = o próprio usuário
  amount_cents    bigint not null check (amount_cents > 0),
  settled_at      timestamptz,           -- quando a pessoa pagou de volta
  foreign key (transaction_id, user_id) references public.transactions(id, user_id) on delete cascade,
  foreign key (person_id, user_id)      references public.people(id, user_id)       on delete restrict,
  -- a parte do próprio usuário nunca fica "em aberto"
  check (person_id is not null or settled_at is null)
);

create index on public.transaction_splits (transaction_id);
create index on public.transaction_splits (user_id, person_id) where settled_at is null;
-- no máximo uma parte por pessoa em cada lançamento (e uma do próprio usuário)
create unique index on public.transaction_splits (transaction_id, coalesce(person_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- ---------------------------------------------------------------------
-- Regra: soma das partes = total (checada no COMMIT, então dá pra
-- inserir o lançamento e as partes na mesma transação, em qualquer ordem)
-- ---------------------------------------------------------------------
create or replace function public.check_split_sum() returns trigger
language plpgsql as $$
declare
  tx_id uuid;
  tx_total bigint;
  parts bigint;
begin
  if tg_table_name = 'transactions' then
    tx_id := coalesce(new.id, old.id);
  else
    tx_id := coalesce(new.transaction_id, old.transaction_id);
  end if;

  select total_cents into tx_total from public.transactions where id = tx_id;
  if tx_total is null then
    return null; -- lançamento apagado (cascade)
  end if;

  select coalesce(sum(amount_cents), 0) into parts
    from public.transaction_splits where transaction_id = tx_id;

  if parts <> tx_total then
    raise exception 'Soma das partes (%) difere do total do lançamento (%)', parts, tx_total
      using errcode = 'check_violation';
  end if;
  return null;
end $$;

create constraint trigger splits_sum_matches_total
  after insert or update or delete on public.transaction_splits
  deferrable initially deferred
  for each row execute function public.check_split_sum();

create constraint trigger transaction_total_matches_splits
  after insert or update of total_cents on public.transactions
  deferrable initially deferred
  for each row execute function public.check_split_sum();

-- ---------------------------------------------------------------------
-- Mês da fatura para cartão de crédito
-- Compra NO dia do fechamento ou depois cai na fatura do mês seguinte
-- (regra da maioria dos emissores: o dia do fechamento é o "melhor dia de compra").
-- ---------------------------------------------------------------------
create or replace function public.set_invoice_month() returns trigger
language plpgsql as $$
declare
  acc public.accounts;
  last_day smallint;
  closing smallint;
begin
  select * into acc from public.accounts where id = new.account_id;
  if acc.kind <> 'credit_card' then
    new.invoice_month := null;
    return new;
  end if;

  -- fechamento no dia 31 em mês de 30 dias = último dia do mês
  last_day := extract(day from (date_trunc('month', new.occurred_on) + interval '1 month - 1 day'));
  closing  := least(acc.closing_day, last_day);

  if extract(day from new.occurred_on) >= closing then
    new.invoice_month := (date_trunc('month', new.occurred_on) + interval '1 month')::date;
  else
    new.invoice_month := date_trunc('month', new.occurred_on)::date;
  end if;
  return new;
end $$;

create trigger transactions_invoice_month
  before insert or update of occurred_on, account_id on public.transactions
  for each row execute function public.set_invoice_month();

-- ---------------------------------------------------------------------
-- Links de compartilhamento (criados pelo próprio usuário)
-- ---------------------------------------------------------------------
create table public.share_links (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public."user"(id) on delete cascade,
  person_id   uuid not null,
  token       text not null unique default encode(gen_random_bytes(16), 'hex'),  -- seguro p/ URL
  expires_at  timestamptz not null default now() + interval '30 days',
  revoked_at  timestamptz,
  created_at  timestamptz not null default now(),
  foreign key (person_id, user_id) references public.people(id, user_id) on delete cascade
);

-- ---------------------------------------------------------------------
-- RLS: cada usuário só mexe no que é dele
-- ---------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.accounts           enable row level security;
alter table public.categories         enable row level security;
alter table public.people             enable row level security;
alter table public.transactions       enable row level security;
alter table public.transaction_splits enable row level security;
alter table public.share_links        enable row level security;

create policy own_profile on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['accounts','categories','people','transactions','transaction_splits','share_links']
  loop
    execute format(
      'create policy own_rows on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Visões úteis (security_invoker = respeitam o RLS de quem consulta)
-- ---------------------------------------------------------------------

-- Quanto cada pessoa me deve (em aberto)
create view public.v_open_balances with (security_invoker = true) as
select s.user_id, p.id as person_id, p.name, p.phone,
       sum(s.amount_cents)::bigint as open_cents,
       count(*) as open_items
  from public.transaction_splits s
  join public.people p on p.id = s.person_id
 where s.settled_at is null
 group by s.user_id, p.id, p.name, p.phone;

-- Gasto REAL do usuário (só a parte dele), para relatórios por categoria
create view public.v_my_spending with (security_invoker = true) as
select t.user_id, t.id as transaction_id, t.occurred_on, t.invoice_month,
       t.account_id, t.category_id, t.description, s.amount_cents
  from public.transactions t
  join public.transaction_splits s on s.transaction_id = t.id and s.person_id is null
 where t.kind = 'expense';

-- ---------------------------------------------------------------------
-- Leitura pública de um extrato compartilhado
-- Retorna SÓ os itens em aberto daquela pessoa — nada mais do usuário.
-- ---------------------------------------------------------------------
create or replace function public.get_shared_statement(p_token text)
returns table (
  owner_name    text,
  owner_pix     text,
  person_name   text,
  occurred_on   date,
  description   text,
  amount_cents  bigint
)
language sql stable security definer set search_path = public as $$
  select pr.name, pr.pix_key, pe.name, t.occurred_on, t.description, s.amount_cents
    from share_links l
    join profiles pr          on pr.id = l.user_id
    join people pe            on pe.id = l.person_id
    join transaction_splits s on s.person_id = l.person_id and s.settled_at is null
    join transactions t       on t.id = s.transaction_id
   where l.token = p_token
     and l.revoked_at is null
     and l.expires_at > now()
   order by t.occurred_on;
$$;


-- ---------------------------------------------------------------------
-- Novo usuário: cria perfil e categorias padrão
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name) values (new.id, new.name);

  insert into categories (user_id, name, kind, icon) values
    (new.id, 'Alimentação', 'expense', '🍽️'),
    (new.id, 'Mercado',     'expense', '🛒'),
    (new.id, 'Transporte',  'expense', '🚗'),
    (new.id, 'Casa',        'expense', '🏠'),
    (new.id, 'Saúde',       'expense', '💊'),
    (new.id, 'Lazer',       'expense', '🎉'),
    (new.id, 'Assinaturas', 'expense', '📺'),
    (new.id, 'Outros',      'expense', '📦'),
    (new.id, 'Salário',     'income',  '💰'),
    (new.id, 'Reembolso',   'income',  '↩️');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on public."user"
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- RPC: cria lançamento + partes numa única transação
--   p_splits = [{"person_id": null, "amount_cents": 10000}, ...]
-- Roda como o próprio usuário (security invoker) → RLS continua valendo.
-- ---------------------------------------------------------------------
create or replace function public.create_transaction(
  p_account_id   uuid,
  p_description  text,
  p_total_cents  bigint,
  p_occurred_on  date,
  p_splits       jsonb,
  p_category_id  uuid default null,
  p_kind         entry_kind default 'expense',
  p_notes        text default null
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  tx_id uuid;
begin
  insert into transactions (account_id, category_id, kind, description, total_cents, occurred_on, notes)
  values (p_account_id, p_category_id, p_kind, p_description, p_total_cents, p_occurred_on, p_notes)
  returning id into tx_id;

  insert into transaction_splits (transaction_id, person_id, amount_cents)
  select tx_id, (s->>'person_id')::uuid, (s->>'amount_cents')::bigint
    from jsonb_array_elements(p_splits) s;

  -- antecipa a checagem para o erro voltar nesta chamada
  set constraints all immediate;
  return tx_id;
end $$;

