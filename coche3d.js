// =========================================================
// MERCURY RACING · Visor 3D del coche
// Gira solo; con el ratón o el dedo se puede girar y acercar.
// Botón "Despiezar": separa el coche en sus piezas.
// Al tocar una pieza, la cámara se acerca y aparece su nombre.
// Botón de pantalla completa arriba a la derecha.
// =========================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { aplicarAcabados, agruparPiezas } from './materiales3d.js';

// ---------- Textos de cada pieza (se pueden cambiar sin miedo) ----------
const INFO = {
  carroceria:       { nombre: 'Carrocería', texto: 'El cuerpo del coche. Se mecaniza en CNC a partir del bloque oficial de la competición, por sus dos caras.' },
  aleron_delantero: { nombre: 'Alerón delantero', texto: 'Lo primero que toca el aire. Probamos varias versiones en CFD antes de quedarnos con esta.' },
  aleron_trasero:   { nombre: 'Alerón trasero', texto: 'Ayuda a que el coche vaya estable y recto por la pista.' },
  cabina:           { nombre: 'Cabina', texto: 'La pieza dorada que rodea al piloto.' },
  piloto:           { nombre: 'Piloto', texto: 'La figura del piloto, sentada en la cabina.' },
  capsula_co2:      { nombre: 'Cápsula de CO2', texto: 'El motor del coche: al perforarla en la salida, el gas sale por detrás y lo empuja.' },
  rueda_del_izq:    { nombre: 'Rueda delantera izquierda', texto: 'Las ruedas las pusimos a prueba en los ensayos de fuerza en fábrica.' },
  rueda_del_der:    { nombre: 'Rueda delantera derecha', texto: 'Las ruedas las pusimos a prueba en los ensayos de fuerza en fábrica.' },
  rueda_tra_izq:    { nombre: 'Rueda trasera izquierda', texto: 'Las ruedas las pusimos a prueba en los ensayos de fuerza en fábrica.' },
  rueda_tra_der:    { nombre: 'Rueda trasera derecha', texto: 'Las ruedas las pusimos a prueba en los ensayos de fuerza en fábrica.' },
  eje_del:          { nombre: 'Eje delantero', texto: 'Une las dos ruedas delanteras y gira dentro de la carrocería.' },
  eje_tra:          { nombre: 'Eje trasero', texto: 'Une las dos ruedas traseras y gira dentro de la carrocería.' },
};
// Orden de los botones de piezas
const ORDEN = ['carroceria', 'aleron_delantero', 'aleron_trasero', 'cabina', 'piloto', 'capsula_co2',
  'rueda_del_izq', 'rueda_del_der', 'rueda_tra_izq', 'rueda_tra_der', 'eje_del', 'eje_tra'];

// Hacia dónde se separa cada pieza (en "largos de coche"). Las ruedas van hacia su lado.
const SEPARA = {
  carroceria: [0, 0, 0],
  eje_del: [-0.04, -0.2, 0],
  eje_tra: [0.04, -0.2, 0],
  rueda: [0, 0, 0.34],
  capsula_co2: [0.5, 0.06, 0],
  cabina: [0, 0.26, 0],
  piloto: [0, 0.46, 0],
  aleron_delantero: [-0.4, 0.02, 0],
  aleron_trasero: [0.16, 0.34, 0],
};

const visor = document.getElementById('visor3d');
const caja3d = visor.querySelector('.coche-visor__lienzo');
const lienzo = document.getElementById('lienzoCoche');
const archivo = visor.dataset.modelo;

// ---------- Botones y panel (se crean desde aquí) ----------
const ICONO_GRANDE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const ICONO_PEQUE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';

const barra = document.createElement('div');
barra.className = 'visor-barra';
barra.innerHTML = `
  <button type="button" class="visor-boton visor-boton--oro" id="botonDespiece">Despiezar</button>
  <button type="button" class="visor-boton visor-boton--icono" id="botonGrande" aria-label="Pantalla completa">${ICONO_GRANDE}</button>`;
const panel = document.createElement('div');
panel.className = 'visor-panel';
panel.innerHTML = `
  <button type="button" class="visor-volver" id="botonVolver">← Ver todas</button>
  <p class="visor-panel__nombre"></p>
  <p class="visor-panel__texto"></p>`;
const lista = document.createElement('div');
lista.className = 'visor-lista';
const pista = document.createElement('p');
pista.className = 'visor-pista';
pista.textContent = 'Toca una pieza para verla de cerca';
caja3d.append(barra, panel, pista, lista);

const botonDespiece = barra.querySelector('#botonDespiece');
const botonGrande = barra.querySelector('#botonGrande');
const botonVolver = panel.querySelector('#botonVolver');

// ---------- Escena ----------
const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const escena = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const abajo = new THREE.DirectionalLight(0xffffff, 0.8); // luz para ver los bajos
abajo.position.set(0, -3, 0);
escena.add(abajo);
const luz = new THREE.DirectionalLight(0xfff1d6, 1.6);
luz.position.set(2, 3, 2);
escena.add(luz);
const contraluz = new THREE.DirectionalLight(0xc9973a, 2.5);
contraluz.position.set(-2, 1.5, -2);
escena.add(contraluz);

const camara = new THREE.PerspectiveCamera(30, 1, 0.005, 20);

const controles = new OrbitControls(camara, lienzo);
controles.enableDamping = true;
controles.enablePan = false;
controles.autoRotate = true;
controles.autoRotateSpeed = 1.6;
controles.minPolarAngle = 0;
controles.maxPolarAngle = Math.PI; // se puede ver también por debajo

// Al tocarlo deja de girar solo; vuelve a girar a los 4 segundos (si no hay pieza elegida)
let espera;
let tocando = false;
controles.addEventListener('start', () => {
  tocando = true;
  controles.autoRotate = false;
  clearTimeout(espera);
});
controles.addEventListener('end', () => {
  tocando = false;
  espera = setTimeout(() => { if (!elegida) controles.autoRotate = true; }, 4000);
});

function brillo() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(201,151,58,0.45)');
  grad.addColorStop(0.4, 'rgba(201,151,58,0.12)');
  grad.addColorStop(1, 'rgba(201,151,58,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Estado ----------
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (t) => t * t * (3 - 2 * t);

let piezas = {};
let mallas = [];
let largo = 1;
let alto = 1;
let despiezado = false;
let k = 0; // 0 = montado, 1 = despiezado
let elegida = null; // nombre de la pieza que se está mirando
let vuelo = null; // movimiento automático de la cámara
let ladeo = 0; // cuánto se corre la imagen cuando hay una pieza elegida

const objetivoInicial = new THREE.Vector3();
const tmp = new THREE.Vector3();

const cargador = new GLTFLoader();
cargador.setMeshoptDecoder(MeshoptDecoder);

cargador.load(archivo, (gltf) => {
  const coche = gltf.scene;
  aplicarAcabados(coche);
  const caja = new THREE.Box3().setFromObject(coche);
  const tam = caja.getSize(new THREE.Vector3());
  const centro = caja.getCenter(new THREE.Vector3());
  coche.position.sub(new THREE.Vector3(centro.x, caja.min.y, centro.z));
  escena.add(coche);
  coche.updateMatrixWorld(true);

  largo = Math.max(tam.x, tam.z);
  alto = tam.y;

  // Agrupar mallas por pieza y guardar dónde está cada una
  piezas = agruparPiezas(coche);
  Object.entries(piezas).forEach(([nombre, g]) => {
    g.userData.base = g.position.clone();
    const cg = new THREE.Box3().setFromObject(g);
    g.userData.centroLocal = coche.worldToLocal(cg.getCenter(new THREE.Vector3()));
    g.userData.tam = cg.getSize(new THREE.Vector3()).length();
    const lado = Math.sign(g.userData.centroLocal.z) || 1;
    const s = nombre.startsWith('rueda') ? SEPARA.rueda.map((v, i) => (i === 2 ? v * lado : v)) : (SEPARA[nombre] || [0, 0.25, 0]);
    g.userData.separa = new THREE.Vector3(s[0], s[1], s[2]).multiplyScalar(largo);
    g.userData.retraso = (ORDEN.indexOf(nombre) + 1) * 0.04;
    g.userData.opacidad = 1;
    g.traverse((o) => {
      if (o.isMesh) {
        o.userData.pieza = nombre;
        o.material = o.material.clone(); // material propio, para poder apagar cada pieza por separado
        mallas.push(o);
      }
    });
  });

  // Botones con el nombre de cada pieza (útil en el móvil para las piezas pequeñas)
  ORDEN.filter((n) => piezas[n]).forEach((n) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'visor-chip';
    b.textContent = INFO[n]?.nombre || n;
    b.dataset.pieza = n;
    b.addEventListener('click', () => elegir(n));
    lista.appendChild(b);
  });

  const suelo = new THREE.Mesh(
    new THREE.PlaneGeometry(largo * 1.8, largo * 1.8),
    new THREE.MeshBasicMaterial({ map: brillo(), transparent: true, depthWrite: false })
  );
  suelo.rotation.x = -Math.PI / 2;
  escena.add(suelo);

  objetivoInicial.set(0, tam.y * 0.4, 0);
  controles.target.copy(objetivoInicial);
  camara.position.set(0.85, 0.4, 0.85).normalize().multiplyScalar(distMontado()).add(objetivoInicial);
  controles.minDistance = largo * 0.15;
  controles.maxDistance = largo * 8;
  controles.update();

  visor.classList.add('cargado');
}, undefined, () => {
  visor.classList.add('sin-3d');
});

// Distancia a la que hay que poner la cámara para que quepa algo de ese ancho y alto
function distanciaPara(ancho, altoObj) {
  const v = THREE.MathUtils.degToRad(camara.fov) / 2;
  const h = Math.atan(Math.tan(v) * camara.aspect);
  return Math.max(ancho / 2 / Math.tan(h), altoObj / 2 / Math.tan(v)) * 1.15;
}
const distMontado = () => distanciaPara(largo * 0.98, largo * 0.6);
const distDespiece = () => distanciaPara(largo * 2.35, largo * 1.4);

// ---------- Movimiento automático de la cámara ----------
// Mueve el punto al que mira y la distancia, manteniendo el ángulo desde el que miras
function volarA(objetivo, distancia) {
  vuelo = {
    desdeObj: controles.target.clone(),
    hastaObj: objetivo.clone(),
    desdeDist: camara.position.distanceTo(controles.target),
    hastaDist: distancia,
    t: 0,
  };
}

// ---------- Despiezar / montar ----------
function cambiarDespiece(valor) {
  despiezado = valor;
  visor.classList.toggle('despiezado', despiezado);
  botonDespiece.textContent = despiezado ? 'Montar' : 'Despiezar';
  if (!despiezado) soltar(false);
  volarA(objetivoInicial, despiezado ? distDespiece() : distMontado());
  controles.autoRotate = true;
}
botonDespiece.addEventListener('click', () => cambiarDespiece(!despiezado));

// ---------- Elegir una pieza ----------
function elegir(nombre) {
  if (!piezas[nombre]) return;
  if (!despiezado) cambiarDespiece(true);
  elegida = nombre;
  visor.classList.add('pieza-elegida');
  panel.querySelector('.visor-panel__nombre').textContent = INFO[nombre]?.nombre || nombre;
  panel.querySelector('.visor-panel__texto').textContent = INFO[nombre]?.texto || '';
  lista.querySelectorAll('.visor-chip').forEach((b) => b.classList.toggle('activa', b.dataset.pieza === nombre));
  const g = piezas[nombre];
  // dónde estará la pieza cuando termine de separarse
  const destino = g.userData.centroLocal.clone().add(g.userData.separa);
  g.parent.localToWorld(destino);
  const d = Math.max(distanciaPara(g.userData.tam * 1.1, g.userData.tam * 1.1), largo * 0.3);
  volarA(destino, d);
  controles.autoRotate = false;
  clearTimeout(espera);
}

function soltar(volver = true) {
  elegida = null;
  visor.classList.remove('pieza-elegida');
  lista.querySelectorAll('.visor-chip').forEach((b) => b.classList.remove('activa'));
  if (volver) {
    volarA(objetivoInicial, distDespiece());
    controles.autoRotate = true;
  }
}
botonVolver.addEventListener('click', () => soltar());

// Tocar una pieza con el ratón o el dedo (sin arrastrar)
const rayo = new THREE.Raycaster();
const puntero = new THREE.Vector2();
let inicioToque = null;
lienzo.addEventListener('pointerdown', (e) => { inicioToque = { x: e.clientX, y: e.clientY }; });
lienzo.addEventListener('pointerup', (e) => {
  if (!inicioToque || !despiezado) return;
  const mov = Math.hypot(e.clientX - inicioToque.x, e.clientY - inicioToque.y);
  inicioToque = null;
  if (mov > 6) return; // era un arrastre para girar
  const r = lienzo.getBoundingClientRect();
  puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  rayo.setFromCamera(puntero, camara);
  const visibles = mallas.filter((m) => piezas[m.userData.pieza].userData.opacidad > 0.5);
  const toque = rayo.intersectObjects(visibles, false)[0];
  if (toque) elegir(toque.object.userData.pieza);
  else if (elegida) soltar();
});
// Cursor de mano al pasar por encima de una pieza (solo ordenador)
lienzo.addEventListener('pointermove', (e) => {
  if (!despiezado || e.pointerType !== 'mouse' || e.buttons) return;
  const r = lienzo.getBoundingClientRect();
  puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  rayo.setFromCamera(puntero, camara);
  lienzo.style.cursor = rayo.intersectObjects(mallas, false).length ? 'pointer' : '';
});

// ---------- Pantalla completa ----------
// En el ordenador y en Android usa la pantalla completa de verdad.
// En el iPhone (que no lo permite) el visor ocupa toda la ventana.
const puedeCompleta = !!(visor.requestFullscreen || visor.webkitRequestFullscreen);
function enGrande() {
  return visor.classList.contains('en-grande');
}
function ponerGrande(valor) {
  visor.classList.toggle('en-grande', valor);
  document.documentElement.classList.toggle('visor-abierto', valor);
  botonGrande.innerHTML = valor ? ICONO_PEQUE : ICONO_GRANDE;
  botonGrande.setAttribute('aria-label', valor ? 'Salir de pantalla completa' : 'Pantalla completa');
  ajustar();
  // al cambiar de tamaño, se vuelve a encuadrar el coche
  setTimeout(() => {
    ajustar();
    if (!largo || !visor.classList.contains('cargado')) return;
    if (elegida) elegir(elegida);
    else volarA(objetivoInicial, despiezado ? distDespiece() : distMontado());
  }, 250);
}
botonGrande.addEventListener('click', () => {
  const activa = document.fullscreenElement || document.webkitFullscreenElement;
  if (enGrande()) {
    if (activa) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else ponerGrande(false);
  } else if (puedeCompleta) {
    const pedir = visor.requestFullscreen || visor.webkitRequestFullscreen;
    Promise.resolve(pedir.call(visor)).catch(() => ponerGrande(true));
    ponerGrande(true);
  } else {
    ponerGrande(true);
  }
});
function alCambiarCompleta() {
  const activa = document.fullscreenElement || document.webkitFullscreenElement;
  if (!activa && enGrande()) ponerGrande(false);
}
document.addEventListener('fullscreenchange', alCambiarCompleta);
document.addEventListener('webkitfullscreenchange', alCambiarCompleta);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && enGrande()) ponerGrande(false); });

// ---------- Tamaño ----------
function ajustar() {
  const w = lienzo.clientWidth;
  const h = lienzo.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camara.aspect = w / h;
  camara.updateProjectionMatrix();
}
window.addEventListener('resize', ajustar);
if ('ResizeObserver' in window) new ResizeObserver(ajustar).observe(caja3d);
ajustar();

// ---------- Bucle ----------
const reloj = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(reloj.getDelta(), 0.1);

  // separar o juntar piezas poco a poco
  k += ((despiezado ? 1 : 0) - k) * (1 - Math.exp(-dt * 3.2));
  Object.entries(piezas).forEach(([nombre, g]) => {
    const kk = suave(limitar(k * 1.5 - g.userData.retraso));
    g.position.copy(g.userData.base).addScaledVector(g.userData.separa, kk);
    // si hay una pieza elegida, las demás se vuelven casi transparentes
    const quiere = !elegida || elegida === nombre ? 1 : 0.12;
    g.userData.opacidad += (quiere - g.userData.opacidad) * (1 - Math.exp(-dt * 6));
    const op = g.userData.opacidad;
    const solida = op > 0.985;
    g.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material.transparent === solida) {
        o.material.transparent = !solida;
        o.material.needsUpdate = true;
      }
      o.material.opacity = solida ? 1 : op;
      o.material.depthWrite = solida;
    });
  });

  // vuelo de cámara (se cancela si el usuario empieza a girar)
  if (vuelo) {
    if (tocando) vuelo = null;
    else {
      vuelo.t = Math.min(1, vuelo.t + dt / 1.1);
      const e = suave(vuelo.t);
      const dir = tmp.copy(camara.position).sub(controles.target).normalize();
      controles.target.lerpVectors(vuelo.desdeObj, vuelo.hastaObj, e);
      const dist = vuelo.desdeDist + (vuelo.hastaDist - vuelo.desdeDist) * e;
      camara.position.copy(controles.target).addScaledVector(dir, dist);
      if (vuelo.t >= 1) vuelo = null;
    }
  }

  // con una pieza elegida, el dibujo se corre para que el panel no la tape
  ladeo += ((elegida ? 1 : 0) - ladeo) * (1 - Math.exp(-dt * 4));
  const w = lienzo.clientWidth, h = lienzo.clientHeight;
  if (ladeo > 0.002 && w && h) {
    if (w > 700) camara.setViewOffset(w, h, -ladeo * w * 0.17, 0, w, h); // panel a la izquierda: pieza a la derecha
    else camara.setViewOffset(w, h, 0, ladeo * h * 0.16, w, h); // panel abajo: pieza arriba
  } else if (camara.view && camara.view.enabled) camara.clearViewOffset();

  controles.update();
  renderer.render(escena, camara);
});
