// =========================================================
// MERCURY RACING · Portada en 3D
// Al entrar: el coche despiezado flotando.
// Al bajar: las piezas se montan, sale humo de la cápsula de CO2
// y el coche sale disparado. Al final aparecen los botones.
// =========================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { aplicarAcabados, agruparPiezas } from './materiales3d.js';

const seccion = document.getElementById('inicio');
const lienzo = document.getElementById('lienzoPortada');
const intro = document.getElementById('portadaIntro');
const final = document.getElementById('portadaFinal');
const pista = document.getElementById('portadaPista');

const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Utilidades ----------
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const tramo = (p, a, b) => limitar((p - a) / (b - a));
const suave = (t) => t * t * (3 - 2 * t);
const salida = (t) => 1 - Math.pow(1 - t, 3);
const mezcla = THREE.MathUtils.lerp;

function sinPortada3D() {
  seccion.classList.add('sin3d');
  if (typeof renderer !== 'undefined' && renderer) renderer.setAnimationLoop(null);
}

// ---------- Render ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
} catch (e) {
  sinPortada3D();
}

if (renderer && !sinMovimiento) iniciar();
else sinPortada3D();

function iniciar() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const escena = new THREE.Scene();
  escena.background = new THREE.Color(0x000000);
  escena.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

  const camara = new THREE.PerspectiveCamera(30, 1, 0.005, 50);

  // Luces: blanca por delante, dorada por detrás
  const luz = new THREE.DirectionalLight(0xfff1d6, 1.6);
  luz.position.set(1, 2, 2);
  escena.add(luz);
  const contra = new THREE.DirectionalLight(0xc9973a, 3);
  contra.position.set(-1.5, 1, -2);
  escena.add(contra);
  // brillo de la cápsula justo antes de salir
  const fogonazo = new THREE.PointLight(0xffd9a0, 0, 0.6, 2);
  escena.add(fogonazo);

  // Brillo dorado en el suelo y línea de la pista
  const tex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(201,151,58,0.5)');
    r.addColorStop(0.4, 'rgba(201,151,58,0.14)');
    r.addColorStop(1, 'rgba(201,151,58,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const suelo = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  suelo.rotation.x = -Math.PI / 2;
  escena.add(suelo);

  const linea = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 0.0012),
    new THREE.MeshBasicMaterial({ color: 0xc9973a, transparent: true, opacity: 0 })
  );
  linea.rotation.x = -Math.PI / 2;
  linea.position.y = 0.0005;
  escena.add(linea);

  // ---------- Humo ----------
  const N = 320;
  const humoGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3);
  const alfa = new Float32Array(N);
  const tam = new Float32Array(N);
  humoGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  humoGeo.setAttribute('alfa', new THREE.BufferAttribute(alfa, 1));
  humoGeo.setAttribute('tam', new THREE.BufferAttribute(tam, 1));
  const azar = Array.from({ length: N }, (_, i) => {
    const s = Math.sin(i * 12.9898) * 43758.5453;
    const r = s - Math.floor(s);
    const s2 = Math.sin(i * 78.233) * 12345.678;
    const r2 = s2 - Math.floor(s2);
    const s3 = Math.sin(i * 39.425) * 24634.633;
    return [r, r2, s3 - Math.floor(s3)];
  });
  const humoMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { escala: { value: 1 } },
    vertexShader: `
      attribute float alfa; attribute float tam; varying float vA; uniform float escala;
      void main(){ vA = alfa; vec4 mv = modelViewMatrix * vec4(position,1.0);
        gl_PointSize = tam * escala / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c);
        float a = smoothstep(0.5, 0.0, d) * vA; if (a < 0.003) discard;
        gl_FragColor = vec4(vec3(0.93,0.92,0.9), a); }`,
  });
  const humo = new THREE.Points(humoGeo, humoMat);
  humo.frustumCulled = false;
  escena.add(humo);

  // ---------- Coche ----------
  const coche = new THREE.Group();
  escena.add(coche);
  let piezas = {};
  let L = 0.26; // largo del coche (se recalcula)
  let alto = 0.05;
  let tobera = new THREE.Vector3(); // salida de la cápsula de CO2
  let listo = false;

  // Posiciones de despiece (en "largos de coche") y orden de montaje
  const DESPIECE = {
    eje_del:          { p: [-0.32, -0.16, 0],    r: [0, 0.5, 0.2],    orden: 0 },
    eje_tra:          { p: [0.3, -0.2, 0],       r: [0, -0.5, -0.2],  orden: 0 },
    rueda_del_izq:    { p: [-0.3, 0.02, -0.55],  r: [0.8, 0.3, 0],    orden: 1 },
    rueda_del_der:    { p: [-0.3, 0.02, 0.55],   r: [-0.8, -0.3, 0],  orden: 1 },
    rueda_tra_izq:    { p: [0.32, 0.02, -0.6],   r: [0.7, -0.4, 0],   orden: 2 },
    rueda_tra_der:    { p: [0.32, 0.02, 0.6],    r: [-0.7, 0.4, 0],   orden: 2 },
    carroceria:       { p: [0, 0.12, 0],         r: [0.12, 0.25, 0.04], orden: 3 },
    capsula_co2:      { p: [0.85, 0.18, 0.12],   r: [0, 0.8, 0.5],    orden: 4 },
    cabina:           { p: [-0.12, 0.55, 0.1],   r: [0.5, 0.3, 0.3],  orden: 5 },
    piloto:           { p: [-0.1, 0.82, -0.06],  r: [0.6, -0.4, 0.2], orden: 6 },
    aleron_delantero: { p: [-0.62, 0.3, 0.06],   r: [0.4, -0.6, 0.25], orden: 7 },
    aleron_trasero:   { p: [0.6, 0.5, -0.06],    r: [-0.3, 0.6, 0.25], orden: 8 },
  };

  const cargador = new GLTFLoader();
  cargador.setMeshoptDecoder(MeshoptDecoder);
  cargador.load(seccion.dataset.modelo, (gltf) => {
    const modelo = gltf.scene;
    aplicarAcabados(modelo);

    const caja = new THREE.Box3().setFromObject(modelo);
    const t = caja.getSize(new THREE.Vector3());
    const c = caja.getCenter(new THREE.Vector3());
    modelo.position.set(-c.x, -caja.min.y, -c.z);
    coche.add(modelo);
    modelo.updateMatrixWorld(true);
    L = Math.max(t.x, t.z);
    alto = t.y;

    piezas = agruparPiezas(modelo);
    // cada pieza gira sobre su propio centro
    Object.values(piezas).forEach((g) => {
      const b = new THREE.Box3().setFromObject(g);
      const centro = b.getCenter(new THREE.Vector3());
      const local = modelo.worldToLocal(centro.clone());
      g.children.forEach((m) => m.position.sub(local));
      g.position.copy(local);
      g.userData.base = local.clone();
    });

    // salida de humo: parte trasera de la cápsula (o del coche)
    const ref = piezas.capsula_co2 || modelo;
    const bc = new THREE.Box3().setFromObject(ref);
    tobera.set(bc.max.x, (bc.min.y + bc.max.y) / 2, (bc.min.z + bc.max.z) / 2);

    suelo.scale.setScalar(L * 2.2);
    humoMat.uniforms.escala.value = window.innerHeight * 0.6;
    listo = true;
    seccion.classList.add('cargado');
  }, undefined, sinPortada3D);

  // ---------- Scroll ----------
  let real = 0;
  let p = 0;
  const leer = () => {
    const r = seccion.getBoundingClientRect();
    real = limitar(-r.top / (r.height - window.innerHeight));
  };
  window.addEventListener('scroll', leer, { passive: true });

  function ajustar() {
    const w = lienzo.clientWidth;
    const h = lienzo.clientHeight;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    camara.updateProjectionMatrix();
    humoMat.uniforms.escala.value = h * 0.6;
  }
  window.addEventListener('resize', ajustar);
  ajustar();
  leer();

  // distancia para que quepa un ancho dado
  const tanMedia = Math.tan(THREE.MathUtils.degToRad(15));
  const distPara = (ancho) => (ancho / 2) / (tanMedia * Math.min(camara.aspect, 1.9));

  const reloj = new THREE.Clock();
  const tmpV = new THREE.Vector3();
  const tmpE = new THREE.Euler();

  // posición del coche en el disparo (en el eje x)
  const DISPARO = [0.66, 0.86];
  const xCoche = (pp) => {
    const t = tramo(pp, DISPARO[0], DISPARO[1]);
    return -Math.pow(t, 2.2) * L * 22;
  };

  renderer.setAnimationLoop(() => {
    const dt = Math.min(reloj.getDelta(), 0.1);
    const tiempo = reloj.elapsedTime;
    p += (real - p) * (1 - Math.exp(-dt * 6)); // suavizado igual a cualquier velocidad
    const movil = camara.aspect < 0.9;

    if (listo) {
      // 1. Montaje: cada pieza llega en su turno
      const flota = 1 - tramo(p, 0, 0.2);
      Object.entries(piezas).forEach(([nombre, g]) => {
        const d = DESPIECE[nombre] || { p: [0, 0.3, 0], r: [0, 0, 0], orden: 4 };
        const ini = 0.06 + d.orden * 0.042;
        const k = salida(tramo(p, ini, ini + 0.2));
        const sep = (1 - k) * (movil ? 0.75 : 1);
        const bob = Math.sin(tiempo * 1.3 + d.orden) * 0.012 * L * flota;
        tmpV.set(d.p[0] * L * sep, d.p[1] * L * sep * 0.7 + bob, d.p[2] * L * sep);
        g.position.copy(g.userData.base).add(tmpV);
        g.rotation.set(d.r[0] * (1 - k), d.r[1] * (1 - k), d.r[2] * (1 - k));
      });

      // 2. Disparo
      coche.position.x = xCoche(p);
      const t = tramo(p, DISPARO[0], DISPARO[1]);
      coche.rotation.z = -0.03 * Math.sin(t * Math.PI); // pequeño cabeceo al arrancar

      // giro de ruedas al salir
      ['rueda_del_izq', 'rueda_del_der', 'rueda_tra_izq', 'rueda_tra_der'].forEach((n) => {
        if (piezas[n]) piezas[n].rotation.z = coche.position.x / (alto * 0.55);
      });

      // fogonazo en la cápsula
      const chispa = tramo(p, 0.6, 0.67) * (1 - tramo(p, 0.67, 0.74));
      fogonazo.intensity = chispa * 2.5;
      fogonazo.position.set(tobera.x + coche.position.x + 0.01, tobera.y, tobera.z);

      // 3. Humo (depende solo del scroll: se puede ir adelante y atrás)
      const vida = 0.24;
      for (let i = 0; i < N; i++) {
        const [a, b, c] = azar[i];
        const nace = DISPARO[0] + (i / N) * 0.13 * (0.25 + 0.75 * a);
        const edad = p - nace;
        if (edad < 0 || edad > vida) { alfa[i] = 0; continue; }
        const e = edad / vida;
        const x0 = tobera.x + xCoche(nace);
        const empuje = (0.35 + 0.65 * b) * L * 2.2;
        const abre = 1 - Math.pow(1 - e, 2);
        pos[i * 3] = x0 + empuje * abre * 0.9 + (a - 0.5) * L * 0.25 * e;
        pos[i * 3 + 1] = tobera.y + (b - 0.25) * L * 0.55 * abre + e * e * L * 0.3;
        pos[i * 3 + 2] = tobera.z + (c - 0.5) * L * 0.9 * abre;
        tam[i] = (0.05 + 0.32 * abre + 0.04 * a) * (movil ? 0.85 : 1);
        alfa[i] = Math.pow(1 - e, 1.4) * (0.17 + 0.16 * c) * (1 - tramo(p, 0.9, 1) * 0.95);
      }
      humoGeo.attributes.position.needsUpdate = true;
      humoGeo.attributes.alfa.needsUpdate = true;
      humoGeo.attributes.tam.needsUpdate = true;

      // línea de pista: aparece al montarse
      linea.material.opacity = 0.35 * tramo(p, 0.45, 0.6);
    }

    // 4. Cámara: de tres cuartos y alta (despiece) a lateral (salida)
    const cam = suave(tramo(p, 0.05, 0.62));
    const azim = mezcla(-0.75, movil ? 0.38 : 0.05, cam); // al final, la cámara queda un poco por detrás: el coche se aleja
    const elev = mezcla(0.42, 0.1, cam);
    const d0 = distPara(L * (movil ? 2.3 : 3.4)) * 1.05;
    const d1 = distPara(L * (movil ? 1.15 : 1.9));
    const dist = mezcla(d0, d1, cam);
    const mira = new THREE.Vector3(0, mezcla(L * (movil ? 0.42 : 0.34), alto * 0.55, cam), 0);
    camara.position.set(
      mira.x + Math.sin(azim) * Math.cos(elev) * dist,
      mira.y + Math.sin(elev) * dist,
      mira.z + Math.cos(azim) * Math.cos(elev) * dist
    );
    camara.lookAt(mira);

    // 5. Textos
    const fuera = tramo(p, 0, 0.1);
    intro.style.opacity = 1 - fuera;
    intro.style.transform = `translateY(${-30 * fuera}px)`;
    pista.style.opacity = 1 - tramo(p, 0, 0.05);
    const entra = suave(tramo(p, 0.84, 0.96));
    final.style.opacity = entra;
    final.style.transform = `translateY(${30 * (1 - entra)}px)`;
    final.classList.toggle('visible', entra > 0.5);

    renderer.render(escena, camara);
  });
}
