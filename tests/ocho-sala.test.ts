// Lo que pasa en una sala de Ocho locos: cupo, parejas, recarga, relevo, mensajes forzados y tamaños.
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_SUCESOS, type EstadoOcho } from '../src/juegos/ocho-locos/motor';
import { tomarAnfitrion, type Anfitrion, type OpcionesAnfitrion } from '../src/juegos/ocho-locos/red/anfitrion';
import { Cliente } from '../src/juegos/ocho-locos/red/cliente';
import { MensajeAnfitrion, MensajeDeAsiento, VERSION } from '../src/juegos/ocho-locos/red/mensajes';
import { vistaPara } from '../src/juegos/ocho-locos/red/vista';
import { MAX_COPIA } from '../src/sala/nucleo/copia';
import { MAX_HACIA_ANFITRION, MAX_HACIA_CLIENTE } from '../src/sala/nucleo/mensajes';
import { RedMemoria } from '../src/sala/transporte/memoria';
import {
  abrir,
  comprobarCartas,
  invitar,
  montar,
  motorDe,
  semilla,
  vistaDe,
  type Invitado,
  type Montaje,
} from './ocho-apoyo';

let red: RedMemoria;
let salas: Anfitrion[];
let clientes: Cliente[];

beforeEach(() => {
  vi.useFakeTimers();
  red = new RedMemoria({ retraso: () => 20 });
  salas = [];
  clientes = [];
});

afterEach(() => {
  for (const cliente of clientes) cliente.salir();
  for (const sala of salas) sala.cerrar();
  vi.useRealTimers();
});

const pasar = (ms = 300) => vi.advanceTimersByTimeAsync(ms);

async function sala(extra: Partial<OpcionesAnfitrion> = {}): Promise<Anfitrion> {
  const anfitrion = await abrir(red, extra);
  salas.push(anfitrion);
  return anfitrion;
}

async function entrar(a: Anfitrion, apodo: string, extra: object = {}, equipo = red.transporte()) {
  const cliente = invitar(red, a.codigo, apodo, extra, equipo);
  clientes.push(cliente);
  await pasar();
  return cliente;
}

async function sentados(a: Anfitrion, ...apodos: string[]) {
  const lista: Invitado[] = [];
  for (const apodo of apodos) lista.push(await entrar(a, apodo));
  return lista;
}

const idDe = (c: Cliente) => c.vista().jugadorId!;
const estado = (c: Cliente) => c.vista().estado!;
const alDia = (a: Anfitrion, ...lista: Cliente[]) => {
  for (const c of lista) expect(estado(c)).toEqual(vistaDe(a, c.vista().jugadorId));
};

/** Cambia la mesa por una preparada, con los mismos jugadores. */
async function preparar(a: Anfitrion, montaje: (ids: string[]) => Omit<Montaje, 'jugadores'>) {
  const antes = motorDe(a);
  const ids = antes.partida!.puestos;
  const montado = montar({ ...montaje(ids), jugadores: ids });
  Object.assign(antes, {
    partida: montado.partida,
    opciones: montado.opciones,
    privado: { ...montado.privado, siguienteId: 1000, revisado: antes.privado.revisado },
    version: antes.version + 1,
  });
  // El turno montado vence desde ahora, no desde cero.
  const { turno } = montado.partida!;
  if (turno!.limite !== null) turno!.limite += a.tiempoAnfitrion();
  await pasar();
}

describe('cupo y espera', () => {
  it('caben 8, al noveno se le dice que está llena y puede mirar', async () => {
    const tablero = await sala();
    const ocho = await sentados(tablero, 'Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fito', 'Gina', 'Hugo');
    const noveno = await entrar(tablero, 'Iris');
    expect(noveno.vista().rechazo?.motivo).toBe('sala_llena');
    noveno.reintentarEntrada({ mirar: true });
    await pasar();
    expect(noveno.vista()).toMatchObject({ situacion: 'dentro', jugadorId: null });
    expect(tablero.iniciar()).toBeNull();
    await pasar();
    for (const c of ocho) expect(estado(c).mano).toHaveLength(7);
    expect(estado(noveno).mano).toBeNull();
    alDia(tablero, ...ocho, noveno);
  });

  it('en parejas pide 4, 6 u 8, y mezclar cambia las parejas para todos', async () => {
    const ana = await sala({ apodo: 'Ana', opciones: { parejas: true, acumular: true, hastaQueSalga: false, segundos: 30 } });
    const otros = await sentados(ana, 'Beto', 'Caro');
    expect(ana.iniciar()).toBe('faltan_jugadores');
    otros.push(...(await sentados(ana, 'Dani')));
    const antes = ana.estado().jugadores.map((j) => j.apodo);
    expect(ana.mezclar()).toBeNull();
    await pasar();
    expect(ana.estado().jugadores.map((j) => j.apodo)).not.toEqual(antes);
    alDia(ana, ...otros);
    expect(ana.iniciar()).toBeNull();
    await pasar();
    expect(ana.mezclar()).toBe('en_curso');
    expect(estado(otros[0]!).opciones).toMatchObject({ parejas: true });
  });
});

describe('por la red', () => {
  async function partida(extra: Partial<OpcionesAnfitrion> = {}) {
    const tablero = await sala(extra);
    const lista = await sentados(tablero, 'Ana', 'Beto', 'Caro');
    tablero.iniciar();
    await pasar();
    await preparar(tablero, ([a]) => ({
      manos: { [a!]: ['f1', 'l2'] },
      turno: a,
      opciones: { segundos: 30 },
      mazo: ['c9', 'c7', 'c6'],
    }));
    const orden = motorDe(tablero).partida!.puestos.map((id) => lista.find((c) => idDe(c) === id)!);
    return { tablero, orden };
  }

  it('grito, acusación simultánea, pedidos repetidos y fuera de turno', async () => {
    const { tablero, orden } = await partida();
    const [a, b, c] = orden as [Invitado, Invitado, Invitado];
    const negados: string[] = [];
    for (const x of orden) x.alNegado((accion, motivo) => negados.push(`${accion}:${motivo}`));
    const turnoId = estado(a).partida!.turno!.id;
    const carta = estado(a).mano![0]!;

    b.jugar(turnoId, estado(b).mano![0]!);
    c.robar(turnoId);
    await pasar();
    expect(negados).toEqual(['jugar:no_es_tu_turno', 'robar:no_es_tu_turno']);

    a.jugar(turnoId, carta);
    a.jugar(turnoId, carta);
    await pasar();
    expect(negados.at(-1)).toBe('jugar:no_es_tu_turno');
    expect(tablero.estado().partida!.descarte.total).toBe(2);
    const ventana = estado(b).partida!.ventanas[0]!;

    b.acusar(ventana.id);
    c.acusar(ventana.id);
    await pasar();
    expect(negados.at(-1)).toBe('acusar:tarde');
    expect(estado(a).mano).toHaveLength(3);
    expect(tablero.estado().sucesos.filter((s) => s.tipo === 'pillado')).toHaveLength(1);
    a.gritar(ventana.id);
    await pasar();
    expect(negados.at(-1)).toBe('gritar:tarde');
    alDia(tablero, ...orden);
  });

  it('quien recarga recupera mano, turno, castigo, grito y marcador', async () => {
    const { tablero, orden } = await partida();
    const [a, b, c] = orden as [Invitado, Invitado, Invitado];
    motorDe(tablero).marcador = { [idDe(a)]: 2 };
    a.jugar(estado(a).partida!.turno!.id, estado(a).mano![0]!, { ultima: true });
    await pasar();
    const antes = structuredClone(estado(a));
    expect(antes.grite).toBe(true);
    const vuelta = await entrar(tablero, 'da igual', {}, a.equipo);
    expect(a.vista()).toMatchObject({ situacion: 'terminado', fin: 'abierto_en_otra_pestana' });
    expect(estado(vuelta)).toEqual(antes);
    alDia(tablero, vuelta, b, c);
  });

  it('quien se desconecta conserva su puesto y, al vencer, roba y pasa', async () => {
    const { tablero, orden } = await partida();
    const [a, b] = orden as [Invitado, Invitado];
    const id = idDe(a);
    a.equipo.caer();
    await pasar(32_000);
    expect(tablero.estado().jugadores.find((j) => j.id === id)!.conectado).toBe(false);
    expect(tablero.estado().partida!.turno!.jugadorId).toBe(idDe(b));
    expect(tablero.estado().partida!.puestos[0]).toEqual({ id, cartas: 3 });
  });

  it('en el relevo todo queda igual, se puede seguir acusando y el grito dado se conserva', async () => {
    for (const ultima of [false, true]) {
      red = new RedMemoria({ retraso: () => 20 });
      const equipo = red.transporte('tele');
      const { tablero, orden } = await partida({ transport: equipo });
      const [a, b, c] = orden as [Invitado, Invitado, Invitado];
      const manos = () => orden.map((x) => estado(x).mano);
      a.jugar(estado(a).partida!.turno!.id, estado(a).mano![0]!, ultima ? { ultima: true } : {});
      await pasar();
      const antes = structuredClone(estado(b).partida!);
      const quedaban = antes.turno!.limite! - tablero.tiempoAnfitrion();
      const enMano = manos();

      tablero.abandonar();
      await pasar(40_000);
      const nueva = await tomarAnfitrion(tablero.codigo, {
        transport: red.transporte('tele'),
        ahora: Date.now,
        fecha: Date.now,
        azar: semilla(5),
      });
      salas.push(nueva);
      await pasar(20_000 - 15_000);
      const despues = nueva.estado().partida!;
      expect(despues).toMatchObject({
        puestos: antes.puestos,
        color: antes.color,
        sentido: antes.sentido,
        castigo: antes.castigo,
        mazo: antes.mazo,
        descarte: antes.descarte,
      });
      // El reloj no castiga el corte.
      expect(despues.turno!.id).toBe(antes.turno!.id);
      expect(despues.turno!.limite! - nueva.tiempoAnfitrion()).toBeGreaterThan(quedaban - 6_000);
      expect(despues.ventanas).toHaveLength(1);
      expect(manos()).toEqual(enMano);
      expect(estado(a).grite).toBe(ultima);

      c.acusar(despues.ventanas[0]!.id);
      await pasar();
      expect(estado(a).mano).toHaveLength(ultima ? 1 : 3);
      expect(estado(c).mano).toHaveLength(ultima ? enMano[2]!.length + 1 : enMano[2]!.length);
      comprobarCartas(motorDe(nueva));
    }
  });
});

describe('mensajes forzados', () => {
  const jugar = { tipo: 'jugar', turnoId: 1, carta: 5 };
  it.each<[string, unknown]>([
    ['carta negativa', { ...jugar, carta: -1 }],
    ['carta 104', { ...jugar, carta: 104 }],
    ['carta con decimales', { ...jugar, carta: 1.5 }],
    ['carta como texto', { ...jugar, carta: '5' }],
    ['sin carta', { tipo: 'jugar', turnoId: 1 }],
    ['color inventado', { ...jugar, color: 'negro' }],
    ['última en falso', { ...jugar, ultima: false }],
    ['campo de más', { ...jugar, jugadorId: 'otro' }],
    ['robar cuántas', { tipo: 'robar', turnoId: 1, cuantas: 0 }],
    ['ventana como texto', { tipo: 'acusar', ventanaId: '1' }],
    ['mirar en falso', { tipo: 'hola', v: VERSION, apodo: 'x', mirar: false }],
    ['mezclar', { tipo: 'mezclar' }],
    ['iniciar', { tipo: 'iniciar' }],
    ['expulsar', { tipo: 'expulsar', jugadorId: 'x' }],
  ])('el esquema rechaza: %s', (_, mensaje) => {
    expect(v.safeParse(MensajeDeAsiento, mensaje).success).toBe(false);
  });

  it('al tercer mensaje inválido se cierra, sin tocar la partida', async () => {
    const tablero = await sala();
    await sentados(tablero, 'Ana', 'Beto');
    const equipo = red.transporte();
    const promesa = equipo.unirse(tablero.codigo, new AbortController().signal);
    await pasar();
    const enlace = await promesa;
    let cerrado = false;
    enlace.alCerrar(() => (cerrado = true));
    enlace.enviar(JSON.stringify({ tipo: 'hola', v: VERSION, apodo: 'Malo' }));
    await pasar();
    tablero.iniciar();
    await pasar();
    const antes = structuredClone(motorDe(tablero).partida);
    for (const texto of ['{', JSON.stringify({ tipo: 'mezclar' }), 'x'.repeat(5_000)]) {
      expect(cerrado).toBe(false);
      enlace.enviar(texto);
      await pasar();
    }
    expect(cerrado).toBe(true);
    expect(motorDe(tablero).partida).toEqual(antes);
  });
});

describe('tamaños', () => {
  it('con 8 jugadores y las 104 cartas, la vista y la copia caben', () => {
    const ids = Array.from({ length: 8 }, (_, i) => `${i}`.repeat(16));
    const e: EstadoOcho = montar({ jugadores: ids, manos: {}, sobrantes: ids[0] });
    e.jugadores = ids.map((id) => ({ id, apodo: '"'.repeat(16), conectado: false }));
    e.marcador = Object.fromEntries(ids.map((id) => [id, 1_000]));
    e.partida!.ventanas = ids.map((jugadorId, i) => ({
      id: Number.MAX_SAFE_INTEGER - i,
      jugadorId,
      minimo: 1234567.8901234,
      volvio: false,
      acusaron: ids,
    }));
    e.sucesos = Array.from({ length: MAX_SUCESOS }, (_, i) => ({
      id: Number.MAX_SAFE_INTEGER - i,
      tipo: 'gana' as const,
      ganadores: ids,
      por: 'menos_cartas' as const,
    }));
    const datos = {
      codigo: 'ABCDEF',
      titulo: '"'.repeat(30),
      ubicacion: 'otro-oceania' as const,
      conClave: true,
      enLobby: true,
      entradaAbierta: true,
      anfitrionId: ids[0]!,
      fotos: Object.fromEntries(ids.map((id) => [id, `https://lh3.googleusercontent.com/${'a'.repeat(266)}`])),
      quietoEn: 1234567.8901234,
    };
    e.partida!.fase = 'finPartida';
    e.partida!.turno = null;
    const estado = vistaPara(e, datos, ids[0]!);
    const mensaje = { tipo: 'bienvenida', jugadorId: ids[0], seq: Number.MAX_SAFE_INTEGER, estado };
    expect(v.safeParse(MensajeAnfitrion, mensaje).success).toBe(true);
    expect(JSON.stringify(mensaje).length).toBeLessThan(MAX_HACIA_CLIENTE);
    // La copia suma los asientos y las cuentas, menos de 4.000 caracteres.
    expect(JSON.stringify(e).length).toBeLessThan(MAX_COPIA - 16_000);
  });

  it('el mensaje más largo de un jugador cabe', () => {
    const mensaje = { tipo: 'jugar', turnoId: Number.MAX_SAFE_INTEGER, carta: 103, color: 'fucsia', ultima: true };
    expect(v.safeParse(MensajeDeAsiento, mensaje).success).toBe(true);
    expect(JSON.stringify(mensaje).length).toBeLessThan(MAX_HACIA_ANFITRION);
  });
});
