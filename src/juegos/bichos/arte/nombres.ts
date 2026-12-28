import type { Carta, Color, Tratamiento } from '../motor/cartas';

export const ORGANOS: Record<Color, string> = {
  rojo: 'Corazón',
  verde: 'Estómago',
  azul: 'Cerebro',
  amarillo: 'Hueso',
  multi: 'Órgano multicolor',
  gris: 'Riñón robot',
};

export const TRATAMIENTOS: Record<Tratamiento, string> = {
  contagio: 'Estornudo',
  ladron: 'Mano larga',
  trasplante: 'Intercambio',
  guante: '¡Suelten todo!',
  error: 'Cambiazo',
  viti: 'Viti',
  burbuja: 'Burbuja',
  trueque: 'A ver tus cartas',
  cafecito: 'Cafecito',
  frasco: 'Al frasco',
};

const MEDICINAS: Record<Color, string> = { rojo: 'roja', verde: 'verde', azul: 'azul', amarillo: 'amarilla', multi: 'multicolor', gris: 'gris' };

/** Título y subtítulo que se leen en la carta. */
export function rotulo(c: Carta): [string, string] {
  if (c.tipo === 'tratamiento') return [TRATAMIENTOS[c.cual], c.cual === 'viti' ? 'carta única' : 'tratamiento'];
  if (c.tipo === 'organo') return c.color === 'multi' ? ['Órgano', 'multicolor'] : [ORGANOS[c.color], 'órgano'];
  if (c.tipo === 'medicina') return [c.fuerte ? 'Megamedicina' : 'Medicina', MEDICINAS[c.color]];
  return [c.fuerte ? 'Bicho mutante' : 'Bicho', c.color === 'multi' ? 'multicolor' : c.color];
}

/** Nombre completo para lectores de pantalla y avisos. */
export function nombreDeCarta(c: Carta): string {
  if (c.tipo === 'tratamiento') return TRATAMIENTOS[c.cual];
  if (c.tipo === 'organo') return ORGANOS[c.color];
  return rotulo(c).join(' ');
}
