// Qué se ve en cada instante. La partida que llega ya trae el resultado: el guion lo va contando.
// Todo es función de la hora: con la pestaña oculta, al recargar o tras un relevo no hay nada que poner al día.
import { BASE, META, caminaMs, DADO_MS, duraDe, META_MS, VUELVE_MS, type Avance, type Color, type Numero, type Partida, type Suceso } from './motor';

/** Un suceso con su lugar en el reloj de esta pantalla. */
export interface Acto {
  suceso: Suceso;
  inicio: number;
  fin: number;
}

/** Con más atraso que esto no se anima: se salta a cómo quedó. */
const ATRASO_MS = 1_500;

/**
 * Suma los sucesos nuevos. `ahora` es el reloj de esta pantalla y `hora`, el de la sala en ese mismo instante.
 * `entrando`: al entrar o recargar se retoma por donde iba; si no, cada suceso se ve entero desde que llega.
 */
export function programar(previos: readonly Acto[], sucesos: readonly Suceso[], ahora: number, hora: number, entrando: boolean): Acto[] {
  // Lo de la partida anterior ya no se cuenta: desharía jugadas sobre el tablero nuevo.
  const vigentes = sucesos.slice(Math.max(0, sucesos.findLastIndex((s) => s.tipo === 'empieza')));
  const vistos = new Set(previos.map((a) => a.suceso.id));
  let actos = previos.filter((a) => vigentes.some((s) => s.id === a.suceso.id));
  const ultimo = previos.at(-1)?.suceso.id ?? -1;
  for (const suceso of vigentes) {
    if (vistos.has(suceso.id) || suceso.id < ultimo) continue;
    const dura = duraDe(suceso);
    const debia = ahora + suceso.t - hora;
    const libre = actos.at(-1)?.fin ?? -Infinity;
    let inicio = Math.max(debia, libre, entrando ? -Infinity : ahora);
    if (!entrando && inicio - debia > ATRASO_MS) {
      actos = actos.map((a) => (a.fin > ahora ? { ...a, inicio: Math.min(a.inicio, ahora), fin: ahora } : a));
      inicio = ahora - dura;
    }
    actos.push({ suceso, inicio, fin: inicio + dura });
  }
  return actos;
}

export type Gesto = 'quieta' | 'camina' | 'sale' | 'vuelve' | 'llega';

export interface Pose {
  color: Color;
  ficha: number;
  /** Dónde está. En movimiento, de dónde viene y a dónde va. */
  de: Avance;
  a: Avance;
  gesto: Gesto;
  /** De 0 a 1. */
  p: number;
}

export interface Cuadro {
  poses: Pose[];
  /** El último dado: rueda mientras `p` es menor que 1. Nulo antes del primer tiro. */
  dado: { color: Color; n: Numero; semilla: number; p: number } | null;
  /** Lo que se está contando ahora. */
  acto: Acto | null;
  /** Ya no queda nada por contar: se puede tirar o elegir. */
  libre: boolean;
}

export function cuadroEn(partida: Partida, actos: readonly Acto[], ahora: number): Cuadro {
  const fichas = new Map(partida.puestos.map((p) => [p.color, [...p.fichas]]));
  const poner = (color: Color, ficha: number, avance: Avance) => {
    const lista = fichas.get(color);
    if (lista) lista[ficha] = avance;
  };
  // De atrás hacia delante se deshace lo que todavía no se contó.
  const pendientes = actos.filter((a) => a.fin > ahora);
  for (const { suceso: s } of [...pendientes].reverse()) {
    if (s.tipo !== 'mueve') continue;
    poner(s.color, s.ficha, s.de);
    for (const c of s.come) poner(c.color, c.ficha, c.de);
  }
  const poses: Pose[] = [...fichas].flatMap(([color, lista]) =>
    lista.map((avance, ficha) => ({ color, ficha, de: avance, a: avance, gesto: 'quieta' as const, p: 1 })),
  );
  const acto = pendientes[0] && pendientes[0].inicio <= ahora ? pendientes[0] : null;
  if (acto?.suceso.tipo === 'mueve') mover(poses, acto.suceso, ahora - acto.inicio);

  const tiro = actos.findLast((a) => a.suceso.tipo === 'dado' && a.inicio <= ahora);
  const s = tiro?.suceso;
  return {
    poses,
    dado: s?.tipo === 'dado' ? { color: s.color, n: s.n, semilla: s.id, p: Math.min(1, (ahora - tiro!.inicio) / DADO_MS) } : null,
    acto,
    libre: pendientes.length === 0,
  };
}

function mover(poses: Pose[], s: Extract<Suceso, { tipo: 'mueve' }>, van: number): void {
  const pose = (color: Color, ficha: number) => poses.find((p) => p.color === color && p.ficha === ficha);
  const camina = caminaMs(s);
  // Quien se fue a media jugada ya no tiene fichas.
  const mia = pose(s.color, s.ficha);
  if (!mia) return;
  if (van < camina) {
    Object.assign(mia, { de: s.de, a: s.a, gesto: s.de === BASE ? 'sale' : 'camina', p: van / camina });
    return;
  }
  Object.assign(mia, { de: s.a, a: s.a });
  if (s.a === META && van < camina + META_MS) Object.assign(mia, { gesto: 'llega', p: (van - camina) / META_MS });
  for (const c of s.come) {
    const vuelta = pose(c.color, c.ficha);
    const p = Math.min(1, (van - camina) / VUELVE_MS);
    if (vuelta) Object.assign(vuelta, p < 1 ? { de: c.de, a: BASE, gesto: 'vuelve', p } : { de: BASE, a: BASE });
  }
}
