// Que la sala no dependa de quien la creó: relevo, retomar y la misma cuenta desde otro equipo. Red en memoria.
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearAnfitrion as crearBichos, tomarAnfitrion as tomarBichos, type Anfitrion as AnfitrionBichos } from '../src/juegos/bichos/red/anfitrion';
import { Cliente as ClienteBichos } from '../src/juegos/bichos/red/cliente';
import { CATEGORIAS } from '../src/juegos/zas/categorias';
import { crearAnfitrion, tomarAnfitrion, type Anfitrion } from '../src/sala/anfitrion';
import { Cliente, type OpcionesCliente } from '../src/sala/cliente';
import { GRACIA_REGRESO_MS } from '../src/sala/nucleo/anfitrion';
import { sha256 } from '../src/sala/nucleo/clave';
import { GUARDAR_MS } from '../src/sala/nucleo/juego';
import { RedMemoria, type TransporteMemoria } from '../src/sala/transporte/memoria';
import { semilla } from './apoyo';

const MIN = 60_000;
const CLAVE = 'clave-de-los-viernes';
const FOTO = 'https://lh3.googleusercontent.com/a/ACg8ocJ_prueba=s96-c';

let red: RedMemoria;
let abiertos: { cerrar?: () => void; salir?: () => void }[];
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01'));
  red = new RedMemoria({ retraso: () => 20 });
  abiertos = [];
});
afterEach(() => {
  for (const x of abiertos) (x.salir ?? x.cerrar)!.call(x);
  vi.useRealTimers();
});

const pasar = (ms = 500) => vi.advanceTimersByTimeAsync(ms);
const reloj = { ahora: () => Date.now(), fecha: () => Date.now() };
const base = { titulo: 'Los viernes', ubicacion: 'PE' as const, enLobby: true, ...reloj };

async function hasta(condicion: () => boolean, que: string, ms = 2 * MIN): Promise<number> {
  const desde = Date.now();
  while (!condicion()) {
    if (Date.now() - desde > ms) throw new Error(`No ocurrió: ${que}`);
    await pasar(100);
  }
  return Date.now() - desde;
}

interface Persona {
  cliente: Cliente;
  equipo: TransporteMemoria;
  /** Quien dirige desde esta página, si tomó el mando. */
  dirige: () => Anfitrion | null;
}

/** Un invitado de ¡Zas! que puede tomar el mando, como lo hará la pantalla. */
function invitado(codigo: string, cuenta: string, extra: Partial<OpcionesCliente> = {}): Persona {
  const equipo = red.transporte(cuenta);
  const cliente = new Cliente({
    transport: equipo,
    codigo,
    apodo: cuenta,
    ahora: Date.now,
    dirigir: () => tomarAnfitrion(codigo, { transport: equipo, ...reloj, azar: semilla(5) }),
    ...extra,
  });
  abiertos.push(cliente);
  const dirige = () => cliente.vista().anfitrion as Anfitrion | null;
  cliente.observar((v) => v.anfitrion && abiertos.push(v.anfitrion as Anfitrion));
  return { cliente, equipo, dirige };
}

async function mesa(cuentas = ['beto', 'caro'], extra: { clave?: string } = {}) {
  const equipo = red.transporte('ana');
  const ana = await crearAnfitrion({ transport: equipo, categorias: CATEGORIAS, apodo: 'Ana', azar: semilla(3), ...base, ...extra });
  abiertos.push(ana);
  const personas: Persona[] = [];
  for (const cuenta of cuentas) {
    personas.push(invitado(ana.codigo, cuenta, extra));
    await pasar();
  }
  return { ana, equipo, personas };
}

async function empezar(ana: Anfitrion) {
  ana.iniciar();
  await pasar(4_000);
}

const partida = (a: Anfitrion) => a.estado().partida!;
/** Lo que no puede cambiar en un relevo. */
const foto = (a: Anfitrion) => ({
  turno: partida(a).turno!.id,
  de: partida(a).turno!.jugadorId,
  letras: partida(a).letras,
  puntos: a.estado().jugadores.map((j) => [j.id, j.apodo, j.puntos]),
});
const quienDirige = (personas: Persona[]) => personas.filter((p) => p.dirige() && !p.dirige()!.vista().terminada);

describe('relevo en ¡Zas!', () => {
  it('quien dirige cierra: el primero toma el mando a los 5 s y la partida es la misma', async () => {
    const { ana, personas } = await mesa();
    const [beto, caro] = personas as [Persona, Persona];
    await empezar(ana);
    const antes = foto(ana);
    const quedaba = partida(ana).turno!.limite - ana.tiempoAnfitrion();
    red.ausentar(ana.codigo, true);
    const mando = await hasta(() => beto.dirige() !== null, 'Beto toma el mando');
    const todos = await hasta(() => caro.cliente.vista().situacion === 'dentro' && !beto.dirige()!.vista().faltan.length, 'jugando');
    console.log(`MEDIDA memoria: mando ${mando} ms, todos jugando ${mando + todos} ms`);
    expect(mando).toBeGreaterThanOrEqual(5_000);
    expect(mando).toBeLessThan(6_000);
    expect(ana.vista().terminada).toBe('relevada');
    expect(foto(beto.dirige()!)).toEqual(antes);
    expect(partida(beto.dirige()!).turno!.limite - beto.dirige()!.tiempoAnfitrion()).toBeGreaterThan(quedaba - 1_000);
    expect(caro.cliente.vista().estado!.anfitrionId).toBe(beto.cliente.vista().jugadorId);
    expect(caro.dirige()).toBeNull();
    // Se puede seguir jugando: quien tiene el turno juega.
    const nueva = beto.dirige()!;
    const turno = partida(nueva).turno!;
    if (turno.jugadorId === nueva.anfitrionId) nueva.jugar(turno.id, 'arroz');
    else if (turno.jugadorId === caro.cliente.vista().jugadorId) caro.cliente.jugar(turno.id, 'arroz');
    if (turno.jugadorId !== ana.anfitrionId) {
      await pasar();
      expect(partida(nueva).jugadas.at(-1)?.palabra).toBe('arroz');
    }
  });

  it('congelada con la conexión abierta: a los 46 s, y al revivir no pisa nada', async () => {
    const { ana, equipo, personas } = await mesa();
    const [beto, caro] = personas as [Persona, Persona];
    await empezar(ana);
    const puntos = foto(ana).puntos;
    equipo.congelar();
    await pasar(40_000);
    expect(quienDirige(personas)).toEqual([]);
    const mando = 40_000 + (await hasta(() => beto.dirige() !== null, 'relevo del congelado'));
    console.log(`MEDIDA memoria congelada: mando ${mando} ms`);
    expect(mando).toBeLessThan(60_000);
    await hasta(() => caro.cliente.vista().situacion === 'dentro', 'Caro vuelve');
    equipo.descongelar();
    await pasar(1_000);
    expect(ana.vista().terminada).toBe('relevada');
    ana.expulsar(beto.cliente.vista().jugadorId!);
    ana.cerrar();
    await pasar(1_000);
    expect(beto.dirige()!.vista().terminada).toBeNull();
    expect(beto.dirige()!.estado().jugadores.map((j) => [j.id, j.apodo, j.puntos])).toEqual(puntos);
    expect(caro.cliente.vista().situacion).toBe('dentro');
  });

  it('dos que lo intentan a la vez: dirige uno solo y la partida es una', async () => {
    const { ana, personas } = await mesa();
    const [beto, caro] = personas as [Persona, Persona];
    await empezar(ana);
    red.ausentar(ana.codigo, true);
    await pasar(4_100);
    await Promise.all([beto.cliente.dirigir(), caro.cliente.dirigir()]);
    await pasar(3_000);
    expect(quienDirige(personas)).toHaveLength(1);
    const [uno] = quienDirige(personas);
    const otro = personas.find((p) => p !== uno)!;
    expect(otro.cliente.vista().situacion).toBe('dentro');
    expect(otro.cliente.vista().estado!.anfitrionId).toBe(uno!.cliente.vista().jugadorId);
  });

  it('quien vuelve entra como jugador: no recupera el mando ni pide la clave; la clave y el expulsado se conservan', async () => {
    const { ana, personas } = await mesa(['beto', 'caro', 'dani'], { clave: CLAVE });
    const [beto, caro, dani] = personas as [Persona, Persona, Persona];
    ana.expulsar(dani.cliente.vista().jugadorId!);
    await empezar(ana);
    red.ausentar(ana.codigo, true);
    await hasta(() => beto.dirige() !== null, 'relevo');
    await pasar(2_000);
    const vuelve = invitado(ana.codigo, 'ana', { apodo: 'Otra vez Ana' });
    await pasar(2_000);
    expect(vuelve.cliente.vista()).toMatchObject({ situacion: 'dentro', jugadorId: ana.anfitrionId });
    expect(vuelve.dirige()).toBeNull();
    expect(beto.dirige()!.vista().terminada).toBeNull();

    const expulsado = invitado(ana.codigo, 'dani', { clave: CLAVE });
    const sinClave = invitado(ana.codigo, 'eva');
    await pasar(2_000);
    expect(expulsado.cliente.vista()).toMatchObject({ situacion: 'terminado', fallo: 'vetado' });
    expect(sinClave.cliente.vista().rechazo?.motivo).toBe('clave_requerida');
    sinClave.cliente.reintentarEntrada({ clave: CLAVE });
    await pasar();
    expect(sinClave.cliente.vista().situacion).toBe('dentro');

    // Segundo relevo seguido: sigue Caro.
    red.ausentar(ana.codigo, true);
    await hasta(() => quienDirige([vuelve, caro, sinClave]).length === 1, 'segundo relevo');
    await pasar(3_000);
    const nuevo = invitado(ana.codigo, 'dani', { clave: CLAVE });
    await pasar(2_000);
    expect(nuevo.cliente.vista()).toMatchObject({ situacion: 'terminado', fallo: 'vetado' });
  });

  it('en la sala de espera nadie releva, y un extraño tampoco', async () => {
    const { ana, personas } = await mesa();
    red.ausentar(ana.codigo, true);
    await pasar(30_000);
    expect(quienDirige(personas)).toEqual([]);
    red.ausentar(ana.codigo, false);
    await pasar(3_000);
    await empezar(ana);
    red.ausentar(ana.codigo, true);
    await pasar(4_100);
    const extrano = invitado(ana.codigo, 'extrano');
    await extrano.cliente.dirigir();
    expect(extrano.dirige()).toBeNull();
  });

  it('una página oculta no toma el mando', async () => {
    const { ana, personas } = await mesa(['beto']);
    await empezar(ana);
    vi.stubGlobal('document', { hidden: true });
    red.ausentar(ana.codigo, true);
    await pasar(20_000);
    expect(personas[0]!.dirige()).toBeNull();
    vi.stubGlobal('document', { hidden: false });
    await hasta(() => personas[0]!.dirige() !== null, 'al volver a la vista');
    vi.unstubAllGlobals();
  });
});

describe('retomar y cambiar de equipo', () => {
  it('sola, cierra y vuelve a los 40 min en otro equipo: sigue donde quedó', async () => {
    const { ana, equipo } = await mesa();
    await empezar(ana);
    const antes = foto(ana);
    const quedaba = partida(ana).turno!.limite - ana.tiempoAnfitrion();
    red.ausentar(ana.codigo, true);
    // Los demás también se van.
    for (const x of abiertos.splice(1)) x.salir!();
    await pasar(40 * MIN);
    const tele = red.transporte('ana');
    const sala = (await tele.guardada())!;
    expect(sala.codigo).toBe(ana.codigo);
    expect(sala.hasta! - Date.now()).toBeCloseTo(20 * MIN, -4);
    expect(await red.transporte('beto').guardada()).toBeNull();
    const nueva = await tomarAnfitrion(sala.codigo, { transport: tele, ...reloj });
    abiertos.push(nueva);
    await pasar(1_000);
    expect(nueva.anfitrionId).toBe(ana.anfitrionId);
    expect(foto(nueva)).toEqual(antes);
    expect(partida(nueva).turno!.limite - nueva.tiempoAnfitrion()).toBeGreaterThan(quedaba - 1_000);
    expect(equipo.identidad).toBe('ana');
  });

  it('pasada 1 h ya no se puede', async () => {
    const { ana } = await mesa(['beto']);
    await empezar(ana);
    red.ausentar(ana.codigo, true);
    for (const x of abiertos.splice(1)) x.salir!();
    await pasar(GUARDAR_MS + 1_000);
    expect(await red.transporte('ana').guardada()).toBeNull();
    const beto = invitado(ana.codigo, 'beto');
    await pasar();
    expect(beto.cliente.vista().fallo).toBe('sala_inexistente');
  });

  it('quien creó entra desde otro equipo a su sala en pausa y la retoma al instante', async () => {
    const { ana } = await mesa(['beto']);
    ana.cerrarEntrada(true);
    red.ausentar(ana.codigo, true);
    const otro = invitado(ana.codigo, 'ana');
    const tardo = await hasta(() => otro.dirige() !== null, 'retoma');
    expect(tardo).toBeLessThan(500);
  });

  it('un jugador que cambia de equipo lleva sus puntos y su turno, y el anterior se entera', async () => {
    const { ana, personas } = await mesa(['beto', 'caro']);
    const [beto] = personas as [Persona];
    await empezar(ana);
    const antes = structuredClone(beto.cliente.vista().estado!);
    const otro = invitado(ana.codigo, 'beto', { apodo: 'da igual', foto: FOTO });
    await pasar(1_000);
    expect(beto.cliente.vista()).toMatchObject({ situacion: 'terminado', fin: 'abierto_en_otra_pestana' });
    expect(otro.cliente.vista().jugadorId).toBe(beto.cliente.vista().jugadorId);
    const ahora = otro.cliente.vista().estado!;
    expect(ahora.partida!.turno!.id).toBe(antes.partida!.turno!.id);
    expect(ahora.jugadores).toEqual(antes.jugadores);
    expect(ahora.fotos).toEqual({ [otro.cliente.vista().jugadorId!]: FOTO });
  });

  it('quien dirige y juega no se sienta dos veces con su cuenta', async () => {
    const { ana } = await mesa(['beto']);
    const otro = invitado(ana.codigo, 'ana');
    await pasar();
    expect(otro.cliente.vista().rechazo?.motivo).toBe('muchos_asientos');
  });

  it('solo viajan fotos de Google', async () => {
    const { ana, personas } = await mesa(['beto']);
    const malo = invitado(ana.codigo, 'malo', { foto: 'https://rastreador.example/x.png' });
    await pasar();
    expect(malo.cliente.vista().situacion).toBe('dentro');
    expect(personas[0]!.cliente.vista().estado!.fotos).toEqual({});
    expect(ana.estado().fotos).toEqual({});
  });
});

describe('relevo en BICHOS', () => {
  async function tablero(apodo: string | null) {
    const equipo = red.transporte('ana');
    const a: AnfitrionBichos = await crearBichos({ transport: equipo, apodo, segundos: 30, azar: semilla(4), ...base });
    abiertos.push(a);
    const personas = [];
    for (const cuenta of ['beto', 'caro']) {
      const propio = red.transporte(cuenta);
      const cliente = new ClienteBichos({
        transport: propio,
        codigo: a.codigo,
        apodo: cuenta,
        ahora: Date.now,
        dirigir: () => tomarBichos(a.codigo, { transport: propio, ...reloj }),
      });
      abiertos.push(cliente);
      cliente.observar((v) => v.anfitrion && abiertos.push(v.anfitrion as AnfitrionBichos));
      personas.push(cliente);
      await pasar();
    }
    a.iniciar();
    await pasar(2_000);
    return { a, beto: personas[0]!, caro: personas[1]! };
  }

  it.each([['jugando', 'Ana'], ['con tablero', null]] as const)('quien dirige %s se va: nadie pierde cartas ni turno', async (_, apodo) => {
    const { a, beto, caro } = await tablero(apodo);
    const manos = [beto.vista().estado!.mano, caro.vista().estado!.mano];
    const { turno, puestos } = beto.vista().estado!.partida!;
    red.ausentar(a.codigo, true);
    await hasta(() => beto.vista().anfitrion !== null, 'relevo');
    const nuevo = beto.vista().anfitrion as AnfitrionBichos;
    await hasta(() => caro.vista().situacion === 'dentro' && !nuevo.vista().faltan.length, 'jugando');
    expect([nuevo.estado().mano, caro.vista().estado!.mano]).toEqual(manos);
    expect(nuevo.estado().partida!.turno!.id).toBe(turno!.id);
    expect(nuevo.estado().partida!.puestos.map((p) => p.cuerpo)).toEqual(puestos.map((p) => p.cuerpo));
    // Quien mira desde la cuenta que antes dirigía no recibe ninguna mano.
    const tele = new ClienteBichos({ transport: red.transporte('tele'), codigo: a.codigo, apodo: '', mirar: true, ahora: Date.now });
    abiertos.push(tele);
    await pasar();
    expect(tele.vista().estado!.mano).toBeNull();
  });
});

describe('gracia tras tomar el mando', () => {
  type Juego = 'zas' | 'bichos';

  /** Ana dirige y juega; a Caro se la puede dejar sin poder volver. */
  async function mesaConCaro(juego: Juego) {
    const crear = juego === 'zas' ? crearAnfitrion : crearBichos;
    const tomar = juego === 'zas' ? tomarAnfitrion : tomarBichos;
    const Invitado = (juego === 'zas' ? Cliente : ClienteBichos) as typeof Cliente;
    const equipo = red.transporte('ana');
    const a = (await crear({ transport: equipo, categorias: CATEGORIAS, apodo: 'Ana', segundos: 60, azar: semilla(3), ...base })) as Anfitrion;
    abiertos.push(a);
    let caroSinRed = false;
    const personas = [];
    for (const cuenta of ['beto', 'caro']) {
      const propio = red.transporte(cuenta);
      const cliente = new Invitado({
        transport: {
          ...propio,
          unirse: (codigo, corte) => (cuenta === 'caro' && caroSinRed ? Promise.reject('sin_conexion') : propio.unirse(codigo, corte)),
        } as TransporteMemoria,
        codigo: a.codigo,
        apodo: cuenta,
        ahora: Date.now,
        dirigir: () => tomar(a.codigo, { transport: propio, ...reloj, azar: semilla(5) }),
      });
      abiertos.push(cliente);
      cliente.observar((v) => v.anfitrion && abiertos.push(v.anfitrion as Anfitrion));
      personas.push(cliente);
      await pasar();
    }
    a.iniciar();
    await pasar(4_000);
    const [beto, caro] = personas as [Cliente, Cliente];
    const idCaro = caro.vista().jugadorId!;
    const caroDe = (n: Anfitrion) => n.estado().jugadores.find((j) => j.id === idCaro)!.conectado;
    const sinRed = (valor: boolean) => (caroSinRed = valor);
    return { a, beto, caro, idCaro, caroDe, sinRed };
  }

  async function relevo(beto: Cliente, codigo: string) {
    red.ausentar(codigo, true);
    await hasta(() => beto.vista().anfitrion !== null, 'relevo');
    await pasar(1_000);
    return beto.vista().anfitrion as Anfitrion;
  }

  const pausado = (a: Anfitrion) => (a.estado().partida as { pausaDesde?: number | null }).pausaDesde ?? null;

  it.each(['zas', 'bichos'] as const)('%s: nadie se da por ausente hasta que pasa; después sí', async (juego) => {
    const m = await mesaConCaro(juego);
    m.sinRed(true);
    const nuevo = await relevo(m.beto, m.a.codigo);
    // Todo sigue detenido, pero no hay a quién nombrar ni partida que terminar.
    expect(nuevo.vista().faltan).toEqual([]);
    expect(m.caroDe(nuevo)).toBe(true);
    expect(pausado(nuevo)).toBeNull();
    expect(nuevo.estado().quietoEn).not.toBeNull();
    await pasar(GRACIA_REGRESO_MS);
    expect(nuevo.vista().faltan).toEqual([m.idCaro]);
    expect(m.caroDe(nuevo)).toBe(false);
    if (juego === 'zas') expect(pausado(nuevo)).not.toBeNull();
    m.sinRed(false);
    await hasta(() => m.caro.vista().situacion === 'dentro', 'vuelve Caro');
    expect(nuevo.vista().faltan).toEqual([]);
    expect(m.caroDe(nuevo)).toBe(true);
    expect(nuevo.estado().quietoEn).toBeNull();
  });

  it.each(['zas', 'bichos'] as const)('%s: si vuelven antes, sigue sin esperar a que pase', async (juego) => {
    const m = await mesaConCaro(juego);
    m.sinRed(true);
    const nuevo = await relevo(m.beto, m.a.codigo);
    m.sinRed(false);
    await hasta(() => m.caro.vista().situacion === 'dentro', 'vuelve Caro', GRACIA_REGRESO_MS / 2);
    await pasar(200);
    expect(nuevo.estado().quietoEn).toBeNull();
    expect(nuevo.vista().faltan).toEqual([]);
  });

  it.each(['zas', 'bichos'] as const)('%s: también al retomar la sala guardada', async (juego) => {
    const m = await mesaConCaro(juego);
    m.sinRed(true);
    m.beto.salir();
    red.ausentar(m.a.codigo, true);
    await pasar(5 * MIN);
    const tomar = juego === 'zas' ? tomarAnfitrion : tomarBichos;
    const nuevo = (await tomar(m.a.codigo, { transport: red.transporte('ana'), ...reloj, azar: semilla(6) })) as Anfitrion;
    abiertos.push(nuevo);
    await pasar(1_000);
    expect(nuevo.vista().faltan).toEqual([]);
    expect(m.caroDe(nuevo)).toBe(true);
    await pasar(GRACIA_REGRESO_MS);
    expect(m.caroDe(nuevo)).toBe(false);
  });
});

describe('reloj quieto', () => {
  it('mientras se espera no se repite nada, y todos ven el mismo tiempo', async () => {
    const { ana, personas } = await mesa(['beto', 'caro']);
    const [beto, caro] = personas as [Persona, Persona];
    await empezar(ana);
    const quedaba = partida(ana).turno!.limite - ana.tiempoAnfitrion();
    red.ausentar(ana.codigo, true);
    caro.cliente.salir();
    red.ausentar(ana.codigo, false);
    let recibidos = 0;
    beto.cliente.observar(() => recibidos++);
    await hasta(() => beto.cliente.vista().situacion === 'dentro', 'vuelve Beto', 3_000);
    await pasar(500);
    recibidos = 0;
    const limite = partida(ana).turno!.limite;
    await pasar(8_000);
    const estado = beto.cliente.vista().estado!;
    expect(estado.quietoEn).not.toBeNull();
    expect(recibidos).toBe(0);
    expect(partida(ana).turno!.limite).toBe(limite);
    expect(limite - ana.tiempoAnfitrion()).toBeGreaterThan(quedaba - 1_000);
    expect(estado.partida!.turno!.limite - beto.cliente.tiempoAnfitrion()).toBe(limite - ana.tiempoAnfitrion());
    ana.seguir();
    await pasar();
    expect(beto.cliente.vista().estado!.quietoEn).toBeNull();
    expect(partida(ana).turno!.limite - ana.tiempoAnfitrion()).toBeGreaterThan(quedaba - 1_500);
  });
});

it('la huella de la clave es SHA-256', () => {
  for (const texto of ['', 'abc', 'K7M2QX:clave ñandú 🎲', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(200)]) {
    expect(sha256(texto)).toBe(createHash('sha256').update(texto).digest('hex'));
  }
});
