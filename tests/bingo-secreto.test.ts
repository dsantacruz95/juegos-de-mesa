import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIGURAS, objetivoDe, type EstadoBingo } from '../src/juegos/bingo/motor';
import { diferencia } from '../src/juegos/bingo/red/cambios';
import type { VistaBingo } from '../src/juegos/bingo/red/mensajes';
import { vistaPara } from '../src/juegos/bingo/red/vista';
import { semilla } from './apoyo';
import { DATOS, dependenDelHistorial, fugas, montar, sala } from './bingo-apoyo';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Sin contenido: la respuesta al ping. */
const vacio = (texto: string) => texto.startsWith('{"tipo":"pong"');

describe('secreto en la sala', () => {
  it('nadie recibe el historial ni una cartilla ajena; lo ajeno no lleva contenido', { timeout: 60_000 }, async () => {
    const azar = semilla(5);
    const s = await montar({ personas: 6, mirones: 1, juegaElCantador: true, objetivo: { figura: 'libre', casillas: FIGURAS.esquinas }, semillaDe: 3 });
    await s.avanzar(10_000);
    const todos = [...s.gente, ...s.miran];
    const conContenido = (g: (typeof todos)[number]) => g.textos.filter((t) => !vacio(t)).length;
    // Cambiar de cartilla en la espera: solo se entera su dueño.
    const antes = todos.map(conContenido);
    s.gente[0]!.cliente.cambiarCartilla(s.gente[0]!.cliente.vista().estado!.mia!.cartilla.id);
    await s.avanzar(1_000);
    expect(todos.map(conContenido)).toEqual(antes.map((n, i) => n + Number(i === 0)));

    expect(s.anfitrion.iniciar()).toBeNull();
    await s.avanzar(1_000);
    let tarde: (typeof todos)[number] | null = null;
    let rechazos = 0;
    for (let van = 0; van < 75 && s.anfitrion.estado().partida!.fase === 'jugando'; van++) {
      const p = s.anfitrion.estado().partida!;
      expect(s.anfitrion.sacar(p.id, van)).toBeNull();
      await s.avanzar(2_500);
      if (van === 10) {
        tarde = s.entrar('', true);
        todos.push(tarde);
        await s.avanzar(5_000);
      }
      if (van === 12) {
        s.gente[1]!.equipo.caer();
        s.gente[1]!.equipo.volver();
        await s.avanzar(40_000);
      }
      for (const g of s.gente) {
        const { mia, partida } = g.cliente.vista().estado!;
        const n = azar() < 0.1 ? mia!.cartilla.numeros.find((x) => x && !s.anfitrion.cabina().salidas.includes(x)) : partida!.bolilla!;
        if (!n || !mia!.cartilla.numeros.includes(n)) continue;
        const previo = todos.map(conContenido);
        g.cliente.marcar(p.id, n);
        await s.avanzar(600);
        // Ni la marca ni el castigo de uno llevan nada a los demás.
        todos.forEach((otro, i) => otro !== g && expect(conContenido(otro)).toBe(previo[i]));
      }
      // El cantador marca y canta desde su pestaña.
      const { mia, partida } = s.anfitrion.estado();
      if (mia!.cartilla.numeros.includes(partida!.bolilla!)) s.anfitrion.marcar(p.id, partida!.bolilla!);
      if (s.anfitrion.cantar(p.id) === null) {
        await s.avanzar(600);
        const canto = s.anfitrion.cabina().cola.find((c) => c.jugadorId === s.anfitrion.anfitrionId);
        if (canto) {
          expect(s.miran[0]!.cliente.vista().estado!.partida!.delCantador).toEqual(canto.numeros);
          s.anfitrion.resolver(canto.canto, van > 60);
        }
      }
      for (const g of s.gente) g.cliente.cantar(p.id);
      await s.avanzar(600);
      for (const c of s.anfitrion.cabina().cola) {
        if (s.anfitrion.resolver(c.canto, van > 60) === null && van <= 60) rechazos++;
      }
      await s.avanzar(600);
    }
    await s.avanzar(1_000);
    expect(s.anfitrion.estado().partida!.fase).toBe('finPartida');
    expect(rechazos).toBeGreaterThan(0);
    const { salidas } = s.anfitrion.cabina();
    for (const g of todos) {
      expect(fugas(g.textos)).toEqual([]);
      // Lo ajeno no produce ni un mensaje con solo la secuencia.
      expect(g.textos.filter((t) => /^\{"tipo":"cambio","seq":\d+\}$/.test(t))).toEqual([]);
      expect(g.textos.join('')).not.toContain('salidas');
      if (g.cliente.vista().jugadorId === null) expect(g.textos.filter((t) => t.includes('"mia":{'))).toEqual([]);
    }
    // Quien llega con 11 fuera no recibe jamás las diez primeras.
    const vistas = tarde!.textos.map((t) => JSON.parse(t)).flatMap((x) => (x.estado ?? x).partida?.bolilla ?? []);
    expect(vistas.length).toBeGreaterThan(10);
    expect(vistas.filter((n) => salidas.indexOf(n) < 10)).toEqual([]);
    s.anfitrion.cerrar();
  });

  it('el cantador sin cartilla tampoco tiene historial en su vista; solo en su cabina', async () => {
    const s = await montar({ personas: 2 });
    await s.avanzar(3_000);
    s.anfitrion.iniciar();
    const { id } = s.anfitrion.estado().partida!;
    for (let van = 0; van < 5; van++) {
      expect(s.anfitrion.sacar(id, van)).toBeNull();
      await s.avanzar(2_500);
    }
    const { salidas } = s.anfitrion.cabina();
    expect(salidas).toHaveLength(5);
    const estado = JSON.stringify({ tipo: 'bienvenida', jugadorId: null, seq: 0, estado: s.anfitrion.estado() });
    expect(fugas([estado])).toEqual([]);
    expect(s.anfitrion.estado().partida!.bolilla).toBe(salidas.at(-1));
    // La cabina es una copia: tocarla no toca el juego.
    (salidas as number[]).length = 0;
    expect(s.anfitrion.cabina().salidas).toHaveLength(5);
    s.anfitrion.cerrar();
  });

  it('sacar, aceptar, rechazar, terminar y cambiar la figura no entran por la red', async () => {
    const s = await montar({ personas: 3 });
    await s.avanzar(3_000);
    s.anfitrion.iniciar();
    await s.avanzar(1_000);
    const { id } = s.anfitrion.estado().partida!;
    const antes = JSON.stringify(s.anfitrion.estado());
    const [intruso] = s.gente;
    const enviar = (mensaje: object) => (intruso!.cliente as unknown as { enviar(m: object): void }).enviar(mensaje);
    enviar({ tipo: 'sacar', partida: id, van: 0 });
    enviar({ tipo: 'terminar', partida: id });
    await s.avanzar(600);
    expect(JSON.stringify(s.anfitrion.estado())).toBe(antes);
    expect(s.anfitrion.cabina().salidas).toEqual([]);
    s.anfitrion.cerrar();
  });
});

describe('el detector ve cada vía', () => {
  /** Tres bolillas fuera, un rechazo y un cantador que canta. */
  function conHistorial() {
    const s = sala(3);
    s.iniciar();
    s.completar('j1');
    s.cantar('j1');
    s.hacer({ tipo: 'rechazar', canto: s.e.partida!.cantos[0]!.id });
    s.completar('j0');
    s.cantar('j0');
    s.hacer({ tipo: 'marcar', partida: s.partida(), numero: s.sinSalir('j2') }, 'j2');
    return s;
  }

  type Trampa = (vista: VistaBingo, e: EstadoBingo) => void;
  const previas = (e: EstadoBingo) => e.privado.salidas.slice(0, -1);
  const suelta = (dato: unknown) => dato as Record<string, unknown>;
  const trampas: Record<string, Trampa> = {
    'campo nuevo en la vista': (x, e) => void (suelta(x).historial = previas(e)),
    'en los datos de la partida': (x, e) => void (suelta(x.partida).salidas = previas(e)),
    'en un jugador': (x, e) => void (suelta(x.jugadores[0]).vistas = previas(e)),
    'en lo suyo': (x, e) => x.mia && void (suelta(x.mia).antes = previas(e)[0]),
    'en un suceso': (x, e) => void (x.sucesos = x.sucesos.map((y) => ({ ...y, numero: previas(e)[0] }))),
    'en un rechazo': (x, e) => x.mia?.rechazo && void (suelta(x.mia.rechazo).numero = previas(e)[0]),
    'en la cola': (x, e) => void (suelta(x.partida!.cantos[0]).numero = previas(e)[0]),
    'disfrazado de cartilla': (x, e) => void (x.partida!.delCantador = previas(e)),
    'como número del castigo': (x, e) => x.mia?.castigo && void (x.mia.castigo.numero = previas(e)[0]!),
    'como suma en un campo permitido': (x, e) => void (x.partida!.id = previas(e).reduce((a, b) => a + b, 0)),
    'como la bolilla anterior': (x, e) => void (x.partida!.bolilla = previas(e).at(-1)!),
  };

  it.each(Object.entries(trampas))('falla con una fuga %s', (_, trampa) => {
    const s = conHistorial();
    const mala: typeof vistaPara = (e, datos, para) => {
      const vista = structuredClone(vistaPara(e, datos, para));
      trampa(vista, e);
      return vista;
    };
    const enviados = [null, 'j0', 'j1', 'j2'].flatMap((id) => {
      const vista = mala(s.e, DATOS, id);
      const cambio = diferencia(vistaPara(sala(3).e, DATOS, id), vista);
      return [
        JSON.stringify({ tipo: 'bienvenida', jugadorId: id, seq: 0, estado: vista }),
        JSON.stringify({ tipo: 'cambio', seq: 1, ...cambio }),
      ];
    });
    expect(fugas(enviados).length + dependenDelHistorial(mala, s.e, s.azar).length).toBeGreaterThan(0);
  });

  it('falla con un campo de más en una negativa o en un cambio', () => {
    expect(fugas(['{"tipo":"negado","accion":"cantar","motivo":"incompleto","falta":7}'])).not.toEqual([]);
    expect(fugas(['{"tipo":"cambio","seq":1,"salidas":[1,2]}'])).not.toEqual([]);
  });

  it('y pasa con la vista de verdad', () => {
    const s = conHistorial();
    expect(dependenDelHistorial(vistaPara, s.e, s.azar)).toEqual([]);
    for (const id of [null, 'j0', 'j1', 'j2']) {
      expect(fugas([JSON.stringify({ tipo: 'bienvenida', jugadorId: id, seq: 0, estado: vistaPara(s.e, DATOS, id) })])).toEqual([]);
    }
  });

  it('CB25: la cartilla del cantador se ve solo mientras su propio BINGO está en la cola', () => {
    const s = sala(3, objetivoDe('l'));
    s.iniciar();
    const delCantador = () => vistaPara(s.e, DATOS, null).partida!.delCantador;
    s.completar('j1');
    s.cantar('j1');
    expect(delCantador()).toBeNull();
    s.completar('j0');
    s.cantar('j0');
    expect(delCantador()).toEqual(s.puesto('j0').cartilla.numeros);
    s.hacer({ tipo: 'rechazar', canto: s.e.partida!.cantos[1]!.id });
    expect(delCantador()).toBeNull();
  });
});
