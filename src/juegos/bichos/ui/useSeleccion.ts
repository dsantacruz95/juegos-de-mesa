// Lo que la persona va eligiendo antes de confirmar. Es local y se borra al cambiar el número de turno.
import { useEffect, useRef, useState } from 'react';
import { jugadasValidas, type CartaId, type Objetivo, type Opciones } from '../motor';
import type { MesaBichos } from './Sala';

export type Seleccion =
  | { modo: 'nada' }
  | { modo: 'carta'; carta: CartaId; primero?: CartaId; objetivo?: Objetivo }
  | { modo: 'descarte'; marcadas: CartaId[] };

const NADA: Seleccion = { modo: 'nada' };
/** Tras enviar, los toques se ignoran un momento: el segundo de un doble toque no cae sobre lo nuevo. */
const BLOQUEO_MS = 500;
/** Si el anfitrión no responde, se puede volver a intentar. */
const REINTENTO_MS = 4_000;

/** El objetivo elegido, solo si todavía está entre las opciones: alguien pudo salir. */
function vigente(opciones: Opciones, objetivo: Objetivo | undefined): Objetivo | undefined {
  if (opciones.tipo === 'reparto') {
    const elegido = objetivo && 'reparto' in objetivo ? objetivo.reparto : [];
    const sirve =
      elegido.length === opciones.maximo && elegido.every(([b, o]) => opciones.destinos.get(b)?.includes(o));
    return { reparto: sirve ? elegido : [...opciones.propuesto] };
  }
  if (!objetivo) return undefined;
  const sirve =
    (opciones.tipo === 'organo' && 'organo' in objetivo && opciones.organos.includes(objetivo.organo)) ||
    (opciones.tipo === 'jugador' && 'jugador' in objetivo && opciones.jugadores.includes(objetivo.jugador)) ||
    (opciones.tipo === 'pareja' &&
      'organos' in objetivo &&
      opciones.parejas.some(([a, b]) => objetivo.organos.includes(a) && objetivo.organos.includes(b)));
  return sirve ? objetivo : undefined;
}

export function useSeleccion(mesa: MesaBichos) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const mano = estado.mano ?? [];
  const turnoId = p.turno?.id ?? 0;
  const miTurno = p.turno !== null && p.turno.jugadorId === yo;

  const [guardada, guardar] = useState({ turnoId, seleccion: NADA });
  const [enviado, ponerEnviado] = useState<number | null>(null);
  const bloqueadoHasta = useRef(0);

  let seleccion = guardada.turnoId === turnoId ? guardada.seleccion : NADA;
  if (seleccion.modo === 'carta' && !mano.includes(seleccion.carta)) seleccion = NADA;
  if (seleccion.modo === 'descarte') {
    seleccion = { modo: 'descarte', marcadas: seleccion.marcadas.filter((c) => mano.includes(c)) };
  }
  const poner = (nueva: Seleccion) => guardar({ turnoId, seleccion: nueva });

  const opciones =
    seleccion.modo === 'carta' && yo !== null ? jugadasValidas(p.puestos, yo, seleccion.carta) : null;
  const objetivo = seleccion.modo === 'carta' && opciones ? vigente(opciones, seleccion.objetivo) : undefined;
  const listo = opciones !== null && opciones.tipo !== 'ninguna' && (opciones.tipo === 'directa' || !!objetivo);

  useEffect(() => mesa.alNegado(() => ponerEnviado(null)), [mesa.alNegado]);
  useEffect(() => {
    if (enviado === null) return;
    const id = setTimeout(() => ponerEnviado(null), REINTENTO_MS);
    return () => clearTimeout(id);
  }, [enviado]);

  const enviar = (accion: () => void) => {
    if (!miTurno || enviado === turnoId) return;
    bloqueadoHasta.current = performance.now() + BLOQUEO_MS;
    ponerEnviado(turnoId);
    poner(NADA);
    accion();
  };

  return {
    seleccion,
    opciones,
    objetivo,
    listo,
    miTurno,
    enviando: enviado === turnoId,
    bloqueado: () => performance.now() < bloqueadoHasta.current,
    tocarCarta(carta: CartaId) {
      if (seleccion.modo === 'descarte') {
        const { marcadas } = seleccion;
        poner({
          modo: 'descarte',
          marcadas: marcadas.includes(carta) ? marcadas.filter((c) => c !== carta) : [...marcadas, carta],
        });
        // Tocar otra vez la misma no la suelta: para eso está «Cancelar».
      } else if (seleccion.modo !== 'carta' || seleccion.carta !== carta) {
        poner({ modo: 'carta', carta });
      }
    },
    cancelar: () => poner(NADA),
    descartar: (marcadas: CartaId[] = []) => poner({ modo: 'descarte', marcadas }),
    elegir(nuevo: Objetivo | undefined, primero?: CartaId) {
      if (seleccion.modo === 'carta') poner({ modo: 'carta', carta: seleccion.carta, primero, objetivo: nuevo });
    },
    confirmar() {
      if (seleccion.modo === 'carta' && listo) {
        const { carta } = seleccion;
        enviar(() => mesa.jugar(turnoId, carta, objetivo));
      } else if (seleccion.modo === 'descarte' && seleccion.marcadas.length) {
        const { marcadas } = seleccion;
        enviar(() => mesa.descartar(turnoId, marcadas));
      }
    },
  };
}

export type Eleccion = ReturnType<typeof useSeleccion>;
