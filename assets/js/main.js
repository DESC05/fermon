import { crearObra } from './obra.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);

const tramo = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const limitar = (v) => Math.min(1, Math.max(0, v));

// Menos movimiento: sin scroll suave, sin video ligado al scroll ni persianas; todo se lee quieto.
const consulta = matchMedia('(prefers-reduced-motion: reduce)');
const reducido = { valor: consulta.matches };
document.documentElement.classList.toggle('quieta', reducido.valor);
consulta.addEventListener('change', () => location.reload());

let lenis = null;
if (!reducido.valor) {
  // anchors: los enlaces del menú llegan deslizando, con la misma suavidad que la rueda.
  lenis = new Lenis({ lerp: 0.07, wheelMultiplier: 0.9, touchMultiplier: 1, anchors: { duration: 1.8 } });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// ---------- Barra: se esconde al bajar y vuelve al subir ----------
const barraSup = $('.barra');
ScrollTrigger.create({
  start: 0, end: 'max',
  onUpdate: (st) => barraSup.classList.toggle('oculta', st.direction === 1 && st.scroll() > innerHeight * 0.4),
});
barraSup.addEventListener('focusin', () => barraSup.classList.remove('oculta'));
// Sobre el cierre naranja, el botón naranja de la barra se perdería: pasa a oscuro.
ScrollTrigger.create({ trigger: '.cierre', start: 'top 72px', end: 'max', toggleClass: { targets: barraSup, className: 'sobre-naranja' } });

// ---------- Títulos que suben palabra por palabra ----------
// Cada palabra queda en su propia caja con overflow oculto; solo se mueve con transform.
$$('[data-dividir]').forEach((el) => {
  const palabras = el.textContent.trim().split(/\s+/);
  el.textContent = '';
  palabras.forEach((p, i) => {
    const caja = document.createElement('span');
    caja.className = 'palabra';
    const dentro = document.createElement('span');
    // El ¿/¡ de la fuente está a la altura de las minúsculas: en mayúsculas se sube para que no toque la línea de abajo.
    const signo = p.match(/^([¿¡])(.+)$/);
    if (signo) {
      const s = document.createElement('span');
      s.className = 'signo';
      s.textContent = signo[1];
      dentro.append(s, signo[2]);
    } else dentro.textContent = p;
    caja.append(dentro);
    el.append(caja, i < palabras.length - 1 ? ' ' : '');
  });
});

if (!reducido.valor) {
  // ---------- Portada: la obra entra en las letras y el titular sube ----------
  const entrada = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
    .to(['[data-marca-velo]', '[data-marca-foto]'], { xPercent: 0, x: 0, duration: 2.2, ease: 'expo.inOut' }, 0)
    .from('.portada__titulo .palabra > span', { yPercent: 110, duration: 1.3, stagger: 0.06 }, 0.9)
    .from('.portada [data-entra]', { opacity: 0, y: 18, duration: 1.2, stagger: 0.1 }, 1.1);
  // La foto entra recién cuando está decodificada: si no, el barrido arranca a tirones mientras carga.
  const fotoPortada = new Image();
  fotoPortada.src = 'assets/video/portada.jpg';
  fotoPortada.decode().catch(() => {}).then(() => entrada.play());
  gsap.to('.portada__marca', {
    scale: 1.12, yPercent: 10, ease: 'none',
    scrollTrigger: { trigger: '[data-portada]', start: 'top top', end: 'bottom top', scrub: 1 },
  });

  // ---------- Resto de títulos y textos: entran una vez, al llegar ----------
  $$('[data-dividir]').forEach((el) => {
    if (el.closest('.portada')) return;
    gsap.from(el.querySelectorAll('.palabra > span'), {
      yPercent: 110, duration: 1.2, stagger: 0.07, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    });
  });
  $$('[data-entra]').forEach((el) => {
    if (el.closest('.portada')) return;
    gsap.from(el, { opacity: 0, y: 28, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });
}

// ---------- La obra: el video avanza con el scroll ----------
const video = $('[data-cine-video]');
const caps = $$('[data-cap]').map((el) => {
  const [a, b] = el.dataset.cap.split(' ').map(Number);
  return { el, a, b };
});
// Panorámico en pantallas horizontales; vertical 4:5 en tablet de pie, y liviano (720 px) en celular.
const ancha = matchMedia('(min-aspect-ratio: 1/1)').matches;
const chica = matchMedia('(max-width: 760px)').matches;
// Pantallas de más de 2000 px reales (PC con escala 125 % o más, 1440p, 4K) llevan el video 2560×1440: el de 1080 se vería estirado.
const grande = ancha && (innerWidth * devicePixelRatio > 2000 || innerHeight * devicePixelRatio > 1150);
const nombre = grande ? 'obra-2k' : ancha ? 'obra' : chica ? 'obra-movil' : 'obra-vertical';
const fuente = `assets/video/${nombre}.mp4`;
video.poster = `assets/video/${nombre}.jpg`;
// Se baja entero y se usa desde memoria: así se puede saltar a cualquier cuadro aunque el servidor no sirva por partes.
fetch(fuente)
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
  .then((b) => { video.src = URL.createObjectURL(b); })
  .catch(() => { video.src = fuente; });

if (!reducido.valor) {
  // Al bajar de la portada, la ventana del video se abre hasta llenar la pantalla.
  // Se recorta (clip-path), nunca se escala: en Windows el video va en una capa de hardware y si cambia
  // de tamaño el navegador la rehace en cada cuadro (medido: 353 reasignaciones en 13 s, cuadros de 25–35 ms).
  gsap.fromTo('[data-cine-marco]', { clipPath: 'inset(12% 14% 0% 14%)' }, {
    clipPath: 'inset(0% 0% 0% 0%)', ease: 'none',
    scrollTrigger: { trigger: '[data-cine]', start: 'top bottom', end: 'top top', scrub: 1 },
  });

  let meta = 0, actual = 0;
  ScrollTrigger.create({ trigger: '[data-cine]', start: 'top top', end: 'bottom bottom', onUpdate: (st) => { meta = st.progress; } });
  // Todo lo del cine (video, textos y rieles de cada paso) sigue el mismo avance amortiguado.
  const pasos = $$('[data-paso]');
  const rieles = pasos.map((li) => li.querySelector('i'));
  let pasoActual = 0;
  const pintarCine = (p) => {
    const i = Math.max(0, caps.findIndex(({ a, b }) => p >= a && p < b));
    if (i !== pasoActual) {
      pasos[pasoActual].classList.remove('activo');
      pasos[i].classList.add('activo');
      pasoActual = i;
    }
    caps.forEach(({ el, a, b }, k) => {
      rieles[k].style.transform = `scaleX(${tramo(p, a, Math.min(b, 1))})`;
      const entra = a === 0 ? 1 : tramo(p, a, a + 0.035);
      el.style.opacity = Math.min(entra, 1 - tramo(p, b - 0.035, b));
      el.style.transform = `translateY(${(1 - entra) * 48}px)`;
    });
  };
  pintarCine(0);
  // Safari no pinta un cuadro buscado hasta que el video se reprodujo una vez.
  video.addEventListener('loadeddata', () => video.play().then(() => video.pause()).catch(() => {}), { once: true });
  gsap.ticker.add((_, dt) => {
    // Amortiguado lento (constante de 320 ms) que no depende de los Hz de la pantalla.
    if (actual !== meta) {
      actual += (meta - actual) * (1 - Math.exp(-dt / 320));
      if (Math.abs(meta - actual) < 1e-4) actual = meta;
      pintarCine(actual);
    }
    const t = actual * (video.duration || 0);
    if (video.readyState >= 1 && !video.seeking && Math.abs(video.currentTime - t) > 0.01) video.currentTime = t;
  });
}
// ---------- Sepárala: maqueta 3D que se arma y se abre por capas ----------
const caja = $('[data-maqueta-caja]');
const control = $('[data-separar]');
const maqueta = crearObra($('[data-maqueta]'), $$('[data-capa]'), { reducido, maqueta: true });
// En la escena, el avance P de .5 a .8 levanta la casa y de .8 a 1 la separa.
const estadoMaqueta = { P: reducido.valor ? 0.8 : 0.5, meta: reducido.valor ? 0.8 : 0.5 };
function pintarMaqueta() {
  if (!maqueta) return;
  maqueta.intro = 1;
  maqueta.scroll = (estadoMaqueta.P - 0.12) / 0.88;
  control.value = Math.round(tramo(estadoMaqueta.P, 0.8, 1) * 100);
}
pintarMaqueta();
const separar = (v) => {
  estadoMaqueta.meta = 0.8 + 0.2 * limitar(v);
  if (reducido.valor) { estadoMaqueta.P = estadoMaqueta.meta; pintarMaqueta(); }
};
control.addEventListener('input', () => separar(control.value / 100));
if (!maqueta) caja.hidden = true;
else {
  let arrastre = null;
  caja.addEventListener('pointerdown', (e) => { arrastre = { x: e.clientX, y: e.clientY, v: control.value / 100 }; caja.setPointerCapture(e.pointerId); });
  caja.addEventListener('pointermove', (e) => {
    if (!arrastre) return;
    separar(arrastre.v + (arrastre.y - e.clientY) / 300 + (e.clientX - arrastre.x) / 500);
  });
  const soltar = () => { arrastre = null; };
  caja.addEventListener('pointerup', soltar);
  caja.addEventListener('pointercancel', soltar);
  if (!reducido.valor) {
    // El scroll arma la casa (P .5 → .8) mientras entra y queda fija, y luego la separa (→ 1).
    ScrollTrigger.create({
      trigger: '[data-separa]', start: 'top 75%', end: 'bottom bottom',
      onUpdate: ({ progress: p }) => { estadoMaqueta.meta = p < 0.55 ? 0.5 + 0.3 * (p / 0.55) : 0.8 + 0.2 * tramo(p, 0.55, 0.95); },
    });
    gsap.ticker.add((_, dt) => {
      const { P, meta } = estadoMaqueta;
      if (P === meta) return;
      estadoMaqueta.P = Math.abs(meta - P) < 1e-4 ? meta : P + (meta - P) * (1 - Math.exp(-dt / 220));
      pintarMaqueta();
    });
  }
}

// ---------- Antes y después: al bajar, la obra se convierte en la casa; luego se puede arrastrar ----------
const antes = $('[data-antes]');
const corte = $('[data-antes-control]');
const ponerCorte = (v) => { antes.style.setProperty('--corte', `${v}%`); corte.value = v; };
corte.addEventListener('input', () => ponerCorte(corte.value));
if (!reducido.valor) {
  const c = { v: 92 };
  ponerCorte(c.v);
  gsap.to(c, {
    v: 50, ease: 'none', onUpdate: () => ponerCorte(Math.round(c.v)),
    scrollTrigger: { trigger: antes, start: 'top 85%', end: 'center 55%', scrub: 1.2 },
  });
  // Fondo del terreno: desplazamiento lento (parallax), sin escala por la capa de hardware del video.
  gsap.fromTo('.terreno__fondo', { yPercent: -5 }, {
    yPercent: 5, ease: 'none',
    scrollTrigger: { trigger: '.terreno', start: 'top bottom', end: 'bottom top', scrub: 1.2 },
  });
}

// ---------- Videos en bucle: solo corren mientras se ven ----------
if (!reducido.valor) {
  // Arrancan media pantalla antes de verse: el primer cuadro ya está listo al llegar y no traba el cambio de sección.
  const vista = new IntersectionObserver((entradas) => entradas.forEach(({ target, isIntersecting }) => {
    if (isIntersecting) target.play().catch(() => {}); else target.pause();
  }), { rootMargin: '60% 0px' });
  $$('[data-auto]').forEach((v) => vista.observe(v));
}
// Precarga en tiempo libre: videos de fondo y fotos del comparador quedan listos antes de llegar.
addEventListener('load', () => (window.requestIdleCallback || setTimeout)(() => {
  $$('[data-auto]').forEach((v) => { v.preload = 'auto'; });
  $$('.antes img').forEach((img) => img.decode().catch(() => {}));
}));

// ---------- Entra: la puerta doble se abre hacia adentro y deja ver el interior ----------
// Solo giran las dos hojas (transform); el video de atrás nunca cambia de tamaño.
const entra = $('[data-entra-casa]');
if (!reducido.valor) {
  const hojas = $$('[data-hoja]');
  gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: entra, start: 'top top', end: 'bottom bottom', scrub: 1,
      onUpdate: (st) => entra.classList.toggle('abierta', st.progress > 0.62),
    },
  })
    .to('.entra__llamado', { opacity: 0, y: -30, duration: 0.14 }, 0)
    .to(hojas[0], { rotationY: 104, duration: 0.6, ease: 'power1.in' }, 0.06)
    .to(hojas[1], { rotationY: -104, duration: 0.6, ease: 'power1.in' }, 0.06)
    .to('[data-hoja] i', { opacity: 0.7, duration: 0.6, ease: 'power1.in' }, 0.06)
    .to({}, { duration: 0.34 }); // el interior queda a la vista el último tramo
}

// ---------- Cierre: FERMON se arma con franjas que caen de abajo hacia arriba ----------
const marca = $('[data-losas]');
if (!reducido.valor) {
  const N = 6;
  // Cada losa es una franja de 1/N del alto (menos una junta) con el nombre corrido adentro, no una capa entera recortada.
  const alto = 100 / N - 0.9;
  const losas = Array.from({ length: N }, (_, i) => {
    const s = document.createElement('span');
    const b = document.createElement('b');
    s.className = 'losa';
    b.textContent = marca.textContent;
    s.style.top = `${(i * 100) / N}%`;
    s.style.height = `${alto}%`;
    b.style.height = `${(100 / alto) * 100}%`;
    b.style.top = `${(-(i * 100) / N / alto) * 100}%`;
    s.append(b);
    return s;
  });
  marca.append(...losas);
  marca.classList.add('armada');
  gsap.from(losas.reverse(), {
    y: -260, opacity: 0, duration: 0.8, stagger: 0.09, ease: 'power4.out',
    scrollTrigger: { trigger: marca, start: 'top 85%', once: true },
  });
}
