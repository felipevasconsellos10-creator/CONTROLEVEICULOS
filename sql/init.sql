create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.veiculos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo_veiculo text not null default 'CARRO' check (tipo_veiculo in ('CARRO', 'MOTO')),
  placa text not null unique,
  renavam text,
  km_atual numeric(12,2) not null default 0 check (km_atual >= 0),
  km_troca_oleo numeric(12,2) not null default 0 check (km_troca_oleo >= 0),
  km_ultima_troca_oleo numeric(12,2) not null default 0 check (km_ultima_troca_oleo >= 0),
  data_ultima_troca_oleo date,
  km_troca_correia_dentada numeric(12,2) not null default 0 check (km_troca_correia_dentada >= 0),
  km_ultima_troca_correia_dentada numeric(12,2) not null default 0 check (km_ultima_troca_correia_dentada >= 0),
  data_ultima_troca_correia_dentada date,
  periodo_proxima_troca_correia_meses integer not null default 0 check (periodo_proxima_troca_correia_meses >= 0),
  consumo_medio_km_l numeric(10,2) not null default 0 check (consumo_medio_km_l >= 0),
  ativo boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.veiculos add column if not exists renavam text;
alter table public.veiculos add column if not exists tipo_veiculo text not null default 'CARRO';
alter table public.veiculos drop constraint if exists veiculos_tipo_veiculo_check;
alter table public.veiculos add constraint veiculos_tipo_veiculo_check check (tipo_veiculo in ('CARRO', 'MOTO'));
alter table public.veiculos add column if not exists data_ultima_troca_oleo date;
alter table public.veiculos add column if not exists km_troca_correia_dentada numeric(12,2) not null default 0;
alter table public.veiculos add column if not exists km_ultima_troca_correia_dentada numeric(12,2) not null default 0;
alter table public.veiculos add column if not exists data_ultima_troca_correia_dentada date;
alter table public.veiculos add column if not exists periodo_proxima_troca_correia_meses integer not null default 0;

create table if not exists public.categorias_despesa (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  ativo boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.modelos_despesa (
  id uuid primary key default gen_random_uuid(),
  descricao text not null,
  categoria_id uuid not null references public.categorias_despesa(id) on delete restrict,
  tipo_despesa text not null check (tipo_despesa in ('FIXA', 'VARIAVEL')),
  recorrente boolean not null default false,
  observacao text,
  tipo_recorrencia text not null default 'SEM_RECORRENCIA'
    check (tipo_recorrencia in ('SEM_RECORRENCIA', 'SEMANAL', 'QUINZENAL', 'MENSAL', 'ANUAL')),
  dia_recorrencia integer check (dia_recorrencia between 1 and 31),
  quantidade_parcelas integer check (quantidade_parcelas > 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.app_settings (
  id uuid primary key default gen_random_uuid(),
  nome_app text not null default 'Carro Compartilhado',
  nome_proprietario text not null default 'Felipe',
  nome_segundo_condutor text not null default 'Everton',
  veiculo_padrao_id uuid references public.veiculos(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.despesas (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.veiculos(id) on delete restrict,
  modelo_despesa_id uuid references public.modelos_despesa(id) on delete set null,
  descricao text not null,
  categoria text,
  categoria_id uuid references public.categorias_despesa(id) on delete set null,
  tipo_despesa text not null check (tipo_despesa in ('FIXA', 'VARIAVEL')),
  valor numeric(12,2) not null check (valor > 0),
  litros_abastecidos numeric(12,3) check (litros_abastecidos is null or litros_abastecidos > 0),
  tipo_combustivel text,
  valor_litro numeric(12,3) check (valor_litro is null or valor_litro > 0),
  data_despesa date not null,
  vencimento date,
  pago boolean not null default false,
  observacao text,
  forma_pagamento text not null default 'A_VISTA'
    check (forma_pagamento in ('A_VISTA', 'CARTAO', 'BOLETO', 'PIX', 'TRANSFERENCIA')),
  cartao_titular text,
  responsavel_pagamento text not null default 'FELIPE' check (responsavel_pagamento in ('FELIPE', 'EVERTON')),
  recorrente boolean not null default false,
  tipo_recorrencia text not null default 'SEM_RECORRENCIA'
    check (tipo_recorrencia in ('SEM_RECORRENCIA', 'SEMANAL', 'QUINZENAL', 'MENSAL', 'ANUAL')),
  dia_recorrencia integer check (dia_recorrencia between 1 and 31),
  quantidade_parcelas integer check (quantidade_parcelas > 0),
  parcela_atual integer check (parcela_atual > 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint cartao_titular_quando_cartao
    check (forma_pagamento <> 'CARTAO' or cartao_titular is not null)
);

alter table public.despesas add column if not exists litros_abastecidos numeric(12,3);
alter table public.despesas add column if not exists tipo_combustivel text;
alter table public.despesas add column if not exists valor_litro numeric(12,3);

create table if not exists public.usos (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.veiculos(id) on delete restrict,
  usuario_uso text not null check (usuario_uso in ('FELIPE', 'EVERTON')),
  km_inicial numeric(12,2) not null check (km_inicial >= 0),
  km_final numeric(12,2) check (km_final >= 0),
  km_rodado numeric(12,2) not null default 0,
  data_inicio timestamptz not null default timezone('utc', now()),
  data_fim timestamptz,
  status text not null default 'ABERTO' check (status in ('ABERTO', 'FINALIZADO')),
  inferido boolean not null default false,
  observacao text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uso_fechado_tem_fim
    check ((status = 'ABERTO' and data_fim is null and km_final is null) or (status = 'FINALIZADO' and data_fim is not null and km_final is not null)),
  constraint uso_km_validos
    check (km_final is null or km_final >= km_inicial)
);

create table if not exists public.manutencoes (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.veiculos(id) on delete restrict,
  data_manutencao date not null,
  problema text not null,
  analise_mecanico text not null,
  peca_troca text,
  servico text,
  enviar_financeiro boolean not null default true,
  resolvido boolean not null default true,
  observacao text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.multas (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.veiculos(id) on delete restrict,
  valor numeric(12,2) not null check (valor > 0),
  data_multa date not null,
  local text not null,
  condutor text not null check (condutor in ('FELIPE', 'EVERTON')),
  vencimento date not null,
  observacao text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists usos_felipe_aberto_idx
  on public.usos (veiculo_id)
  where usuario_uso = 'FELIPE' and status = 'ABERTO';

create index if not exists despesas_data_idx on public.despesas (data_despesa);
create index if not exists manutencoes_data_idx on public.manutencoes (data_manutencao);
create index if not exists multas_data_idx on public.multas (data_multa);
create index if not exists usos_data_inicio_idx on public.usos (data_inicio);
create index if not exists usos_usuario_idx on public.usos (usuario_uso);

create or replace function public.usos_before_write()
returns trigger
language plpgsql
as $$
begin
  if new.km_final is not null then
    if new.km_final < new.km_inicial then
      raise exception 'KM final nÃ£o pode ser menor que KM inicial.';
    end if;
    new.km_rodado = new.km_final - new.km_inicial;
  else
    new.km_rodado = 0;
  end if;

  if new.status = 'FINALIZADO' and new.data_fim is null then
    new.data_fim = timezone('utc', now());
  end if;

  return new;
end;
$$;

drop trigger if exists trg_veiculos_updated_at on public.veiculos;
create trigger trg_veiculos_updated_at
before update on public.veiculos
for each row execute function public.set_updated_at();

drop trigger if exists trg_categorias_despesa_updated_at on public.categorias_despesa;
create trigger trg_categorias_despesa_updated_at
before update on public.categorias_despesa
for each row execute function public.set_updated_at();

drop trigger if exists trg_modelos_despesa_updated_at on public.modelos_despesa;
create trigger trg_modelos_despesa_updated_at
before update on public.modelos_despesa
for each row execute function public.set_updated_at();

drop trigger if exists trg_app_settings_updated_at on public.app_settings;
create trigger trg_app_settings_updated_at
before update on public.app_settings
for each row execute function public.set_updated_at();

drop trigger if exists trg_despesas_updated_at on public.despesas;
create trigger trg_despesas_updated_at
before update on public.despesas
for each row execute function public.set_updated_at();

drop trigger if exists trg_manutencoes_updated_at on public.manutencoes;
create trigger trg_manutencoes_updated_at
before update on public.manutencoes
for each row execute function public.set_updated_at();

drop trigger if exists trg_multas_updated_at on public.multas;
create trigger trg_multas_updated_at
before update on public.multas
for each row execute function public.set_updated_at();

drop trigger if exists trg_usos_updated_at on public.usos;
create trigger trg_usos_updated_at
before update on public.usos
for each row execute function public.set_updated_at();

drop trigger if exists trg_usos_before_write on public.usos;
create trigger trg_usos_before_write
before insert or update on public.usos
for each row execute function public.usos_before_write();

create or replace function public.start_felipe_use(
  p_veiculo_id uuid,
  p_km_inicial numeric,
  p_observacao text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last_felipe public.usos%rowtype;
  v_new_use_id uuid;
  v_tipo_veiculo text;
begin
  if p_km_inicial is null or p_km_inicial < 0 then
    raise exception 'Informe um KM inicial vÃ¡lido.';
  end if;

  select tipo_veiculo
    into v_tipo_veiculo
  from public.veiculos
  where id = p_veiculo_id;

  if exists (
    select 1
    from public.usos
    where veiculo_id = p_veiculo_id
      and usuario_uso = 'FELIPE'
      and status = 'ABERTO'
  ) then
    raise exception 'JÃ¡ existe um uso aberto do Felipe para este veÃ­culo.';
  end if;

  if coalesce(v_tipo_veiculo, 'CARRO') = 'CARRO' then
    select *
      into v_last_felipe
    from public.usos
    where veiculo_id = p_veiculo_id
      and usuario_uso = 'FELIPE'
      and status = 'FINALIZADO'
    order by data_fim desc
    limit 1;

    if found then
      if p_km_inicial < v_last_felipe.km_final then
        raise exception 'O KM inicial nÃ£o pode ser menor que o Ãºltimo KM final do Felipe.';
      end if;

      if p_km_inicial > v_last_felipe.km_final then
        insert into public.usos (
          veiculo_id,
          usuario_uso,
          km_inicial,
          km_final,
          data_inicio,
          data_fim,
          status,
          inferido,
          observacao
        )
        values (
          p_veiculo_id,
          'EVERTON',
          v_last_felipe.km_final,
          p_km_inicial,
          coalesce(v_last_felipe.data_fim, timezone('utc', now())),
          timezone('utc', now()),
          'FINALIZADO',
          true,
          'Uso inferido automaticamente pela diferenÃ§a entre o Ãºltimo KM final do Felipe e o novo KM inicial.'
        );
      end if;
    end if;
  end if;

  insert into public.usos (
    veiculo_id,
    usuario_uso,
    km_inicial,
    data_inicio,
    status,
    inferido,
    observacao
  )
  values (
    p_veiculo_id,
    'FELIPE',
    p_km_inicial,
    timezone('utc', now()),
    'ABERTO',
    false,
    nullif(trim(coalesce(p_observacao, '')), '')
  )
  returning id into v_new_use_id;

  update public.veiculos
     set km_atual = greatest(km_atual, p_km_inicial)
   where id = p_veiculo_id;

  return v_new_use_id;
end;
$$;

create or replace function public.finish_felipe_use(
  p_uso_id uuid,
  p_km_final numeric,
  p_observacao text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_use public.usos%rowtype;
begin
  if p_km_final is null or p_km_final < 0 then
    raise exception 'Informe um KM final vÃ¡lido.';
  end if;

  select *
    into v_use
  from public.usos
  where id = p_uso_id
    and usuario_uso = 'FELIPE'
    and status = 'ABERTO'
  limit 1;

  if not found then
    raise exception 'Uso aberto do Felipe nÃ£o encontrado.';
  end if;

  if p_km_final < v_use.km_inicial then
    raise exception 'O KM final nÃ£o pode ser menor que o KM inicial.';
  end if;

  update public.usos
     set km_final = p_km_final,
         data_fim = timezone('utc', now()),
         status = 'FINALIZADO',
         observacao = case
           when nullif(trim(coalesce(p_observacao, '')), '') is null then observacao
           else trim(coalesce(observacao, '') || ' ' || p_observacao)
         end
   where id = p_uso_id;

  update public.veiculos
     set km_atual = greatest(km_atual, p_km_final)
   where id = v_use.veiculo_id;

  return p_uso_id;
end;
$$;

alter table public.app_settings enable row level security;
alter table public.manutencoes enable row level security;
alter table public.multas enable row level security;
alter table public.veiculos enable row level security;
alter table public.categorias_despesa enable row level security;
alter table public.modelos_despesa enable row level security;
alter table public.despesas enable row level security;
alter table public.usos enable row level security;

drop policy if exists authenticated_all_app_settings on public.app_settings;
drop policy if exists authenticated_all_manutencoes on public.manutencoes;
drop policy if exists authenticated_all_multas on public.multas;
drop policy if exists authenticated_all_veiculos on public.veiculos;
drop policy if exists authenticated_all_categorias on public.categorias_despesa;
drop policy if exists authenticated_all_modelos on public.modelos_despesa;
drop policy if exists authenticated_all_despesas on public.despesas;
drop policy if exists authenticated_all_usos on public.usos;

create policy authenticated_all_app_settings on public.app_settings
for all to authenticated
using (true)
with check (true);

create policy authenticated_all_manutencoes on public.manutencoes
for all to authenticated
using (true)
with check (true);

create policy authenticated_all_multas on public.multas
for all to authenticated
using (true)
with check (true);

create policy authenticated_all_veiculos on public.veiculos
for all to authenticated
using (true)
with check (true);

create policy authenticated_all_categorias on public.categorias_despesa
for all to authenticated
using (true)
with check (true);

create policy authenticated_all_modelos on public.modelos_despesa
for all to authenticated
using (true)
with check (true);

create policy authenticated_all_despesas on public.despesas
for all to authenticated
using (true)
with check (true);

create policy authenticated_all_usos on public.usos
for all to authenticated
using (true)
with check (true);

grant execute on function public.start_felipe_use(uuid, numeric, text) to authenticated;
grant execute on function public.finish_felipe_use(uuid, numeric, text) to authenticated;

insert into public.categorias_despesa (nome, ativo)
values
  ('Abastecimento', true),
  ('ManutenÃ§Ã£o', true),
  ('Multa', true),
  ('Seguro', true),
  ('Impostos', true),
  ('Lavagem', true),
  ('Outros', true)
on conflict (nome) do nothing;

insert into public.app_settings (nome_app, nome_proprietario, nome_segundo_condutor)
select 'Carro Compartilhado', 'Felipe', 'Everton'
where not exists (
  select 1 from public.app_settings
);
