// =========================================================
// MERCURY RACING · Página de integrante con vídeo de giro
// La persona empieza de espaldas y lejos; al bajar se gira
// (fotogramas del vídeo), se acerca, pasa al primer plano
// y entra el texto por la derecha.
// =========================================================

const seccion = document.getElementById('escena');
const capaCuerpo = document.getElementById('capaCuerpo');
const lienzo = document.getElementById('secuencia');
const primerPlano = document.getElementById('primerPlano');
const suelo = document.getElementById('sueloBrillo');
const intro = document.getElementById('intro');
const baja = document.getElementById('baja');
const texto = document.getElementById('textoMiembro');
const carga = document.getElementById('carga');

const patron = seccion.dataset.fotogramas; // p. ej. "pablo-{n}.webp"
const total = Number(seccion.dataset.total || 40);
const ctx = lienzo.getContext('2d');

// ---------- Utilidades ----------
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const tramo = (p, a, b) => limitar((p - a) / (b - a));
const suave = (t) => t * t * (3 - 2 * t);
const mezcla = (a, b, t) => a + (b - a) * t;

// ---------- Cargar todos los fotogramas ----------
const fotos = [];
let cargadas = 0;
for (let i = 0; i < total; i++) {
  const img = new Image();
  img.decoding = 'async';
  img.src = patron.replace('{n}', String(i).padStart(2, '0'));
  img.onload = img.onerror = () => {
    cargadas++;
    carga.textContent = `Cargando… ${Math.round((cargadas / total) * 100)}%`;
    if (cargadas === total) {
      carga.classList.add('oculto');
      lienzo.width = fotos[0].naturalWidth;
      lienzo.height = fotos[0].naturalHeight;
      ultimo = -1; // al cambiar el tamaño, el lienzo se borra: volver a dibujar
      dibujar(Math.round(tramo(p, 0.06, 0.58) * (total - 1)));
    }
  };
  fotos.push(img);
}

let ultimo = -1;
function dibujar(n) {
  if (n === ultimo || !fotos[n] || !fotos[n].complete) return;
  ctx.clearRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(fotos[n], 0, 0, lienzo.width, lienzo.height);
  ultimo = n;
}

// ---------- Scroll ----------
let real = 0;
let p = 0;
const leer = () => {
  const r = seccion.getBoundingClientRect();
  real = limitar(-r.top / (r.height - window.innerHeight));
};
window.addEventListener('scroll', leer, { passive: true });
leer();

let antes = performance.now();

function animar(ahora) {
  const dt = Math.min((ahora - antes) / 1000, 0.1);
  antes = ahora;
  p += (real - p) * (1 - Math.exp(-dt * 7));

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const movil = vw < 760;
  const proporcion = lienzo.width && lienzo.height ? lienzo.width / lienzo.height : 0.32;

  // 1. Giro: fotograma según el scroll
  const giro = tramo(p, 0.06, 0.58);
  dibujar(Math.round(giro * (total - 1)));

  // 2. Acercamiento del cuerpo entero (de lejos a cerca)
  const acerca = suave(tramo(p, 0.04, 0.6));
  // 3. Paso al primer plano
  const zoom = suave(tramo(p, 0.58, 0.8));

  // Destino del primer plano
  const altoCerca = movil ? vh * 0.6 : vh * 0.92;
  const centroCerca = movil ? vw * 0.5 : Math.max(vw * 0.3, 240);

  // Cuerpo entero (zoomFinal y bajada: calibrados para que encaje con el primer plano)
  const zoomFinal = movil ? 1.85 : 2.3;
  const bajada = movil ? 0.39 : 0.52;
  const altoBase = mezcla(vh * (movil ? 0.42 : 0.5), vh * (movil ? 0.62 : 0.78), acerca);
  const alto = altoBase * mezcla(1, zoomFinal, zoom);
  const cx = mezcla(vw * 0.5, centroCerca, zoom);
  const pie = mezcla(vh * 0.9, vh * 0.9 + alto * bajada, zoom); // al acercarse, los pies salen por abajo
  const ancho = alto * proporcion;
  capaCuerpo.style.width = `${ancho}px`;
  capaCuerpo.style.height = `${alto}px`;
  capaCuerpo.style.transform = `translate(${cx - ancho / 2}px, ${pie - alto}px)`;
  capaCuerpo.style.opacity = 1 - tramo(zoom, 0.5, 0.85);
  capaCuerpo.style.filter = `brightness(${mezcla(0.55, 1, acerca)})`;

  // Brillo del suelo bajo los pies
  suelo.style.transform = `translate(${cx}px, ${pie}px) translate(-50%, -50%) scale(${alto / vh})`;
  suelo.style.opacity = 1 - zoom;

  // Primer plano: se coloca siempre encima del cuerpo entero, para que
  // el cambio de una imagen a otra no se note (calibrado al final del zoom)
  const proporcionCerca = primerPlano.naturalWidth ? primerPlano.naturalWidth / primerPlano.naturalHeight : 0.48;
  const basePP = movil ? vh * 0.74 : vh;
  const alto1 = vh * (movil ? 0.62 : 0.78) * zoomFinal;
  const arriba1 = vh * 0.9 + alto1 * bajada - alto1;
  const K = altoCerca / alto1;
  const desfase = (basePP - altoCerca - arriba1) / alto1;
  const altoPP = alto * K;
  const anchoPP = altoPP * proporcionCerca;
  const arribaPP = (pie - alto) + desfase * alto;
  primerPlano.style.width = `${anchoPP}px`;
  primerPlano.style.height = `${altoPP}px`;
  primerPlano.style.transform = `translate(${cx - anchoPP / 2}px, ${arribaPP}px)`;
  primerPlano.style.opacity = tramo(zoom, 0.45, 0.8);

  // 4. Textos
  const fuera = tramo(p, 0, 0.16);
  intro.style.opacity = 1 - fuera;
  intro.style.transform = `translateY(${-40 * fuera}px)`;
  baja.style.opacity = 1 - tramo(p, 0, 0.06);

  const entra = suave(tramo(p, 0.8, 0.95));
  texto.style.opacity = entra;
  texto.style.transform = movil
    ? `translateY(${60 * (1 - entra)}px)`
    : `translate(${60 * (1 - entra)}px, -50%)`;
  texto.classList.toggle('visible', entra > 0.5);

  requestAnimationFrame(animar);
}
requestAnimationFrame(animar);
