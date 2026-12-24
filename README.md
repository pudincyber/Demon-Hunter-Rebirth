# Demon Hunter (versão web, base)

Versão em HTML/Canvas do Demon Hunter. Roda no navegador, no PC ou no celular (modo paisagem).

## Arquivos
- `index.html`: página principal
- `style.css`: tela cheia e aviso para girar o celular
- `game.js`: menu, tela de modos, HUD e toques
- `assets/`: imagens (fundo do menu, recortes da HUD e ícone)

## Rodar localmente
Abra `index.html` no navegador. Para testar no celular, use um servidor local ou o GitHub Pages.

## Publicar no GitHub Pages
1. Crie um repositório e envie todos os arquivos desta pasta (com a estrutura de pastas).
2. Vá em **Settings > Pages**.
3. Em **Source**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`.
4. O jogo fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

## Ações da HUD
Em `game.js`, função `onHudAction(nome)`:
- `SETA_0` esquerda, `SETA_1` baixo, `SETA_2` direita
- `BOTAO_1` a `BOTAO_5` (botões da direita, de cima para baixo na folha)

Por enquanto nenhum botão faz nada.
