// Única función que lee lo privado para enviarlo. Campo por campo: el estado nunca se copia con `...`.
import type { DatosDeSala, Destino } from '../../../sala/nucleo/juego';
import { competidorDe, type EstadoTrivia, type Partida, type Viva } from '../motor';
import type { Mia, PartidaPublica, PreguntaPublica, Solucion, VistaTrivia } from './mensajes';

export function vistaPara(e: EstadoTrivia, sala: DatosDeSala, para: Destino): VistaTrivia {
  const { partida: p } = e;
  const { vivas, respuestas } = e.privado;
  const deTodos = p?.materia ? vivas[p.materia] : undefined;
  const cerrada = p?.fase === 'resultado';
  return {
    ...sala,
    opciones: e.opciones,
    jugadores: e.jugadores,
    partida: p && publica(p),
    competidores: p?.competidores ?? [],
    pregunta: deTodos ? sinRespuesta(deTodos) : null,
    respondieron: e.jugadores.reduce((bits, j, i) => (j.id in respuestas ? bits | (1 << i) : bits), 0),
    solucion: cerrada && deTodos ? respuesta(deTodos) : null,
    notas: cerrada ? notasDe(p) : null,
    mia: p && para !== null ? suya(e, p, para, cerrada) : null,
    sucesos: e.sucesos,
  };
}

const sinRespuesta = ({ texto, opciones }: Viva): PreguntaPublica => ({ texto, opciones });
const respuesta = ({ correcta, dato }: Viva): Solucion => ({ correcta, dato });

const publica = (p: Partida): PartidaPublica => ({
  id: p.id,
  fase: p.fase,
  ronda: p.ronda,
  hasta: p.hasta,
  turno: p.turno,
  casilla: p.casilla,
  materia: p.materia,
  va: p.va,
  desempate: p.desempate,
  ganadores: p.ganadores,
});

/** Lo que contestó quien tenía otra pregunta no dice nada sin ella. */
const notasDe = (p: Partida) =>
  Object.fromEntries(
    Object.entries(p.notas ?? {}).map(([id, { opcion, acerto }]) => [id, { opcion: p.va[id]?.materia === p.materia ? opcion : null, acerto }]),
  );

function suya(e: EstadoTrivia, p: Partida, para: string, cerrada: boolean): Mia | null {
  const k = competidorDe(p.competidores, para);
  if (!k) return null;
  const { vivas, respuestas, quitadas, elegidos } = e.privado;
  const va = p.va[k.id];
  const propia = va && va.materia !== p.materia ? vivas[va.materia] : undefined;
  return {
    elegido: elegidos[k.id] ?? null,
    pregunta: propia ? sinRespuesta(propia) : null,
    votos: Object.fromEntries(Object.entries(respuestas).filter(([id]) => k.miembros.includes(id))),
    quitadas: quitadas[k.id] ?? [],
    solucion: cerrada && propia ? respuesta(propia) : null,
  };
}
