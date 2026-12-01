-- ---------------------------------------------------------------------
-- RPC: edita lançamento + partes numa única transação.
-- As partes são substituídas; quem já tinha pago (settled_at) continua
-- quitado se ainda estiver na divisão.
-- Roda como o próprio usuário (security invoker) → RLS continua valendo.
-- ---------------------------------------------------------------------
create or replace function public.update_transaction(
  p_id           uuid,
  p_account_id   uuid,
  p_description  text,
  p_total_cents  bigint,
  p_occurred_on  date,
  p_splits       jsonb,
  p_category_id  uuid default null,
  p_kind         entry_kind default 'expense'
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  old_settled jsonb;
begin
  update transactions
     set account_id = p_account_id, category_id = p_category_id, kind = p_kind,
         description = p_description, total_cents = p_total_cents, occurred_on = p_occurred_on
   where id = p_id;
  if not found then
    raise exception 'Lançamento não encontrado' using errcode = 'no_data_found';
  end if;

  select coalesce(jsonb_object_agg(person_id::text, settled_at), '{}')
    into old_settled
    from transaction_splits
   where transaction_id = p_id and person_id is not null and settled_at is not null;

  delete from transaction_splits where transaction_id = p_id;

  insert into transaction_splits (transaction_id, person_id, amount_cents, settled_at)
  select p_id,
         (s->>'person_id')::uuid,
         (s->>'amount_cents')::bigint,
         (old_settled->>(s->>'person_id'))::timestamptz
    from jsonb_array_elements(p_splits) s;

  set constraints all immediate;
  return p_id;
end $$;
