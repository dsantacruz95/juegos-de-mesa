// Lo que oye el lector de pantalla y el aviso de un rechazo. Vive en la raíz de la sala.
import { useEffect, useRef, useState } from 'react';
import type { MotivoLocal, MotivoNegado } from '../motor';
import type { MesaOcho } from './mesa';
import { apodoDe, narrar } from './textos';

const AVISO_MS = 4_000;

export const NEGADOS: Record<MotivoNegado | MotivoLocal, string> = {
  no_es_tu_turno: 'Ya no es tu turno.',
  no_tienes_esa_carta: 'Esa carta ya no está en tu mano.',
  jugada_invalida: 'Esa jugada ya no se puede hacer.',
  espera: 'Tu última carta espera: aún te pueden pillar.',
  tarde: 'Llegaste tarde.',
  sala_llena: 'La sala está llena.',
  faltan_jugadores: 'Faltan jugadores.',
  en_curso: 'La partida ya empezó.',
  no_existe: 'Esa persona ya no está.',
  sin_senal: 'Sin conexión: espera un momento.',
};

export function useNarracion(mesa: MesaOcho) {
  const { estado, yo } = mesa;
  const turno = estado.partida?.turno;
  const [error, ponerError] = useState('');
  const [voz, ponerVoz] = useState('');
  /** El grito y «¡Pillado!» interrumpen: se juega contra el reloj. */
  const [urgente, ponerUrgente] = useState({ id: 0, texto: '' });
  const reciente = estado.sucesos.at(-1)?.id ?? 0;
  // Al entrar o reconectar no se repite lo que ya pasó.
  const visto = useRef(reciente);
  const turnoDe = useRef(turno?.jugadorId);

  useEffect(() => mesa.alNegado((motivo) => ponerError(NEGADOS[motivo])), [mesa.alNegado]);

  useEffect(() => {
    if (!error) return;
    const id = setTimeout(() => ponerError(''), AVISO_MS);
    return () => clearTimeout(id);
  }, [error]);

  useEffect(() => {
    const textos: string[] = [];
    const gritos: string[] = [];
    for (const s of estado.sucesos.filter((x) => x.id > visto.current)) {
      if (s.tipo === 'grito') gritos.push(`${s.jugadorId === yo ? 'Gritaste' : `${apodoDe(estado, s.jugadorId)} grita`} ¡Última!`);
      else if (s.tipo === 'pillado') gritos.push(narrar(s, estado, yo));
      else textos.push(narrar(s, estado, yo));
      // Lo mismo haya gritado o no.
      if (s.tipo === 'juega' && s.quedan === 1 && s.jugadorId !== yo) textos.push(`${apodoDe(estado, s.jugadorId)} tiene una carta`);
    }
    visto.current = reciente;
    if (turno && turno.jugadorId !== turnoDe.current) textos.push(turno.jugadorId === yo ? 'Es tu turno' : `Turno de ${apodoDe(estado, turno.jugadorId)}`);
    turnoDe.current = turno?.jugadorId;
    const dicho = textos.filter(Boolean);
    if (dicho.length) ponerVoz(`${dicho.join('. ')}.`);
    if (gritos.length) ponerUrgente({ id: reciente, texto: gritos.join('. ') });
    // Solo cambia la narración con un suceso o un turno nuevos.
  }, [reciente, turno?.id]);

  return { error, voz, urgente };
}
