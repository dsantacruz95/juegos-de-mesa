// Reglas puras de BICHOS. Sin red, React ni DOM: el reloj y el azar llegan de fuera.
import type { Contexto } from '../../../sala/nucleo/juego';
import { cartaDe, cartasDe, destapar, type CartaId, type Oculta, type OpcionesDeMazo, type Tratamiento } from './cartas';
import {
  CARTAS_EN_MANO,
  GRACIA_MS,
  HUECO_MS,
  MAX_JUGADORES,
  MAX_SUCESOS,
  MIN_JUGADORES,
  SANOS_PARA_GANAR,
  SEGUNDOS_POR_DEFECTO,
  VENTANA_MS,
} from './constantes';
import { admite, atacaAOtros, esFuerte, infectada, jugadasValidas, sanos, type Opciones } from './jugadas';
import type {
  Accion,
  DatosSuceso,
  EstadoBichos,
  MotivoLocal,
  MotivoNegado,
  Objetivo,
  Partida,
  Pila,
  Puesto,
  Resultado,
  Segundos,
} from './tipos';

export function crearEstado(
  segundos: Segundos = SEGUNDOS_POR_DEFECTO,
  mazoCon: OpcionesDeMazo = { expansion: false, viti: false },
): EstadoBichos {
  return {
    jugadores: [],
    segundos,
    mazoCon,
    partida: null,
    sucesos: [],
    version: 0,
    privado: { manos: {}, mazo: [], descarte: [], siguienteId: 1, revisado: null },
  };
}

export function aplicar(estado: EstadoBichos, accion: Accion, contexto: Contexto): Resultado {
  const nuevo = avanzar(estado, contexto);
  const e = structuredClone(nuevo);
  const negado = ejecutar(e, accion, contexto);
  if (negado) return { estado: nuevo.version === estado.version ? estado : nuevo, negado };
  e.version++;
  return { estado: e, negado: null };
}

/** Aplica lo vencido hasta `ahora`. Debe llamarse al menos cada `HUECO_MS`. */
export function avanzar(estado: EstadoBichos, { ahora, azar, sinRed }: Contexto): EstadoBichos {
  const { revisado } = estado.privado;
  const hueco = revisado === null ? 0 : ahora - revisado;
  const limite = relojDe(estado.partida);
  if (sinRed) {
    // Detenido: el límite se corre por todo el hueco y nada vence.
    if (limite === null || hueco === 0) return { ...estado, privado: { ...estado.privado, revisado: ahora } };
    const e = structuredClone(estado);
    e.privado.revisado = ahora;
    correr(e.partida!, hueco);
    return e;
  }
  const dormido = hueco > HUECO_MS && limite !== null;
  // Sin nada que mover no hace falta copiar el estado: nadie lo modifica en sitio.
  if (!dormido && (limite === null || ahora < limite + GRACIA_MS)) {
    return { ...estado, privado: { ...estado.privado, revisado: ahora } };
  }
  const e = structuredClone(estado);
  e.privado.revisado = ahora;
  if (dormido) correr(e.partida!, hueco);
  if (ahora >= relojDe(e.partida)! + GRACIA_MS) agotarTiempo(e, { ahora, azar });
  e.version++;
  return e;
}

/** Lo que vence: la carta en el aire o, si no hay, el turno. */
const relojDe = (p: Partida | null): number | null => p?.aire?.limite ?? p?.turno?.limite ?? null;

function correr(p: Partida, hueco: number): void {
  if (p.aire) p.aire.limite += hueco;
  else p.turno!.limite! += hueco;
}

// --- Acciones ---

function ejecutar(e: EstadoBichos, accion: Accion, contexto: Contexto): Resultado['negado'] {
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
    case 'jugar':
      return jugar(e, accion.jugadorId, accion.turnoId, accion.carta, accion.objetivo, contexto);
    case 'descartar':
      return descartar(e, accion.jugadorId, accion.turnoId, accion.cartas, contexto);
    case 'frenar':
      return frenar(e, accion.jugadorId, accion.turnoId);
    case 'terminar':
      return terminar(e, accion.jugadorId, accion.turnoId, contexto);
  }
}

function iniciar(e: EstadoBichos, { ahora, azar }: Contexto): MotivoLocal | null {
  if (e.partida?.fase === 'turno') return 'en_curso';
  const ids = e.jugadores.filter((j) => j.conectado).map((j) => j.id);
  if (ids.length < MIN_JUGADORES) return 'faltan_jugadores';
  e.privado.mazo = barajar(cartasDe(e.mazoCon), azar);
  e.privado.descarte = [];
  e.privado.manos = Object.fromEntries(ids.map((id) => [id, []]));
  e.partida = { fase: 'turno', puestos: ids.map((id) => ({ id, cuerpo: [] })), turno: null,
    ganadores: [],
    tregua: null,
    aire: null,
    paso: null,
    saltados: [],
    fuera: [],
  };
  for (const id of ids) robar(e, id);
  const primero = ids[Math.floor(azar() * ids.length)]!;
  anotar(e, { tipo: 'empieza', jugadorId: primero });
  nuevoTurno(e, primero, ahora);
  return null;
}

function jugar(
  e: EstadoBichos,
  jugadorId: string,
  turnoId: number,
  carta: CartaId,
  objetivo: Objetivo | undefined,
  { ahora }: Contexto,
): MotivoNegado | null {
  const p = enTurno(e, jugadorId, turnoId);
  if (!p) return 'no_es_tu_turno';
  if (p.aire) return 'jugada_invalida';
  const yo = puestoDe(p, jugadorId);

  if (p.paso?.tipo === 'redirige') {
    // La carta ya salió de la mano y el nuevo objetivo no se puede frenar.
    if (carta !== p.paso.carta) return 'no_tienes_esa_carta';
    if (!permitida(jugadasValidas(publicos(e), jugadorId, carta, p), objetivo)) return 'jugada_invalida';
    resolver(e, yo, carta, objetivo, ahora);
    return null;
  }

  const mano = e.privado.manos[jugadorId]!;
  const indice = mano.findIndex((c) => (c as number) === carta);
  if (indice < 0) return 'no_tienes_esa_carta';
  const jugada = destapar(mano[indice]!);
  if (!permitida(jugadasValidas(publicos(e), jugadorId, jugada, p), objetivo)) return 'jugada_invalida';
  mano.splice(indice, 1);

  // La pausa solo depende de datos públicos: quién tiene una Burbuja no se puede notar.
  const atacados = e.mazoCon.expansion
    ? afectados(p, jugadorId, jugada, objetivo).filter((id) => e.privado.manos[id]!.length > 0)
    : [];
  if (atacados.length) {
    p.aire = { carta: jugada, jugadorId, ...(objetivo && { objetivo }), atacados, frenaron: [], limite: ahora + VENTANA_MS };
    p.turno = { id: e.privado.siguienteId++, jugadorId, limite: null };
    e.privado.revisado = ahora;
    return null;
  }
  resolver(e, yo, jugada, objetivo, ahora);
  return null;
}

function frenar(e: EstadoBichos, jugadorId: string, turnoId: number): MotivoNegado | null {
  const p = e.partida;
  const aire = p?.aire;
  if (!aire || p.turno!.id !== turnoId || !aire.atacados.includes(jugadorId)) return 'jugada_invalida';
  // En las que eligen un objetivo vale el primero; en las que alcanzan a varios, cada quien se protege.
  if (aire.frenaron.includes(jugadorId) || (aire.frenaron.length > 0 && !aVarios(aire.carta))) return 'jugada_invalida';
  const mano = e.privado.manos[jugadorId]!;
  const indice = mano.findIndex((c) => esTratamiento(c, 'burbuja'));
  if (indice < 0) return 'no_tienes_esa_carta';
  // No se roba: la carta menos se nota en su siguiente turno.
  e.privado.descarte.push(...mano.splice(indice, 1));
  aire.frenaron.push(jugadorId);
  anotar(e, { tipo: 'burbuja', jugadorId, carta: aire.carta });
  return null;
}

function terminar(e: EstadoBichos, jugadorId: string, turnoId: number, { ahora }: Contexto): MotivoNegado | null {
  const p = enTurno(e, jugadorId, turnoId);
  if (!p) return 'no_es_tu_turno';
  if (p.aire || !p.paso || p.paso.tipo === 'redirige') return 'jugada_invalida';
  cerrarTurno(e, jugadorId, ahora);
  return null;
}

/** La carta hace lo suyo, va a su sitio y la partida sigue. */
function resolver(e: EstadoBichos, yo: Puesto, jugada: CartaId, objetivo: Objetivo | undefined, ahora: number): void {
  const p = e.partida!;
  const jugadorId = yo.id;
  const datos = cartaDe(jugada);
  if (datos.tipo === 'organo') {
    yo.cuerpo.push([jugada]);
    anotar(e, { tipo: 'organo', jugadorId, organo: jugada });
  } else if (datos.tipo === 'tratamiento') {
    tratar(e, p, yo, datos.cual, objetivo);
    tirar(e, jugada);
  } else {
    const { organo } = objetivo as { organo: CartaId };
    const dueno = duenoDe(p, organo);
    if (datos.tipo === 'bicho') infectar(e, jugadorId, dueno, organo, jugada);
    else medicar(e, jugadorId, dueno, organo, jugada);
  }
  seguir(e, yo, datos.tipo === 'tratamiento' ? datos.cual : null, [], ahora);
}

/** Cuántas cartas podrá jugar todavía tras la que se está jugando. */
function quedanTras({ paso }: Partida): 0 | 1 {
  if (paso?.tipo === 'redirige') return paso.quedan;
  return paso?.tipo === 'extra' && paso.quedan === 2 ? 1 : 0;
}

/**
 * Lo que viene después de una carta: ganar, otro paso o pasar el turno.
 * `cual` es el tratamiento que tuvo efecto y `protegidos`, quienes se libraron de él.
 */
function seguir(e: EstadoBichos, yo: Puesto, cual: Tratamiento | null, protegidos: string[], ahora: number): void {
  const p = e.partida!;
  const jugadorId = yo.id;
  if (hayGanadores(e, p)) return;
  const mano = e.privado.manos[jugadorId]!;
  const quedan = quedanTras(p);
  p.paso = null;

  if (cual === 'cafecito' || cual === 'trueque') {
    if (mano.length === 0) return cerrarTurno(e, jugadorId, ahora);
    p.paso = cual === 'cafecito' ? { tipo: 'extra', quedan: 2 } : { tipo: 'trueque' };
    return nuevoTurno(e, jugadorId, ahora);
  }
  if (cual === 'guante') {
    const rivales = desdeSiguiente(p, p.puestos.indexOf(yo))
      .slice(0, -1)
      .filter((rival) => !protegidos.includes(rival.id));
    if (quedan === 0 && protegidos.length === 0) {
      // Los rivales roban en su orden y pierden el turno, así que vuelve a jugar la misma persona.
      robar(e, jugadorId);
      for (const rival of rivales) robar(e, rival.id);
      return nuevoTurno(e, jugadorId, ahora);
    }
    for (const rival of rivales) {
      robar(e, rival.id);
      if (!p.saltados.includes(rival.id)) p.saltados.push(rival.id);
    }
  }
  if (quedan > 0 && mano.length > 0) {
    p.paso = { tipo: 'extra', quedan: 1 };
    return nuevoTurno(e, jugadorId, ahora);
  }
  cerrarTurno(e, jugadorId, ahora);
}

/** Roba y le toca a quien sigue. */
function cerrarTurno(e: EstadoBichos, jugadorId: string, ahora: number): void {
  const p = e.partida!;
  p.paso = null;
  robar(e, jugadorId);
  pasarTurno(e, p.puestos.findIndex((puesto) => puesto.id === jugadorId) + 1, ahora);
}

// --- La carta en el aire ---

/** A quiénes les pasa algo con esta carta, sin contar a quien la juega. */
function afectados(p: Partida, yo: string, carta: CartaId, objetivo: Objetivo | undefined): string[] {
  const datos = cartaDe(carta);
  let ids: string[] = [];
  if (datos.tipo === 'tratamiento' && datos.cual === 'guante') ids = p.puestos.map((puesto) => puesto.id);
  else if (objetivo && atacaAOtros(carta)) {
    if ('organo' in objetivo) ids = [duenoDe(p, objetivo.organo).id];
    else if ('organos' in objetivo) ids = objetivo.organos.map((organo) => duenoDe(p, organo).id);
    else if ('jugador' in objetivo) ids = [objetivo.jugador];
    else ids = objetivo.reparto.map(([, organo]) => duenoDe(p, organo).id);
  }
  return [...new Set(ids)].filter((id) => id !== yo);
}

const esTratamiento = (id: number, cual: Tratamiento): boolean => {
  const datos = cartaDe(id);
  return datos.tipo === 'tratamiento' && datos.cual === cual;
};

/** El guante y el estornudo alcanzan a varios a la vez. */
const aVarios = (carta: CartaId) => esTratamiento(carta, 'guante') || esTratamiento(carta, 'contagio');

/** Se acabó la ventana. */
function resolverAire(e: EstadoBichos, ahora: number): void {
  const p = e.partida!;
  const { carta, jugadorId, objetivo, frenaron } = p.aire!;
  p.aire = null;
  const yo = puestoDe(p, jugadorId);
  const sinEfecto = () => {
    tirar(e, carta);
    anotar(e, { tipo: 'sin_efecto', jugadorId, carta });
    seguir(e, yo, null, [], ahora);
  };

  if (esTratamiento(carta, 'guante')) {
    if (frenaron.length === 0) return resolver(e, yo, carta, objetivo, ahora);
    if (p.puestos.every((puesto) => puesto.id === jugadorId || frenaron.includes(puesto.id))) return sinEfecto();
    tratar(e, p, yo, 'guante', undefined, frenaron);
    tirar(e, carta);
    return seguir(e, yo, 'guante', frenaron, ahora);
  }
  if (esTratamiento(carta, 'contagio')) return resolverContagio(e, yo, carta, objetivo, frenaron, ahora);

  if (frenaron.length) {
    p.paso = { tipo: 'redirige', carta, protegidos: frenaron, quedan: quedanTras(p) };
    return ofrecerRedireccion(e, ahora);
  }
  // Quien era el objetivo pudo irse mientras tanto.
  if (!sigueValiendo(p, carta, objetivo)) return sinEfecto();
  resolver(e, yo, carta, objetivo, ahora);
}

function sigueValiendo(p: Partida, carta: CartaId, objetivo: Objetivo | undefined): boolean {
  if (!objetivo) return true;
  const esta = (organo: CartaId) => p.puestos.some((puesto) => puesto.cuerpo.some((pila) => pila[0] === organo));
  if ('organo' in objetivo) {
    if (!esta(objetivo.organo)) return false;
    return cartaDe(carta).tipo !== 'bicho' || admite(pilaDe(duenoDe(p, objetivo.organo), objetivo.organo), carta);
  }
  if ('organos' in objetivo) return objetivo.organos.every(esta);
  if ('jugador' in objetivo) return p.puestos.some((puesto) => puesto.id === objetivo.jugador);
  return true;
}

/** Los bichos que iban a quien no se protegió pasan; los demás buscan otro sitio. */
function resolverContagio(
  e: EstadoBichos,
  yo: Puesto,
  carta: CartaId,
  objetivo: Objetivo | undefined,
  frenaron: string[],
  ahora: number,
): void {
  const p = e.partida!;
  const jugadorId = yo.id;
  const pares = (objetivo as { reparto: [CartaId, CartaId][] }).reparto.filter(([, organo]) =>
    p.puestos.some((puesto) => puesto.cuerpo.some((pila) => pila[0] === organo)),
  );
  const libres = pares.filter(([, organo]) => !frenaron.includes(duenoDe(p, organo).id));
  const frenados = pares.filter((par) => !libres.includes(par)).map(([bicho]) => bicho);
  if (libres.length) tratar(e, p, yo, 'contagio', { reparto: libres });
  if (frenados.length && !hayGanadores(e, p)) {
    p.paso = { tipo: 'redirige', carta, protegidos: frenaron, quedan: quedanTras(p), bichos: frenados };
    // Si ya se movió alguno, no se avisa de que no hizo nada.
    return ofrecerRedireccion(e, ahora, libres.length > 0);
  }
  tirar(e, carta);
  if (!libres.length) anotar(e, { tipo: 'sin_efecto', jugadorId, carta });
  if (p.fase === 'turno') seguir(e, yo, null, [], ahora);
}

/** Con un solo objetivo posible se aplica solo; sin ninguno, la carta se pierde. */
function ofrecerRedireccion(e: EstadoBichos, ahora: number, yaHizoAlgo = false): void {
  const p = e.partida!;
  const { carta } = p.paso as Extract<Partida['paso'], { tipo: 'redirige' }>;
  const yo = puestoDe(p, p.turno!.jugadorId);
  const opciones = jugadasValidas(publicos(e), yo.id, carta, p);
  if (opciones.tipo === 'ninguna') {
    tirar(e, carta);
    if (!yaHizoAlgo) anotar(e, { tipo: 'sin_efecto', jugadorId: yo.id, carta });
    return seguir(e, yo, null, [], ahora);
  }
  const unica = soloUna(opciones);
  if (unica) return resolver(e, yo, carta, unica, ahora);
  nuevoTurno(e, yo.id, ahora);
}

/** El único objetivo que hay, o undefined si se puede elegir. */
function soloUna(o: Opciones): Objetivo | undefined {
  switch (o.tipo) {
    case 'organo':
      return o.organos.length === 1 ? { organo: o.organos[0]! } : undefined;
    case 'pareja':
      return o.parejas.length === 1 ? { organos: o.parejas[0]! } : undefined;
    case 'jugador':
      return o.jugadores.length === 1 ? { jugador: o.jugadores[0]! } : undefined;
    case 'reparto': {
      const fijo = o.maximo === o.destinos.size && [...o.destinos.values()].every((organos) => organos.length === 1);
      return fijo ? { reparto: [...o.propuesto] } : undefined;
    }
    default:
      return undefined;
  }
}

function descartar(
  e: EstadoBichos,
  jugadorId: string,
  turnoId: number,
  cartas: readonly CartaId[],
  { ahora }: Contexto,
): MotivoNegado | null {
  const p = enTurno(e, jugadorId, turnoId);
  if (!p) return 'no_es_tu_turno';
  // A mitad de una jugada no se descarta.
  if (p.aire || p.paso) return 'jugada_invalida';
  if (cartas.length === 0 || new Set(cartas).size !== cartas.length) return 'jugada_invalida';
  const mano = e.privado.manos[jugadorId]!;
  const elegidas = cartas.map((carta) => mano.find((c) => (c as number) === carta));
  if (!elegidas.every((c) => c !== undefined)) return 'no_tienes_esa_carta';
  e.privado.manos[jugadorId] = mano.filter((c) => !elegidas.includes(c));
  e.privado.descarte.push(...elegidas);
  anotar(e, { tipo: 'descarte', jugadorId, cuantas: elegidas.length });
  robar(e, jugadorId);
  pasarTurno(e, p.puestos.findIndex((puesto) => puesto.id === jugadorId) + 1, ahora);
  return null;
}

/** Salir y expulsar son lo mismo: las cartas van al descarte. */
function retirar(e: EstadoBichos, jugadorId: string, { ahora }: Contexto): MotivoLocal | null {
  const jugador = buscar(e, jugadorId);
  if (!jugador) return 'no_existe';
  e.jugadores.splice(e.jugadores.indexOf(jugador), 1);
  const p = e.partida;
  const indice = p ? p.puestos.findIndex((puesto) => puesto.id === jugadorId) : -1;
  if (!p || indice < 0) return null;
  anotar(e, { tipo: 'salio', jugadorId, apodo: jugador.apodo });
  // Terminada la partida, los cuerpos finales se quedan como están.
  if (p.fase === 'finPartida') return null;

  e.privado.descarte.push(...e.privado.manos[jugadorId]!);
  delete e.privado.manos[jugadorId];
  for (const pila of p.puestos[indice]!.cuerpo) tirar(e, ...pila);
  p.puestos.splice(indice, 1);
  if (p.tregua === jugadorId) p.tregua = null;
  p.saltados = p.saltados.filter((id) => id !== jugadorId);
  soltar(p, jugadorId).forEach((carta) => tirar(e, carta));

  if (p.puestos.length < MIN_JUGADORES) {
    e.partida = null;
    e.privado.manos = {};
    e.privado.mazo = [];
    e.privado.descarte = [];
    anotar(e, { tipo: 'partida_detenida' });
  } else if (p.turno?.jugadorId === jugadorId) {
    // Quien estaba después ocupa ahora su sitio.
    pasarTurno(e, indice, ahora);
  } else if (p.paso?.tipo === 'redirige') {
    // Sin quien se fue puede quedar un solo objetivo, o ninguno.
    const opciones = jugadasValidas(publicos(e), p.turno!.jugadorId, p.paso.carta, p);
    // Si después de la Burbuja ya pasó algún bicho, la carta sí hizo algo.
    const pasoAlguno = e.sucesos.findLast((s) => s.tipo === 'burbuja' || s.tipo === 'contagio')?.tipo === 'contagio';
    if (opciones.tipo === 'ninguna' || soloUna(opciones)) ofrecerRedireccion(e, ahora, pasoAlguno);
  }
  return null;
}

/** Saca a quien se va de lo que estaba a medias y devuelve la carta que quede huérfana. */
function soltar(p: Partida, jugadorId: string): CartaId[] {
  const { aire, paso } = p;
  if (p.turno?.jugadorId === jugadorId) {
    const huerfana = aire?.carta ?? (paso?.tipo === 'redirige' ? paso.carta : undefined);
    p.aire = null;
    p.paso = null;
    return huerfana === undefined ? [] : [huerfana];
  }
  if (aire) {
    aire.atacados = aire.atacados.filter((id) => id !== jugadorId);
    aire.frenaron = aire.frenaron.filter((id) => id !== jugadorId);
  }
  if (paso?.tipo === 'redirige') paso.protegidos = paso.protegidos.filter((id) => id !== jugadorId);
  return [];
}

// --- Efectos ---

function infectar(e: EstadoBichos, jugadorId: string, dueno: Puesto, organo: CartaId, bicho: CartaId): void {
  const pila = pilaDe(dueno, organo);
  let efecto: 'infecta' | 'quita' | 'destruye';
  if (pila.length === 1) {
    pila.push(bicho);
    efecto = 'infecta';
  } else if (infectada(pila)) {
    dueno.cuerpo.splice(dueno.cuerpo.indexOf(pila), 1);
    tirar(e, ...pila, bicho);
    efecto = 'destruye';
  } else {
    tirar(e, pila.pop()!, bicho);
    efecto = 'quita';
  }
  anotar(e, { tipo: 'bicho', jugadorId, duenoId: dueno.id, organo, efecto, ...(esFuerte(bicho) && { fuerte: true }) });
}

function medicar(e: EstadoBichos, jugadorId: string, dueno: Puesto, organo: CartaId, medicina: CartaId): void {
  const pila = pilaDe(dueno, organo);
  let efecto: 'vacuna' | 'cura' | 'inmuniza';
  if (infectada(pila)) {
    tirar(e, pila.pop()!, medicina);
    efecto = 'cura';
  } else {
    efecto = pila.length === 1 && !esFuerte(medicina) ? 'vacuna' : 'inmuniza';
    pila.push(medicina);
  }
  anotar(e, { tipo: 'medicina', jugadorId, organo, efecto, ...(esFuerte(medicina) && { fuerte: true }) });
}

/** El objetivo ya está comprobado contra `jugadasValidas`. */
function tratar(
  e: EstadoBichos,
  p: Partida,
  yo: Puesto,
  cual: Tratamiento,
  objetivo: Objetivo | undefined,
  protegidos: readonly string[] = [],
): void {
  const jugadorId = yo.id;
  switch (cual) {
    case 'ladron': {
      const { organo } = objetivo as { organo: CartaId };
      const dueno = duenoDe(p, organo);
      const [pila] = dueno.cuerpo.splice(dueno.cuerpo.indexOf(pilaDe(dueno, organo)), 1);
      yo.cuerpo.push(pila!);
      anotar(e, { tipo: 'ladron', jugadorId, duenoId: dueno.id, organo });
      return;
    }
    case 'trasplante': {
      const { organos } = objetivo as { organos: [CartaId, CartaId] };
      const [a, b] = [duenoDe(p, organos[0]), duenoDe(p, organos[1])];
      const [pilaA, pilaB] = [pilaDe(a, organos[0]), pilaDe(b, organos[1])];
      a.cuerpo[a.cuerpo.indexOf(pilaA)] = pilaB;
      b.cuerpo[b.cuerpo.indexOf(pilaB)] = pilaA;
      anotar(e, { tipo: 'trasplante', jugadorId, duenos: [a.id, b.id], organos: [organos[0], organos[1]] });
      return;
    }
    case 'error': {
      const rival = p.puestos.find((puesto) => puesto.id === (objetivo as { jugador: string }).jugador)!;
      [yo.cuerpo, rival.cuerpo] = [rival.cuerpo, yo.cuerpo];
      anotar(e, { tipo: 'error', jugadorId, duenoId: rival.id });
      return;
    }
    case 'contagio': {
      const movidos = (objetivo as { reparto: [CartaId, CartaId][] }).reparto.map(([bicho, organo]) => {
        yo.cuerpo.find((pila) => pila[1] === bicho)!.pop();
        const dueno = duenoDe(p, organo);
        pilaDe(dueno, organo).push(bicho);
        return { duenoId: dueno.id, bicho, organo };
      });
      anotar(e, { tipo: 'contagio', jugadorId, movidos });
      return;
    }
    case 'guante':
      for (const rival of desdeSiguiente(p, p.puestos.indexOf(yo)).slice(0, -1)) {
        if (protegidos.includes(rival.id)) continue;
        e.privado.descarte.push(...e.privado.manos[rival.id]!);
        e.privado.manos[rival.id] = [];
      }
      anotar(e, { tipo: 'guante', jugadorId });
      return;
    case 'viti': {
      const organo = objetivo ? (objetivo as { organo: CartaId }).organo : null;
      if (organo !== null) tirar(e, pilaDe(yo, organo).pop()!);
      p.tregua = jugadorId;
      anotar(e, { tipo: 'viti', jugadorId, organo });
      return;
    }
    case 'frasco': {
      const { organo } = objetivo as { organo: CartaId };
      const bicho = pilaDe(yo, organo).pop()!;
      p.fuera.push(bicho);
      anotar(e, { tipo: 'frasco', jugadorId, organo, bicho });
      return;
    }
    case 'cafecito':
      anotar(e, { tipo: 'cafecito', jugadorId });
      return;
    case 'trueque': {
      const duenoId = (objetivo as { jugador: string }).jugador;
      const { manos } = e.privado;
      [manos[jugadorId], manos[duenoId]] = [manos[duenoId]!, manos[jugadorId]!];
      anotar(e, { tipo: 'trueque', jugadorId, duenoId });
    }
  }
}

/** Si el objetivo recibido es uno de los que ofrece `jugadasValidas`. */
function permitida(opciones: Opciones, objetivo: Objetivo | undefined): boolean {
  if (opciones.tipo === 'ninguna') return false;
  if (opciones.tipo === 'directa') return objetivo === undefined;
  if (objetivo === undefined) return false;
  switch (opciones.tipo) {
    case 'organo':
      return 'organo' in objetivo && opciones.organos.includes(objetivo.organo);
    case 'pareja': {
      if (!('organos' in objetivo) || objetivo.organos.length !== 2) return false;
      const [x, y] = objetivo.organos;
      return opciones.parejas.some(([a, b]) => (a === x && b === y) || (a === y && b === x));
    }
    case 'jugador':
      return 'jugador' in objetivo && opciones.jugadores.includes(objetivo.jugador);
    case 'reparto': {
      if (!('reparto' in objetivo) || objetivo.reparto.length !== opciones.maximo) return false;
      const bichos = new Set(objetivo.reparto.map(([bicho]) => bicho));
      const organos = new Set(objetivo.reparto.map(([, organo]) => organo));
      return (
        bichos.size === opciones.maximo &&
        organos.size === opciones.maximo &&
        objetivo.reparto.every(([bicho, organo]) => opciones.destinos.get(bicho)?.includes(organo))
      );
    }
  }
}

// --- Turnos ---

function agotarTiempo(e: EstadoBichos, { ahora, azar }: Contexto): void {
  const p = e.partida!;
  if (p.aire) return resolverAire(e, ahora);
  const { jugadorId } = p.turno!;
  if (p.paso) {
    anotar(e, { tipo: 'tiempo', jugadorId, sinDescarte: true });
    if (p.paso.tipo !== 'redirige') return cerrarTurno(e, jugadorId, ahora);
    // Frenada no se anula: esperar no puede librar de pegarse a uno mismo.
    const { carta } = p.paso;
    const objetivo = alAzar(jugadasValidas(publicos(e), jugadorId, carta, p), azar);
    return resolver(e, puestoDe(p, jugadorId), carta, objetivo, ahora);
  }
  const mano = e.privado.manos[jugadorId]!;
  e.privado.descarte.push(...mano.splice(Math.floor(azar() * mano.length), 1));
  anotar(e, { tipo: 'tiempo', jugadorId });
  robar(e, jugadorId);
  pasarTurno(e, p.puestos.findIndex((puesto) => puesto.id === jugadorId) + 1, ahora);
}

function alAzar(o: Opciones, azar: () => number): Objetivo | undefined {
  const uno = <T>(lista: readonly T[]) => lista[Math.floor(azar() * lista.length)]!;
  switch (o.tipo) {
    case 'organo':
      return { organo: uno(o.organos) };
    case 'pareja':
      return { organos: uno(o.parejas) };
    case 'jugador':
      return { jugador: uno(o.jugadores) };
    case 'reparto':
      return { reparto: [...o.propuesto] };
    default:
      return undefined;
  }
}

/** Da el turno al puesto `indice`; quien no tiene cartas ni puede robarlas pasa. */
function pasarTurno(e: EstadoBichos, indice: number, ahora: number): void {
  const p = e.partida!;
  const orden = desdeSiguiente(p, indice - 1 + p.puestos.length);
  // Siempre hay quien tenga cartas: los tratamientos nunca se quedan en la mesa.
  // Dos vueltas: en la primera pueden saltarse todos.
  for (const puesto of [...orden, ...orden]) {
    // La tregua acaba cuando le vuelve a tocar, aunque pase por no tener cartas.
    if (p.tregua === puesto.id) p.tregua = null;
    if (p.saltados.includes(puesto.id)) {
      p.saltados = p.saltados.filter((id) => id !== puesto.id);
      continue;
    }
    if (e.privado.manos[puesto.id]!.length === 0) robar(e, puesto.id);
    if (e.privado.manos[puesto.id]!.length > 0) return nuevoTurno(e, puesto.id, ahora);
    anotar(e, { tipo: 'sin_cartas', jugadorId: puesto.id });
  }
}

/** Los puestos en orden de turno a partir del que sigue a `indice`, que queda el último. */
function desdeSiguiente({ puestos }: Partida, indice: number): Puesto[] {
  return puestos.map((_, i) => puestos[(indice + 1 + i) % puestos.length]!);
}

function nuevoTurno(e: EstadoBichos, jugadorId: string, ahora: number): void {
  const limite = e.segundos === null ? null : ahora + e.segundos * 1000;
  e.partida!.turno = { id: e.privado.siguienteId++, jugadorId, limite };
  e.privado.revisado = ahora;
}

function hayGanadores(e: EstadoBichos, p: Partida): boolean {
  const ganadores = p.puestos.filter((puesto) => sanos(puesto.cuerpo) >= SANOS_PARA_GANAR).map((puesto) => puesto.id);
  if (ganadores.length === 0) return false;
  p.fase = 'finPartida';
  p.turno = null;
  p.tregua = null;
  p.paso = null;
  p.saltados = [];
  p.ganadores = ganadores;
  anotar(e, { tipo: 'gana', ganadores });
  return true;
}

function enTurno(e: EstadoBichos, jugadorId: string, turnoId: number): Partida | null {
  const turno = e.partida?.turno;
  return turno && turno.jugadorId === jugadorId && turno.id === turnoId ? e.partida : null;
}

// --- Cartas ---

/** Roba hasta completar la mano. Con el mazo agotado, el descarte se da vuelta sin barajar. */
function robar(e: EstadoBichos, jugadorId: string): void {
  const mano = e.privado.manos[jugadorId]!;
  while (mano.length < CARTAS_EN_MANO) {
    if (e.privado.mazo.length === 0) {
      if (e.privado.descarte.length === 0) return;
      e.privado.mazo = e.privado.descarte.reverse();
      e.privado.descarte = [];
      anotar(e, { tipo: 'volteo' });
    }
    mano.push(e.privado.mazo.pop()!);
  }
}

/** Manda al descarte cartas que estaban a la vista; la última queda arriba. */
function tirar(e: EstadoBichos, ...cartas: CartaId[]): void {
  e.privado.descarte.push(...(cartas as number[] as Oculta[]));
}

/** Fisher-Yates sobre las cartas de la sala. */
function barajar(cartas: number[], azar: () => number): Oculta[] {
  const mazo = cartas as Oculta[];
  for (let i = mazo.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [mazo[i], mazo[j]] = [mazo[j]!, mazo[i]!];
  }
  return mazo;
}

// --- Utilidades ---

const publicos = (e: EstadoBichos) =>
  e.partida!.puestos.map((puesto) => ({ ...puesto, cartas: e.privado.manos[puesto.id]!.length }));

function puestoDe(p: Partida, id: string): Puesto {
  return p.puestos.find((puesto) => puesto.id === id)!;
}

function buscar(e: EstadoBichos, id: string) {
  return e.jugadores.find((j) => j.id === id);
}

function duenoDe(p: Partida, organo: CartaId): Puesto {
  return p.puestos.find((puesto) => puesto.cuerpo.some((pila) => pila[0] === organo))!;
}

function pilaDe(puesto: Puesto, organo: CartaId): Pila {
  return puesto.cuerpo.find((pila) => pila[0] === organo)!;
}

function anotar(e: EstadoBichos, datos: DatosSuceso): void {
  e.sucesos = [...e.sucesos, { ...datos, id: e.privado.siguienteId++ }].slice(-MAX_SUCESOS);
}
