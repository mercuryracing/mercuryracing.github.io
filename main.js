// =========================================================
// MERCURY RACING · Interacciones
// =========================================================

// 1. El menú se oscurece al bajar
const cabecera = document.getElementById('cabecera');
const ponerFondo = () => {
  if (cabecera) cabecera.classList.toggle('con-fondo', window.scrollY > 40);
};
window.addEventListener('scroll', ponerFondo, { passive: true });
ponerFondo();

// 2. Menú del móvil (botón de tres rayas)
const menuBoton = document.getElementById('menuBoton');
const menu = document.getElementById('menu');

if (menuBoton && menu) {
  menuBoton.addEventListener('click', () => {
    const abierto = document.body.classList.toggle('menu-abierto');
    menuBoton.setAttribute('aria-expanded', abierto);
  });

  // Al pulsar un enlace, se cierra el menú
  menu.querySelectorAll('a').forEach((enlace) => {
    enlace.addEventListener('click', () => {
      document.body.classList.remove('menu-abierto');
      menuBoton.setAttribute('aria-expanded', false);
    });
  });
}

// 3. Los bloques aparecen suavemente al llegar a ellos
const bloques = document.querySelectorAll('.aparece');

if ('IntersectionObserver' in window) {
  const observador = new IntersectionObserver((entradas) => {
    entradas.forEach((entrada) => {
      if (entrada.isIntersecting) {
        entrada.target.classList.add('visible');
        observador.unobserve(entrada.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  bloques.forEach((bloque) => observador.observe(bloque));
} else {
  bloques.forEach((bloque) => bloque.classList.add('visible'));
}

// 4. Marca en el menú la sección que se está viendo
const enlacesMenu = document.querySelectorAll('.menu a[href^="#"]');
const secciones = [...enlacesMenu]
  .map((enlace) => document.querySelector(enlace.getAttribute('href')))
  .filter(Boolean);

if ('IntersectionObserver' in window && secciones.length) {
  const observadorSecciones = new IntersectionObserver((entradas) => {
    entradas.forEach((entrada) => {
      if (entrada.isIntersecting) {
        enlacesMenu.forEach((enlace) => {
          enlace.classList.toggle('activo', enlace.getAttribute('href') === '#' + entrada.target.id);
        });
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });

  secciones.forEach((seccion) => observadorSecciones.observe(seccion));
}
