import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { objetivoDe } from '../src/juegos/bingo/motor';
import { tomarAnfitrion } from '../src/juegos/bingo/red/anfitrion';
import { Cliente } from '../src/juegos/bingo/red/cliente';
import { MAX_HACIA_CLIENTE } from '../src/sala/nucleo/mensajes';
import { semilla } from './apoyo';
import { montar } from './bingo-apoyo';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('sala de BINGO', () => {
  it('20 cartillas y 4 mirones entran; el que sobra, no; mensajes dentro del tope', { timeout: 60_000 }, async () => {
    const s = await montar({ personas: 20, mirones: 4, objetivo: objetivoDe('full') });
    await s.avanzar(30_000);
    const todos = [...s.gente, ...s.miran];
    expect(todos.every((g) => g.cliente.vista().situacion === 'dentro')).toBe(true);
    const sobra = s.entrar('Uno más');
    await s.avanzar(5_000);
    expect(sobra.cliente.vista().rechazo?.motivo).toBe('sala_llena');

    expect(s.anfitrion.iniciar()).toBeNull();
    const { id } = s.anfitrion.estado().partida!;
    for (let van = 0; van < 10; van++) {
      expect(s.anfitrion.sacar(id, van)).toBeNull();
      await s.avanzar(1_500);
      for (const g of s.gente) g.cliente.marcar(id, g.cliente.vista().estado!.mia!.cartilla.numeros[van % 5]!);
      await s.avanzar(1_000);
    }
    for (const g of todos) {
      expect(g.cliente.vista().estado!.partida!.bolilla).toBe(s.anfitrion.estado().partida!.bolilla);
      expect(Math.max(...g.textos.map((t) => t.length))).toBeLessThan(MAX_HACIA_CLIENTE / 4);
    }
    s.anfitrion.cerrar();
  });

  it('CB16 y CB27: quien se cae vuelve con cartilla, marcas y castigo', async () => {
    const s = await montar({ personas: 3 });
    await s.avanzar(3_000);
    s.anfitrion.iniciar();
    const { id } = s.anfitrion.estado().partida!;
    s.anfitrion.sacar(id, 0);
    await s.avanzar(1_000);
    const [ana] = s.gente;
    const { cartilla } = ana!.cliente.vista().estado!.mia!;
    ana!.cliente.marcar(id, cartilla.numeros.find((n) => n && !s.anfitrion.cabina().salidas.includes(n))!);
    await s.avanzar(1_000);
    const antes = ana!.cliente.vista().estado!.mia!;
    expect(antes.castigo).not.toBeNull();
    ana!.equipo.caer();
    ana!.equipo.volver();
    await s.avanzar(40_000);
    expect(ana!.cliente.vista().situacion).toBe('dentro');
    expect(ana!.cliente.vista().estado!.mia).toEqual(antes);
    s.anfitrion.cerrar();
  });

  it('sin red el cantador no saca; al volver espera a la gente y el juego sigue', async () => {
    const s = await montar({ personas: 3 });
    await s.avanzar(3_000);
    s.anfitrion.iniciar();
    const { id } = s.anfitrion.estado().partida!;
    s.red.cambiarSenal(s.anfitrion.codigo, false);
    await s.avanzar(5_000);
    expect(s.anfitrion.sacar(id, 0)).toBe('sin_red');
    s.red.cambiarSenal(s.anfitrion.codigo, true);
    await s.avanzar(40_000);
    expect(s.anfitrion.sacar(id, 0)).toBeNull();
    await s.avanzar(1_000);
    for (const g of s.gente) expect(g.cliente.vista().estado!.partida!.van).toBe(1);
    s.anfitrion.cerrar();
  });

  it('otro jugador toma el mando: el historial y la partida siguen en su cabina', async () => {
    const s = await montar({ personas: 3 });
    await s.avanzar(3_000);
    s.anfitrion.iniciar();
    const { id } = s.anfitrion.estado().partida!;
    for (let van = 0; van < 3; van++) {
      expect(s.anfitrion.sacar(id, van)).toBeNull();
      await s.avanzar(2_500);
    }
    const { salidas } = s.anfitrion.cabina();
    const [ana] = s.gente;
    s.red.ausentar(s.anfitrion.codigo, true);
    await s.avanzar(5_000);
    const nuevo = await tomarAnfitrion(s.anfitrion.codigo, { transport: ana!.equipo, ahora: Date.now, fecha: Date.now, azar: semilla(1) });
    ana!.cliente.salir();
    expect(nuevo.cabina().salidas).toEqual(salidas);
    expect(nuevo.estado().mia).not.toBeNull();
    nuevo.seguir();
    await s.avanzar(3_000);
    expect(nuevo.sacar(id, 3)).toBeNull();
    nuevo.cerrar();
  });

  it('la pregunta de quién canta sale cuando ya se puede tomar el mando, y nadie lo toma solo', async () => {
    const s = await montar({ personas: 2 });
    const transport = s.red.transporte();
    let tomas = 0;
    const eli = new Cliente({
      transport,
      codigo: s.anfitrion.codigo,
      apodo: 'Eli',
      ahora: Date.now,
      dirigir: () => (tomas++, tomarAnfitrion(s.anfitrion.codigo, { transport, ahora: Date.now, fecha: Date.now })),
    });
    await s.avanzar(3_000);
    s.anfitrion.iniciar();
    await s.avanzar(1_000);
    s.red.ausentar(s.anfitrion.codigo, true);
    await s.avanzar(2_000);
    expect(eli.vista()).toMatchObject({ situacion: 'reconectando', puedeDirigir: false });
    await s.avanzar(5_000);
    expect(eli.vista().puedeDirigir).toBe(true);
    expect(tomas).toBe(0);
    eli.salir();
    s.anfitrion.cerrar();
  });

  it('quien canta y juega usa las mismas acciones; la cola de la cabina trae cartilla y marcas', async () => {
    const s = await montar({ personas: 2, juegaElCantador: true, objetivo: objetivoDe('esquinas') });
    await s.avanzar(3_000);
    expect(s.anfitrion.cambiarCartilla(s.anfitrion.estado().mia!.cartilla.id)).toBeNull();
    s.anfitrion.iniciar();
    const { id } = s.anfitrion.estado().partida!;
    const esquinas = () => [0, 4, 20, 24].map((i) => s.anfitrion.estado().mia!.cartilla.numeros[i]!);
    while (esquinas().some((n) => !s.anfitrion.cabina().salidas.includes(n))) {
      expect(s.anfitrion.sacar(id, s.anfitrion.cabina().salidas.length)).toBeNull();
      await s.avanzar(2_500);
    }
    for (const n of esquinas()) expect(s.anfitrion.marcar(id, n)).toBeNull();
    expect(s.anfitrion.cantar(id)).toBeNull();
    const [canto] = s.anfitrion.cabina().cola;
    expect(canto).toMatchObject({ jugadorId: s.anfitrion.anfitrionId, marcas: s.anfitrion.estado().mia!.marcas });
    expect(s.anfitrion.resolver(canto!.canto, true)).toBeNull();
    await s.avanzar(1_000);
    expect(s.gente[0]!.cliente.vista().estado!.partida!.ganador!.jugadorId).toBe(s.anfitrion.anfitrionId);
    s.anfitrion.cerrar();
  });

  it('repetir una marca o un BINGO ya en cola no cuenta como cambio: no se guarda ni se envía', async () => {
    const s = await montar({ personas: 2, juegaElCantador: true, objetivo: objetivoDe('esquinas') });
    await s.avanzar(3_000);
    s.anfitrion.iniciar();
    const { id } = s.anfitrion.estado().partida!;
    const esquinas = () => [0, 4, 20, 24].map((i) => s.anfitrion.estado().mia!.cartilla.numeros[i]!);
    while (esquinas().some((n) => !s.anfitrion.cabina().salidas.includes(n))) {
      expect(s.anfitrion.sacar(id, s.anfitrion.cabina().salidas.length)).toBeNull();
      await s.avanzar(2_500);
    }
    for (const n of esquinas()) s.anfitrion.marcar(id, n);
    expect(s.anfitrion.cantar(id)).toBeNull();
    await s.avanzar(1_000);
    let avisos = -1; // El primero es el de empezar a observar.
    s.anfitrion.observar(() => avisos++);
    expect(s.anfitrion.marcar(id, esquinas()[0]!)).toBeNull();
    expect(s.anfitrion.cantar(id)).toBeNull();
    await s.avanzar(1_000);
    expect(avisos).toBe(0);
    s.anfitrion.cerrar();
  });

  it('quien llega con la sala en pausa y no tiene asiento deja de ver «Cantar yo» tras el primer intento', async () => {
    const s = await montar({ personas: 2 });
    await s.avanzar(3_000);
    s.anfitrion.iniciar();
    await s.avanzar(1_000);
    s.red.ausentar(s.anfitrion.codigo, true);
    await s.avanzar(7_000);
    const llega = (conAsiento: boolean) => {
      const transport = s.red.transporte();
      return new Cliente({
        transport,
        codigo: s.anfitrion.codigo,
        apodo: 'Fito',
        conAsiento,
        ahora: Date.now,
        dirigir: () => tomarAnfitrion(s.anfitrion.codigo, { transport, ahora: Date.now, fecha: Date.now }),
      });
    };
    const [nuevo, recarga] = [llega(false), llega(true)];
    await s.avanzar(1_000);
    expect(nuevo.vista().puedeDirigir).toBe(true);
    await nuevo.dirigir();
    await recarga.dirigir();
    await s.avanzar(12_000);
    expect(nuevo.vista()).toMatchObject({ situacion: 'reconectando', puedeDirigir: false, sinMando: true });
    // Quien dice tener asiento lo sigue viendo: su fallo pudo ser pasajero.
    expect(recarga.vista()).toMatchObject({ puedeDirigir: true, sinMando: false });
    // Cuando la sala sigue, entra sin tocar nada.
    s.red.ausentar(s.anfitrion.codigo, false);
    await s.avanzar(10_000);
    expect(nuevo.vista().situacion).toBe('dentro');
    nuevo.salir();
    recarga.salir();
    s.anfitrion.cerrar();
  });
});
