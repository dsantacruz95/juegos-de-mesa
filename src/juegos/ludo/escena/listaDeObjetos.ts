// Lo que se puede lanzar, sin Three.js: lo usan el panel, las pruebas y la escena.
/** Por la red viaja su número: el orden no cambia. `deFrente`: vuela mostrando la cara de arriba en vez de dar tumbos. */
export const OBJETOS = [
  { id: 'chancla', nombre: 'Chancla', deFrente: true, tamano: 1.75, restos: [0x1479ff, 0xffffff, 0x9fd8ff] },
  { id: 'tomate', nombre: 'Tomate', deFrente: false, tamano: 1.25, restos: [0xff2a2a, 0xff6a4a, 0x7ddc1f] },
  { id: 'beso', nombre: 'Beso', deFrente: true, tamano: 1.4, restos: [0xff3b7b, 0xff9ac4, 0xffffff] },
  { id: 'globo', nombre: 'Globo de agua', deFrente: false, tamano: 1.25, restos: [0x5ad8ff, 0xbdf3ff, 0x2f8dff] },
  { id: 'pastel', nombre: 'Pastel en la cara', deFrente: true, tamano: 1.35, restos: [0xfff3dc, 0xff9ac4, 0xc98a4b] },
] as const;
export type Objeto = 0 | 1 | 2 | 3 | 4;
/** Lo que tarda en llegar: ahí revienta y se sacude la placa de quien lo recibe. */
export const VUELO_MS = 780;
