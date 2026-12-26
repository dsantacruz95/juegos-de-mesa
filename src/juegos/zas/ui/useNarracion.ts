// Lo que pasa en la partida, en texto: la línea de aviso y lo que oye el lector de pantalla.
import { useEffect, useRef, useState } from 'react';
import type { Mesa } from './mesa';
import { instante, segundos } from './reloj';
import { apodoDe, contarSuceso, NEGADOS } from './textos';

const AVISO_MS = 4_000;

export function useNarracion(mesa: Mesa) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const [ultimo, ponerUltimo] = useState('');
  const [error, ponerError] = useState('');
  const [voz, ponerVoz] = useState('');
  // Al entrar o reconectar no se repite lo que ya pasó.
  const visto = useRef(estado.sucesos.at(-1)?.id ?? 0);
  const palabras = useRef(new Map<number, string>());
  for (const jugada of p.jugadas) palabras.current.set(jugada.id, jugada.palabra);

  useEffect(() => mesa.alNegado((motivo) => ponerError(NEGADOS[motivo])), [mesa.alNegado]);

  useEffect(() => {
    if (!error) return;
    const id = setTimeout(() => ponerError(''), AVISO_MS);
    return () => clearTimeout(id);
  }, [error]);

  const turno = p.fase === 'turno' && !p.votacion && p.pausaDesde === null ? p.turno : null;
  useEffect(() => {
    const nuevos = estado.sucesos.filter((s) => s.id > visto.current);
    visto.current = estado.sucesos.at(-1)?.id ?? visto.current;
    const textos = nuevos.flatMap(
      (s) => contarSuceso(s, estado.jugadores, (id) => palabras.current.get(id) ?? 'la palabra') ?? [],
    );
    if (textos.length) ponerUltimo(textos.at(-1)!);
    if (turno) {
      textos.push(
        turno.jugadorId === yo
          ? `Tu turno, ${segundos(turno.limite - instante(p, mesa.tiempo()))} segundos.`
          : `Turno de ${apodoDe(estado.jugadores, turno.jugadorId)}.`,
      );
    }
    if (textos.length) ponerVoz(textos.join(' '));
    // Solo cambia la narración con un suceso o un turno nuevos.
  }, [estado.sucesos.at(-1)?.id, turno?.id]);

  // Un solo aviso a los 3 segundos; el segundero no se anuncia.
  const quedan = turno?.jugadorId === yo ? segundos(turno.limite - mesa.tiempo()) : null;
  const apurado = quedan !== null && quedan <= 3;
  useEffect(() => {
    if (apurado) ponerVoz('Quedan 3 segundos.');
  }, [apurado]);

  return { ultimo, error, voz, ponerError };
}
