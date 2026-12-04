-- NULLS NOT DISTINCT impede duplicatas quando a instituição não foi informada.
ALTER TABLE public.positions DROP CONSTRAINT positions_user_id_institution_id_ticker_asset_type_key;
ALTER TABLE public.positions ADD CONSTRAINT positions_user_institution_ticker_type_unique
  UNIQUE NULLS NOT DISTINCT (user_id, institution_id, ticker, asset_type);

-- A FK composta impede que uma transação aponte para a posição de outra conta.
ALTER TABLE public.positions ADD CONSTRAINT positions_id_user_unique UNIQUE (id, user_id);
ALTER TABLE public.transactions ADD CONSTRAINT transactions_position_owner_fkey
  FOREIGN KEY (position_id, user_id) REFERENCES public.positions (id, user_id)
  ON DELETE SET NULL (position_id);

-- Protege também a instituição associada à posição contra vínculo cruzado.
ALTER TABLE public.institutions ADD CONSTRAINT institutions_id_user_unique UNIQUE (id, user_id);
ALTER TABLE public.positions ADD CONSTRAINT positions_institution_owner_fkey
  FOREIGN KEY (institution_id, user_id) REFERENCES public.institutions (id, user_id)
  ON DELETE SET NULL (institution_id);
