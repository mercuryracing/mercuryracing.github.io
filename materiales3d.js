// =========================================================
// MERCURY RACING · Materiales del coche
// Cada pieza trae el nombre de su material de Fusion 360.
// Aquí se le da el acabado final (barniz, brillo, metal).
// Para cambiar un color, toca solo esta tabla.
// =========================================================

import * as THREE from 'three';

const ACABADOS = {
  // carrocería: negro metalizado con barniz brillante
  pintura_negra: { color: 0x141418, metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 },
  // alerones y detalles: oro pulido
  oro: { color: 0xd09c3e, metalness: 1, roughness: 0.2, clearcoat: 0.4, clearcoatRoughness: 0.1 },
  // llantas: cromo tipo espejo
  cromo_ruedas: { color: 0xeeeeee, metalness: 1, roughness: 0.08 },
  cromo: { color: 0xececf0, metalness: 1, roughness: 0.06 },
  // rodamientos, soportes y guías
  acero: { color: 0xc4c6ca, metalness: 1, roughness: 0.35 },
  // ejes
  cobre: { color: 0xcd7c52, metalness: 1, roughness: 0.25 },
  // casco del piloto
  negro_brillante: { color: 0x0b0b0c, metalness: 0, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.04 },
  // cápsula de CO2
  capsula: { color: 0xc3c1bf, metalness: 0.9, roughness: 0.28 },
};

export function aplicarAcabados(modelo, intensidadReflejos = 1) {
  modelo.traverse((obj) => {
    if (!obj.isMesh) return;
    const nombre = (obj.material && obj.material.name) || '';
    const clave = Object.keys(ACABADOS).find((k) => nombre.startsWith(k));
    if (!clave) return;
    obj.material = new THREE.MeshPhysicalMaterial({
      ...ACABADOS[clave],
      envMapIntensity: intensidadReflejos,
    });
  });
}

// Separa el modelo en piezas: "rueda_del_izq__cromo_ruedas" -> pieza "rueda_del_izq"
export function agruparPiezas(modelo) {
  const piezas = {};
  const mallas = [];
  modelo.traverse((obj) => { if (obj.isMesh) mallas.push(obj); });
  mallas.forEach((malla) => {
    const nombre = (malla.name || malla.parent?.name || '').split('__')[0];
    if (!piezas[nombre]) {
      piezas[nombre] = new THREE.Group();
      piezas[nombre].name = nombre;
      modelo.add(piezas[nombre]);
    }
    malla.updateWorldMatrix(true, false);
    piezas[nombre].attach(malla);
  });
  return piezas;
}
