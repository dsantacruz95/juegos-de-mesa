import assert from 'node:assert/strict';
import * as v from 'valibot';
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
  type OpcionesDeMazo,
} from '../src/juegos/bichos/motor';
import { Guardado } from '../src/juegos/bichos/red/mensajes';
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
      if ((organo as { color: string }).color === 'gris') assert.equal(tipos, '');
      // Sobre una megamedicina no va nada más.
      if (tipos === 'medicina,medicina') assert.ok(!('fuerte' in encima[0]!));
      colores.push((organo as { color: string }).color);
      if (tipos !== 'bicho') sanos++;
    }
    assert.equal(new Set(colores).size, colores.length);
    if (sanos >= 4) ganan.push(id);
  }
  for (const mano of Object.values(e.privado.manos)) assert.ok(mano.length <= 3);
  if (!e.mazoCon.expansion) {
    assert.deepEqual([p.aire, p.paso, p.saltados, p.fuera], [null, null, [], []]);
  }
  const sentados = p.puestos.map((x) => x.id);
  for (const id of p.saltados) assert.ok(sentados.includes(id));
  if (p.aire) {
    assert.equal(p.turno!.jugadorId, p.aire.jugadorId);
    assert.equal(p.turno!.limite, null);
    for (const id of [...p.aire.atacados, ...p.aire.frenaron]) assert.ok(sentados.includes(id));
  }
  if (p.fase !== 'turno') assert.deepEqual([p.aire, p.paso, p.saltados], [null, null, []]);
  if (p.tregua !== null) {
    // Quien jugó a Viti sigue sentado y todavía no le ha vuelto a tocar.
    assert.ok(e.mazoCon.viti);
    assert.ok(p.puestos.some((x) => x.id === p.tregua));
    if (!p.paso) assert.notEqual(p.turno?.jugadorId, p.tregua);
  }
  if (p.fase === 'turno') {
    assert.deepEqual(ganan, []);
    assert.deepEqual(p.ganadores, []);
    assert.ok(p.puestos.length >= 2);
    assert.ok(e.jugadores.some((j) => j.id === p.turno!.jugadorId));
    assert.ok(p.puestos.some((x) => x.id === p.turno!.jugadorId));
    // Con la carta en el aire o frenada, la mano puede haber quedado vacía.
    if (!p.aire && p.paso?.tipo !== 'redirige') assert.ok(e.privado.manos[p.turno!.jugadorId]!.length > 0);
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
  const cualquiera = () => Math.floor(azar() * 102) as CartaId;
  const ajena = Array.from({ length: 102 }, (_, i) => i as CartaId).find((c) => !mano.includes(c))!;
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
  if (!seOfrece(jugadasValidas(publicos(e), jugadorId, carta, e.partida!), objetivo)) {
    jugadas.push([{ tipo: 'jugar', jugadorId, turnoId, carta, objetivo }, 'jugada_invalida']);
  }
  return jugadas;
}

/** Por dónde pasaron las partidas, para saber que las aleatorias llegan a todo. */
type Vistos = Set<string>;

function partida(n: number, caso: number, mazoCon: OpcionesDeMazo, vistos: Vistos) {
  const azar = semilla(caso);
  const segundos = SEGUNDOS_DE_TURNO[caso % SEGUNDOS_DE_TURNO.length]!;
  let ahora = 0;
  let e = crearEstado(segundos, mazoCon);
  const hacer = (accion: Accion) => {
    const r = aplicar(e, accion, { ahora, azar });
    assert.equal(r.negado, null, JSON.stringify(accion));
    e = r.estado;
  };
  /** Deja correr el reloj como el anfitrión, sin suspensiones. */
  const esperar = (turnoId: number) => {
    for (let i = 0; e.partida?.turno?.id === turnoId; i++) {
      assert.ok(i < 100, 'el reloj no desbloquea la partida');
      ahora += 1500;
      e = avanzar(e, { ahora, azar });
    }
  };
  for (let i = 0; i < n; i++) hacer({ tipo: 'unir', jugadorId: `J${i}`, apodo: `J${i}` });
  hacer({ tipo: 'iniciar' });
  comprobar(e);
  let llegados = n;

  let paso = 0;
  const limite = mazoCon.expansion ? 900 : 400;
  for (; paso < limite && e.partida?.fase === 'turno'; paso++) {
    // Con el estado congelado, cualquier escritura sobre la entrada lanza un error.
    if (paso % 7 === 0) congelar(e);
    ahora += 1000;
    e = avanzar(e, { ahora, azar });
    if (e.partida?.fase !== 'turno') break;
    const { turno, aire, paso: enPaso } = e.partida;
    const { jugadorId, id: turnoId } = turno!;
    if (aire) vistos.add('aire');
    // Lo que se guarda para el relevo tiene que poder leerse en cualquier punto.
    if (paso % 11 === 0 || aire || enPaso) {
      const leido = v.safeParse(Guardado, JSON.parse(JSON.stringify(e)));
      assert.ok(leido.success, JSON.stringify(leido.issues?.[0]?.path?.map((x) => x.key)));
    }
    if (enPaso) vistos.add(enPaso.tipo);
    for (const s of e.sucesos) vistos.add(s.tipo);

    if (paso % 5 === 0 && !aire && !enPaso) {
      for (const [accion, motivo] of inventadas(e, azar)) {
        const r = aplicar(e, accion, { ahora, azar });
        assert.equal(r.negado, motivo);
        assert.equal(r.estado, e);
      }
    }
    const mano = e.privado.manos[jugadorId]! as number[] as CartaId[];
    // Frenada, la carta está fuera de la mano.
    const cartas = enPaso?.tipo === 'redirige' ? [enPaso.carta] : mano;
    if (paso % 13 === 0 && !aire) {
      for (const carta of cartas) {
        for (const objetivo of objetivos(jugadasValidas(publicos(e), jugadorId, carta, e.partida!))) {
          const r = aplicar(e, { tipo: 'jugar', jugadorId, turnoId, carta, objetivo }, { ahora, azar });
          assert.equal(r.negado, null);
          comprobar(r.estado);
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
    } else if (suerte < 0.09) {
      // El anfitrión se durmió o se quedó sin red.
      ahora += 45_000;
      e = avanzar(e, { ahora, azar, sinRed: suerte < 0.08 });
    } else if (aire) {
      // Quien puede frena a veces; al final la ventana siempre se cierra sola.
      for (const id of aire.atacados) {
        if (azar() < 0.6) {
          const r = aplicar(e, { tipo: 'frenar', jugadorId: id, turnoId }, { ahora, azar });
          if (!r.negado) e = r.estado;
        }
      }
      comprobar(e);
      esperar(turnoId);
    } else if (suerte < 0.12 && segundos !== null) {
      esperar(turnoId);
    } else {
      const jugables = cartas.flatMap((carta) => {
        const todos = objetivos(jugadasValidas(publicos(e), jugadorId, carta, e.partida!));
        return todos.length ? [{ carta, objetivo: elegir(azar, todos) }] : [];
      });
      // Una frenada siempre tiene a dónde ir: si no, ya se habría resuelto.
      if (enPaso?.tipo === 'redirige') assert.ok(jugables.length);
      if (jugables.length && (enPaso?.tipo === 'redirige' || suerte < 0.92)) {
        hacer({ tipo: 'jugar', jugadorId, turnoId, ...elegir(azar, jugables) });
      } else if (enPaso) {
        hacer({ tipo: 'terminar', jugadorId, turnoId });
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
  it.each([
    ['básica', false, false],
    ['básica con Viti', false, true],
    ['expansión', true, false],
    ['expansión con Viti', true, true],
  ])('300 partidas de 2 a 6 en %s cumplen las invariantes y ninguna se traba', (_, expansion, viti) => {
    const finales = { ganadas: 0, detenidas: 0, sinTerminar: 0 };
    const vistos: Vistos = new Set();
    for (let caso = 0; caso < 300; caso++) {
      const { e } = partida(2 + (caso % 5), caso + 1, { expansion, viti }, vistos);
      if (!e.partida) finales.detenidas++;
      else if (e.partida.fase === 'finPartida') finales.ganadas++;
      else finales.sinTerminar++;
    }
    console.log('ALEATORIAS', _, JSON.stringify(finales));
    expect(finales.ganadas).toBeGreaterThan(150);
    expect(finales.sinTerminar).toBeLessThan(10);
    const deLaExpansion = ['aire', 'redirige', 'extra', 'trueque', 'burbuja', 'frasco', 'cafecito', 'sin_efecto'];
    expect(deLaExpansion.filter((x) => vistos.has(x))).toEqual(expansion ? deLaExpansion : []);
    expect(vistos.has('viti')).toBe(viti);
  }, 60_000);
});
