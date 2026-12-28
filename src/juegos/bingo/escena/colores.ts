// Colores de columna (B, I, N, G, O), para la escena y la versión 2D: sin Three.js. Siempre van con la letra.
export const COLORES = [0x22b8ff, 0xff3bd4, 0x9a7bff, 0x7ddc1f, 0xffa51f] as const;

export const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
