// Difundir solo lo que cambió. Las dos vistas que se comparan son del mismo destinatario.
import { MAX_SUCESOS } from '../motor/constantes';
import type { Cambio, VistaTrivia } from './mensajes';

const igual = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const DEL_JUEGO = ['opciones', 'jugadores', 'partida', 'competidores', 'pregunta', 'respondieron', 'solucion', 'notas', 'mia'] as const;

function separar(vista: VistaTrivia) {
  const { opciones, jugadores, partida, competidores, pregunta, respondieron, solucion, notas, mia, sucesos, ...sala } = vista;
  return sala;
}

/** Null si no hay nada que contar. */
export function diferencia(antes: VistaTrivia, ahora: VistaTrivia): Cambio | null {
  const cambio: Cambio = {};
  const sala = separar(ahora);
  if (!igual(separar(antes), sala)) cambio.sala = sala;
  for (const campo of DEL_JUEGO) if (!igual(antes[campo], ahora[campo])) Object.assign(cambio, { [campo]: ahora[campo] });
  const ultimo = antes.sucesos.at(-1)?.id ?? 0;
  const nuevos = ahora.sucesos.filter((suceso) => suceso.id > ultimo);
  if (nuevos.length) cambio.sucesos = nuevos;
  return Object.keys(cambio).length ? cambio : null;
}

export function aplicarCambio(vista: VistaTrivia, { sala, sucesos, ...cambio }: Cambio): VistaTrivia {
  return {
    ...vista,
    ...sala,
    // Llega solo lo que cambió, y `null` es un valor.
    ...cambio,
    sucesos: sucesos ? [...vista.sucesos, ...sucesos].slice(-MAX_SUCESOS) : vista.sucesos,
  };
}
