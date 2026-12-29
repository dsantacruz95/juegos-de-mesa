import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tomarAnfitrion } from '../src/juegos/ludo/red/anfitrion';
import { ludo } from '../src/juegos/ludo/red/juego';
import { MensajeAnfitrion, MensajeDeAsiento } from '../src/juegos/ludo/red/mensajes';
import { esquemaDeCopia, MAX_COPIA } from '../src/sala/nucleo/copia';
import { MAX_HACIA_CLIENTE } from '../src/sala/nucleo/mensajes';
import { semilla } from './apoyo';
import { montar } from './ludo-apoyo';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

type Sala = Awaited<ReturnType<typeof montar>>;
const partida = (s: Sala) => s.anfitrion.estado().partida!;
const dados = (s: Sala) => s.anfitrion.estado().sucesos.filter((x) => x.tipo === 'dado');
/** Todos ven lo mismo: no hay nada oculto. */
const igualParaTodos = (s: Sala) => {
  const { partida: p, sucesos } = s.anfitrion.estado();
  for (const g of [...s.gente, ...s.miran]) {
    expect(g.cliente.vista().estado).toMatchObject({ partida: p, sucesos });
    for (const texto of g.textos) expect(v.safeParse(MensajeAnfitrion, JSON.parse(texto)).success).toBe(true);
  }
};
/** Juega el asiento del turno, sea el anfitrión o un invitado. */
async function turno(s: Sala) {
  await s.avanzar(5_000);
  const t = partida(s).turno!;
  const { jugadorId } = partida(s).puestos.find((x) => x.color === t.color)!;
  const g = s.gente.find((x) => x.cliente.vista().jugadorId === jugadorId);
  if (t.paso === 'tirar') g ? g.cliente.tirar(t.id) : s.anfitrion.tirar(t.id);
  else {
    const fichas = partida(s).puestos.find((x) => x.color === t.mueve)!.fichas;
    for (let ficha = 0; ficha < fichas.length && partida(s).turno!.id === t.id; ficha++) {
      if (g) g.cliente.mover(t.id, ficha);
      else s.anfitrion.mover(t.id, ficha);
      await s.avanzar(300);
    }
  }
  await s.avanzar(500);
  expect(partida(s).turno?.id).not.toBe(t.id);
}

async function iniciada(opciones: Parameters<typeof montar>[0] = { personas: 1 }) {
  const s = await montar(opciones);
  await s.avanzar(2_000);
  expect(s.anfitrion.iniciar()).toBeNull();
  await s.avanzar(3_000);
  return s;
}

describe('sala de Ludo', () => {
  it('4 asientos y 4 mirones; el que sobra mira o no entra; todos ven lo mismo dentro del tope (CL5, CL7)', { timeout: 30_000 }, async () => {
    const s = await montar({ personas: 4, mirones: 4, dirige: false, opciones: { modo: 'parejas' } });
    await s.avanzar(3_000);
    const sobra = s.entrar('Eli');
    const otro = s.entrar('', true);
    await s.avanzar(3_000);
    expect(sobra.cliente.vista().rechazo?.motivo).toBe('sala_llena');
    expect(otro.cliente.vista().rechazo?.motivo).toBe('sin_lugar_para_mirar');
    expect(s.anfitrion.iniciar()).toBeNull();
    for (let i = 0; i < 12; i++) await turno(s);
    igualParaTodos(s);
    for (const g of s.gente) expect(Math.max(...g.textos.map((t) => t.length))).toBeLessThan(MAX_HACIA_CLIENTE / 4);
    s.red.ausentar(s.anfitrion.codigo, true);
    await s.avanzar(5_000);
    const { estado } = await s.gente[0]!.equipo.tomar(s.anfitrion.codigo);
    expect(estado.length).toBeLessThan(MAX_COPIA / 4);
    const copia = v.safeParse(esquemaDeCopia(ludo()), JSON.parse(estado));
    expect(copia.success).toBe(true);
    s.anfitrion.abandonar();
  });

  it('dos tocan la misma casa a la vez: la toma el primero y al otro se le avisa (CL4)', async () => {
    const s = await montar({ personas: 2 });
    await s.avanzar(2_000);
    const avisos: string[] = [];
    for (const g of s.gente) g.cliente.alNegado((_, motivo) => avisos.push(motivo));
    for (const g of s.gente) g.cliente.tomarColor(3);
    await s.avanzar(1_000);
    expect(avisos).toEqual(['color_ocupado']);
    expect(s.anfitrion.estado().jugadores.filter((j) => j.color === 3)).toHaveLength(1);
    s.anfitrion.cerrar();
  });

  it('el doble toque del dado es un solo tiro; fuera de turno se rechaza (CL8, CL9)', async () => {
    const s = await iniciada();
    const t = partida(s).turno!;
    const suyo = partida(s).puestos.find((x) => x.color === t.color)!.jugadorId;
    const [ana] = s.gente;
    const avisos: string[] = [];
    ana!.cliente.alNegado((_, motivo) => avisos.push(motivo));
    if (suyo === ana!.cliente.vista().jugadorId) ana!.cliente.tirar(t.id);
    else expect(s.anfitrion.tirar(t.id)).toBeNull();
    ana!.cliente.tirar(t.id);
    ana!.cliente.tirar(t.id);
    ana!.cliente.mover(999, 0);
    await s.avanzar(1_000);
    expect(dados(s)).toHaveLength(1);
    expect(avisos.length).toBeGreaterThanOrEqual(2);
    expect(new Set(avisos)).toEqual(new Set(['no_es_tu_turno']));
    igualParaTodos(s);
    s.anfitrion.cerrar();
  });

  it('lo que solo hace quien dirige no existe como mensaje, y lo mal formado cierra el enlace', async () => {
    for (const forzado of [
      { tipo: 'acomodar', quien: 'x', color: 1 },
      { tipo: 'opciones', opciones: { modo: 'todos', largo: 'rapido', segundos: 15 } },
      { tipo: 'iniciar' },
      { tipo: 'tirar', turnoId: 1, n: 6 },
      { tipo: 'mover', turnoId: 1, ficha: 9 },
      { tipo: 'emote', n: 99 },
    ]) {
      expect(v.safeParse(MensajeDeAsiento, forzado).success, forzado.tipo).toBe(false);
    }
    const s = await montar({ personas: 1 });
    await s.avanzar(2_000);
    const pedido = s.red.transporte().unirse(s.anfitrion.codigo, new AbortController().signal);
    await s.avanzar(1_000);
    const enlace = await pedido;
    let cerrado = false;
    enlace.alCerrar(() => (cerrado = true));
    enlace.enviar(JSON.stringify({ tipo: 'hola', v: 402, apodo: 'Eli' }));
    await s.avanzar(1_000);
    for (let i = 0; i < 3; i++) enlace.enviar(JSON.stringify({ tipo: 'opciones', opciones: { modo: 'parejas', largo: 'rapido', segundos: null } }));
    await s.avanzar(1_000);
    expect(cerrado).toBe(true);
    expect(s.anfitrion.estado().opciones).toMatchObject({ modo: 'todos', largo: 'clasico' });
    s.anfitrion.cerrar();
  });

  it('emotes y objetos viajan como un número hasta 59', async () => {
    const s = await montar({ personas: 2 });
    await s.avanzar(2_000);
    const [ana, beto] = s.gente;
    const llegan: number[] = [];
    beto!.cliente.alEmote((_, n) => llegan.push(n));
    expect(ana!.cliente.emotear(59)).toBe(true);
    expect(ana!.cliente.emotear(60)).toBe(false);
    await s.avanzar(1_000);
    expect(llegan).toEqual([59]);
    s.anfitrion.cerrar();
  });

  it('quien recarga o se corta recupera casa, fichas y turno (CL28)', async () => {
    const s = await iniciada({ personas: 2, opciones: { segundos: null } });
    for (let i = 0; i < 4; i++) await turno(s);
    const [ana] = s.gente;
    const id = ana!.cliente.vista().jugadorId;
    const antes = partida(s).puestos.find((x) => x.jugadorId === id);
    ana!.equipo.caer();
    ana!.equipo.volver();
    await s.avanzar(1_000);
    expect(ana!.cliente.vista().situacion).toBe('dentro');
    expect(ana!.cliente.vista().jugadorId).toBe(id);
    expect(partida(s).puestos.find((x) => x.jugadorId === id)!.color).toBe(antes!.color);
    s.anfitrion.cerrar();
  });

  it('relevo con el dado rodando: el número y el turno no cambian ni se vuelve a tirar (CL32, CL33)', async () => {
    const s = await iniciada({ personas: 2 });
    s.dado(6);
    const t = partida(s).turno!;
    const suyo = partida(s).puestos.find((x) => x.color === t.color)!.jugadorId;
    const g = s.gente.find((x) => x.cliente.vista().jugadorId === suyo);
    if (g) g.cliente.tirar(t.id);
    else s.anfitrion.tirar(t.id);
    await s.avanzar(200);
    const visto = { partida: partida(s), sucesos: s.anfitrion.estado().sucesos };
    expect(dados(s)).toHaveLength(1);
    s.red.ausentar(s.anfitrion.codigo, true);
    const [ana] = s.gente;
    await s.avanzar(5_500);
    const nuevo = await tomarAnfitrion(s.anfitrion.codigo, { transport: ana!.equipo, ahora: Date.now, fecha: Date.now, azar: semilla(1) });
    ana!.cliente.salir();
    expect(nuevo.estado().sucesos).toEqual(visto.sucesos);
    const p = nuevo.estado().partida!;
    expect(p.puestos.map((x) => x.fichas)).toEqual(visto.partida.puestos.map((x) => x.fichas));
    expect(p.turno).toMatchObject({ id: visto.partida.turno!.id, color: visto.partida.turno!.color, seises: 1 });
    nuevo.cerrar();
  });

  it('sin red no se juega ni corre el reloj; al volver sigue (CL34)', async () => {
    const s = await iniciada({ personas: 2 });
    s.red.cambiarSenal(s.anfitrion.codigo, false);
    const antes = dados(s).length;
    await s.avanzar(60_000);
    expect(s.anfitrion.tirar(partida(s).turno!.id)).toBe('sin_senal');
    expect(dados(s)).toHaveLength(antes);
    s.red.cambiarSenal(s.anfitrion.codigo, true);
    await s.avanzar(5_000);
    expect(partida(s).puestos.every((x) => x.vencidos === 0)).toBe(true);
    s.anfitrion.cerrar();
  });
});
