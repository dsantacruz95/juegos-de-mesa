// La placa de un jugador: quién es, su símbolo, dónde están sus fichas y, en su turno, el tiempo alrededor de la foto.
import type { CSSProperties } from 'react';
import { TONOS } from '../escena/colores';
import { BASE, META, type Color } from '../motor';
import estilos from './Placa.module.css';
import { Simbolo } from './Simbolo';

export interface DatosDePlaca {
  color: Color;
  apodo: string;
  /** Según lo que ya se contó, no según el resultado que viene. */
  fichas: readonly number[];
  yo: boolean;
  enTurno: boolean;
  /** Lo que queda del turno, de 0 a 1; nulo sin límite o sin turno. */
  queda: number | null;
  /** En vez de la cuenta de fichas: «automático», «tu pareja»… */
  nota?: string;
  /** En parejas, el color de su compañero. */
  pareja?: Color;
  /** El id del jugador: ahí se anclan sus emotes. */
  id?: string;
}

const situacion = (avance: number) => (avance === BASE ? 'base' : avance >= META ? 'meta' : 'camino');

/** `alTocar`: lanzarle algo. No se ofrece sobre la propia. */
export function Placa({ datos, tamano, golpeada, alTocar }: { datos: DatosDePlaca; tamano: 'chica' | 'grande'; golpeada?: boolean; alTocar?: () => void }) {
  const { color, apodo, fichas, yo, enTurno, queda, nota, pareja, id } = datos;
  const enMeta = fichas.filter((f) => f >= META).length;
  const avance = fichas.reduce((s, f) => s + f + 1, 0) / (fichas.length * (META + 1));
  const Marco = alTocar && !yo ? 'button' : 'div';
  return (
    <Marco
      {...(Marco === 'button' && { type: 'button' as const, onClick: alTocar, 'aria-label': `Lanzarle algo a ${apodo}` })}
      className={`${estilos.placa} ${estilos[tamano]}`}
      data-placa={color}
      data-emote={id}
      data-turno={enTurno || undefined}
      data-golpeada={golpeada || undefined}
      style={{ '--jugador': TONOS[color].neon, '--queda': queda ?? 1, '--avance': avance } as CSSProperties}
    >
      <span className={estilos.foto} aria-hidden="true">
        <span>{apodo.slice(0, 1)}</span>
        <Simbolo color={color} className={estilos.simbolo} />
      </span>
      <span className={estilos.datos}>
        <b className={estilos.apodo}>
          {apodo}
          {yo && <small> tú</small>}
        </b>
        <span className={estilos.fichas} role="img" aria-label={`${enMeta} de ${fichas.length} fichas en la meta${nota ? `, ${nota}` : ''}`}>
          {fichas.map((f, i) => (
            <i key={i} data-en={situacion(f)} />
          ))}
          {pareja !== undefined && (
            <span className={estilos.pareja} style={{ '--pareja': TONOS[pareja].neon } as CSSProperties}>
              +<Simbolo color={pareja} />
            </span>
          )}
          {(nota || tamano === 'grande') && <em data-nota={nota ? true : undefined}>{nota ?? `${enMeta}/${fichas.length}`}</em>}
        </span>
        {tamano === 'grande' && <span className={estilos.barra} aria-hidden="true" />}
      </span>
    </Marco>
  );
}
