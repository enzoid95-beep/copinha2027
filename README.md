# Copinha 2027 · Operação CazéTV

Painel de produção das transmissões da Copinha 2027: próximo jogo, grade, escala da equipe e próximas fases.

## Editar um jogo

Abra o jogo na grade e clique em **Editar jogo**, ou envie arquivos ali mesmo. Quem tiver o link pode editar. As mudanças ficam no banco e aparecem para todos em até 20 segundos.

Cada mudança fica no histórico do banco (`privado.historico`, com o antes e o depois), então dá para desfazer. Remover um arquivo só o tira da lista.

## Abrir no computador

```bash
python3 -m http.server 8000
```

Depois, acesse `http://localhost:8000`. **Atenção:** a versão local usa o mesmo banco do site.

## Arquivos

| Arquivo | O que tem |
| --- | --- |
| `index.html` | Estrutura e textos |
| `styles.css` | Cores, degradês e layout |
| `app.js` | Cálculos, filtros e edição |
| `banco.js` | Leitura, gravação e envio de arquivos no Supabase |
| `dash.js` | Atualização da tela |
| `banco.sql` | Tabelas e regras de acesso do banco |
| `fonts/` | Barlow Condensed (licença OFL) |

## Site

O painel é publicado pelo GitHub Pages, a partir da branch `main` (pasta raiz), em https://enzoid95-beep.github.io/copinha2027/. Cada envio para a `main` atualiza o site em alguns minutos.

O site e os dados são públicos: não escreva nem envie telefone, documento, contrato ou cachê.
