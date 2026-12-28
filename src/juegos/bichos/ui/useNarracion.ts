// La última jugada en palabras, lo que oye el lector de pantalla y el aviso de un rechazo.
import { useEffect, useRef, useState } from 'react';
import type { MesaBichos } from './Sala';
import { apodoDe, contarSuceso, NEGADOS, textoDelPaso, textoEnElAire } from './textos';

const AVISO_MS = 4_000;
export const APURO_S = 10;

export function useNarracion(mesa: MesaBichos) {
  const { estado, yo } = mesa;
  const turno = estado.partida!.turno;
  const [error, ponerError] = useState('');
  const [voz, ponerVoz] = useState('');
  /** Número del turno que ya avisó que se acaba. */
  const [apurado, ponerApurado] = useState<number | null>(null);
  // Al entrar o reconectar no se repite lo que ya pasó.
  const visto = useRef(estado.sucesos.at(-1)?.id ?? 0);
  const reciente = estado.sucesos.at(-1);
  const ultimo = reciente ? contarSuceso(reciente, estado, yo) : '';

  useEffect(() => mesa.alNegado((motivo) => ponerError(NEGADOS[motivo])), [mesa.alNegado]);

  useEffect(() => {
    if (!error) return;
    const id = setTimeout(() => ponerError(''), AVISO_MS);
    return () => clearTimeout(id);
  }, [error]);

  // En la expansión el número de turno cambia en cada ventana y en cada paso, sin que cambie de manos.
  const aMedias = !!(estado.partida!.aire || estado.partida!.paso);
  const antes = useRef({ de: turno?.jugadorId, aMedias });

  useEffect(() => {
    const textos = estado.sucesos.filter((s) => s.id > visto.current).map((s) => contarSuceso(s, estado, yo));
    visto.current = estado.sucesos.at(-1)?.id ?? visto.current;
    const previo = antes.current;
    antes.current = { de: turno?.jugadorId, aMedias };
    const enCurso = textoEnElAire(estado, yo) ?? textoDelPaso(estado, yo);
    if (enCurso) textos.push(enCurso.replace(/\.$/, ''));
    else if (turno && (turno.jugadorId !== previo.de || !previo.aMedias)) {
      textos.push(turno.jugadorId === yo ? 'Es tu turno' : `Turno de ${apodoDe(estado, turno.jugadorId)}`);
    }
    if (textos.length) ponerVoz(`${textos.join('. ')}.`);
    // Solo cambia la narración con un suceso o un turno nuevos.
  }, [reciente?.id, turno?.id]);

  return {
    ultimo,
    error,
    voz: turno && apurado === turno.id ? `Quedan ${APURO_S} segundos.` : voz,
    avisarApuro: () => ponerApurado(turno?.id ?? null),
  };
}
