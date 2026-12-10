-- Permite salvar o DCF (Fluxo de Caixa Descontado, modelo Ward) em
-- personal_valuations, como os demais métodos de ações. Aplicar no
-- Supabase (SQL editor) antes de usar o botão "Salvar Preço Teto" do
-- DCF; sem ela o salvamento falha com violação da constraint e a tela
-- avisa "Verifique se a migração de valuation foi aplicada".
alter table public.personal_valuations
  drop constraint if exists personal_valuations_method_check;

alter table public.personal_valuations
  add constraint personal_valuations_method_check
  check (method in (
    'graham',
    'bazin',
    'gordon_ddm',
    'lucro_projetado',
    'peter_lynch_peg',
    'multiplos_pares',
    'fluxo_caixa_descontado',
    'income_ceiling'
  ));
