// La fotografía de la versión básica: partidas grabadas antes de Viti y de la expansión, que sin Viti
// tienen que salir idénticas paso a paso. Solo se comparan los campos que existían al grabarlas.
//
// El archivo NO se vuelve a grabar para que la prueba pase: si falla, cambió la versión básica.
// Grabarlo pide borrarlo a mano y correr con GRABAR_FOTO=1.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  aplicar,
  avanzar,
  cartaDe,
  crearEstado,
  jugadasValidas,
  type Accion,
  type CartaId,
  type EstadoBichos,
  type MotivoLocal,
  type MotivoNegado,
  type Objetivo,
  type Opciones,
  type Segundos,
} from '../src/juegos/bichos/motor';
import { semilla } from './bichos-apoyo';

const ARCHIVO = fileURLToPath(new URL('./fijos/bichos-basico.json', import.meta.url));
/** Cada cuántos pasos se guarda el resumen entero, para poder ver qué cambió. */
const ENTERO_CADA = 60;

/** Una acción, el reloj corriendo hasta que cambie el turno, o un anfitrión que despierta. */
type Orden = Accion | 'reloj' | 'despierta';
/** [hora, orden, huella del resumen, resumen entero de vez en cuando] */
type Paso = [number, Orden, string, unknown?];
interface Grabada {
  segundos: Segundos;
  semilla: number;
  pasos: Paso[];
}

const publicos = (e: EstadoBichos) =>
  e.partida!.puestos.map((p) => ({ ...p, cartas: e.privado.manos[p.id]!.length }));

const legible = (o: Opciones) =>
  o.tipo === 'reparto' ? { ...o, destinos: [...o.destinos], propuesto: [...o.propuesto] } : o;

/** Campo por campo: lo que se agregue después no se compara. */
function resumen(e: EstadoBichos, negado: MotivoNegado | MotivoLocal | null) {
  const p = e.partida;
  const { manos, mazo, descarte, siguienteId, revisado } = e.privado;
  const turno = p?.turno ?? null;
  return {
    version: e.version,
    jugadores: e.jugadores,
    partida: p && {
      fase: p.fase,
      puestos: p.puestos.map(({ id, cuerpo }) => ({ id, cuerpo })),
      turno: p.turno,
      ganadores: p.ganadores,
    },
    privado: { manos, mazo, descarte, siguienteId, revisado },
    sucesos: e.sucesos,
    negado,
    jugadas: turno
      ? manos[turno.jugadorId]!.map((c) => legible(jugadasValidas(publicos(e), turno.jugadorId, c as number as CartaId)))
      : [],
  };
}

/** Con las claves en orden: la huella no depende de cómo se armó cada objeto. */
const ordenado = (_: string, x: unknown) =>
  typeof x === 'object' && x !== null && !Array.isArray(x)
    ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)))
    : x;
const texto = (x: unknown) => JSON.stringify(x, ordenado);
const huella = (x: unknown) => createHash('sha1').update(texto(x)).digest('hex').slice(0, 12);

/** El motor con su reloj y su azar: grabar y reproducir pasan por aquí. */
function mesa(segundos: Segundos, caso: number) {
  const azar = semilla(caso);
  let e = crearEstado(segundos, { expansion: false, viti: false });
  return {
    estado: () => e,
    hacer(ahora: number, orden: Orden): { ahora: number; negado: MotivoNegado | MotivoLocal | null } {
      if (orden === 'reloj') {
        const turno = e.partida!.turno!.id;
        while (e.partida?.turno?.id === turno) {
          ahora += 1500;
          e = avanzar(e, { ahora, azar });
        }
        return { ahora, negado: null };
      }
      if (orden === 'despierta') {
        e = avanzar(e, { ahora, azar });
        return { ahora, negado: null };
      }
      const r = aplicar(e, orden, { ahora, azar });
      e = r.estado;
      return { ahora, negado: r.negado };
    },
  };
}

// --- Grabar ---

function objetivos(o: Opciones): (Objetivo | undefined)[] {
  switch (o.tipo) {
    case 'ninguna':
      return [];
    case 'directa':
      return [undefined];
    case 'organo':
      return o.organos.map((organo) => ({ organo }));
    case 'pareja':
      return o.parejas.map((organos) => ({ organos }));
    case 'jugador':
      return o.jugadores.map((jugador) => ({ jugador }));
    case 'reparto':
      return [{ reparto: [...o.propuesto] }];
  }
}

function grabar(n: number, caso: number, segundos: Segundos, descartes: number, vistos: Set<string>): Grabada {
  const azar = semilla(caso * 7919);
  const elegir = <T>(lista: readonly T[]) => lista[Math.floor(azar() * lista.length)]!;
  const m = mesa(segundos, caso);
  const pasos: Paso[] = [];
  let ahora = 0;
  let ultimo: unknown;
  const paso = (orden: Orden) => {
    const hecho = m.hacer(ahora, orden);
    const antes = ahora;
    ahora = hecho.ahora;
    ultimo = resumen(m.estado(), hecho.negado);
    pasos.push([antes, orden, huella(ultimo), ...(pasos.length % ENTERO_CADA === 0 ? [ultimo] : [])] as Paso);
    if (hecho.negado) vistos.add('negado');
    for (const s of m.estado().sucesos) vistos.add(s.tipo);
  };
  for (let i = 0; i < n; i++) paso({ tipo: 'unir', jugadorId: `J${i}`, apodo: `J${i}` });
  paso({ tipo: 'iniciar' });
  let llegados = n;

  for (let i = 0; i < 160 && m.estado().partida?.fase === 'turno'; i++) {
    const e = m.estado();
    const { jugadorId, id: turnoId } = e.partida!.turno!;
    const mano = e.privado.manos[jugadorId]! as number[] as CartaId[];
    ahora += 1000;
    const suerte = azar();
    const jugables = mano.flatMap((carta) => {
      const todos = objetivos(jugadasValidas(publicos(e), jugadorId, carta));
      return todos.length ? [{ carta, objetivo: elegir(todos) }] : [];
    });
    const guante = jugables.find(({ carta }) => {
      const datos = cartaDe(carta);
      return datos.tipo === 'tratamiento' && datos.cual === 'guante';
    });
    if (suerte < 0.003 * n) {
      paso({ tipo: azar() < 0.5 ? 'salir' : 'expulsar', jugadorId: elegir(e.jugadores).id });
    } else if (suerte < 0.03 && e.jugadores.length < 6) {
      paso({ tipo: 'unir', jugadorId: `J${llegados}`, apodo: `J${llegados++}` });
    } else if (suerte < 0.05) {
      const j = elegir(e.jugadores);
      paso({ tipo: 'conexion', jugadorId: j.id, conectado: !j.conectado });
    } else if (suerte < 0.08 && segundos !== null) {
      paso('reloj');
    } else if (suerte < 0.09) {
      ahora += 45_000;
      paso('despierta');
    } else if (suerte < 0.14) {
      paso({ tipo: 'jugar', jugadorId, turnoId: turnoId - 1, carta: mano[0]! });
      paso({ tipo: 'jugar', jugadorId, turnoId, carta: elegir(mano), objetivo: { organo: 67 as CartaId } });
    } else if (guante) {
      paso({ tipo: 'jugar', jugadorId, turnoId, ...guante });
    } else if (jugables.length && azar() >= descartes) {
      paso({ tipo: 'jugar', jugadorId, turnoId, ...elegir(jugables) });
    } else {
      paso({ tipo: 'descartar', jugadorId, turnoId, cartas: mano.slice(0, 1 + Math.floor(azar() * mano.length)) });
    }
  }
  const final = pasos.at(-1)!;
  final[3] = ultimo;
  return { segundos, semilla: caso, pasos };
}

/** [jugadores, semilla, segundos, cuánto descarta pudiendo jugar] */
const PARTIDAS: [number, number, Segundos, number][] = [
  [2, 11, 60, 0.05],
  [3, 12, null, 0.05],
  [4, 13, 30, 0.05],
  [5, 14, 90, 0.05],
  [6, 15, null, 0.1],
  [2, 16, null, 0.8],
  [3, 17, 60, 0.6],
  [4, 18, null, 0.6],
  [6, 19, 30, 0.05],
  [4, 23, 60, 0.1],
];

describe('fotografía de la versión básica', () => {
  it.runIf(process.env.GRABAR_FOTO)('graba las partidas (solo si el archivo no está)', () => {
    assert.ok(!existsSync(ARCHIVO), 'La fotografía ya existe: no se vuelve a grabar encima.');
    const vistos = new Set<string>();
    const grabadas = PARTIDAS.map(([n, caso, segundos, descartes]) => grabar(n, caso, segundos, descartes, vistos));
    for (const tipo of ['salio', 'tiempo', 'guante', 'volteo', 'negado', 'gana', 'contagio', 'trasplante', 'ladron', 'error']) {
      assert.ok(vistos.has(tipo), `Ninguna partida grabada tiene «${tipo}»`);
    }
    writeFileSync(ARCHIVO, `[\n${grabadas.map((g) => JSON.stringify(g)).join(',\n')}\n]\n`);
  });

  const grabadas = existsSync(ARCHIVO) ? (JSON.parse(readFileSync(ARCHIVO, 'utf8')) as Grabada[]) : [];

  it('está el archivo con sus partidas', () => {
    expect(grabadas).toHaveLength(PARTIDAS.length);
  });

  it.each(grabadas.map((g, i) => [i, g.pasos.length, g] as const))(
    'la partida %i (%i pasos) sale igual',
    (_, __, g) => {
      const m = mesa(g.segundos, g.semilla);
      g.pasos.forEach(([ahora, orden, marca, entero], n) => {
        const ahoraSale = resumen(m.estado(), null);
        const { negado } = m.hacer(ahora, orden);
        const sale = resumen(m.estado(), negado);
        if (entero !== undefined) assert.deepStrictEqual(JSON.parse(texto(sale)), JSON.parse(texto(entero)), `paso ${n}`);
        if (huella(sale) !== marca) {
          assert.fail(`Cambió el paso ${n} (${JSON.stringify(orden)}).\nAntes: ${texto(ahoraSale)}\nSale: ${texto(sale)}`);
        }
      });
    },
  );
});
