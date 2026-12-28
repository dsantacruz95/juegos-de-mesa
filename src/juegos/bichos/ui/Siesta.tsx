// Mientras Viti duerme: la mesa a media luz, él respirando y hasta cuándo no se puede atacar.
import { useEffect, useRef } from 'react';
import type { VistaBichos } from '../red/mensajes';
import { ANCHA, useMedia } from './efectos';
import type { MesaBichos } from './Sala';
import estilos from './Siesta.module.css';
import * as sonido from './sonido';
import { apodoDe } from './textos';

/** Nunca ronca más seguido que cada 8 segundos. */
const RONQUIDO_MS = 9_000;
/** Lo que tarda en cerrar los ojos la animación de la jugada, en segundos. */
const SE_DUERME_S = 2.6;

/** Quién jugó a Viti, si la tregua sigue. */
export const treguaDe = (estado: VistaBichos): string | null => (estado.partida?.fase === 'turno' ? estado.partida.tregua : null);

/** Las luces bajas y los sonidos de la siesta. Siempre está, para que se encienda y se apague suave. */
export function Noche({ estado, yo }: { estado: VistaBichos; yo: string | null }) {
  const tregua = treguaDe(estado);
  const ancha = useMedia(ANCHA);
  const movimiento = useMedia('(prefers-reduced-motion: no-preference)');
  const juego = estado.mano !== null && !!estado.partida?.puestos.some((p) => p.id === yo);
  // Como las demás jugadas: en el celular de quien juega suena solo lo suyo.
  const suena = ancha || !juego || tregua === yo;
  const antes = useRef({ tregua, suena });

  useEffect(() => {
    const previa = antes.current;
    antes.current = { tregua, suena };
    if (tregua && !previa.tregua && suena) sonido.cuna(movimiento ? SE_DUERME_S : 0);
    else if (!tregua && previa.tregua && previa.suena && estado.partida?.fase === 'turno') sonido.risita();
  }, [tregua]);

  useEffect(() => {
    if (!tregua || !suena) return;
    const id = setInterval(() => document.hidden || sonido.ronquido(), RONQUIDO_MS);
    return () => clearInterval(id);
  }, [tregua, suena]);

  const encendida = tregua ? estilos.encendida : '';
  return (
    <>
      <div className={`${estilos.cielo} ${encendida}`} aria-hidden="true" />
      <div className={`${estilos.velo} ${encendida}`} aria-hidden="true" data-noche={tregua ? '' : undefined} />
    </>
  );
}

/** Viti acostado, con sus Z subiendo. */
export function VitiDormido() {
  return (
    <span className={estilos.dormido} data-ancla="siesta" data-siesta="" aria-hidden="true">
      <svg viewBox="0 0 100 100" overflow="visible">
        <use href="#bx-viti-dormido" width="100" height="100" />
      </svg>
      <i>z</i>
      <i>z</i>
      <i>Z</i>
    </span>
  );
}

export function AvisoDeSiesta({ mesa }: { mesa: MesaBichos }) {
  const { estado, yo } = mesa;
  const tregua = treguaDe(estado);
  if (!tregua) return null;
  return (
    <p className={estilos.aviso}>
      <b>Shhh… Viti duerme.</b> Nadie puede atacar hasta {tregua === yo ? 'tu turno' : `el turno de ${apodoDe(estado, tregua)}`}.
    </p>
  );
}

/** Viti y el aviso juntos: una línea en el celular o, con `grande`, al centro del tablero. */
export function Siesta({ mesa, grande }: { mesa: MesaBichos; grande?: boolean }) {
  if (!treguaDe(mesa.estado)) return null;
  return (
    <div className={grande ? estilos.centro : estilos.linea}>
      <VitiDormido />
      <AvisoDeSiesta mesa={mesa} />
    </div>
  );
}
