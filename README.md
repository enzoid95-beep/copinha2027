# Copinha 2027 · Operação CazéTV

Painel de produção das transmissões da Copinha 2027: próximo jogo, grade, escala da equipe, o que falta preencher e as diferenças entre as duas abas da planilha.

## Abrir no computador

O painel lê arquivos CSV, por isso precisa de um servidor local (abrir o `index.html` com dois cliques não carrega os dados):

```bash
python3 -m http.server 8000 -d public
```

Depois, acesse `http://localhost:8000`.

## Atualizar os dados

1. Na planilha, abra a aba e use **Arquivo > Fazer download > Valores separados por vírgula (.csv)**.
2. Substitua o arquivo em `public/data/`, mantendo o nome:

| Aba da planilha | Arquivo |
| --- | --- |
| PLANILHA COPINHA 2027 | `public/data/escala.csv` |
| Dados originais | `public/data/originais.csv` |

Mantenha os nomes das colunas. Quando os jogos das próximas fases forem preenchidos, eles entram na grade.

## Arquivos

| Arquivo | O que tem |
| --- | --- |
| `public/index.html` | Estrutura e textos |
| `public/styles.css` | Cores, degradês e layout |
| `public/app.js` | Cálculos, filtros e gráficos |
| `public/dash.js` | Leitura dos CSVs e atualização da tela |
| `public/fonts/` | Barlow Condensed (licença OFL) |
| `functions/_middleware.js` | Login obrigatório com e-mail da empresa |

## Publicação e login

O site é publicado pelo Cloudflare Pages a cada envio para a `main`, com a pasta de saída `public` e sem comando de build. Só entra quem faz login no Google com e-mail do domínio permitido.

| Variável no Cloudflare | Valor |
| --- | --- |
| `GOOGLE_CLIENT_ID` | Da credencial OAuth do Google |
| `GOOGLE_CLIENT_SECRET` | Da credencial OAuth do Google, marcada como secreta |
| `DOMINIO_PERMITIDO` | Domínio da equipe, sem `@` |

No Google, o endereço de retorno é `https://ENDERECO-DO-SITE/api/auth/callback`. Se faltar alguma variável, o site fica bloqueado. Mudança de variável só vale na publicação seguinte.

## Privacidade

Os CSVs têm nomes da equipe. Mantenha o repositório privado: o login protege o site, não o código.
