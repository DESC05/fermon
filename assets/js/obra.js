// Maqueta de «Sepárala»: una casa de dos plantas con materiales reales (hormigón, estuco, madera,
// porcelanato, aluminio negro y vidrio) que se arma y luego se separa por capas.
// Avance P (lo pone main.js): de .5 a .8 se arma, de .84 a .97 se separa.
import * as THREE from '../vendor/three.module.min.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';

const suave = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const tramo = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const mezcla = (a, b, t) => a + (b - a) * t;

// ---------- Texturas dibujadas en un lienzo (sin descargar imágenes) ----------
let semilla = 7;
const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
function textura(metros, dibujar, tam = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = tam;
  dibujar(c.getContext('2d'), tam);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / metros, 1 / metros); // las UV de cada caja van en metros
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function grano(g, tam, n, claro, oscuro, max = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = azar() < 0.5 ? claro : oscuro;
    const s = 0.5 + azar() * max;
    g.fillRect(azar() * tam, azar() * tam, s, s);
  }
}
function manchas(g, tam, n, color) {
  for (let i = 0; i < n; i++) {
    const x = azar() * tam, y = azar() * tam, r = 30 + azar() * 110;
    const d = g.createRadialGradient(x, y, 0, x, y, r);
    d.addColorStop(0, color); d.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
const texConcreto = () => textura(2.4, (g, t) => {
  g.fillStyle = '#a9a59d'; g.fillRect(0, 0, t, t);
  manchas(g, t, 40, 'rgba(70,66,60,.07)');
  manchas(g, t, 30, 'rgba(255,255,250,.07)');
  grano(g, t, 16000, 'rgba(255,255,255,.12)', 'rgba(40,36,32,.16)');
  g.fillStyle = 'rgba(60,56,50,.18)'; // juntas del encofrado cada 60 cm
  for (let y = 0; y < t; y += t / 4) g.fillRect(0, y, t, 1.5);
  for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(azar() * t, azar() * t, 1 + azar() * 1.6, 0, 7); g.fillStyle = 'rgba(50,46,40,.35)'; g.fill(); }
});
const texEstuco = () => textura(2, (g, t) => {
  g.fillStyle = '#f1eee8'; g.fillRect(0, 0, t, t);
  manchas(g, t, 30, 'rgba(120,110,95,.035)');
  grano(g, t, 9000, 'rgba(255,255,255,.18)', 'rgba(90,82,70,.07)', 1.5);
});
const texMadera = () => textura(1.2, (g, t) => {
  const listones = 16, w = t / listones; // listones verticales de 7,5 cm con junta oscura
  for (let i = 0; i < listones; i++) {
    const tono = 0.85 + azar() * 0.3;
    g.fillStyle = `rgb(${142 * tono | 0},${94 * tono | 0},${58 * tono | 0})`;
    g.fillRect(i * w, 0, w, t);
    for (let k = 0; k < 14; k++) { // vetas
      const x0 = i * w + 2 + azar() * (w - 4), fase = azar() * 6;
      g.strokeStyle = `rgba(${azar() < 0.5 ? '60,34,18' : '200,150,105'},${0.12 + azar() * 0.16})`;
      g.lineWidth = 0.6 + azar() * 1.1;
      g.beginPath();
      for (let y = 0; y <= t; y += 16) g.lineTo(x0 + Math.sin(y / 70 + fase) * 1.6, y);
      g.stroke();
    }
    g.fillStyle = '#24160c'; g.fillRect(i * w, 0, 3, t);
  }
});
const texPiso = () => textura(1.2, (g, t) => {
  g.fillStyle = '#dcd8d1'; g.fillRect(0, 0, t, t); // porcelanato de 60 × 60 con vetas suaves
  manchas(g, t, 24, 'rgba(255,255,255,.18)');
  for (let i = 0; i < 9; i++) {
    g.strokeStyle = `rgba(120,112,102,${0.05 + azar() * 0.08})`; g.lineWidth = 0.6 + azar() * 1.5;
    g.beginPath(); g.moveTo(azar() * t, 0);
    g.bezierCurveTo(azar() * t, t * 0.3, azar() * t, t * 0.7, azar() * t, t); g.stroke();
  }
  g.fillStyle = '#b3ada4';
  for (let k = 0; k < 2; k++) { g.fillRect(k * t / 2, 0, 2, t); g.fillRect(0, k * t / 2, t, 2); }
});
const texCesped = () => textura(1.5, (g, t) => {
  g.fillStyle = '#5f7a3f'; g.fillRect(0, 0, t, t);
  manchas(g, t, 40, 'rgba(40,60,20,.12)');
  manchas(g, t, 30, 'rgba(160,180,90,.1)');
  for (let i = 0; i < 9000; i++) {
    const x = azar() * t, y = azar() * t, v = azar();
    g.strokeStyle = v < 0.5 ? 'rgba(48,70,28,.45)' : 'rgba(140,170,80,.4)';
    g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (azar() - 0.5) * 3, y - 3 - azar() * 5); g.stroke();
  }
});
const texGrava = () => textura(1, (g, t) => {
  g.fillStyle = '#8d877e'; g.fillRect(0, 0, t, t);
  for (let i = 0; i < 2600; i++) {
    const v = 110 + azar() * 110 | 0;
    g.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
    g.beginPath(); g.ellipse(azar() * t, azar() * t, 2 + azar() * 5, 1.5 + azar() * 4, azar() * 3, 0, 7); g.fill();
  }
});

// Las UV de cada cara se pasan a metros, así la textura no se estira con el tamaño de la caja.
function caja(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const caras = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // +x, -x, +y, -y, +z, -z
  for (let i = 0; i < uv.count; i++) {
    const [su, sv] = caras[Math.floor(i / 4)];
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  return g.translate(0, h / 2, 0); // el origen queda en la base: la pieza crece desde el piso
}

export function crearObra(lienzo, etiquetas, { reducido }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null; // sin WebGL la página sigue entera: el texto de la sección está en el HTML
  }
  const movil = matchMedia('(max-width: 760px)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, movil ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const escena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environmentIntensity = 0.7;
  const camara = new THREE.PerspectiveCamera(28, 1, 0.5, 200);

  escena.add(new THREE.HemisphereLight(0xeef2ff, 0x9a8670, 0.55));
  const sol = new THREE.DirectionalLight(0xfff1de, 2.7);
  sol.position.set(-12, 24, 16);
  sol.castShadow = true;
  sol.shadow.mapSize.set(movil ? 1024 : 2048, movil ? 1024 : 2048);
  Object.assign(sol.shadow.camera, { left: -15, right: 15, top: 17, bottom: -15, near: 1, far: 80 });
  sol.shadow.bias = -0.0003;
  sol.shadow.normalBias = 0.025;
  escena.add(sol);

  const tC = texConcreto(), tM = texMadera(), tP = texPiso();
  const M = {
    concreto: new THREE.MeshStandardMaterial({ map: tC, bumpMap: tC, bumpScale: 1.2, roughness: 0.92 }),
    estuco: new THREE.MeshStandardMaterial({ map: texEstuco(), roughness: 0.88 }),
    madera: new THREE.MeshStandardMaterial({ map: tM, bumpMap: tM, bumpScale: 1.5, roughness: 0.62 }),
    piso: new THREE.MeshStandardMaterial({ map: tP, bumpMap: tP, bumpScale: 0.4, roughness: 0.22 }),
    grava: new THREE.MeshStandardMaterial({ map: texGrava(), roughness: 1 }),
    cesped: new THREE.MeshStandardMaterial({ map: texCesped(), roughness: 1 }),
    membrana: new THREE.MeshStandardMaterial({ map: tC, color: '#6c6964', roughness: 0.75 }),
    aluminio: new THREE.MeshStandardMaterial({ color: '#17181b', roughness: 0.38, metalness: 0.6 }),
    acero: new THREE.MeshStandardMaterial({ color: '#6b5446', roughness: 0.55, metalness: 0.75 }),
    blanco: new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.3 }),
    tela: new THREE.MeshStandardMaterial({ color: '#7d7368', roughness: 1 }),
    sabana: new THREE.MeshStandardMaterial({ color: '#ebe6dc', roughness: 0.95 }),
    vidrio: new THREE.MeshStandardMaterial({
      color: '#4d6270', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 1.2,
    }),
  };

  const casa = new THREE.Group();
  escena.add(casa);
  const piezas = [];
  // modo «crece»: sube desde su base; «cae»: baja hasta su sitio (losas).
  function pieza(w, h, d, x, y, z, material, nivel, modo = 'crece') {
    const m = new THREE.Mesh(caja(w, h, d), material);
    m.position.set(x, y, z);
    m.castShadow = material !== M.vidrio;
    m.receiveShadow = true;
    casa.add(m);
    piezas.push({ m, y, nivel, modo });
    return m;
  }

  // Muro a lo largo de x (eje 'x', en z = c) o de z (eje 'z', en x = c), con vanos de ventana o puerta.
  function muro(eje, c, a0, a1, y, h, t, material, nivel, vanos = []) {
    const tramoMuro = (s0, s1, y0, y1) => {
      if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return;
      const largo = s1 - s0, medio = (s0 + s1) / 2;
      if (eje === 'x') pieza(largo, y1 - y0, t, medio, y + y0, c, material, nivel);
      else pieza(t, y1 - y0, largo, c, y + y0, medio, material, nivel);
    };
    let cursor = a0;
    for (const v of [...vanos].sort((p, q) => p.a0 - q.a0)) {
      tramoMuro(cursor, v.a0, 0, h);
      tramoMuro(v.a0, v.a1, 0, v.y0);
      tramoMuro(v.a0, v.a1, v.y1, h);
      cursor = v.a1;
      abertura(eje, c, v, y, t, nivel);
    }
    tramoMuro(cursor, a1, 0, h);
  }
  // Marco de aluminio negro y vidrio (o una puerta de madera con manija) dentro del vano.
  function abertura(eje, c, { a0, a1, y0, y1, puerta }, y, t, nivel) {
    const f = 0.06, prof = Math.min(t, 0.1);
    const barra = (s0, s1, b0, b1) => {
      const largo = s1 - s0, medio = (s0 + s1) / 2;
      if (eje === 'x') pieza(largo, b1 - b0, prof, medio, y + b0, c, M.aluminio, nivel);
      else pieza(prof, b1 - b0, largo, c, y + b0, medio, M.aluminio, nivel);
    };
    barra(a0, a0 + f, y0, y1); barra(a1 - f, a1, y0, y1);
    barra(a0, a1, y1 - f, y1); if (y0 > 0) barra(a0, a1, y0, y0 + f);
    if (a1 - a0 > 1.8 && !puerta) barra((a0 + a1) / 2 - f / 2, (a0 + a1) / 2 + f / 2, y0, y1);
    const largo = a1 - a0 - 2 * f, medio = (a0 + a1) / 2, alto = y1 - y0 - f - (y0 > 0 ? f : 0);
    const material = puerta ? M.madera : M.vidrio, grosor = puerta ? 0.05 : 0.02;
    const b = y + y0 + (y0 > 0 ? f : 0);
    if (eje === 'x') pieza(largo, alto, grosor, medio, b, c, material, nivel);
    else pieza(grosor, alto, largo, c, b, medio, material, nivel);
    if (puerta) { // manija vertical
      const sale = t / 2 + 0.04;
      if (eje === 'x') pieza(0.035, 1.1, 0.035, a1 - 0.22, b + 0.55, c + sale, M.aluminio, nivel);
      else pieza(0.035, 1.1, 0.035, c + sale, b + 0.55, a1 - 0.22, M.aluminio, nivel);
    }
  }

  // ---------- Nivel 0: cimientos ----------
  pieza(13.6, 0.12, 11.6, 0, -0.26, 0.3, M.cesped, 0);
  pieza(11.4, 0.14, 9.4, 0, -0.14, 0, M.grava, 0);
  pieza(10.4, 0.38, 8.4, 0, 0, 0, M.concreto, 0);
  pieza(9.7, 0.03, 7.7, 0, 0.38, 0, M.piso, 0);
  pieza(2.6, 0.18, 1.3, -3, 0, 4.85, M.concreto, 0); // vereda de la entrada
  // Arranques de varilla de cada columna (quedan ocultos dentro de la columna cuando la casa está armada)
  const columnas = [[-4.85, -3.85], [0, -3.85], [4.85, -3.85], [-4.85, 0], [4.85, 0], [-4.85, 3.85], [0, 3.85], [4.85, 3.85]];
  const varillas = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.8, 6).translate(0, 0.4, 0), M.acero, columnas.length * 4);
  const ubicar = new THREE.Object3D();
  columnas.forEach(([x, z], i) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], k) => {
    ubicar.position.set(x + sx * 0.07, 0.41, z + sz * 0.07);
    ubicar.updateMatrix();
    varillas.setMatrixAt(i * 4 + k, ubicar.matrix);
  }));
  varillas.castShadow = true;
  casa.add(varillas);

  // ---------- Nivel 1: planta baja ----------
  const y1 = 0.41, h1 = 2.62, t = 0.2;
  columnas.forEach(([x, z]) => pieza(0.3, h1, 0.3, x, y1, z, M.estuco, 1));
  muro('x', -3.85, -4.7, 4.7, y1, h1, t, M.estuco, 1, [{ a0: -3.2, a1: -1.6, y0: 1.2, y1: 2.3 }, { a0: 1.6, a1: 3.6, y0: 1.2, y1: 2.3 }]);
  muro('z', -4.85, -3.7, 3.7, y1, h1, t, M.estuco, 1, [{ a0: 0.5, a1: 2.4, y0: 0.9, y1: 2.3 }]);
  muro('z', 4.85, -3.7, 3.7, y1, h1, t, M.estuco, 1, [{ a0: -2.6, a1: -1.2, y0: 1.0, y1: 2.3 }]);
  muro('x', 3.85, -4.7, -0.15, y1, h1, t, M.madera, 1, [{ a0: -3.6, a1: -2.5, y0: 0, y1: 2.3, puerta: true }]);
  muro('x', 3.85, 0.15, 4.7, y1, h1, t, M.estuco, 1, [{ a0: 0.4, a1: 4.5, y0: 0, y1: 2.4 }]);
  muro('z', 0.8, -3.75, -2.1, y1, h1, 0.12, M.estuco, 1);
  // Cocina: mueble bajo con mesón e isla
  pieza(3.3, 0.86, 0.6, 2.85, y1, -3.4, M.madera, 1);
  pieza(3.34, 0.04, 0.64, 2.85, y1 + 0.86, -3.4, M.blanco, 1);
  pieza(2.1, 0.88, 0.9, 2.9, y1, -1.6, M.blanco, 1);
  // Sala: sofá
  pieza(2.5, 0.42, 0.95, -2.2, y1, 1.9, M.tela, 1);
  pieza(2.5, 0.42, 0.22, -2.2, y1 + 0.42, 1.52, M.tela, 1);
  // Escalera volada contra el muro del fondo
  for (let i = 0; i < 14; i++) pieza(0.27, 0.07, 0.95, -4.55 + i * 0.27, y1 + 0.12 + i * 0.19, -3.2, M.piso, 1);

  // ---------- Nivel 2: losa de entrepiso y planta alta ----------
  const yl = y1 + h1;
  pieza(10.4, 0.26, 8.4, 0, yl, 0, M.concreto, 2, 'cae');
  pieza(4.4, 0.26, 1.35, 2.5, yl, 4.85, M.concreto, 2, 'cae'); // balcón en voladizo
  pieza(9.7, 0.03, 7.7, 0, yl + 0.26, 0, M.piso, 2);
  pieza(4.2, 0.03, 1.25, 2.5, yl + 0.26, 4.85, M.piso, 2);
  const y2 = yl + 0.29, h2 = 2.6;
  columnas.forEach(([x, z]) => pieza(0.3, h2, 0.3, x, y2, z, M.estuco, 2));
  muro('x', -3.85, -4.7, 4.7, y2, h2, t, M.estuco, 2, [{ a0: -2.2, a1: -0.4, y0: 1.0, y1: 2.2 }, { a0: 1.8, a1: 3.6, y0: 1.0, y1: 2.2 }]);
  muro('z', -4.85, -3.7, 3.7, y2, h2, t, M.estuco, 2, [{ a0: 0.2, a1: 2.2, y0: 0.9, y1: 2.2 }]);
  muro('z', 4.85, -3.7, 3.7, y2, h2, t, M.estuco, 2, [{ a0: 0.5, a1: 2.5, y0: 0.9, y1: 2.2 }]);
  muro('x', 3.85, -4.7, -0.15, y2, h2, t, M.madera, 2, [{ a0: -3.4, a1: -1.4, y0: 0.9, y1: 2.2 }]);
  muro('x', 3.85, 0.15, 4.7, y2, h2, t, M.estuco, 2, [{ a0: 0.5, a1: 4.4, y0: 0, y1: 2.4 }]);
  muro('z', 0.2, -3.75, -0.8, y2, h2, 0.12, M.estuco, 2);
  muro('x', -0.6, 0.26, 4.75, y2, h2, 0.12, M.estuco, 2, [{ a0: 0.6, a1: 1.5, y0: 0, y1: 2.1 }]);
  // Dormitorios: camas con cabecera de madera
  pieza(1.7, 0.5, 2.0, 2.6, y2, -2.5, M.sabana, 2);
  pieza(1.8, 0.95, 0.08, 2.6, y2, -3.62, M.madera, 2);
  pieza(1.1, 0.5, 1.95, -3.6, y2, 1.6, M.sabana, 2);
  // Baranda de vidrio del balcón
  pieza(4.3, 0.06, 0.08, 2.5, y2, 5.48, M.aluminio, 2);
  pieza(4.3, 1.0, 0.02, 2.5, y2 + 0.06, 5.48, M.vidrio, 2);
  pieza(0.02, 1.0, 1.3, 4.68, y2 + 0.06, 4.85, M.vidrio, 2);

  // ---------- Nivel 3: cubierta ----------
  const yc = y2 + h2;
  pieza(10.4, 0.26, 8.4, 0, yc, 0, M.concreto, 3, 'cae');
  pieza(4.6, 0.26, 1.45, 2.4, yc, 4.9, M.concreto, 3, 'cae'); // alero sobre el balcón
  pieza(9.9, 0.03, 7.9, 0, yc + 0.26, 0, M.membrana, 3);
  pieza(10.4, 0.5, 0.15, 0, yc + 0.26, -4.125, M.estuco, 3);
  pieza(10.4, 0.5, 0.15, 0, yc + 0.26, 4.125, M.estuco, 3);
  pieza(0.15, 0.5, 8.1, -5.125, yc + 0.26, 0, M.estuco, 3);
  pieza(0.15, 0.5, 8.1, 5.125, yc + 0.26, 0, M.estuco, 3);
  pieza(1.3, 0.2, 1.3, -3.4, yc + 0.29, -2.6, M.concreto, 3);
  const tanque = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.55, 1.25, 28).translate(0, 0.625, 0), M.aluminio);
  tanque.position.set(-3.4, yc + 0.49, -2.6);
  tanque.castShadow = tanque.receiveShadow = true;
  casa.add(tanque);
  piezas.push({ m: tanque, y: yc + 0.49, nivel: 3, modo: 'crece' });

  // Cada nivel se arma en su tramo del avance, pieza por pieza en el orden en que se creó.
  const tramos = [[0, 0], [0, 0.36], [0.32, 0.7], [0.66, 1]];
  const dur = 0.14;
  const porNivel = [0, 0, 0, 0];
  piezas.forEach((p) => { p.i = porNivel[p.nivel]++; });
  piezas.forEach((p) => {
    const [a0, a1] = tramos[p.nivel];
    const n = porNivel[p.nivel];
    p.a = p.nivel === 0 ? -1 : a0 + (p.i / Math.max(1, n - 1)) * (a1 - a0 - dur);
    p.b = p.nivel === 0 ? 0 : p.a + dur;
  });

  // Solo la sombra, sobre el fondo claro de la sección
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.2 }));
  suelo.position.y = -0.26;
  suelo.receiveShadow = true;
  escena.add(suelo);

  const v = new THREE.Vector3();
  const objetivo = new THREE.Vector3();
  const subida = [0, 1.9, 4.1, 6.3]; // cuánto sube cada nivel al separar la casa
  const alturas = [0.25, y1 + 1.3, y2 + 1.3, yc + 0.5]; // dónde va la etiqueta de cada nivel

  function pintar(P, px, py) {
    const armado = tramo(P, 0.5, 0.8);
    const sep = suave(tramo(P, 0.84, 0.97));
    for (const p of piezas) {
      const k = suave(tramo(armado, p.a, p.b));
      p.m.visible = k > 0;
      if (!p.m.visible) continue;
      const extra = subida[p.nivel] * sep;
      if (p.modo === 'cae') p.m.position.y = p.y + extra + (1 - k) * (1 - k) * 4;
      else { p.m.scale.y = Math.max(k, 0.001); p.m.position.y = p.y + extra; }
    }

    // Cámara en tres cuartos desde adelante a la derecha; se aleja y sube al separar.
    const aspecto = camara.aspect;
    // En celular el lienzo es casi cuadrado pero angosto: la casa entera necesita más distancia.
    const encuadre = aspecto < 0.8 ? 1.65 : lienzo.clientWidth < 560 ? 1.42 : aspecto < 1.25 ? 1.25 : 1;
    const ang = 0.62 + px * 0.07 - sep * 0.1;
    const radio = (22.5 + sep * 9) * encuadre;
    const alto = (11 + sep * 8 + py * 1.2) * encuadre; // al separar sube para ver adentro de cada planta
    objetivo.set(0.2, 2.8 + sep * 3.4, 0.4);
    camara.position.set(objetivo.x + Math.sin(ang) * radio, objetivo.y + alto, objetivo.z + Math.cos(ang) * radio);
    camara.lookAt(objetivo);
    // Lienzo angosto (celular): al separar, la casa se corre a la derecha y deja una columna para las etiquetas.
    const cw = lienzo.clientWidth, ch = lienzo.clientHeight;
    if (cw < 560) camara.setViewOffset(cw, ch, -cw * 0.13 * sep, 0, cw, ch);
    renderer.render(escena, camara);

    // Etiquetas de cada capa, a la derecha de cada nivel (el texto ocupa la izquierda).
    const ancho = lienzo.clientWidth, altoL = lienzo.clientHeight;
    // En celular no hay lugar a la derecha: van pegadas al borde izquierdo (la casa se corre a la derecha en medir()),
    // a la altura de la esquina izquierda de cada nivel, para no taparla.
    const derecha = aspecto >= 1 && ancho >= 560;
    etiquetas.forEach((el, i) => {
      el.classList.toggle('izq', !derecha);
      v.set(derecha ? 5.6 : -5.2, alturas[i] + subida[i] * sep, 4.2).project(camara);
      el.style.opacity = tramo(sep, 0.35 + i * 0.12, 0.75 + i * 0.08);
      // La etiqueta nunca sale del lienzo (en celular se cortaba o ensanchaba la página).
      const w = (anchos[i] ||= el.offsetWidth);
      const x = derecha ? Math.min(((v.x + 1) / 2) * ancho, ancho - w - 40) : 0;
      el.style.transform = `translate(${x}px, ${((1 - v.y) / 2) * altoL}px) ${derecha ? 'translate(2.4rem, -50%)' : 'translateY(-50%)'}`;
    });
  }

  function medir() {
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    anchos.length = 0;
    camara.aspect = w / h;
    camara.clearViewOffset(); // pintar() lo vuelve a poner en celular
    camara.updateProjectionMatrix();
    sucio = true;
  }

  const estado = { intro: 0, scroll: 0 };
  const puntero = { x: 0, y: 0 };
  let actual = 0.5, px = 0, py = 0, sucio = true, activo = true;
  const anchos = [];
  new ResizeObserver(medir).observe(lienzo);
  new IntersectionObserver(([e]) => { activo = e.isIntersecting; }).observe(lienzo);
  if (!movil) addEventListener('pointermove', (e) => {
    puntero.x = (e.clientX / innerWidth) * 2 - 1;
    puntero.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  // Primer dibujo apenas el navegador está libre, aunque no se vea: compila los shaders y sube las
  // texturas antes de llegar a la sección (si se hace al entrar, el scroll se traba justo en ese cambio).
  (window.requestIdleCallback || setTimeout)(() => {
    medir();
    piezas.forEach((p) => { p.m.visible = true; });
    renderer.compile(escena, camara);
    for (const m of Object.values(M)) if (m.map) renderer.initTexture(m.map);
    pintar(actual, px, py);
  });

  (function bucle() {
    requestAnimationFrame(bucle);
    if (!activo) return;
    const meta = 0.12 * estado.intro + 0.88 * estado.scroll;
    const quieto = reducido.valor;
    const sigue = quieto ? 1 : 0.1;
    const nx = mezcla(px, quieto ? 0 : puntero.x, sigue), ny = mezcla(py, quieto ? 0 : puntero.y, sigue);
    const np = mezcla(actual, meta, quieto ? 1 : 0.09);
    if (!sucio && Math.abs(np - actual) < 1e-5 && Math.abs(nx - px) + Math.abs(ny - py) < 1e-4) return;
    actual = np; px = nx; py = ny; sucio = false;
    pintar(actual, px, py);
  })();

  return estado;
}
