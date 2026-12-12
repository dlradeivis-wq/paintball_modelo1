// ===== Áudio, disparo, tinta, pombo e painel =====
const som = (arquivo, volume, loop = false) => {
  const a = new Audio('assets/' + arquivo);
  a.volume = volume; a.loop = loop; a.preload = 'auto';
  return a;
};
const audio = {
  fundo:  som('bg_sound.mp3', 0.22, true),
  passos: som('step.mp3', 0.55, true),
  tiro:   som('shoot_sound.mp3', 0.85),
  asas:   som('clapwing.mp3', 0.70, true),
};
let ligado = true, ac, pararPassos, poseAtual = 0, semTiro = false;
const tocar = a => ligado ? a.play().catch(() => {}) : null;

// ----- Desbloqueio: o navegador só libera som após clique, toque ou tecla -----
function destravar() {
  ac = ac || new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === 'suspended') ac.resume();
  if (audio.fundo.paused) tocar(audio.fundo);
}
['pointermove', 'pointerdown', 'keydown'].forEach(ev => addEventListener(ev, destravar, { capture: true }));

const botaoSom = document.getElementById('som');
botaoSom.addEventListener('click', () => {
  ligado = !ligado;
  Object.values(audio).forEach(a => a.muted = !ligado);
  if (ligado) tocar(audio.fundo);
  botaoSom.textContent = ligado ? 'Som ON' : 'Som OFF';
  botaoSom.setAttribute('aria-pressed', ligado);
});

// ----- Passos: só quando o soldado muda de posição -----
addEventListener('pose', e => {
  if (e.detail === poseAtual) return;
  poseAtual = e.detail;
  tocar(audio.passos);
  clearTimeout(pararPassos);
  pararPassos = setTimeout(() => audio.passos.pause(), 900);
});

// ----- Disparo -----
audio.tiro.addEventListener('error', () => semTiro = true);
function estampido() {          // usado enquanto não houver shoot_sound.mp3
  if (!ligado || !ac) return;
  const n = ac.sampleRate * 0.18, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4);
  const fonte = ac.createBufferSource(), filtro = ac.createBiquadFilter(), ganho = ac.createGain();
  fonte.buffer = buf; filtro.type = 'lowpass'; filtro.frequency.value = 2500; ganho.gain.value = 0.85;
  fonte.connect(filtro).connect(ganho).connect(ac.destination);
  fonte.start();
}

const soldado = document.getElementById('soldado');
const tinta = document.getElementById('tinta');
const cores = ['#ff5500', '#00c8e8', '#d7263d', '#b6e01c'];

function respingo(x, y) {
  const cor = cores[Math.floor(Math.random() * cores.length)];
  let gotas = '<circle r="17"/>';
  for (let i = 0; i < 18; i++) {
    const a = Math.random() * 6.28, r = 14 + Math.random() * 34;
    gotas += `<circle cx="${Math.cos(a) * r}" cy="${Math.sin(a) * r}" r="${2 + Math.random() * (52 - r) / 4}"/>`;
  }
  tinta.insertAdjacentHTML('beforeend', `<svg viewBox="-55 -55 110 110" fill="${cor}" style="left:${x}px;top:${y}px">${gotas}</svg>`);
  const el = tinta.lastElementChild;
  gsap.from(el, { scale: 0.2, duration: 0.18, ease: 'back.out(3)' });
  gsap.to(el, { opacity: 0, delay: 2.5, duration: 1, onComplete: () => el.remove() });
}

addEventListener('pointerdown', e => {
  if (e.button || e.target.closest('#menu, #painel, button')) return;
  // Passo 1: imediato
  if (semTiro) estampido();
  else { audio.tiro.currentTime = 0; tocar(audio.tiro); }
  gsap.fromTo(soldado, { y: 12, rotation: e.clientX < innerWidth / 2 ? 0.8 : -0.8 },
    { y: 0, rotation: 0, duration: 0.35, ease: 'power3.out', overwrite: true });
  respingo(e.clientX, e.clientY);
  // Passo 2: 200 ms depois
  gsap.delayedCall(0.2, voar);
});

// ----- Pombo -----
// O verde do Pombo.gif já foi removido e os 128 quadros viraram uma folha de sprites
const ceu = document.getElementById('ceu');
const pincel = ceu.getContext('2d');
const folha = new Image();
folha.src = 'assets/pombo_sprite.png';
const QUADROS = 128, COLUNAS = 8;
const pombos = [];
let paraDireita = true;

function redimensionar() { ceu.width = innerWidth; ceu.height = innerHeight; }
addEventListener('resize', redimensionar);
redimensionar();

function voar() {
  if (!folha.complete || pombos.length >= 5) return;
  const p = { t: 0, dir: paraDireita, y: 0.07 + Math.random() * 0.12 };
  paraDireita = !paraDireita;
  pombos.push(p);
  gsap.killTweensOf(audio.asas);
  audio.asas.volume = 0.70;
  if (audio.asas.paused) { audio.asas.currentTime = 0; tocar(audio.asas); }
  gsap.to(p, { t: 1, duration: 4, ease: 'none', onComplete: () => {
    pombos.splice(pombos.indexOf(p), 1);
    if (!pombos.length) gsap.to(audio.asas, { volume: 0, duration: 0.6, onComplete: () => audio.asas.pause() });
  } });
}

let limpo = true;
gsap.ticker.add(() => {
  if (!pombos.length && limpo) return;
  pincel.clearRect(0, 0, ceu.width, ceu.height);
  limpo = !pombos.length;
  const qw = folha.width / COLUNAS, qh = folha.height / Math.ceil(QUADROS / COLUNAS);
  const w = Math.max(55, innerHeight * 0.11), h = w * qh / qw;   // proporção de ave ao fundo
  pombos.forEach(p => {
    const q = Math.floor(p.t * 4 * 24) % QUADROS;                // 24 quadros por segundo
    const x = -w + p.t * (ceu.width + 2 * w);
    const y = innerHeight * p.y + Math.sin(p.t * 9) * 8;
    pincel.save();
    pincel.translate(p.dir ? x : ceu.width - x, y);
    pincel.scale(p.dir ? 1 : -1, 1);
    pincel.drawImage(folha, (q % COLUNAS) * qw, Math.floor(q / COLUNAS) * qh, qw, qh, -w / 2, 0, w, h);
    pincel.restore();
  });
});

// ----- Painel deslizante dos itens do menu (a tela continua inteira) -----
const painel = document.getElementById('painel');
const textos = {
  'quem-somos': ['Quem somos', 'Escreva aqui a história da equipe.'],
  galeria: ['Galeria', 'As fotos das partidas entram aqui.'],
  contato: ['Contato', 'Coloque aqui o WhatsApp e o Instagram.'],
};
function mostrar(id) {
  const t = textos[id];
  if (t) { painel.querySelector('h2').textContent = t[0]; painel.querySelector('p').textContent = t[1]; }
  painel.inert = !t;
  gsap.to(painel, { xPercent: t ? 0 : 105, x: 0, duration: 0.6, ease: 'power3.out' });
}
gsap.set(painel, { x: 0, xPercent: 105 });
document.querySelectorAll('#menu a').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  mostrar(a.getAttribute('href').slice(1));
}));
document.getElementById('fechar').addEventListener('click', () => mostrar('home'));
