// Lo que recuerda el celular. Si no hay almacenamiento o está dañado, se juega igual.
import * as v from 'valibot';
import { limpiarTexto } from '../../texto';
import { IDS } from './motor/categorias';
import { AJUSTES, conNombres, DEBATES, errorDeNombre, MAX_JUGADORES, MIN_JUGADORES, topeImpostores, type Ajustes, type Ronda } from './motor/motor';

const AJUSTES_GUARDADOS = 'impostor-ajustes';
const USADAS = 'impostor-usadas';
const RONDA = 'impostor-ronda';

const nombres = (minimo: number) =>
  v.pipe(
    v.array(v.string()),
    v.minLength(minimo),
    v.maxLength(MAX_JUGADORES),
    v.check((lista) => lista.every((n, i) => n === limpiarTexto(n) && errorDeNombre(n, lista, i) === null)),
  );
const entero = v.pipe(v.number(), v.integer(), v.minValue(0));
const categoria = v.picklist(IDS);
const debate = v.picklist(DEBATES);

const esquemaAjustes = v.object({
  v: v.literal(1),
  nombres: nombres(0),
  impostores: v.pipe(entero, v.minValue(1), v.maxValue(3)),
  categorias: v.pipe(v.array(categoria), v.minLength(1)),
  pista: v.boolean(),
  debate,
  sinMantener: v.boolean(),
});
const esquemaUsadas = v.object({ v: v.literal(1), usadas: v.array(v.string()) });
const esquemaRonda = v.pipe(
  v.object({
    v: v.literal(1),
    nombres: nombres(MIN_JUGADORES),
    impostores: v.pipe(v.array(entero), v.minLength(1)),
    categoria,
    palabra: v.pipe(v.string(), v.nonEmpty()),
    pista: v.boolean(),
    empieza: entero,
    fase: v.picklist(['reparto', 'listos', 'debate', 'revelada']),
    turno: entero,
    vista: v.optional(v.boolean()),
    debate,
    fin: v.nullable(v.number()),
  }),
  v.check((r) => {
    const total = r.nombres.length;
    return (
      [...r.impostores, r.empieza, r.turno].every((i) => i < total) &&
      new Set(r.impostores).size === r.impostores.length &&
      r.impostores.length <= topeImpostores(total)
    );
  }),
);

function leer<S extends v.GenericSchema>(donde: () => Storage, clave: string, esquema: S): v.InferOutput<S> | null {
  try {
    const leido = v.safeParse(esquema, JSON.parse(donde().getItem(clave) ?? 'null'));
    return leido.success ? leido.output : null;
  } catch {
    return null;
  }
}
function guardar(donde: () => Storage, clave: string, dato: object | null): void {
  try {
    if (dato) donde().setItem(clave, JSON.stringify({ v: 1, ...dato }));
    else donde().removeItem(clave);
  } catch {
    // Sin almacenamiento o lleno: solo se recuerda mientras dure la página.
  }
}
// Con las cookies bloqueadas, leer `window.localStorage` ya lanza: por eso van como función.
const local = () => localStorage;
const sesion = () => sessionStorage;

export function leerAjustes(): Ajustes {
  const leido = leer(local, AJUSTES_GUARDADOS, esquemaAjustes);
  if (!leido) return AJUSTES;
  const { v: _, ...ajustes } = leido;
  return conNombres(ajustes, ajustes.nombres);
}
export const guardarAjustes = (a: Ajustes) => guardar(local, AJUSTES_GUARDADOS, a);
export const leerUsadas = (): string[] => leer(local, USADAS, esquemaUsadas)?.usadas ?? [];
export const guardarUsadas = (usadas: string[]) => guardar(local, USADAS, { usadas });
export function leerRonda(): Ronda | null {
  const leida = leer(sesion, RONDA, esquemaRonda);
  if (!leida) return null;
  const { v: _, ...ronda } = leida;
  return ronda;
}
export const guardarRonda = (r: Ronda | null) => guardar(sesion, RONDA, r);
