// Las piezas que se repiten: focos, banda, caras de la gente y el reloj.
import { useEffect, type CSSProperties } from 'react';
import { Foto } from '../../../ui/Foto';
import { useLatido } from '../../../ui/ganchos';
import { BANDA } from '../materias';
import { MAX_FOCOS, type Competidor } from '../motor';
import { MATERIAS, type Materia } from '../preguntas/tipos';
import type { VistaTrivia } from '../red/mensajes';
import { Personaje } from './Personaje';
import estilos from './Piezas.module.css';
import { conArticulo } from './textos';

export const conColor = (color: string) => ({ '--c': color }) as CSSProperties;

export function Foco({ prendido }: { prendido: boolean }) {
  return (
    <svg className={estilos.foco} viewBox="0 0 26 32" data-prendido={prendido || undefined} aria-hidden="true" fill="none" strokeLinecap="round">
      <path d="M13 2a10 10 0 0 1 6 18q-1.500 1.500-1.500 4h-9q0-2.500-1.500-4a10 10 0 0 1 6-18Z" strokeWidth="2" />
      <path d="M9 27h8M10.500 30.500h5" strokeWidth="2.200" />
      {prendido && <path d="M8.500 12q0-5 4.500-5.500" stroke="#fff" strokeWidth="2.200" />}
    </svg>
  );
}

export function Focos({ n }: { n: number }) {
  return (
    <span className={estilos.focos} role="img" aria-label={`${conArticulo(n)} de ${MAX_FOCOS}`}>
      {Array.from({ length: MAX_FOCOS }, (_, i) => (
        <Foco key={i} prendido={i < n} />
      ))}
    </span>
  );
}

/** Los siete, con los ganados a color. */
export function Album({ personajes }: { personajes: readonly Materia[] }) {
  return (
    <ul className={estilos.album}>
      {MATERIAS.map((m) => {
        const mio = personajes.includes(m);
        return (
          <li key={m} style={conColor(BANDA[m].color)} data-mio={mio || undefined} title={BANDA[m].personaje}>
            <Personaje de={m} />
            <span className="oculto">
              {BANDA[m].personaje}: {mio ? 'ganado' : 'falta'}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** La banda en chiquito, para las tablas. */
export function Tiras({ personajes, meta }: { personajes: readonly Materia[]; meta: number }) {
  return (
    <span className={estilos.tiras} role="img" aria-label={`${personajes.length} de ${meta} personajes`}>
      {MATERIAS.map((m) => (
        <i key={m} style={personajes.includes(m) ? { background: BANDA[m].color } : undefined} />
      ))}
    </span>
  );
}

interface DeGente {
  estado: Pick<VistaTrivia, 'jugadores' | 'fotos'>;
  id: string;
  color: string;
  /** Aquí salen sus emotes. */
  ancla?: boolean;
  /** Ya respondió. */
  listo?: boolean;
}

export function Gente({ estado, id, color, ancla, listo }: DeGente) {
  const jugador = estado.jugadores.find((j) => j.id === id);
  if (!jugador) return null;
  return (
    <span
      className={estilos.gente}
      style={conColor(color)}
      data-ausente={!jugador.conectado || undefined}
      data-listo={listo || undefined}
      {...(ancla ? { 'data-emote': id, 'data-emote-lado': 'arriba' } : {})}
    >
      <Foto foto={estado.fotos?.[id]} nombre={jugador.apodo} className={estilos.cara} />
      {listo && <b aria-hidden="true">✓</b>}
    </span>
  );
}

/** La cara de cada uno de los suyos. */
export const Caras = ({ k, color, estado }: { k: Pick<Competidor, 'miembros'>; color: string; estado: DeGente['estado'] }) => (
  <span className={estilos.caras}>
    {k.miembros.map((id) => (
      <Gente key={id} estado={estado} id={id} color={color} />
    ))}
  </span>
);

interface DeReloj {
  /** Null: detenido. */
  hasta: number | null;
  /** Ms de la vuelta entera. */
  total: number;
  tiempo(): number;
  /** Suena en los últimos cinco segundos. */
  alApurar?: () => void;
}

export const quedan = (hasta: number, tiempo: () => number) => Math.max(0, Math.ceil((hasta - tiempo()) / 1_000));

export function Reloj({ hasta, total, tiempo, alApurar }: DeReloj) {
  useLatido(200);
  const s = hasta === null ? null : Math.min(total / 1_000, quedan(hasta, tiempo));
  useEffect(() => {
    if (s !== null && s > 0 && s <= 5) alApurar?.();
  }, [s]);
  const parte = hasta === null ? 1 : Math.min(1, Math.max(0, (hasta - tiempo()) / total));
  return (
    <span className={estilos.reloj} role="timer" data-poco={(s !== null && s <= 5) || undefined} style={{ '--q': parte } as CSSProperties}>
      <span className="oculto">{s === null ? 'En pausa' : `Quedan ${s} segundos`}</span>
      <i aria-hidden="true">{s ?? '‖'}</i>
    </span>
  );
}

/** Los segundos que faltan, dentro de una frase. */
export function Faltan({ hasta, tiempo }: Pick<DeReloj, 'tiempo'> & { hasta: number }) {
  useLatido(250);
  return <b className={estilos.faltan}>{quedan(hasta, tiempo)}</b>;
}
