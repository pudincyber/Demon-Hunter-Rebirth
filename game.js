// Demon Hunter - versão web (base)
// Mesma lógica da versão Android (GameView.java).
(function () {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // ----- Telas -----
  const SCREEN_MENU = 0;
  const SCREEN_MODES = 1;
  const SCREEN_GAME = 2;

  // ----- Alvos de toque -----
  const T_NONE = -1;
  // 0, 1 e 2 = botões do menu / modos
  const T_BACK = 10;
  const T_LEFT = 20;   // 20, 21, 22 = setas
  const T_SKILL = 30;  // 30..34 = botões de ação

  // Áreas dos três botões dourados na imagem do menu {esq, topo, dir, base} (0..1)
  const MENU_SLOTS = [
    [0.000, 0.067, 0.320, 0.224], // JOGAR
    [0.000, 0.241, 0.320, 0.398], // SAVES
    [0.000, 0.419, 0.320, 0.576]  // OPÇÕES
  ];

  // Recortes da folha da HUD (pixels da imagem original): [x, y, largura, altura]
  const HUD_LEFT_SRC = [
    [26, 622, 108, 127],   // seta esquerda
    [131, 622, 130, 127],  // seta para baixo
    [258, 622, 112, 127]   // seta direita
  ];
  const HUD_SKILL_SRC = [
    [1652, 385, 119, 123],
    [1783, 468, 124, 112],
    [1649, 526, 121, 120],
    [1506, 630, 125, 119],
    [1775, 615, 139, 130]
  ];
  const LEFT_ORIGIN_X = 26, LEFT_ORIGIN_Y = 622, LEFT_H = 127;
  const RIGHT_ORIGIN_X = 1506, RIGHT_ORIGIN_Y = 385, RIGHT_W = 408, RIGHT_H = 360;

  const COLOR = {
    gold: '#7E6535',
    red: '#5C1414',
    redPressed: '#8A2222',
    disabled: '#2E1010',
    cream: '#F5E6C8',
    creamDim: '#8F7F6A',
    alert: '#FF3B3B'
  };

  const FONT_FAMILY = '"Arial Narrow", "Liberation Sans Narrow", Impact, sans-serif';

  // ----- Imagens -----
  const img = {};
  const IMAGE_FILES = {
    bg: 'assets/menu_bg.jpg',
    left: ['assets/hud_arrow_left.png', 'assets/hud_arrow_down.png', 'assets/hud_arrow_right.png'],
    skill: ['assets/hud_skill_1.png', 'assets/hud_skill_2.png', 'assets/hud_skill_3.png',
            'assets/hud_skill_4.png', 'assets/hud_skill_5.png']
  };

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Falha ao carregar ' + src));
      i.src = src;
    });
  }

  // ----- Estado -----
  let W = 0, H = 0, dpr = 1;
  let screen = SCREEN_MENU;
  let currentMode = '';
  const pointers = new Map(); // pointerId -> alvo
  let L = null;               // layout calculado
  let toastMsg = '';
  let toastUntil = 0;
  let ready = false;

  // ==================================================================
  // Layout
  // ==================================================================

  function computeLayout() {
    const bw = img.bg.naturalWidth;
    const bh = img.bg.naturalHeight;
    // "contain": a imagem inteira aparece (nenhum botão do menu é cortado)
    const s = Math.min(W / bw, H / bh);
    const dw = bw * s;
    const dh = bh * s;
    const ox = (W - dw) / 2;
    const oy = (H - dh) / 2;

    const bgRect = { x: ox, y: oy, w: dw, h: dh };
    const slots = MENU_SLOTS.map(r => ({
      x: ox + r[0] * dw, y: oy + r[1] * dh,
      w: (r[2] - r[0]) * dw, h: (r[3] - r[1]) * dh
    }));

    const m = 0.03 * H;
    const back = { x: W - m - 0.30 * H, y: m, w: 0.30 * H, h: 0.12 * H };

    const k = (0.46 * H) / RIGHT_H;
    const lx = m;
    const ly = H - m - LEFT_H * k;
    const left = HUD_LEFT_SRC.map(src => place(src, LEFT_ORIGIN_X, LEFT_ORIGIN_Y, lx, ly, k));

    const rx = W - m - RIGHT_W * k;
    const ry = H - m - RIGHT_H * k;
    const skill = HUD_SKILL_SRC.map(src => place(src, RIGHT_ORIGIN_X, RIGHT_ORIGIN_Y, rx, ry, k));

    L = {
      bgRect,
      slots,
      back,
      left,
      skill,
      slant: 0.035 * W,
      stroke: Math.max(2, 0.012 * H)
    };
  }

  function place(src, originX, originY, dx, dy, k) {
    return {
      x: dx + (src[0] - originX) * k,
      y: dy + (src[1] - originY) * k,
      w: src[2] * k,
      h: src[3] * k
    };
  }

  function resize() {
    dpr = window.devicePixelRatio || 1;
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ready) computeLayout();
  }

  // ==================================================================
  // Desenho
  // ==================================================================

  function contains(r, x, y) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function isPressed(target) {
    for (const t of pointers.values()) if (t === target) return true;
    return false;
  }

  function setText(size, color) {
    ctx.font = 'bold ' + Math.round(size) + 'px ' + FONT_FAMILY;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
  }

  function drawPanel(r, fill) {
    const s = L.slant;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(r.x + r.w, r.y);
    ctx.lineTo(r.x + r.w - s, r.y + r.h);
    ctx.lineTo(r.x, r.y + r.h);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = L.stroke * 2;
    ctx.strokeStyle = COLOR.gold;
    ctx.stroke();
  }

  function drawBackButton(pressed) {
    const b = L.back;
    const rad = b.h * 0.25;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, rad);
    ctx.fillStyle = pressed ? COLOR.redPressed : COLOR.red;
    ctx.fill();
    ctx.lineWidth = L.stroke;
    ctx.strokeStyle = COLOR.gold;
    ctx.stroke();
    setText(b.h * 0.45, COLOR.cream);
    ctx.fillText('VOLTAR', b.x + b.w / 2, b.y + b.h / 2);
  }

  function drawSprite(image, r, pressed) {
    ctx.save();
    if (pressed) {
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      ctx.translate(cx, cy);
      ctx.scale(0.9, 0.9);
      ctx.translate(-cx, -cy);
      ctx.globalAlpha = 0.67;
    }
    ctx.drawImage(image, r.x, r.y, r.w, r.h);
    ctx.restore();
  }

  function drawModes() {
    ctx.fillStyle = 'rgba(0,0,0,0.67)';
    ctx.fillRect(0, 0, W, H);

    const labels = ['MODO HISTÓRIA', 'JOGAR', 'TREINAR'];
    for (let i = 0; i < 3; i++) {
      const disabled = i === 0;
      const pressed = isPressed(i);
      const r = L.slots[i];
      const fill = disabled ? COLOR.disabled : (pressed ? COLOR.redPressed : COLOR.red);
      drawPanel(r, fill);

      const cx = r.x + r.w / 2 - L.slant / 2;
      const cy = r.y + r.h / 2;
      // Reduz a fonte se o texto não couber no painel
      let size = r.h * 0.34;
      setText(size, disabled ? COLOR.creamDim : COLOR.cream);
      const maxW = (r.w - L.slant) * 0.85;
      const tw = ctx.measureText(labels[i]).width;
      if (tw > maxW) size *= maxW / tw;
      setText(size, disabled ? COLOR.creamDim : COLOR.cream);
      ctx.fillText(labels[i], cx, disabled ? cy - r.h * 0.10 : cy);

      if (disabled) {
        setText(r.h * 0.17, COLOR.alert);
        ctx.fillText('EM DESENVOLVIMENTO', cx, cy + r.h * 0.24);
      }
    }
    drawBackButton(isPressed(T_BACK));
  }

  function drawGame() {
    // Fundo da arena
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1A0505');
    g.addColorStop(1, '#3D0B0B');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, H * 0.7);
    glow.addColorStop(0, 'rgba(255,26,26,0.2)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Nome do modo
    setText(H * 0.07, COLOR.alert);
    ctx.fillText(currentMode, W / 2, H * 0.02 + H * 0.035);

    // Área de jogo ainda vazia (base)
    setText(H * 0.04, 'rgba(245,230,200,0.4)');
    ctx.fillText('Arena em construção', W / 2, H / 2);

    // HUD
    for (let i = 0; i < 3; i++) drawSprite(img.left[i], L.left[i], isPressed(T_LEFT + i));
    for (let i = 0; i < 5; i++) drawSprite(img.skill[i], L.skill[i], isPressed(T_SKILL + i));

    drawBackButton(isPressed(T_BACK));
  }

  function drawToast() {
    if (!toastMsg || performance.now() > toastUntil) return;
    setText(H * 0.045, COLOR.cream);
    const w = ctx.measureText(toastMsg).width + H * 0.12;
    const h = H * 0.09;
    const x = W / 2 - w / 2, y = H * 0.82 - h / 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fillStyle = 'rgba(40,8,8,0.92)';
    ctx.fill();
    ctx.lineWidth = L.stroke;
    ctx.strokeStyle = COLOR.gold;
    ctx.stroke();
    setText(H * 0.045, COLOR.cream);
    ctx.fillText(toastMsg, W / 2, y + h / 2);
  }

  function draw() {
    ctx.fillStyle = '#1a0505';
    ctx.fillRect(0, 0, W, H);

    if (!ready) {
      setText(H * 0.05, COLOR.cream);
      ctx.fillText('Carregando...', W / 2, H / 2);
      return;
    }

    if (screen === SCREEN_GAME) {
      drawGame();
    } else {
      ctx.drawImage(img.bg, L.bgRect.x, L.bgRect.y, L.bgRect.w, L.bgRect.h);
      if (screen === SCREEN_MODES) drawModes();
    }
    drawToast();
  }

  function loop() {
    draw();
    requestAnimationFrame(loop);
  }

  // ==================================================================
  // Toque e teclado
  // ==================================================================

  function hitTest(x, y) {
    if (!L) return T_NONE;
    if (screen === SCREEN_GAME) {
      if (contains(L.back, x, y)) return T_BACK;
      for (let i = 0; i < 3; i++) if (contains(L.left[i], x, y)) return T_LEFT + i;
      for (let i = 0; i < 5; i++) if (contains(L.skill[i], x, y)) return T_SKILL + i;
      return T_NONE;
    }
    if (screen === SCREEN_MODES && contains(L.back, x, y)) return T_BACK;
    if (screen === SCREEN_MENU || screen === SCREEN_MODES) {
      for (let i = 0; i < 3; i++) if (contains(L.slots[i], x, y)) return i;
    }
    return T_NONE;
  }

  function localPos(e) {
    const b = canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }

  function setScreen(s) {
    screen = s;
    pointers.clear();
  }

  function startGame(modo) {
    currentMode = modo;
    setScreen(SCREEN_GAME);
  }

  function toast(msg) {
    toastMsg = msg;
    toastUntil = performance.now() + 1500;
  }

  /**
   * Ponto de extensão para as ações da HUD (igual ao onHudAction do Android).
   * Por enquanto nenhum botão faz nada.
   * nome: 'SETA_0' esquerda, 'SETA_1' baixo, 'SETA_2' direita,
   *       'BOTAO_1' a 'BOTAO_5' (botões da direita)
   */
  function onHudAction(nome) {
    // TODO: implementar a ação de cada botão
  }

  function activate(target) {
    if (screen === SCREEN_MENU) {
      if (target === 0) setScreen(SCREEN_MODES);
      else if (target === 1) toast('Saves: em breve');
      else if (target === 2) toast('Opções: em breve');
    } else if (screen === SCREEN_MODES) {
      if (target === T_BACK) setScreen(SCREEN_MENU);
      else if (target === 0) toast('Modo História: em desenvolvimento');
      else if (target === 1) startGame('JOGAR');
      else if (target === 2) startGame('TREINAR');
    } else if (screen === SCREEN_GAME) {
      if (target === T_BACK) setScreen(SCREEN_MODES);
      else if (target >= T_LEFT && target < T_LEFT + 3) onHudAction('SETA_' + (target - T_LEFT));
      else if (target >= T_SKILL && target < T_SKILL + 5) onHudAction('BOTAO_' + (target - T_SKILL + 1));
    }
  }

  function handleBack() {
    if (screen === SCREEN_GAME) { setScreen(SCREEN_MODES); return true; }
    if (screen === SCREEN_MODES) { setScreen(SCREEN_MENU); return true; }
    return false;
  }

  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    const p = localPos(e);
    pointers.set(e.pointerId, hitTest(p.x, p.y));
  });

  window.addEventListener('pointerup', e => {
    const target = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (target === undefined || target === T_NONE) return;
    const p = localPos(e);
    if (hitTest(p.x, p.y) === target) activate(target);
  });

  window.addEventListener('pointercancel', e => pointers.delete(e.pointerId));

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' || e.key === 'Backspace') {
      if (handleBack()) e.preventDefault();
    }
  });

  window.addEventListener('resize', resize);
  document.addEventListener('contextmenu', e => e.preventDefault());

  // ==================================================================
  // Início
  // ==================================================================

  resize();
  Promise.all([
    loadImage(IMAGE_FILES.bg),
    Promise.all(IMAGE_FILES.left.map(loadImage)),
    Promise.all(IMAGE_FILES.skill.map(loadImage))
  ]).then(([bg, left, skill]) => {
    img.bg = bg;
    img.left = left;
    img.skill = skill;
    ready = true;
    computeLayout();
  }).catch(err => {
    console.error(err);
    ready = false;
  });

  requestAnimationFrame(loop);
})();
