// Lo que se guarda de una sala para que otro navegador, o el mismo más tarde, siga dirigiéndola.
import * as v from 'valibot';
import { UBICACIONES } from '../ubicacion';
import type { JuegoDeSala, TiposDeJuego } from './juego';
import { Foto, id, numero, texto } from './mensajes';

/** Las reglas repiten este tope. */
export const MAX_COPIA = 65_536;

const cuenta = texto(128);
const cuentas = v.array(cuenta);
const campos = {
  /** El reloj de la sala al guardar: sigue desde ahí. */
  reloj: numero,
  titulo: texto(120),
  ubicacion: v.picklist(UBICACIONES),
  /** La huella, nunca la clave. */
  clave: v.nullable(texto(64)),
  enLobby: v.boolean(),
  entradaAbierta: v.boolean(),
  anfitrionId: id,
  asientos: v.array(v.strictObject({ id, cuenta, foto: v.optional(Foto) })),
  vetados: cuentas,
  mirones: cuentas,
};
/** `v` es el protocolo del juego: distingue el juego y la versión. */
export type CopiaDeSala<E> = v.InferOutput<v.StrictObjectSchema<typeof campos, undefined>> & { v: number; motor: E };

export const esquemaDeCopia = <T extends TiposDeJuego>(juego: Pick<JuegoDeSala<T>, 'guardado' | 'version'>) =>
  v.strictObject({ ...campos, v: v.literal(juego.version), motor: juego.guardado }) as unknown as v.GenericSchema<
    unknown,
    CopiaDeSala<T['estado']>
  >;
