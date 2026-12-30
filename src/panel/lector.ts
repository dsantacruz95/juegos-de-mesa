// Lo que el panel lee de la base. Las reglas solo se lo permiten a la cuenta anotada a mano en `duenos`.
import { endAt, get, onValue, orderByChild, query, ref, startAt, update, type Database } from 'firebase/database';
import * as v from 'valibot';
import { CADUCA_MS, type Ficha, type SalaEnVivo } from '../metricas/forma';
import type { Sesion } from '../sala/firebase/sesion';

/** Una ficha con sus horas: `i`, cuándo empezó, y `f`, cuándo llegó a su final. */
export interface Partida extends Ficha {
  i: number;
  f?: number;
}

/** Cada uno devuelve cómo dejar de leer. `alNegar`: esta cuenta no puede. */
export interface Lector {
  /** Las salas que se renovaron hace poco. */
  ahora(f: (salas: SalaEnVivo[]) => void, alNegar: () => void): () => void;
  /** Las partidas que empezaron desde esa hora, y las que vayan llegando. */
  partidas(desde: number, f: (partidas: Partida[]) => void, alNegar: () => void): () => void;
  conexion(f: (hay: boolean) => void): () => void;
}

const SIN_RESPUESTA_MS = 6_000;
const REVISAR_MS = 30_000;
/** Lo que quedó de salas que nadie cerró. */
const BASURA_MS = 86_400_000;

const id = v.pipe(v.string(), v.regex(/^[a-z]{1,12}$/));
const numero = v.pipe(v.number(), v.finite());
const Viva = v.object({ j: id, n: numero, c: numero, e: v.picklist(['esperando', 'jugando']), ts: numero });
const Jugada = v.object({ j: id, i: numero, f: v.optional(numero), n: numero, o: v.optional(v.string()) });

/** Lo que no se entiende se descarta: lo escriben los navegadores de quienes dirigen salas. */
const leer = <S extends v.GenericSchema>(esquema: S, valor: unknown): v.InferOutput<S>[] =>
  Object.values(valor ?? {}).flatMap((dato) => {
    const leido = v.safeParse(esquema, dato);
    return leido.success ? [leido.output] : [];
  });

export function crearLectorFirebase(sesion: () => Promise<Sesion>): Lector {
  const conBase = (usar: (db: Database) => () => void) => {
    let dejar = () => {};
    let detenido = false;
    // Sin sesión no hay panel: la puerta vuelve a salir sola.
    sesion().then(({ db }) => void (detenido || (dejar = usar(db))), () => {});
    return () => {
      detenido = true;
      dejar();
    };
  };
  return {
    ahora: (f, alNegar) =>
      conBase((db) => {
        const salas = ref(db, 'metricas/ahora');
        let valor: unknown;
        let limpia = false;
        const emitir = () => {
          if (valor === undefined) return;
          const desde = Date.now() - CADUCA_MS;
          f(leer(Viva, valor).filter((s) => s.ts > desde).map(({ ts: _, ...sala }) => sala));
        };
        const limpiar = async () => {
          const viejas = await get(query(salas, orderByChild('ts'), endAt(Date.now() - BASURA_MS)));
          if (viejas.exists()) await update(salas, Object.fromEntries(Object.keys(viejas.val()).map((codigo) => [codigo, null])));
        };
        const revisar = setInterval(emitir, REVISAR_MS);
        const dejar = onValue(
          query(salas, orderByChild('ts'), startAt(Date.now() - CADUCA_MS)),
          (s) => {
            valor = s.val();
            emitir();
            if (limpia) return;
            limpia = true;
            limpiar().catch(() => {});
          },
          alNegar,
        );
        return () => {
          clearInterval(revisar);
          dejar();
        };
      }),

    partidas: (desde, f, alNegar) =>
      conBase((db) => onValue(query(ref(db, 'metricas/partidas'), orderByChild('i'), startAt(desde)), (s) => f(leer(Jugada, s.val())), alNegar)),

    conexion: (f) =>
      conBase((db) => {
        let hubo = false;
        const plazo = setTimeout(() => f(false), SIN_RESPUESTA_MS);
        const dejar = onValue(ref(db, '.info/connected'), (s) => {
          if (s.val() !== true) return void (hubo && f(false));
          hubo = true;
          clearTimeout(plazo);
          f(true);
        });
        return () => {
          clearTimeout(plazo);
          dejar();
        };
      }),
  };
}
