// Todo lo que la partida dice en palabras: cartas, jugadas posibles y lo que ya pasó.
import { nombreDeCarta, ORGANOS, TRATAMIENTOS } from '../arte/nombres';
import { estadoDe, type EstadoOrgano } from '../arte/Organo';
import {
  atacaAOtros,
  cartaDe,
  MAX_JUGADORES,
  colorDe,
  sanos,
  SANOS_PARA_GANAR,
  type CartaId,
  type MotivoLocal,
  type MotivoNegado,
  type Objetivo,
  type Pila,
  type PuestoPublico,
  type Segundos,
  type Suceso,
} from '../motor';
import type { VistaBichos } from '../red/mensajes';

export const ESTADOS: Record<EstadoOrgano, string> = {
  libre: 'libre',
  infectado: 'infectado',
  vacunado: 'vacunado',
  inmunizado: 'inmunizado',
};

export const NEGADOS: Record<MotivoNegado | MotivoLocal, string> = {
  no_es_tu_turno: 'Ya no es tu turno.',
  no_tienes_esa_carta: 'Esa carta ya no está en tu mano.',
  jugada_invalida: 'Esa jugada ya no se puede hacer. Elige otra.',
  sala_llena: 'La sala está llena.',
  faltan_jugadores: 'Faltan jugadores.',
  en_curso: 'La partida ya empezó.',
  no_existe: 'Esa persona ya no está.',
  sin_senal: 'Sin conexión: espera un momento.',
};

/** Quien salió ya no está en la lista: su nombre queda en el suceso `salio`. */
export function apodoDe(estado: VistaBichos, id: string): string {
  const jugador = estado.jugadores.find((j) => j.id === id);
  if (jugador) return jugador.apodo;
  const salida = estado.sucesos.find((s) => s.tipo === 'salio' && s.jugadorId === id);
  return salida?.tipo === 'salio' ? salida.apodo : 'Alguien';
}

export const organoDe = (id: CartaId) => ORGANOS[colorDe(id)].toLowerCase();

export const nombreDePila = (pila: Pila) => `${ORGANOS[colorDe(pila[0]!)]}, ${ESTADOS[estadoDe(pila)]}`;

const lista = (nombres: string[]) =>
  nombres.length < 2 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;

/** «a» delante de «el órgano de Ana» se escribe «al». */
const al = (grupo: string) => (grupo.startsWith('el ') ? `al ${grupo.slice(3)}` : `a ${grupo}`);

const cuantasCartas = (n: number) => (n === 1 ? '1 carta' : `${n} cartas`);

export function contarSuceso(s: Suceso, estado: VistaBichos, yo: string | null): string {
  const quien = (id: string) => apodoDe(estado, id);
  const de = (organo: CartaId, dueno: string) => {
    if (dueno === yo) return `tu ${organoDe(organo)}`;
    // Un bicho frenado puede acabar en quien lo jugó.
    return 'jugadorId' in s && dueno === s.jugadorId && s.tipo === 'bicho'
      ? `su propio ${organoDe(organo)}`
      : `el ${organoDe(organo)} de ${quien(dueno)}`;
  };
  switch (s.tipo) {
    case 'empieza':
      return `Empieza ${quien(s.jugadorId)}`;
    case 'organo':
      return `${quien(s.jugadorId)} puso un ${organoDe(s.organo)}`;
    case 'bicho': {
      const organo = de(s.organo, s.duenoId);
      const que = { infecta: `infectó ${organo}`, quita: `quitó la vacuna ${al(organo)}`, destruye: `destruyó ${organo}` };
      return `${quien(s.jugadorId)} ${que[s.efecto]}${s.fuerte ? ' con un bicho mutante' : ''}`;
    }
    case 'medicina': {
      const que = { vacuna: 'vacunó', cura: 'curó', inmuniza: 'inmunizó' }[s.efecto];
      return `${quien(s.jugadorId)} ${que} su ${organoDe(s.organo)}${s.fuerte ? ' con una megamedicina' : ''}`;
    }
    case 'ladron':
      return `${quien(s.jugadorId)} jugó ${TRATAMIENTOS.ladron}: se llevó ${de(s.organo, s.duenoId)}`;
    case 'trasplante':
      return `${quien(s.jugadorId)} jugó ${TRATAMIENTOS.trasplante}: ${de(s.organos[0], s.duenos[0])} por ${de(s.organos[1], s.duenos[1])}`;
    case 'error':
      return `${quien(s.jugadorId)} jugó ${TRATAMIENTOS.error}: cambió su cuerpo con el de ${quien(s.duenoId)}`;
    case 'contagio': {
      const duenos = [...new Set(s.movidos.map((m) => m.duenoId))].map(quien);
      const cuantos = s.movidos.length === 1 ? '1 bicho' : `${s.movidos.length} bichos`;
      return `${quien(s.jugadorId)} estornudó: ${cuantos} a ${lista(duenos)}`;
    }
    case 'guante':
      return `${quien(s.jugadorId)} gritó ${TRATAMIENTOS.guante} Los demás cambian sus cartas y pierden el turno`;
    case 'viti': {
      const cura = s.organo === null ? '' : ` Se fue el bicho de su ${organoDe(s.organo)}.`;
      const hasta = s.jugadorId === yo ? 'tu turno' : 'su turno';
      return `Shhh… ${quien(s.jugadorId)} jugó ${TRATAMIENTOS.viti}.${cura} Nadie puede atacar hasta ${hasta}`;
    }
    case 'burbuja':
      return `${quien(s.jugadorId)} usó una ${TRATAMIENTOS.burbuja} contra ${nombreDeCarta(cartaDe(s.carta))}`;
    case 'frasco':
      return `${quien(s.jugadorId)} metió al frasco el bicho de su ${organoDe(s.organo)}`;
    case 'cafecito':
      return `${quien(s.jugadorId)} se tomó un ${TRATAMIENTOS.cafecito}: puede jugar dos cartas más`;
    case 'trueque':
      return `${quien(s.jugadorId)} jugó ${TRATAMIENTOS.trueque}: cambió sus cartas con las de ${quien(s.duenoId)}`;
    case 'sin_efecto':
      return `${nombreDeCarta(cartaDe(s.carta))} de ${quien(s.jugadorId)} no hizo nada`;
    case 'descarte':
      return `${quien(s.jugadorId)} descartó ${cuantasCartas(s.cuantas)}`;
    case 'tiempo':
      return `Se le acabó el tiempo a ${quien(s.jugadorId)}${s.sinDescarte ? '' : ': descartó una al azar'}`;
    case 'volteo':
      return 'Se dio vuelta el descarte';
    case 'sin_cartas':
      return `${quien(s.jugadorId)} no tiene cartas y pasa`;
    case 'salio':
      return `${s.apodo} salió: sus cartas van al descarte`;
    case 'gana':
      return `¡${lista(s.ganadores.map(quien))} gana!`;
    case 'partida_detenida':
      return 'La partida se detuvo: faltan jugadores';
  }
}

export function queHace(carta: CartaId): string {
  const datos = cartaDe(carta);
  if (datos.tipo === 'tratamiento') {
    return {
      contagio: 'Pasa los bichos de tus órganos a órganos libres de los demás.',
      ladron: 'Te llevas un órgano de otra persona, si no es inmune y no tienes su color.',
      trasplante: 'Intercambia un órgano entre dos jugadores, tú incluido o no.',
      guante: 'Los demás descartan sus cartas, roban otras y pierden el turno.',
      error: 'Cambias tu cuerpo entero con el de otra persona.',
      viti: 'Shhh, Viti duerme: se va un bicho de tu cuerpo y nadie puede atacar a nadie hasta tu próximo turno.',
      burbuja: 'Anula sobre ti la carta de otra persona. Se usa en su turno, mientras la carta va en camino.',
      trueque: 'Cambias tus cartas con las de otra persona y puedes jugar una de las que recibes.',
      cafecito: 'Juegas hasta dos cartas más en este turno.',
      frasco: 'Saca del juego un bicho de tu cuerpo, también uno mutante.',
    }[datos.cual];
  }
  const color = datos.color === 'multi' ? 'cualquier color' : `color ${datos.color}`;
  if (datos.tipo === 'organo') {
    return datos.color === 'gris'
      ? 'Va en tu cuerpo. No le entran bichos ni medicinas.'
      : `Va en tu cuerpo. Ganas con ${SANOS_PARA_GANAR} órganos sanos de distinto color.`;
  }
  if (datos.fuerte) {
    return datos.tipo === 'bicho'
      ? `Como un bicho contra órganos de ${color}, pero una medicina corriente no lo cura.`
      : `Para tus órganos de ${color}: cura cualquier bicho y, con una sola, deja inmune uno libre o vacunado.`;
  }
  if (datos.tipo === 'bicho') {
    return `Contra órganos ajenos de ${color}: infecta, quita la vacuna o, si ya está infectado, lo destruye.`;
  }
  return `Para tus órganos de ${color}: cura, vacuna o, con dos, lo vuelve inmune.`;
}

/** Por qué una carta sin jugada posible no se puede usar ahora. */
export function porQueNo(carta: CartaId, estado: VistaBichos, yo: string | null): string {
  const tregua = estado.partida?.tregua;
  if (tregua && atacaAOtros(carta)) {
    const hasta = tregua === yo ? 'tu turno' : `el turno de ${apodoDe(estado, tregua)}`;
    return `Shhh… Viti duerme. Nadie puede atacar hasta ${hasta}.`;
  }
  const datos = cartaDe(carta);
  const partida = estado.partida;
  if (partida?.aire) return 'La carta anterior todavía va en camino.';
  if (partida?.paso?.tipo === 'redirige') {
    return `Primero elige otro objetivo para ${nombreDeCarta(cartaDe(partida.paso.carta))}.`;
  }
  if (partida?.paso && datos.tipo === 'tratamiento' && (datos.cual === 'cafecito' || datos.cual === 'trueque')) {
    return 'No se puede encadenar con la jugada que estás haciendo.';
  }
  if (datos.tipo === 'tratamiento') {
    return {
      contagio: 'No tienes bichos que puedan pasar a un órgano libre de otra persona.',
      ladron: 'No hay órganos que puedas llevarte: son inmunes o ya tienes ese color.',
      trasplante: 'No hay dos órganos que se puedan intercambiar.',
      guante: 'Nadie más tiene cartas.',
      error: 'Todavía no hay órganos que cambiar.',
      // Siempre se puede jugar.
      viti: '',
      burbuja: 'Se usa cuando la carta de otra persona va contra ti.',
      trueque: 'Nadie más tiene cartas.',
      cafecito: 'No te quedan otras cartas que jugar.',
      frasco: 'No tienes órganos infectados.',
    }[datos.cual];
  }
  if (datos.tipo === 'organo') return `Ya tienes un ${organoDe(carta)}.`;
  if (datos.tipo === 'bicho') return 'Nadie tiene un órgano que este bicho pueda atacar.';
  return 'No tienes un órgano que esta medicina pueda ayudar.';
}

const pilaDe = (puestos: readonly PuestoPublico[], organo: CartaId) => {
  for (const puesto of puestos) {
    const pila = puesto.cuerpo.find((p) => p[0] === organo);
    if (pila) return { puesto, pila };
  }
  return null;
};

/** Lo que va a pasar si se confirma, con nombres. Solo para objetivos ya válidos. */
export function vaAPasar(estado: VistaBichos, yo: string, carta: CartaId, objetivo?: Objetivo): string {
  const { puestos } = estado.partida!;
  const mio = puestos.find((p) => p.id === yo)!;
  const datos = cartaDe(carta);
  const quien = (id: string) => apodoDe(estado, id);
  const elDe = (organo: CartaId) => {
    const dueno = pilaDe(puestos, organo)!.puesto.id;
    return dueno === yo ? `tu ${organoDe(organo)}` : `el ${organoDe(organo)} de ${quien(dueno)}`;
  };
  const conUnoMas = sanos(mio.cuerpo) + 1;
  const ganas = conUnoMas >= SANOS_PARA_GANAR ? ' ¡Con esto ganas!' : '';
  const mayuscula = (t: string) => t[0]!.toUpperCase() + t.slice(1);

  if (datos.tipo === 'organo') {
    return `Pones un ${organoDe(carta)}: tendrás ${conUnoMas} de ${SANOS_PARA_GANAR} sanos.${ganas}`;
  }
  if (datos.tipo === 'tratamiento' && datos.cual === 'viti') {
    const tregua = 'nadie puede atacar a nadie hasta tu próximo turno.';
    if (!objetivo || !('organo' in objetivo)) return `Shhh… ${tregua}`;
    return `Se va el bicho de ${elDe(objetivo.organo)} y ${tregua}${ganas}`;
  }
  if (datos.tipo === 'tratamiento') {
    if (datos.cual === 'cafecito') return 'Podrás jugar hasta dos cartas más.';
    if (datos.cual === 'trueque' && objetivo && 'jugador' in objetivo) {
      return `Cambias tus cartas con las de ${quien(objetivo.jugador)}.`;
    }
    if (datos.cual === 'frasco' && objetivo && 'organo' in objetivo) {
      return `Metes al frasco el bicho de ${elDe(objetivo.organo)}: sale del juego.${ganas}`;
    }
  }
  if (objetivo && 'organo' in objetivo) {
    const estadoActual = estadoDe(pilaDe(puestos, objetivo.organo)!.pila);
    const el = elDe(objetivo.organo);
    if (datos.tipo === 'bicho') {
      if (estadoActual === 'libre') return `Infectas ${el}.`;
      if (estadoActual === 'vacunado') return `Le quitas la vacuna ${al(el)}.`;
      return `Destruyes ${el}: va al descarte.`;
    }
    if (datos.tipo === 'medicina') {
      if (estadoActual === 'infectado') return `Curas ${el}.${ganas}`;
      return estadoActual === 'libre' && !datos.fuerte ? `Vacunas ${el}.` : `Vuelves inmune ${el}: ya no se puede infectar, robar ni intercambiar solo.`;
    }
    const llega = estadoActual === 'infectado' ? ' Llega infectado.' : ganas;
    return `Te llevas ${el}.${llega}`;
  }
  if (objetivo && 'organos' in objetivo) {
    const [a, b] = objetivo.organos;
    const [duenoA, duenoB] = [pilaDe(puestos, a)!.puesto.id, pilaDe(puestos, b)!.puesto.id];
    const a_ = (id: string) => (id === yo ? 'a ti' : `a ${quien(id)}`);
    return `${mayuscula(elDe(a))} pasa ${a_(duenoB)} y ${elDe(b)} pasa ${a_(duenoA)}.`;
  }
  if (objetivo && 'jugador' in objetivo) {
    const rival = puestos.find((p) => p.id === objetivo.jugador)!;
    return `Cambias tu cuerpo con el de ${quien(rival.id)}: tú quedas con ${sanos(rival.cuerpo)} sanos y ${quien(rival.id)} con ${sanos(mio.cuerpo)}.`;
  }
  if (objetivo && 'reparto' in objetivo) {
    const frases = objetivo.reparto.map(([bicho, organo]) => `el ${nombreDeCarta(cartaDe(bicho)).toLowerCase()} ${al(elDe(organo))}`);
    return `Pasas ${lista(frases)}.`;
  }
  const rivales = puestos.filter((p) => p.id !== yo).map((p) => quien(p.id));
  // Todos los nombres no caben, y ya se sabe quiénes son.
  const quienes = rivales.length > 2 ? 'Los demás' : lista(rivales);
  return `${quienes} ${rivales.length === 1 ? 'pierde' : 'pierden'} sus cartas y el turno. Vuelves a jugar tú.`;
}

export const nombreDeTiempo = (segundos: Segundos) => (segundos === null ? 'Sin límite' : `${segundos} segundos`);

export const BICHOS = { nombre: 'BICHOS', cupo: MAX_JUGADORES };

// --- Expansión: la carta en el aire y las jugadas de varios pasos ---

export const FRENAR = 'Frenar';
export const TERMINAR = 'Terminar';

/** Igual para todos, tengan o no una Burbuja. Null si no hay nada en el aire. */
export function textoEnElAire(estado: VistaBichos, yo: string | null): string | null {
  const aire = estado.partida?.aire;
  if (!aire) return null;
  const quien = aire.jugadorId === yo ? 'Jugaste' : `${apodoDe(estado, aire.jugadorId)} jugó`;
  return `${quien} ${nombreDeCarta(cartaDe(aire.carta))}. La carta va en camino.`;
}

/** Qué le queda por hacer a quien tiene el turno. Null en un turno corriente. */
export function textoDelPaso(estado: VistaBichos, yo: string | null): string | null {
  const paso = estado.partida?.paso;
  const turno = estado.partida?.turno;
  if (!paso || !turno || estado.partida?.aire) return null;
  const mio = turno.jugadorId === yo;
  const quien = apodoDe(estado, turno.jugadorId);
  if (paso.tipo === 'redirige') {
    const carta = nombreDeCarta(cartaDe(paso.carta));
    return mio ? `Frenaron tu ${carta}. Elige otro objetivo.` : `${quien} busca otro objetivo para ${carta}.`;
  }
  if (paso.tipo === 'trueque') {
    return mio ? 'Puedes jugar una de las cartas que recibiste, o terminar.' : `${quien} mira sus cartas nuevas.`;
  }
  const quedan = paso.quedan === 1 ? '1 carta más' : '2 cartas más';
  return mio ? `Cafecito: puedes jugar ${quedan}, o terminar.` : `${quien} sigue jugando con su Cafecito.`;
}
