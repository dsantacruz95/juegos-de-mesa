// Los trazos de Viti, en un lienzo de 100 × 100. Sin estilos ni dependencias: los usan su carta en BICHOS y la marca.

export const PELO = '#5a2f1c';
export const PIEL_LUZ = ['#ffe9d2', '#f8c096', '#c97a4a'] as const;

export const CABEZA = 'M50 14C73 14 86 28 87 47C95 47 96 62 87 64C82 82 68 91 50 91C32 91 18 82 13 64C4 62 5 47 13 47C14 28 27 14 50 14Z';
export const OREJAS = 'M10.500 53q-2 4 2 7M89.500 53q2 4-2 7';
export const FLEQUILLO = 'M31 21C37 15 43 13.500 50 13.500C57 13.500 64 15.500 69 20C61 19 58 25 51 21C45 26 39 19 31 21Z';
export const RULO = 'M50 15C44 8 49 0 56 3C62 6 57 12 53 9';
export const BRILLO = 'M22 37q1-11 10-14';
export const CACHETES = 'M17 62a7.500 5 0 1 0 15 0a7.500 5 0 1 0-15 0ZM68 62a7.500 5 0 1 0 15 0a7.500 5 0 1 0-15 0Z';
export const NARIZ = 'M47 57.500q3 2.600 6 0';

export const SONRISA = 'M32 64.500Q50 70 68 64.500Q67 85 50 85Q33 85 32 64.500Z';
export const RISA = 'M27 62Q50 68 73 62Q73 90 50 90Q27 90 27 62Z';

/** La encía de abajo, con `y` a la altura de los dientes. */
export const encia = (y: number) => `M36.500 ${y + 4}Q50 ${y - 1} 63.500 ${y + 4}Q60 ${y + 12} 50 ${y + 12}Q40 ${y + 12} 36.500 ${y + 4}Z`;
/** Sus dos dientitos. */
export const dientes = (y: number) =>
  `M43.200 ${y + 3.2}v-4.200q0-2.800 3.300-2.800t3.300 2.800v3.800ZM50.200 ${y + 2.8}v-3.800q0-2.800 3.300-2.800t3.300 2.800v4.200Z`;
