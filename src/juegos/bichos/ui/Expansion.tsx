// Lo que la expansión suma a las pantallas: la carta en el aire, las jugadas de varios pasos y los turnos perdidos.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useLatido } from '../../../ui/ganchos';
import { Carta } from '../arte/Carta';
import { nombreDeCarta } from '../arte/nombres';
import { cartaDe, VENTANA_MS, type CartaId } from '../motor';
import type { VistaBichos } from '../red/mensajes';
import { ANCHA, useMedia } from './efectos';
import estilos from './Expansion.module.css';
import type { MesaBichos } from './Sala';
import { apodoDe, textoDelPaso, textoEnElAire } from './textos';
import { tonoDe } from './tonos';

/** Recién aparecido, un toque no cuenta: iba a otra cosa. */
const SIN_TOQUE_MS = 250;

const esBurbuja = (carta: CartaId) => {
  const datos = cartaDe(carta);
  return datos.tipo === 'tratamiento' && datos.cual === 'burbuja';
};

/** Si ahora mismo puedo usar una Burbuja. Solo lo sabe mi pantalla. */
export function puedeFrenar({ estado, yo }: { estado: VistaBichos; yo: string | null }): boolean {
  const aire = estado.partida?.aire;
  if (!aire || yo === null || !aire.atacados.includes(yo) || aire.frenaron.includes(yo)) return false;
  const datos = cartaDe(aire.carta);
  // El guante y el estornudo alcanzan a varios: cada quien se protege. En las demás vale la primera.
  const aVarios = datos.tipo === 'tratamiento' && (datos.cual === 'guante' || datos.cual === 'contagio');
  return (aire.frenaron.length === 0 || aVarios) && !!estado.mano?.some(esBurbuja);
}

/** La carta que va en camino, de quién a quién y la cuenta. Igual para todos, salvo el botón de quien puede frenarla. */
export function Ventana({ mesa }: { mesa: MesaBichos }) {
  const turno = mesa.estado.partida?.turno;
  // Cada ventana empieza de cero.
  return mesa.estado.partida?.aire ? <Abierta key={turno?.id} mesa={mesa} turnoId={turno!.id} /> : null;
}

function Abierta({ mesa, turnoId }: { mesa: MesaBichos; turnoId: number }) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const aire = p.aire!;
  useLatido(100);
  const quedan = Math.min(VENTANA_MS, Math.max(0, aire.limite - mesa.tiempo()));
  const segundos = Math.ceil(quedan / 1000);
  const puedo = puedeFrenar(mesa);
  const ancha = useMedia(ANCHA);
  const [listo, ponerListo] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const [enviado, ponerEnviado] = useState(false);
  useEffect(() => mesa.alNegado(() => ponerEnviado(false)), [mesa.alNegado]);
  // Se cuenta desde que el botón se pinta: en un equipo lento, montarlo puede tardar más que la espera.
  useEffect(() => {
    let espera: ReturnType<typeof setTimeout>;
    const cuadro = requestAnimationFrame(() => (espera = setTimeout(() => ponerListo(true), SIN_TOQUE_MS)));
    return () => {
      cancelAnimationFrame(cuadro);
      clearTimeout(espera);
    };
  }, []);
  // El foco llega cuando ya se puede pulsar, para quien va con teclado.
  useEffect(() => {
    if (listo && puedo) boton.current?.focus();
  }, [listo, puedo]);

  const nombre = (id: string) => (
    <b key={id} style={tonoDe(p.puestos, id)}>
      {id === yo ? 'Tú' : apodoDe(estado, id)}
    </b>
  );
  const todos = aire.atacados.length > 2 && aire.atacados.length === p.puestos.length - 1;

  return (
    // No es una `section`: la mesa de PC tiene reglas propias para las que lleva en el centro.
    <div role="group" className={estilos.ventana} aria-label="Carta en camino" data-ventana="">
      <div className={estilos.enCamino}>
        {/* La carta la pinta `Aire` encima de este hueco: despega de quien la jugó y tiembla aquí. */}
        <span className={estilos.sitio} data-ancla={ancha ? 'centro' : 'franja'} aria-hidden="true" />
        <div>
          <p className={estilos.ruta}>
            {nombre(aire.jugadorId)}
            <span aria-label="contra">→</span>
            <span className={estilos.atacados}>{todos ? <b>Todos</b> : aire.atacados.map(nombre)}</span>
          </p>
          <p className={estilos.texto}>{textoEnElAire(estado, yo)}</p>
        </div>
      </div>
      <div className={estilos.cuenta} role="timer" aria-label={`${segundos} segundos para que llegue`}>
        <span className={estilos.barra} aria-hidden="true">
          <i style={{ transform: `scaleX(${quedan / VENTANA_MS})` } as CSSProperties} />
        </span>
        <b aria-hidden="true">{segundos}</b>
      </div>
      {/* Con asiento, el hueco está siempre: la pantalla no cambia de forma según quién pueda frenar. */}
      <div className={estilos.hueco} hidden={yo === null && !aire.frenaron.length}>
        {puedo ? (
          <button
            ref={boton}
            type="button"
            className={estilos.burbuja}
            data-frenar=""
            disabled={enviado}
            aria-disabled={!listo}
            onClick={() => {
              if (!listo) return;
              ponerEnviado(true);
              mesa.frenar(turnoId);
            }}
          >
            ¡Burbuja!
          </button>
        ) : (
          aire.frenaron.length > 0 && (
            <p className={estilos.frenada}>La Burbuja protege a {aire.frenaron.map((id) => (id === yo ? 'ti' : apodoDe(estado, id))).join(', ')}</p>
          )
        )}
      </div>
    </div>
  );
}

/** Lo que le queda por hacer a quien tiene el turno. La carta frenada no está en su mano: se enseña aquí. */
export function AvisoDePaso({ mesa }: { mesa: MesaBichos }) {
  const { estado, yo } = mesa;
  const texto = textoDelPaso(estado, yo);
  if (!texto) return null;
  const paso = estado.partida!.paso!;
  const mio = estado.partida!.turno!.jugadorId === yo;
  return (
    <div className={estilos.paso} data-paso={paso.tipo}>
      {paso.tipo === 'redirige' && (
        // Ya elegida: no se suelta.
        <span className={mio ? estilos.elegida : estilos.ajena} data-carta={mio ? paso.carta : undefined}>
          <Carta carta={paso.carta} nombre={nombreDeCarta(cartaDe(paso.carta))} />
        </span>
      )}
      <p>{texto}</p>
    </div>
  );
}

/** La marca de quien pierde su próximo turno; va dentro de una celda con `position: relative`. */
export function PierdeTurno({ mesa, jugador }: { mesa: MesaBichos; jugador: string }) {
  if (!mesa.estado.partida!.saltados.includes(jugador)) return null;
  return (
    <span className={estilos.saltado} data-saltado={jugador}>
      Pierde turno
    </span>
  );
}
