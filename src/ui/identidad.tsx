// La cara de cada juego en las pantallas comunes: su personaje, lo que flota al fondo y lo que se dice mientras se
// espera. El nombre, el emblema y el color salen del catálogo.
import { createContext, useContext, useMemo, type ComponentType, type ReactNode } from 'react';
import { juegoDe, type Juego } from '../catalogo';
import type { IdJuego } from './enlace';
import { EMBLEMA_VITI, IDENTIDAD_VITI } from './viti/marca';

export type Animo = 'normal' | 'feliz' | 'triste' | 'busca';

export interface Identidad {
  /** Acompaña al `tono` del catálogo en luces y adornos; nunca lleva texto. */
  apoyo: string;
  /** El personaje, en un cuadro de 100 × 100 y con sus cuatro ánimos. */
  Personaje: ComponentType<{ animo: Animo }>;
  /** De 3 a 6 dibujos de 100 × 100: flotan al fondo y hacen la ola mientras algo carga. */
  piezas: readonly ReactNode[];
  /** Bajo el nombre del juego, en su lobby. */
  lema: string;
  /** Títulos que se proponen al crear una sala: de 1 a 30 caracteres. */
  salas: readonly string[];
  /** Lo que hace el personaje mientras se espera. Cortas y sin nombres de personas. */
  frases: Record<'cargando' | 'creando' | 'entrando', readonly string[]>;
  /** Para leer en la sala de espera. */
  consejos: readonly string[];
}

export type Marca = Identidad & Pick<Juego, 'nombre' | 'emblema' | 'tono'> & { id: string; cupo?: number };

/** Con solo el emblema ya se ve digno: es lo que sale mientras un juego no trae su identidad. */
const conEmblema = (trazo: string): Identidad => {
  const dibujo = (
    <svg viewBox="-9 -9 82 82" fill="currentColor">
      <path d={trazo} />
    </svg>
  );
  return {
    apoyo: '#22e6ff',
    Personaje: () => dibujo,
    piezas: [dibujo, dibujo, dibujo],
    lema: 'Arma tu sala y llama a tu gente.',
    salas: ['La sala de siempre', 'Los de siempre', 'La revancha'],
    frases: {
      cargando: ['Preparando la mesa…', 'Acomodando las sillas…'],
      creando: ['Poniendo la mesa…', 'Prendiendo las luces…'],
      entrando: ['Tocando la puerta…', 'Buscándote un sitio…'],
    },
    consejos: [],
  };
};

/** La del sitio, donde no hay un juego en particular. */
const NEUTRA: Marca = { ...IDENTIDAD_VITI, id: 'ninguno', nombre: 'Los Juegos de Viti', emblema: EMBLEMA_VITI, tono: '#ffc21a' };

const Contexto = createContext<Marca>(NEUTRA);
export const useMarca = () => useContext(Contexto);

export function ConMarca({ juego, identidad, children }: { juego: IdJuego; identidad?: Identidad; children: ReactNode }) {
  const marca = useMemo<Marca>(() => {
    const { id, nombre, emblema, tono, cupo } = juegoDe(juego);
    return { ...(identidad ?? conEmblema(emblema)), id, nombre, emblema, tono, cupo };
  }, [juego, identidad]);
  return <Contexto value={marca}>{children}</Contexto>;
}

/** Para un juego sin salas, que no está entre los de `juegoDe`. */
export const ContextoMarca = Contexto;
