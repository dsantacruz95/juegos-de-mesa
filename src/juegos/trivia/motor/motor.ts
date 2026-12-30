// Reglas puras de Trivia. Sin red, React ni DOM: el reloj, el azar y el banco llegan de fuera.
import { MATERIAS, type Materia } from '../preguntas/tipos';
import { competidorDe, conectadosDe, faltanDe, idDeEquipo, puntaje, respondenDe, respuestaDe } from './competidores';
import {
  ELEGIR_MS,
  GIRAR_MS,
  GIRO_MS,
  GRACIA_MS,
  HUECO_MS,
  MAX_DESEMPATES,
  MAX_FOCOS,
  MAX_JUGADORES,
  MAX_SUCESOS,
  METAS,
  MIN_EQUIPOS,
  MIN_JUGADORES,
  MUCHOS,
  OPCIONES,
  RESULTADO_MS,
  RULETA,
  SEGUIDAS,
  SEGUIDAS_CON_MUCHOS,
  SEGUNDOS,
  TOPE_MS,
} from './constantes';
import { alAzar, mezclada, sortear } from './sorteo';
import type {
  Accion,
  Competidor,
  ContextoTrivia,
  DatosSuceso,
  EstadoTrivia,
  Fase,
  Jugador,
  MotivoLocal,
  MotivoNegado,
  Opciones,
  Partida,
  Por,
  Resultado,
} from './tipos';

type Negado = MotivoNegado | MotivoLocal | null;
/** La acción repite algo ya hecho: no sube la versión, así no se guarda ni se envía nada. */
const IGUAL = 'igual';

export const DE_SIEMPRE: Opciones = { equipos: 0, meta: METAS[0], segundos: SEGUNDOS[0] };

export function crearEstado(opciones: Opciones = DE_SIEMPRE): EstadoTrivia {
  return {
    jugadores: [],
    opciones,
    partida: null,
    sucesos: [],
    version: 0,
    privado: {
      vivas: {},
      respuestas: {},
      quitadas: {},
      elegidos: {},
      usadas: {},
      tope: 0,
      pausa: null,
      siguienteId: 1,
      revisado: null,
    },
  };
}

export function aplicar(estado: EstadoTrivia, accion: Accion, contexto: ContextoTrivia): Resultado {
  const nuevo = avanzar(estado, contexto);
  const e = structuredClone(nuevo);
  const negado = ejecutar(e, accion, contexto);
  // Con `nuevo`, aunque se niegue: sin su `revisado`, el siguiente hueco contaría dos veces y correría los límites.
  if (negado === IGUAL) return { estado: nuevo, negado: null };
  if (negado) return { estado: nuevo, negado };
  e.version++;
  return { estado: e, negado: null };
}

/**
 * Aplica lo que venció. Los límites se corren si el juego está detenido o si el anfitrión estuvo
 * suspendido. Debe llamarse al menos cada `HUECO_MS`.
 */
export function avanzar(estado: EstadoTrivia, contexto: ContextoTrivia): EstadoTrivia {
  const { ahora, sinRed } = contexto;
  const { revisado } = estado.privado;
  const hueco = revisado === null ? 0 : ahora - revisado;
  const alDia = { ...estado, privado: { ...estado.privado, revisado: ahora } };
  if (!enJuego(alDia)) return alDia;
  const corre = hueco > (sinRed ? 0 : HUECO_MS);
  if (!corre && (sinRed || !vencida(alDia.partida!, ahora))) return alDia;

  const e = structuredClone(alDia);
  const p = e.partida!;
  if (corre) {
    if (p.hasta !== null) p.hasta += hueco;
    e.privado.tope += hueco;
    if (e.privado.pausa) e.privado.pausa.desde += hueco;
  }
  if (!sinRed && vencida(p, ahora)) vencer(e, p, contexto);
  e.version++;
  return e;
}

const vencida = (p: Partida, ahora: number) => p.hasta !== null && ahora >= p.hasta + (p.fase === 'pregunta' ? GRACIA_MS : 0);

const enJuego = (e: EstadoTrivia, id?: number): Partida | null =>
  e.partida && e.partida.fase !== 'finPartida' && (id === undefined || e.partida.id === id) ? e.partida : null;

// --- Acciones ---

function ejecutar(e: EstadoTrivia, accion: Accion, c: ContextoTrivia): Negado | typeof IGUAL {
  switch (accion.tipo) {
    case 'unir':
      if (e.jugadores.length >= MAX_JUGADORES) return 'sala_llena';
      if (e.jugadores.some((j) => j.id === accion.jugadorId)) return 'no_existe';
      e.jugadores.push({ id: accion.jugadorId, apodo: accion.apodo, conectado: true, equipo: null });
      repartirEquipos(e);
      sumar(e, accion.jugadorId);
      ponerAlDia(e, c);
      return null;
    case 'conexion': {
      const jugador = e.jugadores.find((j) => j.id === accion.jugadorId);
      if (!jugador) return 'no_existe';
      jugador.conectado = accion.conectado;
      if (accion.conectado) sumar(e, jugador.id);
      ponerAlDia(e, c);
      return null;
    }
    case 'salir': {
      const jugador = e.jugadores.find((j) => j.id === accion.jugadorId);
      if (!jugador) return 'no_existe';
      // En plena partida conserva lo suyo por si vuelve.
      if (!enJuego(e)) return retirar(e, jugador, c);
      jugador.conectado = false;
      ponerAlDia(e, c);
      return null;
    }
    case 'expulsar': {
      const jugador = e.jugadores.find((j) => j.id === accion.jugadorId);
      return jugador ? retirar(e, jugador, c) : 'no_existe';
    }
    case 'iniciar':
      return iniciar(e, c);
    case 'girar':
      return girar(e, accion.jugadorId, accion.ronda, c);
    case 'elegir':
      return elegir(e, accion.jugadorId, accion.partida, accion.materia, c);
    case 'responder':
      return responder(e, accion.jugadorId, accion.ronda, accion.opcion, c);
    case 'quitar':
      return quitar(e, accion.jugadorId, accion.ronda, c);
    case 'equipo':
      return cambiarDeEquipo(e, accion.jugadorId, accion.equipo);
    case 'configurar':
      if (enJuego(e)) return 'en_curso';
      e.opciones = accion.opciones;
      repartirEquipos(e);
      return null;
    case 'mezclar':
      if (enJuego(e)) return 'en_curso';
      mezclada(e.jugadores, c.azar).forEach((j, i) => (j.equipo = e.opciones.equipos ? i % e.opciones.equipos : null));
      return null;
    case 'terminar': {
      const p = enJuego(e, accion.partida);
      if (!p) return 'a_destiempo';
      terminar(e, p, primeros(p.competidores));
      return null;
    }
  }
}

function iniciar(e: EstadoTrivia, c: ContextoTrivia): Negado {
  if (enJuego(e)) return 'en_curso';
  const presentes = e.jugadores.filter((j) => j.conectado);
  if (presentes.length < MIN_JUGADORES) return 'faltan_jugadores';
  const { equipos } = e.opciones;
  if (equipos && new Set(presentes.map((j) => j.equipo)).size < MIN_EQUIPOS) return 'faltan_equipos';
  e.partida = {
    id: e.privado.siguienteId++,
    fase: 'gira',
    ronda: 0,
    hasta: null,
    turno: { de: '', seguidas: 1 },
    casilla: null,
    materia: null,
    va: {},
    desempate: null,
    competidores: [],
    notas: null,
    ganadores: [],
  };
  const p = e.partida;
  for (const { id } of presentes) sumar(e, id);
  p.competidores = mezclada(p.competidores, c.azar);
  p.turno.de = p.competidores[0]!.id;
  Object.assign(e.privado, { elegidos: {}, tope: c.ahora + TOPE_MS, pausa: null });
  anotar(e, { tipo: 'empieza' });
  empezarRonda(e, p, c);
  return null;
}

/** Quien llega o vuelve con la partida en curso entra desde cero, o a su equipo. */
function sumar(e: EstadoTrivia, id: string): void {
  const p = enJuego(e);
  if (!p || competidorDe(p.competidores, id)) return;
  const { apodo, equipo } = e.jugadores.find((j) => j.id === id)!;
  const suyo = equipo === null ? undefined : p.competidores.find((k) => k.id === idDeEquipo(equipo));
  if (suyo) return void suyo.miembros.push(id);
  p.competidores.push({
    id: equipo === null ? id : idDeEquipo(equipo),
    nombre: equipo === null ? apodo : '',
    miembros: [id],
    capitan: id,
    focos: 0,
    personajes: [],
    comodin: true,
  });
}

// --- Rondas ---

function pasarA(p: Partida, fase: Fase, dura: number, ahora: number): void {
  p.fase = fase;
  p.hasta = ahora + dura;
}

function limpiarRonda(e: EstadoTrivia, p: Partida): void {
  p.ronda++;
  Object.assign(p, { casilla: null, materia: null, va: {}, notas: null });
  Object.assign(e.privado, { vivas: {}, respuestas: {}, quitadas: {} });
  for (const k of p.competidores) k.capitan = siguienteCapitan(k, e.jugadores);
}

/** Le toca al siguiente conectado de su equipo. */
function siguienteCapitan(k: Competidor, jugadores: readonly Jugador[]): string {
  const presentes = conectadosDe(k, jugadores);
  const desde = k.miembros.indexOf(k.capitan) + 1;
  const orden = [...k.miembros.slice(desde), ...k.miembros.slice(0, desde)];
  // Sin nadie conectado queda uno de los suyos, nunca alguien a quien sacaron.
  return orden.find((id) => presentes.includes(id)) ?? orden.at(-1)!;
}

function empezarRonda(e: EstadoTrivia, p: Partida, c: ContextoTrivia): void {
  limpiarRonda(e, p);
  const quien = p.competidores.find((k) => k.id === p.turno.de)!;
  if (quien.focos < MAX_FOCOS) return pasarA(p, 'gira', GIRAR_MS, c.ahora);
  const elegido = e.privado.elegidos[quien.id];
  if (elegido) preguntar(e, p, elegido, 'personaje', c);
  else irAElegir(e, p, quien, 'personaje', c);
}

/** Con uno solo por ganar no hay nada que elegir. */
function irAElegir(e: EstadoTrivia, p: Partida, quien: Competidor, por: Por, c: ContextoTrivia): void {
  const faltan = faltanDe(quien);
  if (faltan.length === 1) preguntar(e, p, faltan[0]!, por, c);
  else pasarA(p, 'elige', ELEGIR_MS, c.ahora);
}

/** Entre quienes empataron no hay ruleta de nadie: gira sola, y nunca cae en Viti. */
function empezarDesempate(e: EstadoTrivia, p: Partida, entre: string[], van: number, c: ContextoTrivia): void {
  if (!p.desempate) anotar(e, { tipo: 'desempate' });
  p.desempate = { entre, van };
  limpiarRonda(e, p);
  p.casilla = RULETA.indexOf(alAzar(MATERIAS, c.azar));
  pasarA(p, 'girando', GIRO_MS, c.ahora);
}

function vencer(e: EstadoTrivia, p: Partida, c: ContextoTrivia): void {
  switch (p.fase) {
    case 'gira':
      return soltarRuleta(p, c);
    case 'girando':
      return parar(e, p, c);
    case 'elige':
      return preguntar(e, p, alAzar(faltanDe(p.competidores.find((k) => k.id === p.turno.de)!), c.azar), porAlElegir(p), c);
    case 'pregunta':
      return calificar(e, p, c);
    case 'resultado':
      return seguir(e, p, c);
  }
}

const porAlElegir = (p: Partida): Por => (p.casilla === null ? 'personaje' : 'viti');

function soltarRuleta(p: Partida, c: ContextoTrivia): void {
  p.casilla = Math.floor(c.azar() * RULETA.length);
  pasarA(p, 'girando', GIRO_MS, c.ahora);
}

function parar(e: EstadoTrivia, p: Partida, c: ContextoTrivia): void {
  const casilla = RULETA[p.casilla!]!;
  if (casilla === 'viti') irAElegir(e, p, p.competidores.find((k) => k.id === p.turno.de)!, 'viti', c);
  else preguntar(e, p, casilla, 'doble', c);
}

/** `por` es de quien tiene la ruleta. Los demás van por un foco o, con los tres prendidos, por su personaje. */
function preguntar(e: EstadoTrivia, p: Partida, materia: Materia, por: Por, c: ContextoTrivia): void {
  const { elegidos, usadas, vivas } = e.privado;
  p.materia = materia;
  for (const k of p.competidores) {
    if (p.desempate) {
      if (p.desempate.entre.includes(k.id)) p.va[k.id] = { materia, por: 'foco' };
    } else if (k.id === p.turno.de) p.va[k.id] = { materia, por };
    else if (k.focos === MAX_FOCOS) p.va[k.id] = { materia: elegidos[k.id] ?? alAzar(faltanDe(k), c.azar), por: 'personaje' };
    else p.va[k.id] = { materia, por: 'foco' };
  }
  for (const m of new Set(Object.values(p.va).map((va) => va.materia))) {
    const sorteada = sortear(c.banco, m, usadas[m] ?? [], c.azar);
    vivas[m] = sorteada.viva;
    usadas[m] = sorteada.usadas;
  }
  e.privado.elegidos = {};
  pasarA(p, 'pregunta', e.opciones.segundos * 1_000, c.ahora);
  cerrarSiTodos(e, p, c);
}

function cerrarSiTodos(e: EstadoTrivia, p: Partida, c: ContextoTrivia): void {
  if (respondenDe(p, e.jugadores).every((id) => id in e.privado.respuestas)) calificar(e, p, c);
}

function calificar(e: EstadoTrivia, p: Partida, c: ContextoTrivia): void {
  const { vivas, respuestas } = e.privado;
  p.notas = {};
  for (const k of p.competidores) {
    const va = p.va[k.id];
    if (!va) continue;
    const opcion = respuestaDe(k, respuestas);
    const acerto = opcion === vivas[va.materia]!.correcta;
    p.notas[k.id] = { opcion, acerto };
    if (p.desempate) continue;
    if (va.por === 'foco' || va.por === 'doble') {
      if (acerto) k.focos = Math.min(MAX_FOCOS, k.focos + (va.por === 'doble' ? 2 : 1));
      continue;
    }
    if (acerto) {
      k.personajes.push(va.materia);
      anotar(e, { tipo: 'personaje', de: k.id, materia: va.materia });
    }
    if (va.por === 'personaje') k.focos = acerto ? 0 : MAX_FOCOS - 1;
  }
  pasarA(p, 'resultado', RESULTADO_MS, c.ahora);
}

function seguir(e: EstadoTrivia, p: Partida, c: ContextoTrivia): void {
  const acerto = (id: string) => !!p.notas?.[id]?.acerto;
  if (p.desempate) {
    const { entre, van } = p.desempate;
    const bien = entre.filter(acerto);
    const quedan = bien.length ? bien : entre;
    // Si siguen iguales, ganan juntos.
    if (quedan.length < 2 || van >= MAX_DESEMPATES) terminar(e, p, quedan);
    else empezarDesempate(e, p, quedan, van + 1, c);
    return;
  }
  const completos = p.competidores.filter((k) => k.personajes.length >= e.opciones.meta).map((k) => k.id);
  const ganan = completos.length ? completos : c.ahora >= e.privado.tope ? primeros(p.competidores) : [];
  if (ganan.length === 1) return terminar(e, p, ganan);
  if (ganan.length > 1) return empezarDesempate(e, p, ganan, 1, c);

  const { de, seguidas } = p.turno;
  const activos = p.competidores.filter((k) => conectadosDe(k, e.jugadores).length);
  const tope = activos.length > MUCHOS ? SEGUIDAS_CON_MUCHOS : SEGUIDAS;
  // Con 0 la recibió de alguien a quien sacaron: todavía no la usa.
  const repite = activos.some((k) => k.id === de) && (seguidas === 0 || (acerto(de) && seguidas < tope));
  p.turno = repite ? { de, seguidas: seguidas + 1 } : { de: siguienteDe(p, de, activos), seguidas: 1 };
  empezarRonda(e, p, c);
}

/** El que sigue en la ronda entre los que están; si no hay otro, el mismo. */
function siguienteDe(p: Partida, id: string, activos: readonly Competidor[]): string {
  const lugar = p.competidores.findIndex((k) => k.id === id) + 1;
  const orden = [...p.competidores.slice(lugar), ...p.competidores.slice(0, lugar)];
  return (orden.find((k) => activos.includes(k)) ?? orden[0]!).id;
}

/** Quienes van primero; nadie si nadie tiene nada. */
function primeros(competidores: readonly Competidor[]): string[] {
  const mas = Math.max(0, ...competidores.map(puntaje));
  return mas ? competidores.filter((k) => puntaje(k) === mas).map((k) => k.id) : [];
}

function terminar(e: EstadoTrivia, p: Partida, ganadores: string[]): void {
  Object.assign(p, { fase: 'finPartida', hasta: null, casilla: null, materia: null, va: {}, notas: null, desempate: null, ganadores });
  Object.assign(e.privado, { vivas: {}, respuestas: {}, quitadas: {}, elegidos: {}, pausa: null });
  anotar(e, { tipo: 'fin' });
}

// --- Lo que juega cada quien ---

function girar(e: EstadoTrivia, id: string, ronda: number, c: ContextoTrivia): Negado {
  const p = enJuego(e);
  if (p?.fase !== 'gira' || p.ronda !== ronda) return 'a_destiempo';
  if (e.privado.pausa) return 'en_pausa';
  const quien = p.competidores.find((k) => k.id === p.turno.de)!;
  if (quien.capitan !== id) return 'no_te_toca';
  soltarRuleta(p, c);
  return null;
}

/** Quien junta tres focos puede elegir desde que ve el resultado; si no lo hace a tiempo, le toca uno al azar. */
function elegir(e: EstadoTrivia, id: string, partida: number, materia: Materia, c: ContextoTrivia): Negado | typeof IGUAL {
  const p = enJuego(e, partida);
  if (!p || p.fase === 'pregunta' || p.desempate) return 'a_destiempo';
  if (e.privado.pausa) return 'en_pausa';
  const k = competidorDe(p.competidores, id);
  if (!k) return 'no_juegas';
  if (k.capitan !== id) return 'no_te_toca';
  if (k.personajes.includes(materia)) return 'a_destiempo';
  if (p.fase === 'elige' && p.turno.de === k.id) {
    preguntar(e, p, materia, porAlElegir(p), c);
    return null;
  }
  if (k.focos < MAX_FOCOS) return 'a_destiempo';
  if (e.privado.elegidos[k.id] === materia) return IGUAL;
  e.privado.elegidos[k.id] = materia;
  return null;
}

function responder(e: EstadoTrivia, id: string, ronda: number, opcion: number, c: ContextoTrivia): Negado | typeof IGUAL {
  const p = enJuego(e);
  if (p?.fase !== 'pregunta' || p.ronda !== ronda) return 'a_destiempo';
  if (e.privado.pausa) return 'en_pausa';
  const k = competidorDe(p.competidores, id);
  if (!k || !(k.id in p.va)) return 'no_juegas';
  const { respuestas, quitadas } = e.privado;
  if (opcion >= OPCIONES || quitadas[k.id]?.includes(opcion)) return 'a_destiempo';
  if (respuestas[id] === opcion) return IGUAL;
  // Solo en equipo se cambia de idea: el voto es para ponerse de acuerdo.
  if (id in respuestas && !e.opciones.equipos) return IGUAL;
  delete respuestas[id];
  respuestas[id] = opcion;
  cerrarSiTodos(e, p, c);
  return null;
}

function quitar(e: EstadoTrivia, id: string, ronda: number, { azar }: ContextoTrivia): Negado {
  const p = enJuego(e);
  if (p?.fase !== 'pregunta' || p.ronda !== ronda) return 'a_destiempo';
  if (e.privado.pausa) return 'en_pausa';
  const k = competidorDe(p.competidores, id);
  const va = k && p.va[k.id];
  if (!va) return 'no_juegas';
  if (!k.comodin) return 'sin_comodin';
  const { respuestas, quitadas, vivas } = e.privado;
  if (!e.opciones.equipos && id in respuestas) return 'a_destiempo';
  const malas = Array.from({ length: OPCIONES }, (_, i) => i).filter((i) => i !== vivas[va.materia]!.correcta);
  const fuera = mezclada(malas, azar).slice(0, 2).sort();
  k.comodin = false;
  quitadas[k.id] = fuera;
  // Los votos por una borrada se pierden: cada quien vuelve a votar.
  for (const miembro of k.miembros) if (fuera.includes(respuestas[miembro]!)) delete respuestas[miembro];
  return null;
}

// --- Equipos ---

/** Quien no tiene equipo, o el suyo ya no existe, va al que menos gente tenga. */
function repartirEquipos(e: EstadoTrivia): void {
  const { equipos } = e.opciones;
  for (const j of e.jugadores) if (!equipos || (j.equipo ?? equipos) >= equipos) j.equipo = null;
  if (!equipos) return;
  for (const j of e.jugadores) {
    if (j.equipo !== null) continue;
    const cuantos = Array.from({ length: equipos }, (_, i) => e.jugadores.filter((otro) => otro.equipo === i).length);
    j.equipo = cuantos.indexOf(Math.min(...cuantos));
  }
}

function cambiarDeEquipo(e: EstadoTrivia, id: string, equipo: number): Negado | typeof IGUAL {
  if (enJuego(e)) return 'en_curso';
  const jugador = e.jugadores.find((j) => j.id === id);
  if (!jugador || equipo >= e.opciones.equipos) return 'a_destiempo';
  if (jugador.equipo === equipo) return IGUAL;
  jugador.equipo = equipo;
  return null;
}

// --- Quién está ---

function retirar(e: EstadoTrivia, jugador: Jugador, c: ContextoTrivia): Negado {
  e.jugadores = e.jugadores.filter((j) => j !== jugador);
  const p = enJuego(e);
  if (!p) return null;
  anotar(e, { tipo: 'salio', apodo: jugador.apodo });
  delete e.privado.respuestas[jugador.id];
  const k = competidorDe(p.competidores, jugador.id);
  if (!k) return null;
  k.miembros = k.miembros.filter((id) => id !== jugador.id);
  if (!k.miembros.length && !quitarCompetidor(e, p, k, c)) return null;
  ponerAlDia(e, c);
  return null;
}

/** False si ya no queda nadie y la partida se acabó. */
function quitarCompetidor(e: EstadoTrivia, p: Partida, k: Competidor, c: ContextoTrivia): boolean {
  if (p.competidores.length === 1) {
    e.partida = null;
    return false;
  }
  const tenia = p.turno.de === k.id;
  const activos = p.competidores.filter((otro) => otro !== k && conectadosDe(otro, e.jugadores).length);
  const sigue = tenia ? siguienteDe(p, k.id, activos.length ? activos : p.competidores.filter((otro) => otro !== k)) : p.turno.de;
  p.competidores = p.competidores.filter((otro) => otro !== k);
  for (const mapa of [p.va, p.notas ?? {}, e.privado.elegidos, e.privado.quitadas]) delete mapa[k.id];
  if (p.desempate) {
    p.desempate.entre = p.desempate.entre.filter((id) => id !== k.id);
    // Se fue el rival: gana quien queda.
    if (p.desempate.entre.length < 2) {
      terminar(e, p, p.desempate.entre);
      return true;
    }
  }
  if (!tenia) return true;
  const enPregunta = p.fase === 'pregunta' || p.fase === 'resultado';
  p.turno = { de: sigue, seguidas: enPregunta ? 0 : 1 };
  if (!enPregunta && !p.desempate) empezarRonda(e, p, c);
  return true;
}

/** Tras entrar o irse alguien: el relevo del capitán, la espera si no hay rival y el cierre si ya respondieron todos. */
function ponerAlDia(e: EstadoTrivia, c: ContextoTrivia): void {
  const p = enJuego(e);
  if (!p) return;
  for (const k of p.competidores) {
    if (!conectadosDe(k, e.jugadores).includes(k.capitan)) k.capitan = siguienteCapitan(k, e.jugadores);
  }
  const activos = p.competidores.filter((k) => conectadosDe(k, e.jugadores).length).length;
  const { pausa } = e.privado;
  if (activos < 2) {
    if (p.hasta !== null) {
      e.privado.pausa = { desde: pausa?.desde ?? c.ahora, resta: Math.max(0, p.hasta - c.ahora) };
      p.hasta = null;
    }
    return;
  }
  if (pausa) {
    p.hasta = c.ahora + pausa.resta;
    e.privado.tope += c.ahora - pausa.desde;
    e.privado.pausa = null;
  }
  if (p.fase === 'pregunta') cerrarSiTodos(e, p, c);
}

function anotar(e: EstadoTrivia, suceso: DatosSuceso): void {
  e.sucesos = [...e.sucesos, { ...suceso, id: e.privado.siguienteId++ }].slice(-MAX_SUCESOS);
}
