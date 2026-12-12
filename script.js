// ===== Ajustes: segundo do vídeo para cada pose =====
const POSE = {
  descanso: 0.0,
  esquerda: 1.9,  // em 1.2s o soldado ainda está começando a virar
  frente:   2.6,  // em 2.1s ele ainda mira para a esquerda
  direita:  3.1,
  cima:     4.1,
};
const SUAVIDADE = 7;            // maior = resposta mais rápida
const TEMPO_PARADO = 3000;      // ms sem mexer até voltar ao descanso
const KEY_MIN = 0.12, KEY_MAX = 0.24; // quanto "verde" começa / termina de sumir

const video  = document.getElementById('video');
const canvas = document.getElementById('soldado');
const ctx    = canvas.getContext('2d', { willReadFrequently: true });
const aviso  = document.getElementById('aviso');

let alvo = 0, atual = 0, anterior = performance.now(), timer;

// ----- Carregamento -----
// Com servidor: lê o 1.mp4. Abrindo com duplo clique: o navegador bloqueia,
// então usa a cópia do mesmo vídeo que está em video.js.
async function carregar() {
  try {
    if (location.protocol === 'file:') throw new Error('arquivo local');
    const r = await fetch('assets/1.mp4');
    if (!r.ok) throw new Error(r.status);
    video.src = URL.createObjectURL(await r.blob());
  } catch {
    const s = document.createElement('script');
    s.src = 'assets/video.js';
    s.onload = () => { video.src = window.VIDEO_DATA; video.load(); };
    s.onerror = falhou;
    document.body.appendChild(s);
  }
}
function falhou() { aviso.hidden = false; aviso.textContent = 'Não achei o vídeo. Confira a pasta assets.'; }
video.addEventListener('error', falhou);

// ----- Chroma key -----
function desenhar() {
  const w = canvas.width, h = canvas.height;
  ctx.drawImage(video, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const max = r > b ? r : b;
    if (g <= max) continue;                 // não é esverdeado
    const verde = (g - max) / g;            // proporcional: pega também a sombra do fundo
    if (verde >= KEY_MAX) d[i + 3] = 0;
    else if (verde > KEY_MIN) {             // borda suave, sem halo verde
      d[i + 3] = 255 * (KEY_MAX - verde) / (KEY_MAX - KEY_MIN);
      d[i + 1] = max;
    }
  }
  ctx.putImageData(img, 0, 0);
}
video.addEventListener('loadeddata', () => { aviso.hidden = true; desenhar(); });
video.addEventListener('seeked', desenhar);

// ----- Mouse / toque -----
function mirar(e) {
  if (e.target.closest('#menu, #painel, button')) return;
  const x = e.clientX / innerWidth, y = e.clientY / innerHeight;
  if (y < 0.28)                  alvo = POSE.cima;
  else if (x < 0.38)             alvo = POSE.esquerda;
  else if (x > 0.62)             alvo = POSE.direita;
  else if (y > 0.65)             alvo = POSE.frente;
  else                           alvo = POSE.descanso;
  dispatchEvent(new CustomEvent('pose', { detail: alvo }));
  clearTimeout(timer);
  timer = setTimeout(descansar, TEMPO_PARADO);
}
function descansar() { alvo = POSE.descanso; }
addEventListener('pointermove', mirar);
addEventListener('pointerdown', mirar);
document.documentElement.addEventListener('mouseleave', descansar);

// ----- Interpolação (lerp), igual em telas de 60 ou 144 Hz -----
function animar(agora) {
  const dt = Math.min((agora - anterior) / 1000, 0.1);
  anterior = agora;
  atual += (alvo - atual) * (1 - Math.exp(-SUAVIDADE * dt));
  // só pede outro quadro quando o anterior já chegou (24 quadros por segundo no vídeo)
  if (video.readyState >= 2 && !video.seeking && Math.abs(video.currentTime - atual) > 1 / 30) {
    video.currentTime = atual;
  }
  requestAnimationFrame(animar);
}

// ----- Menu retrátil -----
const toggle = document.getElementById('toggle');
const menu = document.getElementById('menu');
function abrirMenu(abrir) {
  menu.classList.toggle('aberto', abrir);
  menu.inert = !abrir;
  toggle.setAttribute('aria-expanded', abrir);
  toggle.setAttribute('aria-label', abrir ? 'Fechar menu' : 'Abrir menu');
}
toggle.addEventListener('click', () => abrirMenu(!menu.classList.contains('aberto')));
addEventListener('keydown', e => { if (e.key === 'Escape') abrirMenu(false); });
menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  menu.querySelector('.ativo').classList.remove('ativo');
  a.classList.add('ativo');
}));

// Botão inferior e setas do cabeçalho recolhem os links
const links = document.getElementById('links');
menu.querySelectorAll('.recolher').forEach(el => el.addEventListener('click', () => links.classList.toggle('recolhido')));
document.getElementById('recolher').addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); links.classList.toggle('recolhido'); }
});

abrirMenu(true); // começa aberto em telas largas
if (innerWidth < 700) abrirMenu(false);

carregar();
requestAnimationFrame(animar);
