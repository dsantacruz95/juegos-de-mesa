export const CATEGORIAS = {
  animales: 'Animales',
  comidas: 'Comidas y bebidas',
  ingredientes: 'Frutas, verduras e ingredientes',
  casa: 'Cosas de la casa',
  ropa: 'Ropa y accesorios',
  lugares: 'Lugares',
  oficios: 'Oficios y profesiones',
  deportes: 'Deportes y juegos',
  transporte: 'Transporte y viajes',
  escuela: 'Escuela y oficina',
  naturaleza: 'Naturaleza y cielo',
  tecnologia: 'Tecnología y aparatos',
  herramientas: 'Herramientas y materiales',
  fiestas: 'Fiestas, arte y música',
  acciones: 'Acciones',
  cuerpo: 'Cuerpo y salud',
  emociones: 'Ideas y emociones',
  peru: 'Del Perú',
} as const;

export type IdCategoria = keyof typeof CATEGORIAS;
export type Banco = Readonly<Record<IdCategoria, readonly string[]>>;
export const IDS = Object.keys(CATEGORIAS) as IdCategoria[];
