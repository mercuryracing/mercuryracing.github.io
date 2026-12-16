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

  // Brillo dorado en el suelo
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
  let tListo = 0; // momento en que el coche terminó de cargar

  // ---------- Montaje ----------
  // Cada pieza entra por donde entraría de verdad: primero va a un punto
  // de aproximación ("via", relativo a su sitio) y desde ahí se encaja en línea recta.
  // Así ninguna pieza atraviesa a otra (la cápsula entra por detrás, por su hueco).
  // Medidas en "largos de coche". orden = turno de montaje.
  const PIEZAS = {
    carroceria:       { via: [0, 0.22, 0],     r: [0.12, 0.25, 0.04], orden: 0 },
    eje_del:          { via: [0, 0, 0.55],     r: [0, 0.6, 0],        orden: 1 },
    eje_tra:          { via: [0, 0, -0.55],    r: [0, -0.6, 0],       orden: 1 },
    rueda_del_izq:    { via: [0, 0, -0.32],    r: [0.8, 0.3, 0],      orden: 2 },
    rueda_del_der:    { via: [0, 0, 0.32],     r: [-0.8, -0.3, 0],    orden: 2 },
    rueda_tra_izq:    { via: [0, 0, -0.32],    r: [0.7, -0.4, 0],     orden: 3 },
    rueda_tra_der:    { via: [0, 0, 0.32],     r: [-0.7, 0.4, 0],     orden: 3 },
    capsula_co2:      { via: [0.62, 0, 0],     r: [0, 0.9, 0.5],      orden: 4 },
    cabina:           { via: [0, 0.3, 0],      r: [0.5, 0.3, 0.3],    orden: 5 },
    piloto:           { via: [0, 0.32, 0],     r: [0.6, -0.4, 0.2],   orden: 6 },
    aleron_delantero: { via: [-0.35, 0, 0],    r: [0.4, -0.6, 0.25],  orden: 7 },
    aleron_trasero:   { via: [0, 0.3, 0],      r: [-0.3, 0.6, 0.25],  orden: 8 },
  };

  // Dónde está cada pieza al principio, según la animación elegida
  // (posición extra sobre su punto de aproximación)
  const INICIO = {
    // 1. Despiece: piezas flotando alrededor del coche
    despiece: (d, nombre) => {
      const tabla = {
        carroceria: [0, 0.05, 0], eje_del: [-0.3, -0.2, 0.25], eje_tra: [0.3, -0.22, -0.25],
        rueda_del_izq: [-0.3, 0.05, -0.3], rueda_del_der: [-0.3, 0.05, 0.3],
        rueda_tra_izq: [0.3, 0.05, -0.32], rueda_tra_der: [0.3, 0.05, 0.32],
        capsula_co2: [0.28, 0.15, 0.1], cabina: [-0.1, 0.3, 0.1], piloto: [-0.1, 0.5, -0.06],
        aleron_delantero: [-0.3, 0.3, 0.06], aleron_trasero: [0.5, 0.25, -0.06],
      };
      return tabla[nombre] || [0, 0.3, 0];
    },
    // 2. Lluvia: las piezas caen desde arriba, una detrás de otra
    lluvia: (d) => (d.orden === 0 ? [0, 0.05, 0] : [0, 2.2 + d.orden * 0.18, 0]),
    // 3. Remolino: las piezas giran en círculo alrededor del coche
    remolino: (d, nombre, pp, tiempo) => {
      const ang = d.orden * 0.7 + pp * 7 + tiempo * 0.25;
      const radio = 0.95;
      return [Math.cos(ang) * radio, 0.18 + Math.sin(ang * 2) * 0.08, Math.sin(ang) * radio];
    },
    // 4. Taller: piezas ordenadas en el suelo en dos filas, vistas desde arriba
    taller: (d, nombre, pp, tiempo, g) => {
      const fila = {
        aleron_delantero: [-0.62, 0.46], eje_del: [-0.36, 0.46], rueda_del_izq: [-0.12, 0.46],
        rueda_del_der: [0.12, 0.46], capsula_co2: [0.4, 0.46], aleron_trasero: [0.68, 0.46],
        piloto: [-0.5, -0.46], cabina: [-0.24, -0.46], eje_tra: [0.04, -0.46],
        rueda_tra_izq: [0.28, -0.46], rueda_tra_der: [0.52, -0.46],
      }[nombre];
      if (!fila) return [0, 0, 0]; // la carrocería espera en el centro
      // a ras de suelo: compensa la altura de la pieza y la de su punto de aproximación
      const suelo = -g.userData.base.y / L - d.via[1] + 0.02;
      return [fila[0] - d.via[0], suelo, fila[1] - d.via[2]];
    },
    // 5. Explosión: el coche aparece montado, estalla a cámara lenta y al bajar se recompone
    explosion: (d, nombre, pp, tiempo) => {
      const E = salida(limitar((tiempo - tListo - 0.7) / 1.1));
      const fuera = INICIO.despiece(d, nombre);
      const out = [0, 0, 0];
      for (let e = 0; e < 3; e++) out[e] = -d.via[e] * (1 - E) + fuera[e] * 1.25 * E;
      out[3] = E; // los giros también empiezan en cero
      return out;
    },
  };

  // Cámara de cada animación: giro (azim) y altura (elev) al principio y al final
  const CAMARAS = {
    despiece: { azim: [-0.75, 0.05, 0.38], elev: [0.42, 0.1], lejos: [3.4, 2.3], miraIni: [0.34, 0.42] },
    lluvia:   { azim: [0.55, -0.06, 0.3], elev: [0.04, 0.12], lejos: [3.0, 2.2], miraIni: [0.55, 0.62] },
    remolino: { azim: [-2.7, 0.05, 0.36], elev: [0.62, 0.1], lejos: [3.6, 2.5], miraIni: [0.2, 0.3] },
    taller:   { azim: [-0.02, 0.05, 0.38], elev: [1.25, 0.1], lejos: [3.0, 2.4], miraIni: [0.0, 0.0], miraZ: 0.32 },
    explosion:{ azim: [-0.4, 0.05, 0.38], elev: [0.22, 0.1], lejos: [3.3, 2.4], miraIni: [0.34, 0.42] },
  };

  // Elegir animación: al azar, sin repetir la de la última visita.
  // (Para probar una concreta: index.html?anim=lluvia, remolino, taller o explosion)
  const NOMBRES = Object.keys(CAMARAS);
  let anim = new URLSearchParams(location.search).get('anim');
  if (!NOMBRES.includes(anim)) {
    let anterior = null;
    try { anterior = localStorage.getItem('mercury-anim'); } catch (e) {}
    const opciones = NOMBRES.filter((n) => n !== anterior);
    anim = opciones[Math.floor(Math.random() * opciones.length)];
    try { localStorage.setItem('mercury-anim', anim); } catch (e) {}
  }
  seccion.dataset.anim = anim;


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
    tListo = reloj.elapsedTime;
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
      const escala = movil ? 0.8 : 1;
      Object.entries(piezas).forEach(([nombre, g]) => {
        const d = PIEZAS[nombre] || { via: [0, 0.3, 0], r: [0, 0, 0], orden: 4 };
        const ini = 0.06 + d.orden * 0.042;
        const k = salida(tramo(p, ini, ini + 0.22));
        const extra = INICIO[anim](d, nombre, p, tiempo, g);
        // tramo 1 (k de 0 a 0,6): del inicio al punto de aproximación, girando hasta quedar recta
        // tramo 2 (k de 0,6 a 1): encaje recto hasta su sitio
        const k1 = suave(limitar(k / 0.6));
        const k2 = suave(limitar((k - 0.6) / 0.4));
        const bob = Math.sin(tiempo * 1.3 + d.orden) * 0.012 * flota;
        for (let e = 0; e < 3; e++) {
          const desdeVia = d.via[e] + extra[e] * (1 - k1);
          tmpV.setComponent(e, desdeVia * (1 - k2) * L * escala + (e === 1 ? bob * L : 0));
        }
        g.position.copy(g.userData.base).add(tmpV);
        const giro = (1 - k1) * (extra.length > 3 ? extra[3] : 1);
        g.rotation.set(d.r[0] * giro, d.r[1] * giro, d.r[2] * giro);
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
    }

    // 4. Cámara: de tres cuartos y alta (despiece) a lateral (salida)
    const cam = suave(tramo(p, 0.05, 0.62));
    const C = CAMARAS[anim];
    // al final, la cámara queda un poco por detrás: el coche se aleja
    const azim = mezcla(C.azim[0], movil ? C.azim[2] : C.azim[1], cam);
    const elev = mezcla(C.elev[0], C.elev[1], cam);
    const d0 = distPara(L * (movil ? C.lejos[1] : C.lejos[0])) * 1.05;
    const d1 = distPara(L * (movil ? 1.15 : 1.9));
    const dist = mezcla(d0, d1, cam);
    const mira = new THREE.Vector3(0, mezcla(L * (movil ? C.miraIni[1] : C.miraIni[0]), alto * 0.55, cam), -(C.miraZ || 0) * L * (1 - cam));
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
