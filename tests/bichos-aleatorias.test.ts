import assert from 'node:assert/strict';
import { describe, expect, it } from 'vitest';
import {
  aplicar,
  avanzar,
  cartaDe,
  crearEstado,
  jugadasValidas,
  SEGUNDOS_DE_TURNO,
  type Accion,
  type CartaId,
  type EstadoBichos,
  type Objetivo,
  type Opciones,
} from '../src/juegos/bichos/motor';
import { comprobarCartas, semilla } from './bichos-apoyo';

type Azar = () => number;

const elegir = <T>(azar: Azar, lista: readonly T[]) => lista[Math.floor(azar() * lista.length)]!;

/** Los objetivos que corresponden a cada opción ofrecida; del reparto, el propuesto. */
function objetivos(opciones: Opciones): (Objetivo | undefined)[] {
  switch (opciones.tipo) {
    case 'ninguna':
      return [];
    case 'directa':
      return [undefined];
    case 'organo':
      return opciones.organos.map((organo) => ({ organo }));
    case 'pareja':
      return opciones.parejas.map((organos) => ({ organos }));
    case 'jugador':
      return opciones.jugadores.map((jugador) => ({ jugador }));
    case 'reparto':
      return [{ reparto: [...opciones.propuesto] }];
  }
}

/** Las parejas valen en cualquier orden y del reparto hay más de uno válido. */
function seOfrece(opciones: Opciones, objetivo: Objetivo | undefined): boolean {
  if (objetivo && 'organos' in objetivo && opciones.tipo === 'pareja') {
    const clave = (par: CartaId[]) => [...par].sort().join();
    return opciones.parejas.some((par) => clave(par) === clave(objetivo.organos));
  }
  if (objetivo && 'reparto' in objetivo && opciones.tipo === 'reparto') {
    const [par] = objetivo.reparto;
    return opciones.maximo === 1 && par !== undefined && !!opciones.destinos.get(par[0])?.includes(par[1]);
  }
  return objetivos(opciones).some((o) => JSON.stringify(o) === JSON.stringify(objetivo));
}

const publicos = (e: EstadoBichos) =>
  e.partida!.puestos.map((p) => ({ ...p, cartas: e.privado.manos[p.id]!.length }));

function congelar<T>(valor: T): T {
  if (typeof valor === 'object' && valor !== null && !Object.isFrozen(valor)) {
    Object.values(valor).forEach(congelar);
    Object.freeze(valor);
  }
  return valor;
}

/** Comprueba las invariantes sin usar las funciones del motor. */
function comprobar(e: EstadoBichos): void {
  const p = e.partida;
  if (!p) return;
  comprobarCartas(e);
  const ganan: string[] = [];
  for (const { id, cuerpo } of p.puestos) {
    const colores: string[] = [];
    let sanos = 0;
    for (const pila of cuerpo) {
      const [organo, ...encima] = pila.map(cartaDe);
      assert.equal(organo!.tipo, 'organo');
      const tipos = encima.map((c) => c.tipo).join();
      assert.ok(['', 'bicho', 'medicina', 'medicina,medicina'].includes(tipos));
      colores.push((organo as { color: string }).color);
      if (tipos !== 'bicho') sanos++;
    }
    assert.equal(new Set(colores).size, colores.length);
    if (sanos >= 4) ganan.push(id);
  }
  for (const mano of Object.values(e.privado.manos)) assert.ok(mano.length <= 3);
  if (p.fase === 'turno') {
    assert.deepEqual(ganan, []);
    assert.deepEqual(p.ganadores, []);
    assert.ok(p.puestos.length >= 2);
    assert.ok(e.jugadores.some((j) => j.id === p.turno!.jugadorId));
    assert.ok(p.puestos.some((x) => x.id === p.turno!.jugadorId));
    assert.ok(e.privado.manos[p.turno!.jugadorId]!.length > 0);
  } else {
    assert.equal(p.turno, null);
    assert.deepEqual(p.ganadores, ganan);
    assert.ok(ganan.length > 0);
  }
}

/** Jugadas que nadie ofrece: ninguna puede cambiar nada. */
function inventadas(e: EstadoBichos, azar: Azar): [Accion, string][] {
  const turno = e.partida!.turno!;
  const { jugadorId, id: turnoId } = turno;
  const mano = e.privado.manos[jugadorId]! as number[] as CartaId[];
  const carta = elegir(azar, mano);
  const cualquiera = () => Math.floor(azar() * 68) as CartaId;
  const ajena = Array.from({ length: 68 }, (_, i) => i as CartaId).find((c) => !mano.includes(c))!;
  const otro = e.partida!.puestos.find((p) => p.id !== jugadorId)!.id;
  const objetivo = elegir<Objetivo | undefined>(azar, [
    undefined,
    { organo: cualquiera() },
    { organos: [cualquiera(), cualquiera()] },
    { jugador: elegir(azar, [jugadorId, otro, 'nadie']) },
    { reparto: [[cualquiera(), cualquiera()]] },
    { reparto: [] },
  ]);
  const jugadas: [Accion, string][] = [
    [{ tipo: 'jugar', jugadorId, turnoId: turnoId - 1, carta }, 'no_es_tu_turno'],
    [{ tipo: 'descartar', jugadorId: otro, turnoId, cartas: [carta] }, 'no_es_tu_turno'],
    [{ tipo: 'jugar', jugadorId, turnoId, carta: ajena }, 'no_tienes_esa_carta'],
    [{ tipo: 'descartar', jugadorId, turnoId, cartas: [carta, ajena] }, 'no_tienes_esa_carta'],
  ];
  if (!seOfrece(jugadasValidas(publicos(e), jugadorId, carta), objetivo)) {
    jugadas.push([{ tipo: 'jugar', jugadorId, turnoId, carta, objetivo }, 'jugada_invalida']);
  }
  return jugadas;
}

function partida(n: number, caso: number) {
  const azar = semilla(caso);
  const segundos = SEGUNDOS_DE_TURNO[caso % SEGUNDOS_DE_TURNO.length]!;
  let ahora = 0;
  let e = crearEstado(segundos);
  const hacer = (accion: Accion) => {
    const r = aplicar(e, accion, { ahora, azar });
    assert.equal(r.negado, null);
    e = r.estado;
  };
  for (let i = 0; i < n; i++) hacer({ tipo: 'unir', jugadorId: `J${i}`, apodo: `J${i}` });
  hacer({ tipo: 'iniciar' });
  comprobar(e);
  let llegados = n;

  let paso = 0;
  for (; paso < 400 && e.partida?.fase === 'turno'; paso++) {
    // Con el estado congelado, cualquier escritura sobre la entrada lanza un error.
    if (paso % 7 === 0) congelar(e);
    ahora += 1000;
    e = avanzar(e, { ahora, azar });
    const turno = e.partida!.turno!;
    const { jugadorId, id: turnoId } = turno;

    if (paso % 5 === 0) {
      for (const [accion, motivo] of inventadas(e, azar)) {
        const r = aplicar(e, accion, { ahora, azar });
        assert.equal(r.negado, motivo);
        assert.equal(r.estado, e);
      }
    }
    const mano = e.privado.manos[jugadorId]! as number[] as CartaId[];
    if (paso % 13 === 0) {
      for (const carta of mano) {
        for (const objetivo of objetivos(jugadasValidas(publicos(e), jugadorId, carta))) {
          const r = aplicar(e, { tipo: 'jugar', jugadorId, turnoId, carta, objetivo }, { ahora, azar });
          assert.equal(r.negado, null);
        }
      }
    }

    const suerte = azar();
    if (suerte < 0.004 * n) {
      const sale = elegir(azar, e.jugadores).id;
      hacer({ tipo: azar() < 0.5 ? 'salir' : 'expulsar', jugadorId: sale });
    } else if (suerte < 0.04 && e.jugadores.length < 6) {
      hacer({ tipo: 'unir', jugadorId: `J${llegados}`, apodo: `J${llegados++}` });
    } else if (suerte < 0.07) {
      const j = elegir(azar, e.jugadores);
      hacer({ tipo: 'conexion', jugadorId: j.id, conectado: !j.conectado });
    } else if (suerte < 0.1 && segundos !== null) {
      // Deja correr el reloj como el anfitrión, sin suspensiones.
      while (e.partida?.turno?.id === turnoId) {
        ahora += 1500;
        e = avanzar(e, { ahora, azar });
      }
    } else {
      const jugables = mano.flatMap((carta) => {
        const todos = objetivos(jugadasValidas(publicos(e), jugadorId, carta));
        return todos.length ? [{ carta, objetivo: elegir(azar, todos) }] : [];
      });
      if (jugables.length && suerte < 0.92) {
        hacer({ tipo: 'jugar', jugadorId, turnoId, ...elegir(azar, jugables) });
      } else {
        const cuantas = 1 + Math.floor(azar() * mano.length);
        hacer({ tipo: 'descartar', jugadorId, turnoId, cartas: mano.slice(0, cuantas) });
      }
    }
    comprobar(e);
  }
  return { e, paso };
}

describe('partidas aleatorias', () => {
  it('500 partidas de 2 a 6 cumplen las invariantes', () => {
    const finales = { ganadas: 0, detenidas: 0, sinTerminar: 0 };
    for (let caso = 0; caso < 500; caso++) {
      const { e } = partida(2 + (caso % 5), caso + 1);
      if (!e.partida) finales.detenidas++;
      else if (e.partida.fase === 'finPartida') finales.ganadas++;
      else finales.sinTerminar++;
    }
    expect(finales.ganadas).toBeGreaterThan(250);
    expect(finales.sinTerminar).toBeLessThan(10);
  }, 60_000);
});
