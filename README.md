# Carro Compartilhado

Sistema web mobile-first em HTML, CSS e JavaScript puro para controlar uso de carro compartilhado, despesas e rateio por quilometragem usando Supabase como backend.

## Stack

- HTML estático
- CSS responsivo mobile-first
- JavaScript puro com módulos ES
- Supabase Auth + Database + RPC

## Estrutura

```text
.
|-- index.html
|-- assets
|   |-- css
|   |   `-- styles.css
|   `-- js
|       |-- app.js
|       |-- supabase.js
|       `-- services
|           |-- api.js
|           `-- ui.js
`-- sql
    `-- init.sql
```

## Funcionalidades implementadas

- Dashboard com cards de km, despesas, custo por km e rateio
- Cadastro de veículos
- Cadastro de categorias de despesa
- Cadastro de modelos de despesa
- Lançamento e edição de despesas
- Contas a pagar
- Registro de uso do Felipe com abertura e finalização
- Inferência automática de uso do Everton quando há salto de quilometragem
- Relatórios por período
- Configurações do app
- Login com Supabase Auth
- Navegação lateral oculta com foco em celular

## Regra principal de uso inferido

Ao iniciar um novo uso do Felipe, a função SQL `start_felipe_use` faz o seguinte:

1. Busca o último uso finalizado do Felipe no veículo.
2. Compara o último `km_final` com o novo `km_inicial`.
3. Se o novo `km_inicial` for maior, cria automaticamente um uso finalizado do Everton com a diferença.
4. Impede dois usos abertos do Felipe ao mesmo tempo.

## Como configurar no Supabase

1. Crie um projeto no Supabase.
2. Abra o SQL Editor.
3. Execute o arquivo [sql/init.sql](sql/init.sql).
4. Em `Authentication > Users`, crie o usuário que será usado pelo Felipe.
5. Copie a `Project URL` e a `anon key`.
6. Edite [assets/js/supabase.js](assets/js/supabase.js) e substitua:

```js
window.SUPABASE_CONFIG = {
  supabaseUrl: "https://YOUR-PROJECT.supabase.co",
  supabaseAnonKey: "YOUR-ANON-KEY"
};
```

## Como rodar localmente

Como o projeto é estático, basta servir a pasta com qualquer servidor HTTP.

Exemplo com VS Code Live Server ou com Python:

```bash
python -m http.server 5500
```

Depois acesse:

```text
http://localhost:5500
```

## Deploy

Pode ser publicado diretamente em:

- Supabase Hosting
- Netlify
- Vercel
- GitHub Pages
- Cloudflare Pages

Basta subir os arquivos estáticos do projeto.

## Observações de produção

- O frontend usa `supabase.auth.signInWithPassword`, então o acesso fica restrito a usuários autenticados.
- As tabelas usam RLS com política para `authenticated`.
- As funções RPC `start_felipe_use` e `finish_felipe_use` concentram a regra crítica no banco.
- O campo `cartao_titular` é exigido quando a forma de pagamento for `CARTAO`.

## Relatórios e rateio

O frontend calcula:

- km total do período
- km do Felipe
- km do Everton
- percentual de uso por usuário
- despesas fixas
- despesas variáveis
- custo por km
- quanto cabe ao Felipe
- quanto cabe ao Everton

Regras aplicadas:

- Despesas fixas: 100% Felipe
- Despesas variáveis: rateio proporcional por km do período

## Próximos ajustes recomendados

- Adicionar exportação CSV/PDF
- Adicionar paginação para listas grandes
- Adicionar máscara visual para placa e moeda
- Criar relatórios SQL materializados para volumes maiores
# CONTROLEVEICULOS
