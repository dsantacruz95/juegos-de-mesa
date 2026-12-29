// Reglas puras de Ocho locos. Sin red, React ni DOM: el reloj y el azar llegan de fuera.
import type { Contexto } from '../../../sala/nucleo/juego';
import { asientosDe, companeroDe, parejasDe, siguiente } from './asientos';
import { cartaDe, castigoDe, colorDe, destapar, esLoca, TOTAL_CARTAS, type CartaId, type Color, type Oculta } from './cartas';
import {
  CARTAS_AL_REPARTIR,
  GRACIA_MS,
  HUECO_MS,
  JUGADORES_EN_PAREJAS,
  MARGEN_MS,
  MAX_CASTIGO,
  MAX_JUGADORES,
  MAX_SUCESOS,
  MIN_JUGADORES,
  MIN_PILLADO_MS,
  ROBA_POR_ACUSAR_MAL,
  ROBA_POR_OLVIDO,
} from './constantes';
import { jugables, sirve, type Mesa } from './jugables';
import {
  OPCIONES_POR_DEFECTO,
  type Accion,
  type DatosSuceso,
  type EstadoOcho,
  type MotivoLocal,
  type MotivoNegado,
  type Opciones,
  type Partida,
  type Resultado,
} from './tipos';

type Robo = Extract<DatosSuceso, { tipo: 'roba' }>['porque'];

export function crearEstado(opciones: Opciones = OPCIONES_POR_DEFECTO): EstadoOcho {
  return {
    jugadores: [],
    opciones,
    partida: null,
    marcador: {},
    sucesos: [],
    version: 0,
    privado: { manos: {}, mazo: [], descarte: [], robada: null, gritaron: [], sinRobar: 0, siguienteId: 1, revisado: null },
  };
}

export function aplicar(estado: EstadoOcho, accion: Accion, contexto: Contexto): Resultado {
  const nuevo = avanzar(estado, contexto);
  const e = structuredClone(nuevo);
  const negado = ejecutar(e, accion, contexto);
  if (negado) return { estado: nuevo.version === estado.version ? estado : nuevo, negado };
  e.version++;
  return { estado: e, negado: null };
}

/** Aplica lo vencido hasta `ahora`. Debe llamarse al menos cada `HUECO_MS`. */
export function avanzar(estado: EstadoOcho, { ahora, azar, sinRed }: Contexto): EstadoOcho {
  const { revisado } = estado.privado;
  const hueco = revisado === null ? 0 : ahora - revisado;
  const p = estado.partida;
  const conReloj = !!p && (p.turno?.limite != null || p.ventanas.length > 0);
  const quieto = () => ({ ...estado, privado: { ...estado.privado, revisado: ahora } });
  if (sinRed) {
    // Detenido: los plazos se corren por todo el hueco y nada vence.
    if (!conReloj || hueco === 0) return quieto();
    const e = structuredClone(estado);
    e.privado.revisado = ahora;
    correr(e.partida!, hueco);
    return e;
  }
  const dormido = hueco > HUECO_MS && conReloj;
  // Sin nada que mover no hace falta copiar el estado: nadie lo modifica en sitio.
  if (!dormido && !(p && (vencioTurno(p, ahora) || p.ventanas.some((w) => vencida(w, ahora))))) return quieto();
  const e = structuredClone(estado);
  e.privado.revisado = ahora;
  const q = e.partida!;
  if (dormido) correr(q, hueco);
  const antes = q.ventanas.length;
  cerrarVentanas(e, (w) => vencida(w, ahora));
  const agotado = vencioTurno(q, ahora);
  if (agotado) agotarTiempo(e, { ahora, azar });
  if (dormido || agotado || q.ventanas.length !== antes) e.version++;
  return e;
}

const vencioTurno = (p: Partida, ahora: number) => p.turno?.limite != null && ahora >= p.turno.limite + GRACIA_MS;
const vencida = (w: Partida['ventanas'][number], ahora: number) => w.volvio && ahora >= w.minimo;

function correr(p: Partida, hueco: number): void {
  if (p.turno?.limite != null) p.turno.limite += hueco;
  for (const ventana of p.ventanas) ventana.minimo += hueco;
}

// --- Acciones ---

function ejecutar(e: EstadoOcho, accion: Accion, contexto: Contexto): Resultado['negado'] {
  switch (accion.tipo) {
    case 'unir':
      if (e.jugadores.length >= MAX_JUGADORES) return 'sala_llena';
      if (buscar(e, accion.jugadorId)) return 'no_existe';
      // Con la partida empezada queda sin puesto, a la espera de la siguiente.
      e.jugadores.push({ id: accion.jugadorId, apodo: accion.apodo, conectado: true });
      return null;
    case 'conexion': {
      const jugador = buscar(e, accion.jugadorId);
      if (!jugador) return 'no_existe';
      jugador.conectado = accion.conectado;
      return null;
    }
    case 'salir':
    case 'expulsar':
      return retirar(e, accion.jugadorId, contexto);
    case 'iniciar':
      return iniciar(e, contexto);
    case 'mezclar':
      return mezclar(e, contexto);
    case 'jugar':
      return jugar(e, accion.jugadorId, accion.turnoId, accion.carta, accion.color, accion.ultima, contexto);
    case 'robar':
      return robar(e, accion.jugadorId, accion.turnoId, contexto);
    case 'pasar':
      return pasar(e, accion.jugadorId, accion.turnoId, contexto);
    case 'gritar':
      return gritar(e, accion.jugadorId, accion.ventanaId);
    case 'acusar':
      return acusar(e, accion.jugadorId, accion.ventanaId, contexto);
  }
}

function iniciar(e: EstadoOcho, { ahora, azar }: Contexto): MotivoLocal | null {
  if (e.partida?.fase === 'turno') return 'en_curso';
  const ids = e.jugadores.filter((j) => j.conectado).map((j) => j.id);
  const { parejas } = e.opciones;
  if (parejas ? !JUGADORES_EN_PAREJAS.includes(ids.length) : ids.length < MIN_JUGADORES) return 'faltan_jugadores';

  const mazo = barajar(
    Array.from({ length: TOTAL_CARTAS }, (_, i) => i as Oculta),
    azar,
  );
  const manos = Object.fromEntries(ids.map((id) => [id, mazo.splice(-CARTAS_AL_REPARTIR)]));
  // Abre un número: sacar uno al azar de entre ellos equivale a voltear y volver a barajar hasta que salga.
  const numeros = mazo.filter((c) => cartaDe(c).tipo === 'numero');
  const primera = numeros[Math.floor(azar() * numeros.length)]!;
  mazo.splice(mazo.indexOf(primera), 1);

  const puestos = asientosDe(ids, parejas);
  Object.assign(e.privado, { manos, mazo, descarte: [destapar(primera)], robada: null, gritaron: [], sinRobar: 0 });
  e.partida = {
    fase: 'turno',
    puestos,
    turno: null,
    sentido: 1,
    color: colorDe(destapar(primera))!,
    castigo: 0,
    ventanas: [],
    ganadores: [],
  };
  const primero = puestos[Math.floor(azar() * puestos.length)]!;
  anotar(e, { tipo: 'empieza', jugadorId: primero });
  nuevoTurno(e, primero, ahora, MARGEN_MS.reparto);
  return null;
}

/** Solo en la espera: cambia el orden, del que salen las parejas. */
function mezclar(e: EstadoOcho, { azar }: Contexto): MotivoNegado | MotivoLocal | null {
  if (e.partida?.fase === 'turno') return 'en_curso';
  if (!e.opciones.parejas) return 'jugada_invalida';
  // Como en el reparto y en la pantalla, las parejas salen de los conectados.
  const conectados = () => e.jugadores.filter((j) => j.conectado);
  const clave = () => JSON.stringify(parejasDe(conectados().map((j) => j.id)).map((par) => par.sort()).sort());
  const antes = clave();
  barajar(e.jugadores, azar);
  // Que se note: si salieron las mismas parejas, se cruzan dos.
  const [, b, c] = conectados();
  if (c && clave() === antes) {
    const i = e.jugadores.indexOf(b!);
    const j = e.jugadores.indexOf(c);
    [e.jugadores[i], e.jugadores[j]] = [c, b!];
  }
  return null;
}

function jugar(
  e: EstadoOcho,
  jugadorId: string,
  turnoId: number,
  carta: CartaId,
  color: Color | undefined,
  ultima: boolean | undefined,
  { ahora, azar }: Contexto,
): MotivoNegado | null {
  const p = enTurno(e, jugadorId, turnoId);
  if (!p) return 'no_es_tu_turno';
  const mano = e.privado.manos[jugadorId]!;
  const indice = mano.findIndex((c) => (c as number) === carta);
  if (indice < 0) return 'no_tienes_esa_carta';
  const { robada } = e.privado;
  if (p.turno!.robo && (robada as number | null) !== carta) return 'jugada_invalida';
  if (!sirve(carta, mesaDe(e))) return 'jugada_invalida';
  // Con la última da igual no elegir color: ya no hay quien lo use.
  if (esLoca(carta) ? color === undefined && mano.length > 1 : color !== undefined) return 'jugada_invalida';
  if (mano.length === 1 && p.ventanas.some((w) => w.jugadorId === jugadorId)) return 'espera';

  mano.splice(indice, 1);
  e.privado.descarte.push(carta);
  e.privado.robada = null;
  e.privado.sinRobar = 0;
  const colorAntes = p.color;
  p.color = colorDe(carta) ?? color ?? p.color;
  const quedan = mano.length;
  const suma = quedan > 0 ? castigoDe(carta) : 0;
  if (suma && e.opciones.acumular) p.castigo = Math.min(MAX_CASTIGO, p.castigo + suma);
  anotar(e, {
    tipo: 'juega',
    jugadorId,
    carta,
    color: p.color,
    ...(suma && e.opciones.acumular && { castigo: p.castigo }),
    quedan,
  });
  if (quedan === 0) {
    const ganadores = e.opciones.parejas ? [jugadorId, companeroDe(p.puestos, jugadorId)] : [jugadorId];
    terminar(e, ganadores, 'sin_cartas');
    return null;
  }
  if (quedan === 1) {
    p.ventanas.push({ id: e.privado.siguienteId++, jugadorId, minimo: ahora + MIN_PILLADO_MS, volvio: false, acusaron: [] });
    // El número del grito se aparta siempre: si no, los siguientes delatarían a quien no gritó.
    const idGrito = e.privado.siguienteId++;
    if (ultima) {
      e.privado.gritaron.push(p.ventanas.at(-1)!.id);
      anotar(e, { tipo: 'grito', jugadorId }, idGrito);
    }
  }

  const { tipo } = cartaDe(carta);
  let margen: number = MARGEN_MS.jugada;
  if (tipo === 'salta' || tipo === 'vuelta' || p.color !== colorAntes) margen += MARGEN_MS.efecto;
  let pasos = 1;
  const victima = siguiente(p.puestos, jugadorId, p.sentido);
  if (tipo === 'vuelta' && p.puestos.length > 2) {
    p.sentido = p.sentido === 1 ? -1 : 1;
    anotar(e, { tipo: 'vuelta', sentido: p.sentido });
  } else if (tipo === 'salta' || tipo === 'vuelta') {
    anotar(e, { tipo: 'salta', jugadorId: victima });
    pasos = 2;
  } else if (suma && !e.opciones.acumular) {
    margen += margenDeRobo(darCartas(e, victima, suma, 'castigo', azar));
    pasos = 2;
  }
  nuevoTurno(e, siguiente(p.puestos, jugadorId, p.sentido, pasos), ahora, margen);
  return null;
}

function robar(e: EstadoOcho, jugadorId: string, turnoId: number, contexto: Contexto): MotivoNegado | null {
  const p = enTurno(e, jugadorId, turnoId);
  if (!p) return 'no_es_tu_turno';
  if (p.turno!.robo) return 'jugada_invalida';
  if (p.castigo > 0) {
    pagarCastigo(e, 'castigo', contexto);
    return null;
  }
  const { hastaQueSalga } = e.opciones;
  const mano = e.privado.manos[jugadorId]!;
  // Mientras su última carta espera no cuenta como jugable: puede robar.
  const espera = p.ventanas.some((w) => w.jugadorId === jugadorId);
  if (hastaQueSalga && !espera && jugables(mano.map(destapar), mesaDe(e), null).length) return 'jugada_invalida';

  const mesa = mesaDe(e);
  let cuantas = 0;
  let robada: Oculta | null = null;
  do {
    const carta = tomar(e, contexto.azar);
    if (carta === undefined) break;
    mano.push(carta);
    cuantas++;
    if (sirve(destapar(carta), mesa)) robada = carta;
  } while (hastaQueSalga && robada === null);
  alRobar(e, jugadorId, cuantas);
  anotar(e, { tipo: 'roba', jugadorId, cuantas, porque: 'turno' });
  if (robada !== null) {
    e.privado.robada = robada;
    p.turno!.robo = true;
    if (p.turno!.limite !== null) p.turno!.limite += margenDeRobo(cuantas);
    return null;
  }
  if (cuantas === 0 && sinNada(e)) return null;
  cerrarTurno(e, contexto.ahora, margenDeRobo(cuantas));
  return null;
}

function pasar(e: EstadoOcho, jugadorId: string, turnoId: number, { ahora }: Contexto): MotivoNegado | null {
  const p = enTurno(e, jugadorId, turnoId);
  if (!p) return 'no_es_tu_turno';
  if (!p.turno!.robo) return 'jugada_invalida';
  anotar(e, { tipo: 'pasa', jugadorId });
  cerrarTurno(e, ahora, 0);
  return null;
}

/** Tarde, con la carta ya jugada. Gana lo que llegue primero: esto o la acusación. */
function gritar(e: EstadoOcho, jugadorId: string, ventanaId: number): MotivoNegado | null {
  const ventana = e.partida?.ventanas.find((w) => w.id === ventanaId);
  if (!ventana || ventana.jugadorId !== jugadorId) return 'tarde';
  if (e.privado.gritaron.includes(ventanaId)) return null;
  e.privado.gritaron.push(ventanaId);
  anotar(e, { tipo: 'grito', jugadorId });
  return null;
}

function acusar(e: EstadoOcho, jugadorId: string, ventanaId: number, { azar }: Contexto): MotivoNegado | null {
  const p = e.partida;
  const ventana = p?.ventanas.find((w) => w.id === ventanaId);
  if (!p || !ventana) return 'tarde';
  const acusadoId = ventana.jugadorId;
  if (!p.puestos.includes(jugadorId) || jugadorId === acusadoId) return 'jugada_invalida';
  if (e.opciones.parejas && companeroDe(p.puestos, jugadorId) === acusadoId) return 'jugada_invalida';
  if (ventana.acusaron.includes(jugadorId)) return 'jugada_invalida';

  if (e.privado.gritaron.includes(ventanaId)) {
    ventana.acusaron.push(jugadorId);
    const cuantas = robarSin(e, jugadorId, ROBA_POR_ACUSAR_MAL, azar);
    anotar(e, { tipo: 'acusa_mal', jugadorId, acusadoId, cuantas });
  } else {
    // Se cierra aunque no quedaran cartas que robar.
    cerrarVentanas(e, (w) => w.id === ventanaId);
    const cuantas = robarSin(e, acusadoId, ROBA_POR_OLVIDO, azar);
    anotar(e, { tipo: 'pillado', jugadorId, acusadoId, cuantas });
  }
  return null;
}

/** Salir y expulsar son lo mismo: las cartas vuelven al mazo. */
function retirar(e: EstadoOcho, jugadorId: string, { ahora, azar }: Contexto): MotivoLocal | null {
  const jugador = buscar(e, jugadorId);
  if (!jugador) return 'no_existe';
  e.jugadores.splice(e.jugadores.indexOf(jugador), 1);
  delete e.marcador[jugadorId];
  const p = e.partida;
  const indice = p ? p.puestos.indexOf(jugadorId) : -1;
  if (!p || indice < 0) return null;
  anotar(e, { tipo: 'salio', jugadorId, apodo: jugador.apodo });
  // Terminada la partida, las manos finales se quedan como están.
  if (p.fase === 'finPartida') return null;

  // Sin quien se fue se rompe la alternancia de las parejas.
  if (e.opciones.parejas || p.puestos.length <= MIN_JUGADORES) {
    e.partida = null;
    Object.assign(e.privado, { manos: {}, mazo: [], descarte: [], robada: null, gritaron: [], sinRobar: 0 });
    anotar(e, { tipo: 'partida_detenida' });
    return null;
  }
  const despues = siguiente(p.puestos, jugadorId, p.sentido);
  const suTurno = p.turno!.jugadorId === jugadorId;
  e.privado.mazo.push(...e.privado.manos[jugadorId]!);
  barajar(e.privado.mazo, azar);
  e.privado.sinRobar = 0;
  delete e.privado.manos[jugadorId];
  cerrarVentanas(e, (w) => w.jugadorId === jugadorId);
  p.puestos.splice(indice, 1);
  if (suTurno) {
    p.castigo = 0;
    nuevoTurno(e, despues, ahora, 0);
  }
  return null;
}

// --- Turnos ---

/** Nunca se juega por nadie. */
function agotarTiempo(e: EstadoOcho, contexto: Contexto): void {
  const p = e.partida!;
  const { jugadorId, robo } = p.turno!;
  if (p.castigo > 0) return pagarCastigo(e, 'tiempo', contexto);
  if (robo) {
    anotar(e, { tipo: 'pasa', jugadorId });
    return cerrarTurno(e, contexto.ahora, 0);
  }
  const cuantas = darCartas(e, jugadorId, 1, 'tiempo', contexto.azar);
  if (cuantas === 0 && sinNada(e)) return;
  cerrarTurno(e, contexto.ahora, margenDeRobo(cuantas));
}

/** Quien tiene el turno roba el total y lo pierde. */
function pagarCastigo(e: EstadoOcho, porque: Robo, { ahora, azar }: Contexto): void {
  const p = e.partida!;
  const cuantas = darCartas(e, p.turno!.jugadorId, p.castigo, porque, azar);
  p.castigo = 0;
  if (cuantas === 0 && sinNada(e)) return;
  cerrarTurno(e, ahora, margenDeRobo(cuantas));
}

/** Un turno más sin nada que robar. Con una vuelta entera así, termina. */
function sinNada(e: EstadoOcho): boolean {
  const p = e.partida!;
  if (++e.privado.sinRobar < p.puestos.length) return false;
  const cartas = (id: string) =>
    e.privado.manos[id]!.length + (e.opciones.parejas ? e.privado.manos[companeroDe(p.puestos, id)]!.length : 0);
  const menos = Math.min(...p.puestos.map(cartas));
  terminar(
    e,
    p.puestos.filter((id) => cartas(id) === menos),
    'menos_cartas',
  );
  return true;
}

function cerrarTurno(e: EstadoOcho, ahora: number, margen: number): void {
  const p = e.partida!;
  nuevoTurno(e, siguiente(p.puestos, p.turno!.jugadorId, p.sentido), ahora, margen);
}

function nuevoTurno(e: EstadoOcho, jugadorId: string, ahora: number, margen: number): void {
  const p = e.partida!;
  const ventana = p.ventanas.find((w) => w.jugadorId === jugadorId);
  if (ventana) ventana.volvio = true;
  cerrarVentanas(e, (w) => vencida(w, ahora));
  const { segundos } = e.opciones;
  // Si su última carta espera, el tiempo empieza a contar después.
  const desde = Math.max(ahora + margen, ventana?.minimo ?? 0);
  p.turno = { id: e.privado.siguienteId++, jugadorId, limite: segundos === null ? null : desde + segundos * 1000, robo: false };
  e.privado.robada = null;
  e.privado.revisado = ahora;
}

function terminar(e: EstadoOcho, ganadores: string[], por: 'sin_cartas' | 'menos_cartas'): void {
  const p = e.partida!;
  p.fase = 'finPartida';
  p.turno = null;
  p.castigo = 0;
  p.ventanas = [];
  p.ganadores = ganadores;
  e.privado.robada = null;
  e.privado.gritaron = [];
  for (const id of ganadores) if (buscar(e, id)) e.marcador[id] = (e.marcador[id] ?? 0) + 1;
  anotar(e, { tipo: 'gana', ganadores, por });
}

function enTurno(e: EstadoOcho, jugadorId: string, turnoId: number): Partida | null {
  const turno = e.partida?.turno;
  return turno && turno.jugadorId === jugadorId && turno.id === turnoId ? e.partida : null;
}

// --- Cartas ---

const mesaDe = (e: EstadoOcho): Mesa => ({
  arriba: e.privado.descarte.at(-1)!,
  color: e.partida!.color,
  castigo: e.partida!.castigo,
});

/** La siguiente del mazo. Agotado, se baraja el descarte menos la de arriba. */
function tomar(e: EstadoOcho, azar: () => number): Oculta | undefined {
  const { privado } = e;
  if (privado.mazo.length === 0 && privado.descarte.length > 1) {
    const resto = privado.descarte.splice(0, privado.descarte.length - 1);
    privado.mazo = barajar(resto as number[] as Oculta[], azar);
    anotar(e, { tipo: 'baraja' });
  }
  return privado.mazo.pop();
}

/** Las que haya, hasta `cuantas`. */
function robarSin(e: EstadoOcho, jugadorId: string, cuantas: number, azar: () => number): number {
  const mano = e.privado.manos[jugadorId]!;
  let robadas = 0;
  for (let carta; robadas < cuantas && (carta = tomar(e, azar)) !== undefined; robadas++) mano.push(carta);
  alRobar(e, jugadorId, robadas);
  return robadas;
}

/** Robar y contarlo. */
function darCartas(e: EstadoOcho, jugadorId: string, cuantas: number, porque: Robo, azar: () => number): number {
  const robadas = robarSin(e, jugadorId, cuantas, azar);
  anotar(e, { tipo: 'roba', jugadorId, cuantas: robadas, porque });
  return robadas;
}

/** Al dejar de tener una carta, ya no se le puede acusar. */
function alRobar(e: EstadoOcho, jugadorId: string, cuantas: number): void {
  if (cuantas === 0) return;
  e.privado.sinRobar = 0;
  cerrarVentanas(e, (w) => w.jugadorId === jugadorId);
}

function cerrarVentanas(e: EstadoOcho, cual: (w: Partida['ventanas'][number]) => boolean): void {
  const p = e.partida!;
  if (!p.ventanas.some(cual)) return;
  p.ventanas = p.ventanas.filter((w) => !cual(w));
  e.privado.gritaron = e.privado.gritaron.filter((id) => p.ventanas.some((w) => w.id === id));
}

const margenDeRobo = (cuantas: number) => Math.min(MARGEN_MS.robarTope, cuantas * MARGEN_MS.robar);

/** Fisher-Yates, en sitio. */
function barajar<T>(lista: T[], azar: () => number): T[] {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [lista[i], lista[j]] = [lista[j]!, lista[i]!];
  }
  return lista;
}

// --- Utilidades ---

const buscar = (e: EstadoOcho, id: string) => e.jugadores.find((j) => j.id === id);

/** `id` solo para el grito de la jugada, que lo tenía apartado. */
function anotar(e: EstadoOcho, datos: DatosSuceso, id = e.privado.siguienteId++): void {
  e.sucesos = [...e.sucesos, { ...datos, id }].slice(-MAX_SUCESOS);
}
