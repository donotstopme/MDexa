import { CAPACIDAD_CARGA } from '@mdexa/core';

/** Capacidad por persona (h/semana) que ya usa la vista Carga: preferencia local `mdexa.capacidad`, 40 h por omisión */
export const leerCapacidad = (): number => {
  try { return Math.max(1, parseFloat(localStorage.getItem('mdexa.capacidad') || '') || CAPACIDAD_CARGA); } catch { return CAPACIDAD_CARGA; }
};
