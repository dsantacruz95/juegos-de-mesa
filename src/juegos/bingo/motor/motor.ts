// Reglas puras de BINGO. Sin red, React ni DOM: el reloj y el azar llegan de fuera.
import type { Contexto } from '../../../sala/nucleo/juego';
import { claveDe, nuevaCartilla } from './cartillas';
import {
  BOLILLAS,
  CASTIGOS_MS,
  ENTRE_BOLILLAS_MS,
  ENTRE_CARTILLAS_MS,
  GRACIA_MS,
  HUECO_MS,
  MAX_ENTREGADAS,
  MAX_JUGADORES,
  MAX_SUCESOS,
  MIN_JUGADORES,
  VOLVER_A_CANTAR_MS,
} from './constantes';
import { bit, completa, objetivoValido, TODAS, type Objetivo } from './figuras';
import type { Accion, DatosSuceso, EstadoBingo, MotivoLocal, MotivoNegado, Partida, Puesto, Resultado } from './tipos';

type Negado = MotivoNegado | MotivoLocal | null;
/** La acción repite algo ya hecho: no sube la versión, así no se guarda ni se envía nada. */
const IGUAL = 'igual';

export function crearEstado(objetivo: Objetivo): EstadoBingo {
  return {
    jugadores: [],
    objetivo,
    partida: null,
    sucesos: [],
    version: 0,
    privado: { puestos: {}, salidas: [], sacarDesde: 0, cambiarDesde: {}, entregadas: [], siguienteCartilla: 1, siguienteId: 1, revisado: null },
  };
}

/** `entregadas` puede ser larga y nunca se modifica en sitio: se comparte. */
function copiar(estado: EstadoBingo): EstadoBingo {
  const { entregadas, ...privado } = estado.privado;
  const e = structuredClone({ ...estado, privado });
  return { ...e, privado: { ...e.privado, entregadas } };
}

export function aplicar(estado: EstadoBingo, accion: Accion, contexto: Contexto): Resultado {
  const nuevo = avanzar(estado, contexto);
  const e = copiar(nuevo);
  const negado = ejecutar(e, accion, contexto);
  // Con `nuevo`, aunque se niegue: sin su `revisado`, el siguiente hueco contaría dos veces y correría los límites.
  if (negado === IGUAL) return { estado: nuevo, negado: null };
  if (negado) return { estado: nuevo, negado };
  e.version++;
  return { estado: e, negado: null };
}

/**
 * Los límites vigentes se corren si el juego está detenido (sin red o esperando a alguien) y, en marcha,
 * si el anfitrión estuvo suspendido o la sala se retomó. Debe llamarse al menos cada `HUECO_MS`.
 */
export function avanzar(estado: EstadoBingo, { ahora, sinRed }: Contexto): EstadoBingo {
  const { revisado } = estado.privado;
  const hueco = revisado === null ? 0 : ahora - revisado;
  const alDia = { ...estado, privado: { ...estado.privado, revisado: ahora } };
  if (hueco <= (sinRed ? 0 : HUECO_MS)) return alDia;
  const e = copiar(alDia);
  const { privado } = e;
  let corrio = false;
  const correr = (limite: number) => {
    if (limite <= revisado!) return limite;
    corrio = true;
    return limite + hueco;
  };
  privado.sacarDesde = correr(privado.sacarDesde);
  for (const id in privado.cambiarDesde) privado.cambiarDesde[id] = correr(privado.cambiarDesde[id]!);
  for (const { castigo, rechazo } of Object.values(privado.puestos)) {
    if (castigo) castigo.hasta = correr(castigo.hasta);
    if (rechazo && rechazo.hasta !== null) rechazo.hasta = correr(rechazo.hasta);
  }
  // Sin nada que mover no hay nada que contar.
  if (!corrio) return alDia;
  e.version++;
  return e;
}

/** Si aún no le toca volver a cantar tras un rechazo. La pantalla usa la misma. */
export const esperaTrasRechazo = (rechazo: Puesto['rechazo'], van: number, ahora: number) =>
  !!rechazo && rechazo.van === van && (rechazo.hasta === null || ahora < rechazo.hasta);

// --- Acciones ---

function ejecutar(e: EstadoBingo, accion: Accion, c: Contexto): Negado | typeof IGUAL {
  switch (accion.tipo) {
    case 'unir':
      if (e.jugadores.length >= MAX_JUGADORES) return 'sala_llena';
      if (e.jugadores.some((j) => j.id === accion.jugadorId)) return 'no_existe';
      e.jugadores.push({ id: accion.jugadorId, apodo: accion.apodo, conectado: true });
      repartir(e, c.azar);
      return null;
    case 'conexion': {
      const jugador = e.jugadores.find((j) => j.id === accion.jugadorId);
      if (!jugador) return 'no_existe';
      jugador.conectado = accion.conectado;
      return null;
    }
    case 'salir':
    case 'expulsar':
      return retirar(e, accion.jugadorId, c);
    case 'iniciar':
      return iniciar(e);
    case 'marcar':
      return marcar(e, accion.jugadorId, accion.partida, accion.numero, c);
    case 'cantar':
      return cantar(e, accion.jugadorId, accion.partida, c);
    case 'cambiar':
      return cambiar(e, accion.jugadorId, accion.cartilla, c);
    case 'sacar':
      return sacar(e, accion.partida, accion.van, c);
    case 'aceptar':
    case 'rechazar':
      return resolver(e, accion.canto, accion.tipo === 'aceptar', c);
    case 'terminar': {
      const p = enJuego(e, accion.partida);
      if (!p) return 'a_destiempo';
      if (p.cantos.length) return 'hay_bingo';
      if (e.privado.salidas.length < BOLILLAS) return 'quedan_bolillas';
      acabar(e, p, c.azar);
      anotar(e, { tipo: 'sin_ganador' });
      return null;
    }
    case 'objetivo':
      return ponerObjetivo(e, accion.objetivo, c);
  }
}

const enJuego = (e: EstadoBingo, id?: number): Partida | null =>
  e.partida?.fase === 'jugando' && (id === undefined || e.partida.id === id) ? e.partida : null;

/** Da cartilla a quien no tiene. Con la partida en curso esperan a la siguiente. */
function repartir(e: EstadoBingo, azar: () => number, reemplazo = false): void {
  if (enJuego(e)) return;
  const { puestos } = e.privado;
  for (const { id } of e.jugadores) {
    if (puestos[id]) continue;
    const numeros = nuevaCartilla(
      azar,
      e.objetivo.casillas,
      e.privado.entregadas,
      Object.values(puestos).map((p) => p.cartilla.numeros),
    );
    e.privado.entregadas = [...e.privado.entregadas, claveDe(numeros, TODAS)].slice(-MAX_ENTREGADAS);
    puestos[id] = { cartilla: { id: e.privado.siguienteCartilla++, numeros, reemplazo }, marcas: 0, castigo: null, rechazo: null };
  }
}

function iniciar(e: EstadoBingo): Negado {
  if (enJuego(e)) return 'en_curso';
  if (e.jugadores.filter((j) => j.conectado).length < MIN_JUGADORES) return 'faltan_jugadores';
  for (const puesto of Object.values(e.privado.puestos)) Object.assign(puesto, { marcas: 0, castigo: null, rechazo: null });
  e.privado.salidas = [];
  e.privado.sacarDesde = 0;
  e.partida = { id: e.privado.siguienteId++, fase: 'jugando', cantos: [], ganador: null };
  anotar(e, { tipo: 'empieza' });
  return null;
}

function sacar(e: EstadoBingo, partida: number, van: number, { ahora, azar, sinRed }: Contexto): Negado {
  const p = enJuego(e, partida);
  const { salidas } = e.privado;
  // El segundo toque de un doble toque, o uno anterior a la última bolilla.
  if (!p || salidas.length !== van) return 'a_destiempo';
  if (sinRed) return 'sin_red';
  if (p.cantos.length) return 'hay_bingo';
  if (van >= BOLILLAS) return 'sin_bolillas';
  if (ahora < e.privado.sacarDesde) return 'muy_pronto';
  // Se sortea al sacar: el orden que viene no existe en ninguna parte.
  const quedan = Array.from({ length: BOLILLAS }, (_, i) => i + 1).filter((n) => !salidas.includes(n));
  salidas.push(quedan[Math.floor(azar() * quedan.length)]!);
  e.privado.sacarDesde = ahora + ENTRE_BOLILLAS_MS;
  return null;
}

function marcar(e: EstadoBingo, id: string, partida: number, numero: number, { ahora }: Contexto): Negado | typeof IGUAL {
  if (!enJuego(e, partida)) return 'a_destiempo';
  const puesto = e.privado.puestos[id];
  const casilla = numero > 0 ? (puesto?.cartilla.numeros.indexOf(numero) ?? -1) : -1;
  if (!puesto || casilla < 0) return 'no_juegas';
  if (puesto.marcas & bit(casilla)) return IGUAL;
  const { castigo } = puesto;
  if (castigo && ahora < castigo.hasta - GRACIA_MS) return 'castigado';
  if (e.privado.salidas.includes(numero)) {
    puesto.marcas |= bit(casilla);
    return null;
  }
  const errores = (castigo?.errores ?? 0) + 1;
  puesto.castigo = { errores, numero, hasta: ahora + CASTIGOS_MS[Math.min(errores, CASTIGOS_MS.length) - 1]! };
  return null;
}

function cantar(e: EstadoBingo, id: string, partida: number, { ahora }: Contexto): Negado | typeof IGUAL {
  const p = enJuego(e, partida);
  if (!p) return 'a_destiempo';
  const puesto = e.privado.puestos[id];
  if (!puesto) return 'no_juegas';
  if (p.cantos.some((canto) => canto.jugadorId === id)) return IGUAL;
  if (!completa(puesto.marcas, e.objetivo.casillas)) return 'incompleto';
  if (esperaTrasRechazo(puesto.rechazo, e.privado.salidas.length, ahora + GRACIA_MS)) return 'rechazado';
  p.cantos.push({ id: e.privado.siguienteId++, jugadorId: id });
  anotar(e, { tipo: 'canta', jugadorId: id });
  return null;
}

function resolver(e: EstadoBingo, id: number, vale: boolean, { ahora, azar }: Contexto): Negado {
  const p = enJuego(e);
  const canto = p?.cantos.find((c) => c.id === id);
  if (!p || !canto) return 'a_destiempo';
  const { jugadorId } = canto;
  const puesto = e.privado.puestos[jugadorId]!;
  if (vale) {
    const { apodo } = e.jugadores.find((j) => j.id === jugadorId)!;
    p.ganador = { jugadorId, apodo, numeros: puesto.cartilla.numeros, casillas: e.objetivo.casillas };
    acabar(e, p, azar);
    anotar(e, { tipo: 'gana', jugadorId });
    return null;
  }
  p.cantos = p.cantos.filter((c) => c !== canto);
  const van = e.privado.salidas.length;
  puesto.rechazo = { van, hasta: van === BOLILLAS ? ahora + VOLVER_A_CANTAR_MS : null };
  anotar(e, { tipo: 'rechazado', jugadorId });
  return null;
}

function acabar(e: EstadoBingo, p: Partida, azar: () => number): void {
  p.fase = 'finPartida';
  p.cantos = [];
  repartir(e, azar);
}

function cambiar(e: EstadoBingo, id: string, cartilla: number, { ahora, azar, sinRed }: Contexto): Negado {
  if (enJuego(e)) return 'en_curso';
  const { puestos, cambiarDesde } = e.privado;
  // El segundo toque nombra una cartilla que ya no es la suya.
  if (puestos[id]?.cartilla.id !== cartilla) return 'a_destiempo';
  // Con el juego detenido el límite no vence nunca: ahí no se aplica.
  if (!sinRed && ahora < (cambiarDesde[id] ?? 0) - GRACIA_MS) return 'muy_pronto';
  cambiarDesde[id] = ahora + ENTRE_CARTILLAS_MS;
  delete puestos[id];
  repartir(e, azar);
  return null;
}

function ponerObjetivo(e: EstadoBingo, objetivo: Objetivo, { azar }: Contexto): Negado {
  if (enJuego(e)) return 'en_curso';
  if (!objetivoValido(objetivo)) return 'figura_invalida';
  e.objetivo = objetivo;
  // Entre dos que ahora coinciden se queda la suya quien llegó antes.
  const { puestos } = e.privado;
  const vistas = new Set<string>();
  for (const { id } of e.jugadores) {
    const clave = claveDe(puestos[id]!.cartilla.numeros, objetivo.casillas);
    if (vistas.has(clave)) delete puestos[id];
    else vistas.add(clave);
  }
  repartir(e, azar, true);
  anotar(e, { tipo: 'objetivo' });
  return null;
}

function retirar(e: EstadoBingo, id: string, { azar }: Contexto): Negado {
  const jugador = e.jugadores.find((j) => j.id === id);
  if (!jugador) return 'no_existe';
  e.jugadores = e.jugadores.filter((j) => j !== jugador);
  delete e.privado.puestos[id];
  delete e.privado.cambiarDesde[id];
  const p = enJuego(e);
  if (!p) return null;
  anotar(e, { tipo: 'salio', apodo: jugador.apodo });
  p.cantos = p.cantos.filter((c) => c.jugadorId !== id);
  if (Object.keys(e.privado.puestos).length < MIN_JUGADORES) {
    e.partida = null;
    e.privado.salidas = [];
    for (const puesto of Object.values(e.privado.puestos)) Object.assign(puesto, { marcas: 0, castigo: null, rechazo: null });
    repartir(e, azar);
    anotar(e, { tipo: 'partida_detenida' });
  }
  return null;
}

function anotar(e: EstadoBingo, suceso: DatosSuceso): void {
  e.sucesos = [...e.sucesos, { ...suceso, id: e.privado.siguienteId++ }].slice(-MAX_SUCESOS);
}
