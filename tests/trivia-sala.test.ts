// Lo que pasa en una sala de Trivia: cupo, recarga, relevo, mensajes forzados, tamaños y consumo.
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { competidorDe, DE_SIEMPRE, GIRO_MS, MAX_SUCESOS, RESULTADO_MS, type EstadoTrivia } from '../src/juegos/trivia/motor';
import { MATERIAS } from '../src/juegos/trivia/preguntas/tipos';
import { tomarAnfitrion, type Anfitrion, type OpcionesAnfitrion } from '../src/juegos/trivia/red/anfitrion';
import type { Cliente } from '../src/juegos/trivia/red/cliente';
import { Guardado, MensajeAnfitrion, MensajeDeAsiento, VERSION } from '../src/juegos/trivia/red/mensajes';
import { vistaPara } from '../src/juegos/trivia/red/vista';
import { MAX_COPIA } from '../src/sala/nucleo/copia';
import { MAX_HACIA_ANFITRION, MAX_HACIA_CLIENTE } from '../src/sala/nucleo/mensajes';
import { RedMemoria } from '../src/sala/transporte/memoria';
import { abrir, BANCO, ids, invitar, motorDe, partida, pasar, semilla, vistaDe, type Invitado } from './trivia-apoyo';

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

/** Gira quien tiene la ruleta y se espera la pregunta de todos. */
async function hastaLaPregunta(a: Anfitrion, lista: Invitado[]) {
  while (motorDe(a).partida!.fase !== 'pregunta') {
    const p = motorDe(a).partida!;
    const quien = lista.find((c) => idDe(c) === p.competidores.find((k) => k.id === p.turno.de)!.capitan);
    if (p.fase === 'gira') quien!.girar(p.ronda);
    if (p.fase === 'elige') quien!.elegir(p.id, 'peru');
    await pasar(1_000);
  }
}
const correctaDe = (a: Anfitrion, id: string) => {
  const { partida: p, privado } = motorDe(a);
  return privado.vivas[p!.va[competidorDe(p!.competidores, id)!.id]!.materia]!.correcta;
};

describe('cupo y espera', () => {
  it('caben 20; al siguiente se le dice que está llena y puede mirar', async () => {
    const tablero = await sala();
    const veinte = await sentados(tablero, ...ids(20));
    const otro = await entrar(tablero, 'Uno más');
    expect(otro.vista().rechazo?.motivo).toBe('sala_llena');
    otro.reintentarEntrada({ mirar: true });
    await pasar();
    expect(otro.vista()).toMatchObject({ situacion: 'dentro', jugadorId: null });
    expect(tablero.iniciar()).toBeNull();
    await hastaLaPregunta(tablero, veinte);
    alDia(tablero, ...veinte, otro);
    expect(estado(otro).mia).toBeNull();
  });

  it('cambiar las opciones, mezclar y pasarse de equipo le llega a todos', async () => {
    const ana = await sala({ apodo: 'Ana' });
    const otros = await sentados(ana, 'Beto', 'Caro', 'Dani');
    expect(ana.configurar({ ...DE_SIEMPRE, equipos: 2 })).toBeNull();
    await pasar();
    expect(estado(otros[0]!).jugadores.map((j) => j.equipo)).toEqual([0, 1, 0, 1]);
    otros[0]!.cambiarDeEquipo(0);
    await pasar();
    expect(ana.estado().jugadores[1]!.equipo).toBe(0);
    expect(ana.mezclarEquipos()).toBeNull();
    await pasar();
    alDia(ana, ...otros);
    expect(ana.iniciar()).toBeNull();
    await pasar();
    expect(ana.configurar(DE_SIEMPRE)).toBe('en_curso');
    expect(ana.estado().competidores.map((k) => k.nombre)).toEqual(['', '']);
  });

  it('quien llega con la partida en curso juega desde la siguiente', async () => {
    const tablero = await sala();
    const lista = await sentados(tablero, 'Ana', 'Beto');
    tablero.iniciar();
    await pasar();
    const caro = await entrar(tablero, 'Caro');
    expect(competidorDe(estado(caro).competidores, idDe(caro))).toMatchObject({ focos: 0, nombre: 'Caro' });
    await hastaLaPregunta(tablero, lista);
    expect(estado(caro).partida!.va[idDe(caro)]).toBeDefined();
  });
});

describe('por la red', () => {
  async function enPregunta(extra: Partial<OpcionesAnfitrion> = {}) {
    const tablero = await sala(extra);
    const lista = await sentados(tablero, 'Ana', 'Beto', 'Caro');
    tablero.iniciar();
    await pasar();
    await hastaLaPregunta(tablero, lista);
    return { tablero, lista: lista as [Invitado, Invitado, Invitado] };
  }

  it('responde cada quien, se ve quién ya respondió y todos reciben el mismo resultado', async () => {
    const { tablero, lista } = await enPregunta();
    const [ana, beto, caro] = lista;
    const { ronda } = estado(ana).partida!;
    ana.responder(ronda, correctaDe(tablero, idDe(ana)));
    await pasar();
    expect(estado(beto).respondieron).toBe(0b001);
    expect(estado(beto).mia!.votos).toEqual({});
    expect(estado(ana).mia!.votos).toEqual({ [idDe(ana)]: correctaDe(tablero, idDe(ana)) });
    beto.responder(ronda, (correctaDe(tablero, idDe(beto)) + 1) % 4);
    caro.responder(ronda, correctaDe(tablero, idDe(caro)));
    await pasar();
    expect(estado(caro)).toMatchObject({ partida: { fase: 'resultado' }, solucion: { correcta: correctaDe(tablero, idDe(ana)) } });
    expect(Object.values(estado(caro).notas!).map((n) => n.acerto)).toEqual(estado(ana).competidores.map((k) => k.id !== idDe(beto)));
    alDia(tablero, ...lista);
  });

  it('lo que llega tarde o no toca se contesta sin cortar a nadie', async () => {
    const { tablero, lista } = await enPregunta();
    const negados: string[] = [];
    for (const c of lista) c.alNegado((accion, motivo) => negados.push(`${accion}:${motivo}`));
    const { ronda, id } = estado(lista[0]).partida!;
    lista[0].girar(ronda);
    lista[1].responder(ronda - 1, 0);
    lista[2].elegir(id, 'cine');
    lista[0].cambiarDeEquipo(1);
    await pasar();
    expect(negados.sort()).toEqual(['elegir:a_destiempo', 'equipo:en_curso', 'girar:a_destiempo', 'responder:a_destiempo']);
    expect(lista.every((c) => c.vista().situacion === 'dentro')).toBe(true);
    expect(motorDe(tablero).partida!.fase).toBe('pregunta');
  });

  it('quien recarga vuelve a su pregunta, con lo que ya respondió', async () => {
    const { tablero, lista } = await enPregunta();
    const [ana, beto, caro] = lista;
    ana.quitar(estado(ana).partida!.ronda);
    await pasar();
    ana.responder(estado(ana).partida!.ronda, correctaDe(tablero, idDe(ana)));
    await pasar();
    const antes = structuredClone(estado(ana));
    expect(antes.mia!.quitadas).toHaveLength(2);
    const vuelta = await entrar(tablero, 'da igual', {}, ana.equipo);
    expect(ana.vista()).toMatchObject({ situacion: 'terminado', fin: 'abierto_en_otra_pestana' });
    expect(estado(vuelta)).toEqual(antes);
    alDia(tablero, vuelta, beto, caro);
  });

  it('en el relevo sigue la misma pregunta, con lo respondido, los focos y el tiempo', async () => {
    const equipo = red.transporte('tele');
    const { tablero, lista } = await enPregunta({ transport: equipo });
    const [ana, beto, caro] = lista;
    ana.responder(estado(ana).partida!.ronda, correctaDe(tablero, idDe(ana)));
    motorDe(tablero).partida!.competidores[1]!.personajes = ['cine'];
    beto.quitar(estado(beto).partida!.ronda);
    await pasar(2_000);
    const antes = structuredClone(estado(beto));
    const quedaban = antes.partida!.hasta! - tablero.tiempoAnfitrion();
    const correcta = correctaDe(tablero, idDe(ana));

    tablero.abandonar();
    await pasar(40_000);
    const nueva = await tomarAnfitrion(tablero.codigo, {
      transport: red.transporte('tele'),
      ahora: Date.now,
      fecha: Date.now,
      azar: semilla(5),
      banco: BANCO,
    });
    salas.push(nueva);
    await pasar(5_000);
    const despues = estado(beto);
    expect(despues).toMatchObject({
      pregunta: antes.pregunta,
      competidores: antes.competidores,
      respondieron: antes.respondieron,
      mia: antes.mia,
      solucion: null,
    });
    expect(despues.partida).toMatchObject({ id: antes.partida!.id, ronda: antes.partida!.ronda, casilla: antes.partida!.casilla });
    // El reloj no castiga el corte.
    expect(despues.partida!.hasta! - nueva.tiempoAnfitrion()).toBeGreaterThan(quedaban - 6_000);
    beto.responder(despues.partida!.ronda, correctaDe(nueva, idDe(beto)));
    caro.responder(despues.partida!.ronda, correctaDe(nueva, idDe(caro)));
    await pasar();
    expect(estado(caro)).toMatchObject({ partida: { fase: 'resultado' }, solucion: { correcta } });
    alDia(nueva, ...lista);
  });
});

describe('mensajes forzados', () => {
  it.each<[string, unknown]>([
    ['opción 4', { tipo: 'responder', ronda: 1, opcion: 4 }],
    ['opción negativa', { tipo: 'responder', ronda: 1, opcion: -1 }],
    ['opción como texto', { tipo: 'responder', ronda: 1, opcion: '1' }],
    ['sin ronda', { tipo: 'responder', opcion: 1 }],
    ['materia inventada', { tipo: 'elegir', partida: 1, materia: 'viti' }],
    ['equipo 4', { tipo: 'equipo', equipo: 4 }],
    ['por otro', { tipo: 'girar', ronda: 1, jugadorId: 'otro' }],
    ['elegir la casilla', { tipo: 'girar', ronda: 1, casilla: 4 }],
    ['mirar en falso', { tipo: 'hola', v: VERSION, apodo: 'x', mirar: false }],
    ['configurar', { tipo: 'configurar', opciones: DE_SIEMPRE }],
    ['mezclar', { tipo: 'mezclar' }],
    ['terminar', { tipo: 'terminar', partida: 1 }],
    ['iniciar', { tipo: 'iniciar' }],
    ['expulsar', { tipo: 'expulsar', jugadorId: 'x' }],
  ])('el esquema rechaza: %s', (_, mensaje) => {
    expect(v.safeParse(MensajeDeAsiento, mensaje).success).toBe(false);
  });

  it('al tercer mensaje inválido se cierra, sin tocar la partida', async () => {
    const tablero = await sala();
    await sentados(tablero, 'Ana', 'Beto');
    const promesa = red.transporte().unirse(tablero.codigo, new AbortController().signal);
    await pasar();
    const enlace = await promesa;
    let cerrado = false;
    enlace.alCerrar(() => (cerrado = true));
    enlace.enviar(JSON.stringify({ tipo: 'hola', v: VERSION, apodo: 'Malo' }));
    await pasar();
    tablero.iniciar();
    await pasar();
    const antes = structuredClone(motorDe(tablero).partida);
    for (const texto of ['{', JSON.stringify({ tipo: 'terminar', partida: 1 }), 'x'.repeat(5_000)]) {
      expect(cerrado).toBe(false);
      enlace.enviar(texto);
      await pasar();
    }
    expect(cerrado).toBe(true);
    expect(motorDe(tablero).partida!.fase).toBe(antes!.fase);
  });
});

describe('tamaños', () => {
  const lleno = (): EstadoTrivia => {
    const s = partida(20);
    const largos = ids(20).map((id) => id.repeat(28));
    const e = s.e;
    e.jugadores = largos.map((id) => ({ id, apodo: '"'.repeat(16), conectado: true, equipo: null }));
    const p = e.partida!;
    p.competidores = largos.map((id) => ({
      id,
      nombre: '"'.repeat(16),
      miembros: [id],
      capitan: id,
      focos: 3,
      personajes: [...MATERIAS],
      comodin: false,
    }));
    Object.assign(p, { fase: 'resultado', ronda: 999, hasta: 1234567.8901234, casilla: 7, materia: 'historia', ganadores: largos });
    p.turno = { de: largos[0]!, seguidas: 3 };
    p.va = Object.fromEntries(largos.map((id, i) => [id, { materia: i ? 'historia' : 'deporte', por: 'personaje' as const }]));
    p.notas = Object.fromEntries(largos.map((id) => [id, { opcion: 3, acerto: false }]));
    p.desempate = { entre: largos, van: 3 };
    const viva = { texto: 'ñ'.repeat(90), opciones: Array.from({ length: 4 }, () => 'ñ'.repeat(26)), correcta: 3, dato: 'ñ'.repeat(90) };
    e.privado.vivas = Object.fromEntries(MATERIAS.map((m) => [m, viva]));
    e.privado.respuestas = Object.fromEntries(largos.map((id) => [id, 3]));
    e.privado.quitadas = Object.fromEntries(largos.map((id) => [id, [1, 2]]));
    e.privado.elegidos = Object.fromEntries(largos.map((id) => [id, 'historia' as const]));
    e.privado.usadas = Object.fromEntries(MATERIAS.map((m) => [m, Array.from({ length: 100 }, (_, i) => i)]));
    e.sucesos = Array.from({ length: MAX_SUCESOS }, (_, i) => ({ id: 1e9 + i, tipo: 'personaje' as const, de: largos[0]!, materia: 'historia' as const }));
    return e;
  };

  it('con 20 jugadores y todo lleno, la vista y la copia caben', () => {
    const e = lleno();
    const datos = {
      codigo: 'ABCDEF',
      titulo: '"'.repeat(30),
      ubicacion: 'otro-oceania' as const,
      conClave: true,
      enLobby: true,
      entradaAbierta: true,
      anfitrionId: e.jugadores[0]!.id,
      fotos: Object.fromEntries(e.jugadores.map(({ id }) => [id, `https://lh3.googleusercontent.com/${'a'.repeat(266)}`])),
      quietoEn: 1234567.8901234,
    };
    const mensaje = { tipo: 'bienvenida', jugadorId: e.jugadores[0]!.id, seq: 1e9, estado: vistaPara(e, datos, e.jugadores[0]!.id) };
    expect(v.safeParse(MensajeAnfitrion, mensaje).issues).toBeUndefined();
    const pesa = Buffer.byteLength(JSON.stringify(mensaje));
    const copia = Buffer.byteLength(JSON.stringify(e));
    console.log(`TAMAÑO con 20: vista ${pesa} de ${MAX_HACIA_CLIENTE}, copia ${copia} de ${MAX_COPIA}`);
    expect(pesa).toBeLessThan(MAX_HACIA_CLIENTE);
    expect(v.safeParse(Guardado, e).success).toBe(true);
    // Los asientos y las cuentas suman a la copia menos de 10.000 caracteres con 20 sentados.
    expect(copia).toBeLessThan(MAX_COPIA - 16_000);
  });

  it('el mensaje más largo de un jugador cabe', () => {
    const mensaje = { tipo: 'elegir', partida: Number.MAX_SAFE_INTEGER, materia: 'historia' };
    expect(v.safeParse(MensajeDeAsiento, mensaje).success).toBe(true);
    expect(JSON.stringify(mensaje).length).toBeLessThan(MAX_HACIA_ANFITRION);
  });
});

it('una partida de 20 gasta poco', { timeout: 120_000 }, async () => {
  const azar = semilla(3);
  const medida = { bajada: 0, entregas: 0 };
  const tablero = await sala();
  const lista: Invitado[] = [];
  for (const id of ids(20)) {
    const equipo = red.transporte();
    const { unirse } = equipo;
    const contado = Object.assign(equipo, {
      unirse: async (codigo: string, corte: AbortSignal) => {
        const enlace = await unirse(codigo, corte);
        return {
          identidad: enlace.identidad,
          enviar: (t: string) => enlace.enviar(t),
          cerrar: () => enlace.cerrar(),
          alCerrar: (f: () => void) => enlace.alCerrar(f),
          alRecibir: (f: (t: string) => void) =>
            enlace.alRecibir((t) => {
              medida.bajada += Buffer.byteLength(t);
              medida.entregas++;
              f(t);
            }),
        };
      },
    });
    lista.push(await entrar(tablero, id, {}, contado as typeof equipo));
  }
  tablero.iniciar();
  await pasar();
  const inicio = Date.now();
  while (motorDe(tablero).partida!.fase !== 'finPartida') {
    const p = motorDe(tablero).partida!;
    for (const c of lista) {
      const k = competidorDe(p.competidores, idDe(c))!;
      if (p.fase === 'gira' && p.turno.de === k.id) c.girar(p.ronda);
      if (k.focos === 3 && p.fase === 'resultado') c.elegir(p.id, MATERIAS.find((m) => !k.personajes.includes(m))!);
      const ya = estado(c).mia && Object.keys(estado(c).mia!.votos).length;
      if (p.fase === 'pregunta' && !ya && azar() < 0.2) c.responder(p.ronda, azar() < 0.6 ? correctaDe(tablero, idDe(c)) : 0);
    }
    await pasar(1_000);
  }
  const minutos = (Date.now() - inicio) / 60_000;
  const { ronda } = motorDe(tablero).partida!;
  console.log(
    `CONSUMO partida de 20: ${minutos.toFixed(0)} min, ${ronda} rondas, bajada ${(medida.bajada / 1e6).toFixed(2)} MB en ${medida.entregas} entregas`,
  );
  expect(lista.every((c) => c.vista().situacion === 'dentro')).toBe(true);
  expect(medida.bajada).toBeLessThan(12_000_000);
  expect(GIRO_MS + RESULTADO_MS).toBeLessThan(12_000);
});
