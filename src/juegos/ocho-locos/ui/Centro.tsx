// Lo del medio: mazo, descarte, color vigente, sentido y castigo. Igual en el celular y en la mesa ancha.
import type { CSSProperties } from 'react';
import { Carta, Reverso } from '../arte/Carta';
import { COLOR } from '../arte/nombres';
import { Rotulo } from '../arte/Rotulo';
import { castigoDe, colorDe, MAX_CASTIGO, type CartaId } from '../motor';
import estilos from './Centro.module.css';
import type { MesaOcho } from './mesa';
import type { Jugada } from './useJugada';

const FLECHAS = 22;
/** Cartas del mazo por cada capa de grosor que se dibuja. */
const POR_CAPA = 14;

/** Cada carta cae siempre igual de torcida: sale de su número. */
const caida = (id: CartaId, arriba: boolean) =>
  ({ '--giro': `${((id * 37) % 23) - 11}deg`, '--dx': `${((id * 13) % 9) - 4}%`, '--dy': `${((id * 7) % 7) - 3}%`, ...(arriba && { '--giro': `${((id * 5) % 9) - 4}deg` }) }) as CSSProperties;

/** Las flechas que corren por el borde de la mesa hacia quien sigue. */
export function Sentido({ sentido }: { sentido: 1 | -1 }) {
  return (
    <div className={estilos.sentido} data-ancla="sentido" data-sentido={sentido} role="img" aria-label={sentido === 1 ? 'Se juega en el sentido de las agujas' : 'Se juega al revés de las agujas'}>
      {Array.from({ length: FLECHAS }, (_, i) => (
        <i key={i} style={{ '--en': `${(i / FLECHAS) * 100}%`, '--turno': `${((sentido === 1 ? i : FLECHAS - i) / FLECHAS) * -2.2}s` } as CSSProperties}>
          <svg viewBox="0 0 20 20">
            <path d="M6 3l8 7-8 7" />
          </svg>
        </i>
      ))}
    </div>
  );
}

/** Un estallido de historieta; de fondo del castigo y de los gritos. */
export function Estrellon({ puntas = 16, hondo = 0.74, className }: { puntas?: number; hondo?: number; className?: string }) {
  const d = Array.from({ length: puntas * 2 }, (_, i) => {
    const a = (i / (puntas * 2)) * Math.PI * 2;
    const r = i % 2 ? 48 * hondo : 48 - ((i * 5) % 4) * 1.6;
    return `${i ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`;
  }).join('');
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={`${d}Z`} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** `tras`: lo que tarda en caer la carta que lo sumó. */
export function Castigo({ total, tras }: { total: number; tras: number }) {
  if (!total) return null;
  return (
    // La clave lo vuelve a montar: cada carta que suma lo hace crecer de golpe.
    <div key={total} className={estilos.castigo} data-ancla="castigo" style={{ '--fuerza': total / MAX_CASTIGO, '--tras': `${tras}ms` } as CSSProperties}>
      <Estrellon className={estilos.estrellon} />
      <Rotulo texto={`+${total}`} gas={['#ff2f55']} sinNombre />
    </div>
  );
}

export function Centro({ mesa, jugada }: { mesa: MesaOcho; jugada: Jugada | null }) {
  const p = mesa.estado.partida!;
  const { arriba, total } = p.descarte;
  const capas = Math.ceil(p.mazo / POR_CAPA);
  const puedeRobar = !!jugada?.puedeRobar;
  const queRoba = p.castigo ? `Robar ${p.castigo}` : 'Robar';
  return (
    <div className={estilos.centro}>
      <div className={estilos.mazo}>
        <button
          type="button"
          className={estilos.robar}
          data-ancla="mazo"
          disabled={!puedeRobar}
          aria-label={`${queRoba}. Quedan ${p.mazo} en el mazo`}
          onClick={jugada?.robar}
          style={{ boxShadow: Array.from({ length: capas }, (_, i) => `0 ${(i + 1) * 3}px 0 ${i % 2 ? '#8d6bff' : '#1b0b3f'}`).join(', ') || undefined }}
        >
          {p.mazo > 0 ? <Reverso /> : <span className={estilos.vacio}>vacío</span>}
        </button>
        <span className={estilos.rotulo} aria-hidden="true">
          {p.castigo && puedeRobar ? queRoba : `Quedan ${p.mazo}`}
        </span>
      </div>
      <div className={estilos.descarte}>
        <div className={estilos.monton} data-ancla="descarte">
          {arriba.map((id, i) => (
            <span key={id} className={estilos.tirada} style={caida(id, i === arriba.length - 1)} data-tirada={id}>
              <Carta carta={id} color={i === arriba.length - 1 && colorDe(id) === null ? p.color : undefined} sinNombre={i < arriba.length - 1} />
            </span>
          ))}
        </div>
        <span className={estilos.color} role="status" aria-label={`Color ${COLOR[p.color].nombre}. ${total} en el descarte`}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <use href={`#ol-simbolo-${p.color}`} width="100" height="100" />
          </svg>
          {COLOR[p.color].nombre}
        </span>
      </div>
      {castigoDe(arriba.at(-1)!) > 0 && <Castigo total={p.castigo} tras={castigoDe(arriba.at(-1)!) === 4 ? 860 : 380} />}
    </div>
  );
}
