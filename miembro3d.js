// =========================================================
// MERCURY RACING · Escena 3D de cada integrante
// La persona empieza de espaldas y lejos. Al bajar se gira,
// se acerca, se coloca a la izquierda y entra el texto.
// =========================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const seccion = document.getElementById('escena');
const lienzo = document.getElementById('lienzo');
const intro = document.getElementById('intro');
const texto = document.getElementById('textoMiembro');
const carga = document.getElementById('carga');
const baja = document.getElementById('baja');

const archivoModelo = seccion.dataset.modelo;
const giroInicial = THREE.MathUtils.degToRad(Number(seccion.dataset.giroInicial || 0));
const sentido = Number(seccion.dataset.sentido || 1);
const ALTURA = 1.8; // todas las personas se escalan a 1,80 de alto

// ---------- Escena, cámara y render ----------

const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const escena = new THREE.Scene();
escena.background = new THREE.Color(0x000000);

const camara = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
const objetivo = new THREE.Vector3();

// ---------- Luces: blanca por delante y doradas por detrás ----------

escena.add(new THREE.HemisphereLight(0xffffff, 0x1a1408, 0.7));

const principal = new THREE.DirectionalLight(0xfff4e0, 2.2);
principal.position.set(2, 3, 4);
escena.add(principal);

const relleno = new THREE.DirectionalLight(0xffffff, 0.6);
relleno.position.set(-3, 1.5, 2);
escena.add(relleno);

const contraIzq = new THREE.DirectionalLight(0xc9973a, 4);
contraIzq.position.set(-2.5, 3, -3);
escena.add(contraIzq);

const contraDer = new THREE.DirectionalLight(0xe2b65a, 3);
contraDer.position.set(2.5, 2, -3);
escena.add(contraDer);

// ---------- Suelo: un brillo dorado suave bajo los pies ----------

function texturaBrillo() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(201,151,58,0.55)');
  grad.addColorStop(0.35, 'rgba(201,151,58,0.18)');
  grad.addColorStop(1, 'rgba(201,151,58,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const suelo = new THREE.Mesh(
  new THREE.PlaneGeometry(3.2, 3.2),
  new THREE.MeshBasicMaterial({ map: texturaBrillo(), transparent: true, depthWrite: false })
);
suelo.rotation.x = -Math.PI / 2;
suelo.position.y = 0.002;
escena.add(suelo);

// ---------- La persona ----------
// "pivote" gira; "persona" va dentro, centrada y con los pies en el suelo

const pivote = new THREE.Group();
escena.add(pivote);

function colocar(modelo) {
  modelo.rotation.y = giroInicial;
  const caja = new THREE.Box3().setFromObject(modelo);
  const tam = caja.getSize(new THREE.Vector3());
  modelo.scale.setScalar(ALTURA / tam.y);

  caja.setFromObject(modelo);
  const centro = caja.getCenter(new THREE.Vector3());
  modelo.position.x -= centro.x;
  modelo.position.z -= centro.z;
  modelo.position.y -= caja.min.y;

  pivote.add(modelo);
  carga.classList.add('oculto');
}

// Muñeco provisional mientras no hay escaneo
function munecoProvisional() {
  const g = new THREE.Group();
  const cuerpo = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.45, metalness: 0.6 });
  const oro = new THREE.MeshStandardMaterial({ color: 0xc9973a, roughness: 0.35, metalness: 0.8 });
  const pieza = (geo, mat, x, y, z, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    g.add(m);
    return m;
  };

  pieza(new THREE.CapsuleGeometry(0.075, 0.68, 6, 16), cuerpo, -0.11, 0.42, 0);   // pierna izq
  pieza(new THREE.CapsuleGeometry(0.075, 0.68, 6, 16), cuerpo, 0.11, 0.42, 0);    // pierna der
  pieza(new THREE.CapsuleGeometry(0.2, 0.42, 8, 20), cuerpo, 0, 1.12, 0);         // torso
  pieza(new THREE.SphereGeometry(0.12, 24, 16), cuerpo, 0, 1.62, 0);              // cabeza
  pieza(new THREE.BoxGeometry(0.17, 0.035, 0.06), oro, 0, 1.64, 0.1);             // visera (delante)
  pieza(new THREE.CapsuleGeometry(0.055, 0.34, 6, 12), cuerpo, 0, 1.2, 0.2, 0, Math.PI / 2 + 0.12); // brazo cruzado
  pieza(new THREE.CapsuleGeometry(0.055, 0.34, 6, 12), cuerpo, 0, 1.13, 0.23, 0, Math.PI / 2 - 0.12); // brazo cruzado
  pieza(new THREE.SphereGeometry(0.075, 16, 12), cuerpo, -0.25, 1.38, 0.02);      // hombro izq
  pieza(new THREE.SphereGeometry(0.075, 16, 12), cuerpo, 0.25, 1.38, 0.02);       // hombro der
  pieza(new THREE.BoxGeometry(0.12, 0.05, 0.02), oro, 0.1, 1.33, 0.2);            // escudo del polo
  return g;
}

const cargador = new GLTFLoader();
cargador.setMeshoptDecoder(MeshoptDecoder);

cargador.load(
  archivoModelo,
  (gltf) => colocar(gltf.scene),
  undefined,
  () => {
    console.info('Sin escaneo todavía: se usa el muñeco provisional.');
    colocar(munecoProvisional());
  }
);

// ---------- Scroll: de 0 (arriba) a 1 (final del giro) ----------

const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const tramo = (p, desde, hasta) => limitar((p - desde) / (hasta - desde));
const suave = (t) => t * t * (3 - 2 * t);
const mezcla = THREE.MathUtils.lerp;

let progresoReal = 0;
let progreso = 0;

function leerScroll() {
  const r = seccion.getBoundingClientRect();
  progresoReal = limitar(-r.top / (r.height - window.innerHeight));
}
window.addEventListener('scroll', leerScroll, { passive: true });

// ---------- Tamaño de pantalla ----------

function ajustar() {
  const w = lienzo.clientWidth;
  const h = lienzo.clientHeight;
  renderer.setSize(w, h, false);
  camara.aspect = w / h;
  camara.updateProjectionMatrix();
}
window.addEventListener('resize', ajustar);
ajustar();
leerScroll();

// ---------- Cada fotograma ----------

const media = (fov) => Math.tan(THREE.MathUtils.degToRad(fov / 2));

function animar() {
  // el valor se acerca poco a poco al real: movimiento suave
  progreso += (progresoReal - progreso) * 0.08;
  const p = progreso;
  const movil = camara.aspect < 0.85;

  // 1. Giro: de espaldas a mirar hacia el texto
  const giro = suave(tramo(p, 0.05, 0.72));
  const miradaFinal = movil ? 0 : 0.32;
  pivote.rotation.y = mezcla(Math.PI * sentido, miradaFinal, giro);

  // 2. Acercamiento de la cámara
  const acerca = suave(tramo(p, 0.12, 0.82));
  const dist = mezcla(9.5, movil ? 3.8 : 2.95, acerca);
  const altoCam = mezcla(1.6, movil ? 1.55 : 1.45, acerca);
  const altoMira = mezcla(1.55, movil ? 1.1 : 1.22, acerca);

  // 3. En ordenador, la persona se va a la izquierda (moviendo la cámara a la derecha)
  const lado = movil ? 0 : suave(tramo(p, 0.45, 0.85));
  const anchoVisible = 2 * dist * media(camara.fov) * camara.aspect;
  const desplaza = lado * anchoVisible * 0.2;

  camara.position.set(desplaza, altoCam, dist);
  objetivo.set(desplaza, altoMira, 0);
  camara.lookAt(objetivo);

  // 4. Nombre del principio: se desvanece hacia arriba
  const fuera = tramo(p, 0, 0.18);
  intro.style.opacity = 1 - fuera;
  intro.style.transform = `translateY(${-40 * fuera}px)`;
  if (baja) baja.style.opacity = 1 - tramo(p, 0, 0.08);

  // 5. Texto final: entra por la derecha (por abajo en móvil)
  const entra = suave(tramo(p, 0.8, 0.95));
  texto.style.opacity = entra;
  texto.style.transform = movil
    ? `translateY(${60 * (1 - entra)}px)`
    : `translate(${60 * (1 - entra)}px, -50%)`;
  texto.classList.toggle('visible', entra > 0.5);

  renderer.render(escena, camara);
  requestAnimationFrame(animar);
}

animar();
