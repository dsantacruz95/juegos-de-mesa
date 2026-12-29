// Cada persona alrededor de la mesa: foto, cartas boca abajo y, con una sola, «¡Pillado!».
import { useRef, type CSSProperties } from 'react';
import { Foto } from '../../../ui/Foto';
import { Reverso } from '../arte/Carta';
import { siguiente } from '../motor';
import { parejaDe, tonoDe } from './asiento';
import type { MesaOcho } from './mesa';
import estilos from './Rival.module.css';
import { apodoDe } from './textos';

const FIGURAS = ['M50 8A42 42 0 1 0 50 92A42 42 0 1 0 50 8Z', 'M50 8L94 88H6Z', 'M10 10H90V90H10Z', 'M50 2L98 50L50 98L2 50Z'];
/** Cartas que se dibujan: más no se distinguen, y el número va al lado. */
const MAX_DIBUJADAS = 7;
/** Si la acusación se pierde en la red, se puede volver a tocar. */
const REPETIR_MS = 3_000;

/** `mia`: la de mi pareja, dorada como todo lo que es de los dos. */
export function Figura({ cual, mia }: { cual: number; mia?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className={mia ? `${estilos.figura} ${estilos.mia}` : estilos.figura} aria-hidden="true">
      <path d={FIGURAS[cual % FIGURAS.length]} fill="currentColor" />
    </svg>
  );
}

interface Props {
  mesa: MesaOcho;
  id: string;
  /** En el celular, una ficha chica; en la mesa ancha, un asiento. */
  ficha?: boolean;
  style?: CSSProperties;
}

export function Rival({ mesa, id, ficha, style }: Props) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const ids = p.puestos.map((x) => x.id);
  const { cartas } = p.puestos.find((x) => x.id === id)!;
  const apodo = apodoDe(estado, id);
  const conectado = estado.jugadores.find((j) => j.id === id)?.conectado ?? false;
  const ganadas = estado.marcador[id] ?? 0;
  const pareja = estado.opciones.parejas ? parejaDe(ids, id) : null;
  const miPareja = !!pareja && pareja.companero === yo;
  const suTurno = p.turno?.jugadorId === id;
  const sigue = !!p.turno && siguiente(ids, p.turno.jugadorId, p.sentido) === id;
  const ventana = p.ventanas.find((v) => v.jugadorId === id);
  // Igual para todos, haya gritado o no: lo único que lo apaga es haberlo acusado ya.
  const pillable = !!ventana && yo !== null && ids.includes(yo) && !miPareja && !ventana.acusaron.includes(yo);

  // El segundo toque de un doble toque llegaría tarde o sería inválido.
  const enviada = useRef({ id: 0, en: 0 });
  const acusar = (ventanaId: number) => {
    const en = performance.now();
    if (enviada.current.id === ventanaId && en - enviada.current.en < REPETIR_MS) return;
    enviada.current = { id: ventanaId, en };
    mesa.acusar(ventanaId);
  };

  const n = Math.min(cartas, ficha ? 3 : MAX_DIBUJADAS);

  return (
    <li
      className={[ficha ? estilos.ficha : estilos.asiento, suTurno && estilos.suTurno, !conectado && estilos.ausente, miPareja && estilos.miPareja].filter(Boolean).join(' ')}
      style={{ ...tonoDe(ids.indexOf(id)), ...style }}
      data-puesto={id}
    >
      <p className={estilos.nombre} data-emote={id} data-emote-lado="arriba">
        {pareja && <Figura cual={pareja.cual} mia={miPareja} />}
        <span>{apodo}</span>
        {ganadas > 0 && (
          <span className={estilos.ganadas} title="Partidas ganadas">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 3h12v3h3v3a4 4 0 0 1-4 4 5 5 0 0 1-4 3v3h4v2H7v-2h4v-3a5 5 0 0 1-4-3 4 4 0 0 1-4-4V6h3Z" fill="currentColor" />
            </svg>
            {ganadas}
          </span>
        )}
      </p>
      <span className={estilos.foto} data-ancla={`foto:${id}`}>
        <Foto foto={estado.fotos[id]} nombre={apodo} className={estilos.cara} />
        {sigue && <span className={estilos.sigue}>sigue</span>}
        {miPareja && <span className={estilos.tuPareja}>tu pareja</span>}
        {!conectado && <span className={estilos.sinSenal}>sin señal</span>}
      </span>
      {pillable ? (
        <button type="button" className={estilos.pillado} aria-label={`¡Pillado! ${apodo} tiene una carta`} onClick={() => acusar(ventana.id)}>
          ¡Pillado!
        </button>
      ) : (
        <span className={estilos.cartas} data-ancla={`cartas:${id}`} role="img" aria-label={cartas === 1 ? '1 carta' : `${cartas} cartas`}>
          <span className={estilos.abanico} style={{ '--n': n } as CSSProperties} aria-hidden="true">
            {Array.from({ length: n }, (_, i) => (
              <i key={i} style={{ '--i': i - (n - 1) / 2 } as CSSProperties}>
                <Reverso mini />
              </i>
            ))}
          </span>
          <b className={cartas === 1 ? estilos.una : undefined} aria-hidden="true">
            {cartas}
          </b>
        </span>
      )}
    </li>
  );
}
