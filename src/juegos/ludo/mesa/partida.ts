// La partida del modo mesa: las mismas reglas del motor, sin sala ni reloj, guardada en el equipo.
import * as v from 'valibot';
import { azarCripto } from '../../../azar';
import { TONOS } from '../escena/colores';
import { aplicar, crearEstado, type Accion, type Color, type EstadoLudo, type Largo, type Modo } from '../motor';
import { Guardado } from '../red/mensajes';

export const CLAVE = 'jdm:ludo:mesa';
export const LARGO_DE_NOMBRE = 12;

export interface Jugador {
  /** Vacío: se llama como su color. */
  nombre: string;
  /** El color es también su lado de la mesa. */
  color: Color;
}

export interface Armado {
  jugadores: Jugador[];
  modo: Modo;
  largo: Largo;
}

const contexto = () => ({ ahora: Date.now(), azar: azarCripto });

export function crearPartida({ jugadores, modo, largo }: Armado): EstadoLudo {
  let estado = crearEstado({ modo, largo, segundos: null });
  const hacer = (accion: Accion) => (estado = aplicar(estado, accion, contexto()).estado);
  jugadores.forEach(({ nombre, color }, i) => hacer({ tipo: 'unir', jugadorId: `m${i}`, apodo: nombre.trim() || TONOS[color].nombre }));
  jugadores.forEach(({ color }, i) => hacer({ tipo: 'acomodar', jugadorId: 'm0', quien: `m${i}`, color }));
  hacer({ tipo: 'iniciar' });
  return estado;
}

/** Tirar o mover por quien tiene el turno. Nulo si ya no vale: un toque repetido trae un turno que pasó. */
export function jugarEnMesa(estado: EstadoLudo, accion: { tipo: 'tirar'; turnoId: number } | { tipo: 'mover'; turnoId: number; ficha: number }): EstadoLudo | null {
  const turno = estado.partida?.turno;
  if (!turno) return null;
  const { jugadorId } = estado.partida!.puestos.find((p) => p.color === turno.color)!;
  // Aquí no hay reloj que correr: sin esto, el motor tomaría el rato pensando como un corte y retrasaría la animación.
  const sinHueco = { ...estado, privado: { ...estado.privado, revisado: null } };
  const { estado: nuevo, negado } = aplicar(sinHueco, { ...accion, jugadorId }, contexto());
  return negado ? null : nuevo;
}

/** Con qué se armó, para repetirla o cambiar algo. */
export const armadoDe = ({ jugadores, opciones }: EstadoLudo): Armado => ({
  jugadores: jugadores.map(({ apodo, color }) => ({ nombre: apodo === TONOS[color].nombre ? '' : apodo, color })),
  modo: opciones.modo,
  largo: opciones.largo,
});

const Guardada = v.strictObject({ v: v.literal(1), guardado: v.number(), estado: Guardado });

/** En la mesa nadie se va: además de coherente (lo mira `Guardado`), hay partida y cada puesto tiene a su jugador. */
const entera = ({ partida, jugadores }: EstadoLudo): boolean =>
  !!partida && partida.puestos.every((p) => jugadores.some((j) => j.id === p.jugadorId && j.color === p.color));

/** La hora para el guion. Si el reloj del equipo se atrasó, no puede ser menor que la de lo ya pasado. */
export const horaDe = ({ sucesos }: EstadoLudo): number => Math.max(Date.now(), sucesos.at(-1)?.t ?? 0);

/** La partida a medias o recién terminada. Lo dañado o de otra versión se descarta. */
export function leerPartida(): EstadoLudo | null {
  try {
    const texto = localStorage.getItem(CLAVE);
    if (texto === null) return null;
    const leido = v.safeParse(Guardada, JSON.parse(texto));
    if (leido.success && entera(leido.output.estado)) return leido.output.estado;
  } catch {
    // Sin almacenamiento o con algo que no es JSON: se empieza de cero.
  }
  borrarPartida();
  return null;
}

export function guardarPartida(estado: EstadoLudo): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ v: 1, guardado: Date.now(), estado }));
  } catch {
    // Sin almacenamiento se juega igual; solo no se podrá retomar.
  }
}

export function borrarPartida(): void {
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    // Nada que borrar.
  }
}
