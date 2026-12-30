# Copinha 2027 · Operação CazéTV

Painel de produção das transmissões da Copinha 2027: a central da equipe de transmissões.

## Abas

- **Transmissões:** próximo jogo, grade da CazéTV e *Minha escala* (só os jogos de quem está vendo, com agenda e texto para o WhatsApp). Avisa quando a FPF publica jogo novo da CazéTV.
- **Página do jogo** (`#jogo/...`): equipe, arquivos, o que está em jogo, grupo, campanha dos dois times em 2027 e 2026, ficha para imprimir e histórico com desfazer.
- **Competição:** grupos, jogos do dia, artilharia e regulamento.
- **Drive de Conteúdo:** atalhos para as pastas do Google Drive. O painel não lê os arquivos nem muda permissões, e pasta nova no Drive precisa ser adicionada aqui.

## De onde vêm os dados

- **Escala da CazéTV:** digitada no painel. As mudanças aparecem para todos em até 20 segundos e ficam no histórico do banco (`privado.historico`, com o antes e o depois), então dá para desfazer. Excluir um jogo ou um arquivo só o tira da tela.
- **Tabela, resultados, artilharia e escudos:** site da FPF. A função `sincronizar-fpf`, no Supabase, confere a cada 5 minutos, das 8h à 0h55. A classificação é calculada pelos resultados e usa a da FPF quando ela já saiu.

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
| `app.js` | Aba Transmissões: grade, edição e arquivos |
| `jogo.js` | Página do jogo e ficha |
| `selecao.js` | Listas, calendário e horários no visual do site (o `<select>` ou campo original guarda o valor) |
| `escala.js` | Minha escala, WhatsApp, agenda, choques, jogos novos e histórico |
| `drive.js` | Aba Drive de Conteúdo |
| `competicao.js` | Aba Competição, navegação e atualização |
| `banco.js` | Leitura, gravação e envio de arquivos no Supabase |
| `dash.js` | Atualização da tela |
| `banco.sql` e `banco-competicao.sql`, `banco-pastas.sql`, `banco-historico.sql` | Tabelas e regras de acesso do banco |
| `funcoes/` | Cópia das funções do Supabase: dados da FPF e limpeza do fundo dos escudos |
| `fonts/` | Barlow Condensed (licença OFL) |

## Site

O painel é publicado pelo GitHub Pages, a partir da branch `main` (pasta raiz), em https://enzoid95-beep.github.io/copinha2027/. Cada envio para a `main` atualiza o site em alguns minutos.

O site e os dados são públicos: não escreva nem envie telefone, documento, contrato ou cachê.
