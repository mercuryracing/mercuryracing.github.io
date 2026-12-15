// =========================================================
// MERCURY RACING · Visor 3D del coche
// Gira solo; con el ratón o el dedo se puede girar y acercar.
// =========================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { aplicarAcabados } from './materiales3d.js';

const visor = document.getElementById('visor3d');
const lienzo = document.getElementById('lienzoCoche');
const archivo = visor.dataset.modelo;

const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const escena = new THREE.Scene();

// Reflejos de estudio para que el dorado brille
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

// Al tocarlo deja de girar solo; vuelve a girar a los 4 segundos
let espera;
controles.addEventListener('start', () => {
  controles.autoRotate = false;
  clearTimeout(espera);
});
controles.addEventListener('end', () => {
  espera = setTimeout(() => (controles.autoRotate = true), 4000);
});

// Brillo dorado en el suelo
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

  const largo = Math.max(tam.x, tam.z);
  const suelo = new THREE.Mesh(
    new THREE.PlaneGeometry(largo * 1.8, largo * 1.8),
    new THREE.MeshBasicMaterial({ map: brillo(), transparent: true, depthWrite: false })
  );
  suelo.rotation.x = -Math.PI / 2;
  escena.add(suelo);

  controles.target.set(0, tam.y * 0.4, 0);
  camara.position.set(largo * 0.85, largo * 0.4, largo * 0.85);
  controles.minDistance = largo * 0.6;
  controles.maxDistance = largo * 2.4;
  controles.update();

  visor.classList.add('cargado');
}, undefined, () => {
  // Si falla, se queda la imagen de siempre
  visor.classList.add('sin-3d');
});

function ajustar() {
  const w = lienzo.clientWidth;
  const h = lienzo.clientHeight;
  renderer.setSize(w, h, false);
  camara.aspect = w / h;
  camara.updateProjectionMatrix();
}
window.addEventListener('resize', ajustar);
ajustar();

renderer.setAnimationLoop(() => {
  controles.update();
  renderer.render(escena, camara);
});
