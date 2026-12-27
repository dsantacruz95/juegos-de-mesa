// Reglas puras de BICHOS. Sin red, React ni DOM: el reloj y el azar llegan de fuera.
import type { Contexto } from '../../../sala/nucleo/juego';
import { cartaDe, destapar, TOTAL_CARTAS, type CartaId, type Oculta, type Tratamiento } from './cartas';
import {
  CARTAS_EN_MANO,
  GRACIA_MS,
  HUECO_MS,
  MAX_JUGADORES,
  MAX_SUCESOS,
  MIN_JUGADORES,
  SANOS_PARA_GANAR,
  SEGUNDOS_POR_DEFECTO,
} from './constantes';
import { infectada, jugadasValidas, sanos, type Opciones } from './jugadas';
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

export function crearEstado(segundos: Segundos = SEGUNDOS_POR_DEFECTO): EstadoBichos {
  return {
    jugadores: [],
    segundos,
    partida: null,
    sucesos: [],
    version: 0,
    privado: { manos: {}, mazo: [], descarte: [], siguienteId: 1, revisado: null },
  };
}

/** Azar para el uso real: número en [0, 1) con 53 bits. */
export function azarCripto(): number {
  const [alto, bajo] = crypto.getRandomValues(new Uint32Array(2));
  return ((alto! >>> 11) * 2 ** 32 + bajo!) / 2 ** 53;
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
  const limite = estado.partida?.turno?.limite ?? null;
  if (sinRed) {
    // Detenido: el límite se corre por todo el hueco y nada vence.
    if (limite === null || hueco === 0) return { ...estado, privado: { ...estado.privado, revisado: ahora } };
    const e = structuredClone(estado);
    e.privado.revisado = ahora;
    e.partida!.turno!.limite! += hueco;
    return e;
  }
  const dormido = hueco > HUECO_MS && limite !== null;
  // Sin nada que mover no hace falta copiar el estado: nadie lo modifica en sitio.
  if (!dormido && (limite === null || ahora < limite + GRACIA_MS)) {
    return { ...estado, privado: { ...estado.privado, revisado: ahora } };
  }
  const e = structuredClone(estado);
  e.privado.revisado = ahora;
  const turno = e.partida!.turno!;
  if (dormido) turno.limite! += hueco;
  if (ahora >= turno.limite! + GRACIA_MS) agotarTiempo(e, { ahora, azar });
  e.version++;
  return e;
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
  }
}

function iniciar(e: EstadoBichos, { ahora, azar }: Contexto): MotivoLocal | null {
  if (e.partida?.fase === 'turno') return 'en_curso';
  const ids = e.jugadores.filter((j) => j.conectado).map((j) => j.id);
  if (ids.length < MIN_JUGADORES) return 'faltan_jugadores';
  e.privado.mazo = barajar(azar);
  e.privado.descarte = [];
  e.privado.manos = Object.fromEntries(ids.map((id) => [id, []]));
  e.partida = { fase: 'turno', puestos: ids.map((id) => ({ id, cuerpo: [] })), turno: null, ganadores: [] };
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
  const mano = e.privado.manos[jugadorId]!;
  const indice = mano.findIndex((c) => (c as number) === carta);
  if (indice < 0) return 'no_tienes_esa_carta';
  const publicos = p.puestos.map((puesto) => ({ ...puesto, cartas: e.privado.manos[puesto.id]!.length }));
  const jugada = destapar(mano[indice]!);
  if (!permitida(jugadasValidas(publicos, jugadorId, jugada), objetivo)) return 'jugada_invalida';

  mano.splice(indice, 1);
  const yo = p.puestos.find((puesto) => puesto.id === jugadorId)!;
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

  if (hayGanadores(e, p)) return null;
  robar(e, jugadorId);
  if (datos.tipo === 'tratamiento' && datos.cual === 'guante') {
    // Los rivales roban en su orden y pierden el turno, así que vuelve a jugar la misma persona.
    for (const rival of desdeSiguiente(p, p.puestos.indexOf(yo)).slice(0, -1)) robar(e, rival.id);
    nuevoTurno(e, jugadorId, ahora);
  } else {
    pasarTurno(e, p.puestos.indexOf(yo) + 1, ahora);
  }
  return null;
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

  if (p.puestos.length < MIN_JUGADORES) {
    e.partida = null;
    e.privado.manos = {};
    e.privado.mazo = [];
    e.privado.descarte = [];
    anotar(e, { tipo: 'partida_detenida' });
  } else if (p.turno?.jugadorId === jugadorId) {
    // Quien estaba después ocupa ahora su sitio.
    pasarTurno(e, indice, ahora);
  }
  return null;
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
  anotar(e, { tipo: 'bicho', jugadorId, duenoId: dueno.id, organo, efecto });
}

function medicar(e: EstadoBichos, jugadorId: string, dueno: Puesto, organo: CartaId, medicina: CartaId): void {
  const pila = pilaDe(dueno, organo);
  let efecto: 'vacuna' | 'cura' | 'inmuniza';
  if (infectada(pila)) {
    tirar(e, pila.pop()!, medicina);
    efecto = 'cura';
  } else {
    efecto = pila.length === 1 ? 'vacuna' : 'inmuniza';
    pila.push(medicina);
  }
  anotar(e, { tipo: 'medicina', jugadorId, organo, efecto });
}

/** El objetivo ya está comprobado contra `jugadasValidas`. */
function tratar(
  e: EstadoBichos,
  p: Partida,
  yo: Puesto,
  cual: Tratamiento,
  objetivo: Objetivo | undefined,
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
        e.privado.descarte.push(...e.privado.manos[rival.id]!);
        e.privado.manos[rival.id] = [];
      }
      anotar(e, { tipo: 'guante', jugadorId });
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
  const { jugadorId } = p.turno!;
  const mano = e.privado.manos[jugadorId]!;
  e.privado.descarte.push(...mano.splice(Math.floor(azar() * mano.length), 1));
  anotar(e, { tipo: 'tiempo', jugadorId });
  robar(e, jugadorId);
  pasarTurno(e, p.puestos.findIndex((puesto) => puesto.id === jugadorId) + 1, ahora);
}

/** Da el turno al puesto `indice`; quien no tiene cartas ni puede robarlas pasa. */
function pasarTurno(e: EstadoBichos, indice: number, ahora: number): void {
  const { puestos } = e.partida!;
  // Siempre hay quien tenga cartas: los tratamientos nunca se quedan en la mesa.
  for (const puesto of desdeSiguiente(e.partida!, indice - 1 + puestos.length)) {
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

/** Fisher-Yates sobre las 68 cartas. */
function barajar(azar: () => number): Oculta[] {
  const mazo = Array.from({ length: TOTAL_CARTAS }, (_, id) => id as Oculta);
  for (let i = mazo.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [mazo[i], mazo[j]] = [mazo[j]!, mazo[i]!];
  }
  return mazo;
}

// --- Utilidades ---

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
