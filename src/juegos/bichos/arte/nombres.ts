import type { Carta, Color, Tratamiento } from '../motor/cartas';

export const ORGANOS: Record<Color, string> = {
  rojo: 'Corazón',
  verde: 'Estómago',
  azul: 'Cerebro',
  amarillo: 'Hueso',
  multi: 'Órgano multicolor',
};

export const TRATAMIENTOS: Record<Tratamiento, string> = {
  contagio: 'Estornudo',
  ladron: 'Mano larga',
  trasplante: 'Intercambio',
  guante: '¡Suelten todo!',
  error: 'Cambiazo',
};

const MEDICINAS: Record<Color, string> = { rojo: 'roja', verde: 'verde', azul: 'azul', amarillo: 'amarilla', multi: 'multicolor' };

/** Título y subtítulo que se leen en la carta. */
export function rotulo(c: Carta): [string, string] {
  if (c.tipo === 'tratamiento') return [TRATAMIENTOS[c.cual], 'tratamiento'];
  if (c.tipo === 'organo') return c.color === 'multi' ? ['Órgano', 'multicolor'] : [ORGANOS[c.color], 'órgano'];
  if (c.tipo === 'medicina') return ['Medicina', MEDICINAS[c.color]];
  return ['Bicho', c.color === 'multi' ? 'multicolor' : c.color];
}

/** Nombre completo para lectores de pantalla y avisos. */
export function nombreDeCarta(c: Carta): string {
  if (c.tipo === 'tratamiento') return TRATAMIENTOS[c.cual];
  if (c.tipo === 'organo') return ORGANOS[c.color];
  return `${c.tipo === 'bicho' ? 'Bicho' : 'Medicina'} ${rotulo(c)[1]}`;
}
