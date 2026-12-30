# Copinha 2027 · Operação CazéTV

Painel de produção das transmissões da Copinha 2027: próximo jogo, grade, escala da equipe, o que falta preencher e as diferenças entre as duas abas da planilha.

## Abrir no computador

O painel lê arquivos CSV, por isso precisa de um servidor local (abrir o `index.html` com dois cliques não carrega os dados):

```bash
python3 -m http.server 8000
```

Depois, acesse `http://localhost:8000`.

## Atualizar os dados

1. Na planilha, abra a aba e use **Arquivo > Fazer download > Valores separados por vírgula (.csv)**.
2. Substitua o arquivo em `data/`, mantendo o nome:

| Aba da planilha | Arquivo |
| --- | --- |
| PLANILHA COPINHA 2027 | `data/escala.csv` |
| Dados originais | `data/originais.csv` |

Mantenha os nomes das colunas. Quando os jogos das próximas fases forem preenchidos, eles entram na grade.

## Arquivos

| Arquivo | O que tem |
| --- | --- |
| `index.html` | Estrutura e textos |
| `styles.css` | Cores, degradês e layout |
| `app.js` | Cálculos, filtros e gráficos |
| `dash.js` | Leitura dos CSVs e atualização da tela |
| `fonts/` | Barlow Condensed (licença OFL) |

## Site

O painel é publicado pelo GitHub Pages, a partir da branch `main` (pasta raiz), em https://enzoid95-beep.github.io/copinha2027/. Cada envio para a `main` atualiza o site em alguns minutos.

O site e os dados são públicos: não coloque nos CSVs telefone, e-mail, documento ou valor.
