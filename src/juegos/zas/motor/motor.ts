// Reglas puras de ¡Zas!. Sin red, React ni DOM: el reloj y el azar llegan de fuera.
import { largo, limpiarTexto } from '../../../texto';
import {
  CUENTA_MS,
  FIN_RONDA_MS,
  GRACIA_MS,
  HUECO_MS,
  MAX_JUGADORES,
  MAX_PALABRA,
  MAX_RECHAZADAS_VISIBLES,
  MAX_RECHAZOS,
  MAX_SUCESOS,
  MIN_JUGADORES,
  MINIMO_REINTENTO_MS,
  PAUSA_MS,
  PUNTOS_PARA_GANAR,
  TURNO_MS,
  VENTANA_MS,
  VOTO_MS,
} from './constantes';
import { claveDePalabra, LETRAS, letraInicial, type Letra } from './letras';
import type {
  Accion,
  Contexto,
  DatosSuceso,
  EstadoJuego,
  Jugada,
  Partida,
  Resultado,
  Turno,
} from './tipos';

export function crearEstado(categorias: readonly string[]): EstadoJuego {
  if (categorias.length === 0) throw new Error('Faltan categorías');
  return {
    jugadores: [],
    partida: null,
    sucesos: [],
    version: 0,
    privado: {
      categorias: [...categorias],
      baraja: [],
      siguienteCarta: 0,
      siguienteId: 1,
      primeroId: null,
      votos: [],
      rechazadas: [],
      revisado: null,
    },
  };
}

export function aplicar(estado: EstadoJuego, accion: Accion, { ahora, azar, sinRed = false }: Contexto): Resultado {
  const nuevo = avanzar(estado, ahora, sinRed);
  const e = structuredClone(nuevo);
  const negado = ejecutar(e, accion, ahora, azar, sinRed);
  if (negado) return { estado: nuevo, negado };
  e.version++;
  return { estado: e, negado: null };
}

/** Aplica todo lo que venció hasta `ahora`. Debe llamarse al menos cada `HUECO_MS`. */
export function avanzar(estado: EstadoJuego, ahora: number, sinRed = false): EstadoJuego {
  const hueco = estado.privado.revisado === null ? 0 : ahora - estado.privado.revisado;
  const enJuego = estado.partida !== null && estado.partida.fase !== 'finPartida';
  if (sinRed) {
    // Detenido: los plazos se corren por todo el hueco, por corto que sea, y nada vence.
    if (!enJuego || hueco === 0) return { ...estado, privado: { ...estado.privado, revisado: ahora } };
    const e = structuredClone(estado);
    e.privado.revisado = ahora;
    // Sin subir la versión: la sala decide cada cuánto repartirlo.
    correr(e.partida!, hueco);
    return e;
  }
  const dormido = hueco > HUECO_MS && enJuego;
  const proximo = proximoVencimiento(estado);
  // Sin nada que mover no hace falta copiar el estado: nadie lo modifica en sitio.
  if (!dormido && (proximo === null || ahora < proximo)) {
    return { ...estado, privado: { ...estado.privado, revisado: ahora } };
  }
  const e = structuredClone(estado);
  e.privado.revisado = ahora;
  let cambio = false;
  if (dormido) {
    correr(e.partida!, hueco);
    cambio = true;
  }
  while (vencer(e, ahora)) cambio = true;
  if (cambio) e.version++;
  return e;
}

/** Próximo instante en que hay que volver a llamar a `avanzar`, o null. */
export function proximoVencimiento(estado: EstadoJuego): number | null {
  const p = estado.partida;
  if (!p) return null;
  if (p.pausaDesde !== null) return p.pausaDesde + PAUSA_MS;
  if (p.fase === 'finPartida') return null;
  if (p.votacion) return p.votacion.limite + GRACIA_MS;
  const limites = abiertas(p).map((j) => j.ventanaHasta + GRACIA_MS);
  if (p.turno) limites.push(p.turno.limite + GRACIA_MS);
  if (p.limiteFase !== null) limites.push(p.limiteFase);
  return limites.length ? Math.min(...limites) : null;
}

/** Primer jugador vivo después de `desde` en el orden de la ronda. */
export function siguienteVivo(orden: readonly string[], vivos: readonly string[], desde: string): string | null {
  const inicio = orden.indexOf(desde);
  for (let paso = 1; paso <= orden.length; paso++) {
    const id = orden[(inicio + paso) % orden.length]!;
    if (vivos.includes(id)) return id;
  }
  return null;
}

// --- Acciones ---

function ejecutar(
  e: EstadoJuego,
  accion: Accion,
  ahora: number,
  azar: () => number,
  sinRed: boolean,
): Resultado['negado'] {
  switch (accion.tipo) {
    case 'unir': {
      if (e.jugadores.length >= MAX_JUGADORES) return 'sala_llena';
      if (buscar(e, accion.jugadorId)) return 'no_existe';
      e.jugadores.push({ id: accion.jugadorId, apodo: accion.apodo, puntos: 0, conectado: true });
      revisarConexiones(e, ahora, sinRed);
      return null;
    }
    case 'conexion': {
      const jugador = buscar(e, accion.jugadorId);
      if (!jugador) return 'no_existe';
      jugador.conectado = accion.conectado;
      revisarConexiones(e, ahora, sinRed);
      return null;
    }
    case 'salir': {
      const jugador = buscar(e, accion.jugadorId);
      if (!jugador) return 'no_existe';
      // Durante la partida el asiento se conserva: salir es desconectarse.
      if (!e.partida || e.partida.fase === 'finPartida') {
        e.jugadores.splice(e.jugadores.indexOf(jugador), 1);
      } else {
        jugador.conectado = false;
      }
      revisarConexiones(e, ahora, sinRed);
      return null;
    }
    case 'expulsar':
      return expulsar(e, accion.jugadorId, ahora, sinRed);
    case 'iniciar': {
      if (e.partida && e.partida.fase !== 'finPartida') return 'en_curso';
      const conectados = e.jugadores.filter((j) => j.conectado).map((j) => j.id);
      if (conectados.length < MIN_JUGADORES) return 'faltan_jugadores';
      for (const jugador of e.jugadores) jugador.puntos = 0;
      if (e.privado.baraja.length === 0) e.privado.baraja = barajar(e.privado.categorias, azar);
      const primero = conectados[Math.floor(azar() * conectados.length)]!;
      nuevaRonda(e, 1, conectados, primero, ahora);
      return null;
    }
    case 'detener': {
      if (!e.partida || e.partida.pausaDesde === null) return 'en_curso';
      detenerPartida(e);
      return null;
    }
    case 'jugar':
      return jugar(e, accion.jugadorId, accion.turnoId, accion.palabra, ahora);
    case 'impugnar':
      return impugnar(e, accion.jugadorId, accion.jugadaId, ahora);
    case 'votar': {
      const p = e.partida;
      if (p && p.pausaDesde !== null) return 'en_pausa';
      if (!p?.votacion || p.votacion.id !== accion.votoId) return 'ventana_cerrada';
      const jugada = p.jugadas.find((j) => j.id === p.votacion!.jugadaId)!;
      if (!p.orden.includes(accion.jugadorId)) return 'observador';
      if (jugada.autorId === accion.jugadorId) return 'ventana_cerrada';
      if (p.votacion.votaron.includes(accion.jugadorId)) return 'ya_votaste';
      p.votacion.votaron.push(accion.jugadorId);
      e.privado.votos.push({ jugadorId: accion.jugadorId, vale: accion.vale });
      revisarVotacion(e, ahora, sinRed);
      return null;
    }
  }
}

function jugar(
  e: EstadoJuego,
  jugadorId: string,
  turnoId: number,
  texto: string,
  ahora: number,
): Resultado['negado'] {
  const p = e.partida;
  if (!p) return 'no_es_tu_turno';
  if (p.pausaDesde !== null || p.votacion) return 'en_pausa';
  if (p.fase !== 'finPartida' && !p.orden.includes(jugadorId)) return 'observador';
  const turno = p.turno;
  if (!turno || turno.jugadorId !== jugadorId || turno.id !== turnoId) return 'no_es_tu_turno';
  const palabra = limpiarTexto(texto);
  if (!palabra) return 'vacia';
  if (largo(palabra) > MAX_PALABRA) return 'muy_larga';
  const letra = letraInicial(palabra);
  if (!letra) return 'letra_fuera';
  if (p.letras[letra] !== null) return 'letra_usada';
  if (e.privado.rechazadas.includes(claveDePalabra(palabra))) return 'ya_rechazada';

  const jugada: Jugada = {
    id: e.privado.siguienteId++,
    autorId: jugadorId,
    palabra,
    letra,
    restanteMs: Math.max(0, turno.limite - ahora),
    rechazos: turno.rechazos,
    ventanaHasta: ahora + VENTANA_MS,
    estado: 'abierta',
  };
  p.jugadas.push(jugada);
  p.letras[letra] = jugada.id;
  p.turno = null;
  anotar(e, { tipo: 'letra_apagada', letra, jugadorId });
  pasarTurno(e, ahora);
  return null;
}

function impugnar(e: EstadoJuego, jugadorId: string, jugadaId: number, ahora: number): Resultado['negado'] {
  const p = e.partida;
  if (!p) return 'ventana_cerrada';
  if (p.pausaDesde !== null) return 'en_pausa';
  if (p.votacion) return 'voto_en_curso';
  if (!p.orden.includes(jugadorId)) return 'observador';
  const jugada = p.jugadas.find((j) => j.id === jugadaId);
  if (!jugada || jugada.estado !== 'abierta' || jugada.autorId === jugadorId) return 'ventana_cerrada';
  p.votacion = { id: e.privado.siguienteId++, jugadaId, limite: ahora + VOTO_MS, votaron: [] };
  e.privado.votos = [];
  anotar(e, { tipo: 'impugnacion', jugadaId, porId: jugadorId });
  return null;
}

function expulsar(e: EstadoJuego, jugadorId: string, ahora: number, sinRed: boolean): Resultado['negado'] {
  const jugador = buscar(e, jugadorId);
  if (!jugador) return 'no_existe';
  e.jugadores.splice(e.jugadores.indexOf(jugador), 1);
  const p = e.partida;
  if (p && p.fase !== 'finRonda' && p.fase !== 'finPartida') {
    if (p.votacion) {
      const jugada = p.jugadas.find((j) => j.id === p.votacion!.jugadaId)!;
      if (jugada.autorId === jugadorId) {
        aceptarImpugnada(e, p, ahora);
      } else {
        p.votacion.votaron = p.votacion.votaron.filter((id) => id !== jugadorId);
        e.privado.votos = e.privado.votos.filter((v) => v.jugadorId !== jugadorId);
      }
    }
    if (p.vivos.includes(jugadorId)) {
      eliminar(e, p, jugadorId, 'expulsado');
      continuar(e, ahora);
    }
  }
  revisarConexiones(e, ahora, sinRed);
  return null;
}

// --- Tiempo ---

/** Instante en que el turno, las ventanas y la fase están detenidos; `ahora` si corren. */
function reloj(p: Partida, ahora: number): number {
  if (p.votacion) return p.votacion.limite - VOTO_MS;
  return p.pausaDesde ?? ahora;
}

function correr(p: Partida, ms: number): void {
  if (p.turno) p.turno.limite += ms;
  for (const jugada of abiertas(p)) jugada.ventanaHasta += ms;
  if (p.limiteFase !== null) p.limiteFase += ms;
  if (p.votacion) p.votacion.limite += ms;
  if (p.pausaDesde !== null) p.pausaDesde += ms;
}

/** Procesa un solo vencimiento. En un mismo instante, las ventanas van antes que el turno. */
function vencer(e: EstadoJuego, ahora: number): boolean {
  const p = e.partida;
  if (!p) return false;

  if (p.pausaDesde !== null) {
    if (ahora < p.pausaDesde + PAUSA_MS) return false;
    detenerPartida(e);
    return true;
  }
  if (p.fase === 'finPartida') return false;

  if (p.votacion) {
    if (ahora < p.votacion.limite + GRACIA_MS) return false;
    resolverVotacion(e, ahora);
    return true;
  }

  const ventana = abiertas(p)
    .filter((j) => ahora >= j.ventanaHasta + GRACIA_MS)
    .sort((a, b) => a.ventanaHasta - b.ventanaHasta)[0];
  const turnoVencido = p.turno !== null && ahora >= p.turno.limite + GRACIA_MS;

  if (ventana && (!turnoVencido || ventana.ventanaHasta <= p.turno!.limite)) {
    ventana.estado = 'aceptada';
    continuar(e, ahora);
    return true;
  }
  if (turnoVencido) {
    eliminar(e, p, p.turno!.jugadorId, 'tiempo');
    continuar(e, ahora);
    return true;
  }
  if (p.limiteFase !== null && ahora >= p.limiteFase) {
    p.limiteFase = null;
    if (p.fase === 'cuenta') pasarTurno(e, ahora);
    else siguienteRonda(e, p, ahora);
    return true;
  }
  return false;
}

// --- Turnos y rondas ---

function detenerPartida(e: EstadoJuego): void {
  anotar(e, { tipo: 'partida_detenida' });
  e.partida = null;
}

function eliminar(e: EstadoJuego, p: Partida, jugadorId: string, motivo: 'tiempo' | 'rechazos' | 'expulsado'): void {
  p.vivos = p.vivos.filter((id) => id !== jugadorId);
  p.pendientes = p.pendientes.filter((t) => t.jugadorId !== jugadorId);
  if (p.turno?.jugadorId === jugadorId) p.turno = null;
  // Ya no podría reintentar: sus jugadas quedan aceptadas.
  for (const jugada of abiertas(p)) if (jugada.autorId === jugadorId) jugada.estado = 'aceptada';
  anotar(e, { tipo: 'eliminado', jugadorId, motivo });
}

/** Después de cualquier cambio: decide si gana alguien, pasa el turno o se cierra el disco. */
function continuar(e: EstadoJuego, ahora: number): void {
  const p = e.partida;
  if (!p || p.fase === 'finRonda' || p.fase === 'finPartida') return;
  if (p.vivos.length <= 1) {
    pasarTurno(e, ahora);
  } else if (p.fase === 'turno' && !p.turno) {
    pasarTurno(e, ahora);
  } else if (p.fase === 'cierre' && !p.turno && !p.votacion) {
    if (letrasLibres(p) > 0) pasarTurno(e, ahora);
    else if (abiertas(p).length === 0) recargar(e, p, ahora);
  }
}

function pasarTurno(e: EstadoJuego, ahora: number): void {
  const p = e.partida!;
  if (p.vivos.length <= 1) {
    // Queda uno: los turnos normales sobran, pero una palabra rechazada se reintenta antes de ganar.
    p.pendientes = p.pendientes.filter((t) => t.tipo === 'reintento');
    p.limiteFase = null;
    if (p.turno?.tipo === 'reintento' && p.vivos.includes(p.turno.jugadorId)) {
      p.fase = 'turno';
      return;
    }
    p.turno = null;
    if (!reanudar(e, p, ahora)) {
      if (p.vivos.length === 1 && abiertas(p).length > 0) p.fase = 'cierre';
      else ganarRonda(e, p, p.vivos[0] ?? null, ahora);
    }
    return;
  }
  if (letrasLibres(p) === 0) {
    p.turno = null;
    p.fase = 'cierre';
    // Si las ventanas ya cerraron no habrá otro vencimiento que recargue.
    if (abiertas(p).length === 0 && !p.votacion) recargar(e, p, ahora);
    return;
  }
  p.limiteFase = null;
  if (reanudar(e, p, ahora)) return;
  p.fase = 'turno';
  p.cursor = siguienteVivo(p.orden, p.vivos, p.cursor)!;
  p.turno = nuevoTurno(e, p.cursor, 'normal', TURNO_MS, 0, reloj(p, ahora));
}

/** Devuelve el turno al último interrumpido, si hay alguno. */
function reanudar(e: EstadoJuego, p: Partida, ahora: number): boolean {
  const pendiente = p.pendientes.pop();
  if (!pendiente) return false;
  p.fase = 'turno';
  p.turno = { ...pendiente, id: e.privado.siguienteId++, limite: reloj(p, ahora) + pendiente.presupuestoMs };
  return true;
}

function nuevoTurno(
  e: EstadoJuego,
  jugadorId: string,
  tipo: Turno['tipo'],
  presupuestoMs: number,
  rechazos: number,
  desde: number,
): Turno {
  return { id: e.privado.siguienteId++, jugadorId, tipo, presupuestoMs, limite: desde + presupuestoMs, rechazos };
}

function recargar(e: EstadoJuego, p: Partida, ahora: number): void {
  p.categoria = sacarCategoria(e);
  p.letras = discoLibre();
  p.jugadas = [];
  p.turno = null;
  p.pendientes = [];
  p.fase = 'cuenta';
  p.limiteFase = reloj(p, ahora) + CUENTA_MS;
  e.privado.rechazadas = [];
  anotar(e, { tipo: 'recarga' });
}

function ganarRonda(e: EstadoJuego, p: Partida, ganadorId: string | null, ahora: number): void {
  p.votacion = null;
  p.ganadorId = ganadorId;
  const ganador = ganadorId ? buscar(e, ganadorId) : undefined;
  if (ganador) ganador.puntos++;
  anotar(e, { tipo: 'gana_ronda', jugadorId: ganadorId });
  if (ganador && ganador.puntos >= PUNTOS_PARA_GANAR) {
    p.fase = 'finPartida';
    p.pausaDesde = null;
    anotar(e, { tipo: 'gana_partida', jugadorId: ganador.id });
  } else {
    p.fase = 'finRonda';
    p.limiteFase = reloj(p, ahora) + FIN_RONDA_MS;
  }
}

function siguienteRonda(e: EstadoJuego, p: Partida, ahora: number): void {
  const conectados = e.jugadores.filter((j) => j.conectado).map((j) => j.id);
  // Empieza quien sigue al primero de la ronda anterior.
  const desde = p.orden.indexOf(e.privado.primeroId ?? '');
  const primero =
    p.orden.map((_, i) => p.orden[(desde + 1 + i) % p.orden.length]!).find((id) => conectados.includes(id)) ??
    conectados[0]!;
  nuevaRonda(e, p.ronda + 1, conectados, primero, ahora);
}

function nuevaRonda(e: EstadoJuego, ronda: number, orden: string[], primero: string, ahora: number): void {
  e.privado.primeroId = primero;
  e.privado.votos = [];
  e.privado.rechazadas = [];
  e.partida = {
    fase: 'cuenta',
    ronda,
    categoria: sacarCategoria(e),
    orden: [...orden],
    vivos: [...orden],
    // El anterior al primero: así "el siguiente después de cursor" es el primero.
    cursor: orden[(orden.indexOf(primero) - 1 + orden.length) % orden.length]!,
    letras: discoLibre(),
    turno: null,
    pendientes: [],
    jugadas: [],
    limiteFase: ahora + CUENTA_MS,
    votacion: null,
    pausaDesde: null,
    ganadorId: null,
  };
}

// --- Votación ---

function revisarVotacion(e: EstadoJuego, ahora: number, sinRed: boolean): void {
  const p = e.partida;
  // Detenido, los que aún no vuelven parecen ausentes: su voto se espera.
  if (!p?.votacion || p.pausaDesde !== null || sinRed) return;
  const autor = p.jugadas.find((j) => j.id === p.votacion!.jugadaId)!.autorId;
  const esperados = e.jugadores.filter((j) => j.conectado && j.id !== autor && p.orden.includes(j.id));
  // Sin votantes conectados la votación espera a su límite.
  if (esperados.length > 0 && esperados.every((j) => p.votacion!.votaron.includes(j.id))) {
    resolverVotacion(e, ahora);
  }
}

/** Cierra la votación a favor de la palabra y devuelve el tiempo a lo congelado. */
function aceptarImpugnada(e: EstadoJuego, p: Partida, ahora: number): void {
  const congelado = p.votacion!.limite - VOTO_MS;
  const jugada = p.jugadas.find((j) => j.id === p.votacion!.jugadaId)!;
  p.votacion = null;
  e.privado.votos = [];
  jugada.estado = 'aceptada';
  for (const otra of abiertas(p)) otra.ventanaHasta += ahora - congelado;
  if (p.turno) p.turno.limite = ahora + Math.max(MINIMO_REINTENTO_MS, p.turno.limite - congelado);
}

function resolverVotacion(e: EstadoJuego, ahora: number): void {
  const p = e.partida!;
  const { jugadaId, limite } = p.votacion!;
  const votos = [...e.privado.votos];
  const enContra = votos.filter((v) => !v.vale).length;
  const vale = enContra * 2 <= votos.length;
  anotar(e, { tipo: 'voto', jugadaId, vale, votos });

  if (vale) {
    aceptarImpugnada(e, p, ahora);
    continuar(e, ahora);
    return;
  }

  const congelado = limite - VOTO_MS;
  const jugada = p.jugadas.find((j) => j.id === jugadaId)!;
  p.votacion = null;
  e.privado.votos = [];
  jugada.estado = 'rechazada';
  p.letras[jugada.letra] = null;
  e.privado.rechazadas.push(claveDePalabra(jugada.palabra));
  anotar(e, { tipo: 'letra_devuelta', letra: jugada.letra });
  for (const otra of abiertas(p)) otra.ventanaHasta += ahora - congelado;
  podarRechazadas(p);

  const resto = p.turno ? Math.max(MINIMO_REINTENTO_MS, p.turno.limite - congelado) : 0;
  const rechazos = jugada.rechazos + 1;
  if (rechazos >= MAX_RECHAZOS) {
    // No hay reintento: el turno interrumpido sigue como si la palabra hubiera valido.
    if (p.turno) p.turno.limite = ahora + resto;
    eliminar(e, p, jugada.autorId, 'rechazos');
    continuar(e, ahora);
    return;
  }

  if (p.turno) {
    p.pendientes.push({ ...p.turno, presupuestoMs: p.turno.tipo === 'normal' ? TURNO_MS : resto });
  }
  p.fase = 'turno';
  p.limiteFase = null;
  p.turno = nuevoTurno(
    e,
    jugada.autorId,
    'reintento',
    Math.max(MINIMO_REINTENTO_MS, jugada.restanteMs),
    rechazos,
    ahora,
  );
}

// --- Conexiones ---

/** Con menos de dos conectados se congela todo; al volver alguien, se reanuda. */
function revisarConexiones(e: EstadoJuego, ahora: number, sinRed: boolean): void {
  const p = e.partida;
  if (!p || p.fase === 'finPartida') return;
  const conectados = e.jugadores.filter((j) => j.conectado).length;
  if (conectados < MIN_JUGADORES) {
    p.pausaDesde ??= ahora;
    return;
  }
  if (p.pausaDesde !== null) {
    const detenido = ahora - p.pausaDesde;
    correr(p, detenido);
    p.pausaDesde = null;
  }
  revisarVotacion(e, ahora, sinRed);
}

// --- Utilidades ---

function buscar(e: EstadoJuego, id: string) {
  return e.jugadores.find((j) => j.id === id);
}

function abiertas(p: Partida): Jugada[] {
  return p.jugadas.filter((j) => j.estado === 'abierta');
}

function letrasLibres(p: Partida): number {
  return LETRAS.filter((letra) => p.letras[letra] === null).length;
}

function discoLibre(): Record<Letra, number | null> {
  return Object.fromEntries(LETRAS.map((letra) => [letra, null])) as Record<Letra, number | null>;
}

function podarRechazadas(p: Partida): void {
  const rechazadas = p.jugadas.filter((j) => j.estado === 'rechazada');
  const sobran = new Set(rechazadas.slice(0, -MAX_RECHAZADAS_VISIBLES));
  p.jugadas = p.jugadas.filter((j) => !sobran.has(j));
}

function anotar(e: EstadoJuego, datos: DatosSuceso): void {
  e.sucesos = [...e.sucesos, { ...datos, id: e.privado.siguienteId++ }].slice(-MAX_SUCESOS);
}

function barajar(lista: readonly string[], azar: () => number): string[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}

/** No repite hasta agotar la lista; al agotarla vuelve a empezar en el mismo orden. */
function sacarCategoria(e: EstadoJuego): string {
  return e.privado.baraja[e.privado.siguienteCarta++ % e.privado.baraja.length]!;
}
