// Lo que se puede hacer ahora y lo que se está eligiendo. Igual en el celular y en la PC.
import { useEffect, useState } from 'react';
import { esLoca, jugables, type CartaId, type Color } from '../motor';
import type { MesaOcho } from './mesa';

/** Si una jugada se pierde en la red, la mano no se queda cerrada para siempre. */
const ESPERA_MS = 8_000;

export function useJugada(mesa: MesaOcho) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const mano = estado.mano ?? [];
  const miTurno = p.turno?.jugadorId === yo;
  const turnoId = p.turno?.id ?? 0;
  /** El 8 loco que espera color. */
  const [loca, ponerLoca] = useState<CartaId | null>(null);
  /** «¡Última!» encendido antes de jugar: no sale de esta pantalla hasta que viaja con la carta. */
  const [armada, armar] = useState(false);
  /** La última carta que no servía, para sacudirla. */
  const [mala, ponerMala] = useState<{ carta: CartaId; vez: number } | null>(null);

  /** La jugada ya enviada. Robar una que sirve no cambia de turno: por eso cuenta también `robo`. */
  const clave = `${turnoId}:${!!p.turno?.robo}`;
  const [enviado, ponerEnviado] = useState<{ clave: string; carta?: CartaId } | null>(null);
  const enviando = enviado?.clave === clave;

  useEffect(() => {
    ponerLoca(null);
    armar(false);
    ponerEnviado(null);
  }, [turnoId]);
  // `tarde` es de gritar o acusar: no dice nada de la jugada.
  useEffect(() => mesa.alNegado((motivo) => motivo !== 'tarde' && ponerEnviado(null)), [mesa.alNegado]);
  useEffect(() => {
    if (!enviado) return;
    const id = setTimeout(() => ponerEnviado(null), ESPERA_MS);
    return () => clearTimeout(id);
  }, [enviado]);

  const arriba = p.descarte.arriba.at(-1)!;
  const ventana = p.ventanas.find((v) => v.jugadorId === yo) ?? null;
  /** Mi última carta espera a que se cumpla el mínimo para pillarme. */
  const espera = miTurno && ventana ? ventana.minimo : null;
  const valen = miTurno && espera === null ? jugables(mano, { arriba, color: p.color, castigo: p.castigo }, estado.robada) : [];

  // Primero se marca y después se envía: quien dirige puede negar al instante.
  const jugar = (carta: CartaId, color?: Color) => {
    ponerEnviado({ clave, carta });
    mesa.jugar(turnoId, carta, { ...(color && { color }), ...(armada && mano.length === 2 && { ultima: true as const }) });
    ponerLoca(null);
  };

  return {
    miTurno,
    /** Enviada y sin respuesta: nada más se manda, y la pantalla no cambia de aspecto. */
    enviando,
    enviada: enviando ? (enviado.carta ?? null) : null,
    valen,
    loca,
    mala,
    espera,
    /** Encendido: con dos cartas en mi turno, o con una y sin haber gritado mientras me puedan pillar. */
    ultima: (miTurno && mano.length === 2 && valen.length > 0) || (ventana !== null && !estado.grite),
    armada,
    puedePasar: miTurno && p.turno!.robo,
    puedeRobar: miTurno && !p.turno!.robo && !(estado.opciones.hastaQueSalga && p.castigo === 0 && valen.length > 0),
    tocar(carta: CartaId) {
      if (enviando) return;
      if (!valen.includes(carta)) return ponerMala((m) => ({ carta, vez: (m?.vez ?? 0) + 1 }));
      if (!esLoca(carta)) return jugar(carta);
      // Con la última da igual el color: un toque y gana.
      if (mano.length === 1) return jugar(carta, p.color);
      ponerLoca((antes) => (antes === carta ? null : carta));
    },
    elegir: (color: Color) => !enviando && loca !== null && jugar(loca, color),
    soltar: () => ponerLoca(null),
    robar() {
      if (enviando) return;
      ponerEnviado({ clave });
      mesa.robar(turnoId);
    },
    pasar() {
      if (enviando) return;
      ponerEnviado({ clave });
      mesa.pasar(turnoId);
    },
    // El grito tardío va contra el reloj: no espera a nada.
    gritar: () => (ventana ? mesa.gritar(ventana.id) : !enviando && armar((x) => !x)),
  };
}
export type Jugada = ReturnType<typeof useJugada>;
