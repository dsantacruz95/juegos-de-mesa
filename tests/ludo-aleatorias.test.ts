// Partidas al azar: siempre terminan y ninguna ficha se pierde ni se duplica.
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
  aplicar,
  avanzar,
  compartida,
  crearEstado,
  equipoDe,
  esSegura,
  jugadasDe,
  type Accion,
  type EstadoLudo,
  type Largo,
  type Modo,
  type Partida,
} from '../src/juegos/ludo/motor';
import { Guardado } from '../src/juegos/ludo/red/mensajes';
import { semilla } from './apoyo';

const PARTIDAS = 25;

/** `expect` en cada paso de miles de tiros volvería lenta la prueba. */
function exigir(vale: boolean, que: string): void {
  if (!vale) throw new Error(que);
}

/** Las fichas de después salen de las de antes más los sucesos nuevos, y de nada más. */
function revisar(antes: Partida, despues: EstadoLudo, desde: number): void {
  const esperadas = new Map(antes.puestos.map((p) => [p.color, [...p.fichas]]));
  for (const s of despues.sucesos.filter((x) => x.id >= desde)) {
    if (s.tipo !== 'mueve') continue;
    exigir(esperadas.get(s.color)![s.ficha] === s.de, 'la ficha no salió de donde estaba');
    esperadas.get(s.color)![s.ficha] = s.a;
    for (const c of s.come) {
      const casilla = compartida(s.color, s.a)!;
      exigir(compartida(c.color, c.de) === casilla && !esSegura(casilla), 'comió donde no se puede');
      exigir(equipoDe(c.color, antes.modo) !== equipoDe(s.color, antes.modo), 'comió a su propio equipo');
      exigir(esperadas.get(c.color)![c.ficha] === c.de, 'la comida no estaba ahí');
      esperadas.get(c.color)![c.ficha] = -1;
    }
  }
  for (const puesto of despues.partida?.puestos ?? []) {
    exigir(String(puesto.fichas) === String(esperadas.get(puesto.color)), 'una ficha cambió sin suceso que lo cuente');
  }
}

function jugar(personas: number, modo: Modo, largo: Largo, n: number): void {
  const azar = semilla(n);
  let ahora = 1_000;
  let e = crearEstado({ modo, largo, segundos: 15 });
  const hacer = (accion: Accion) => {
    const r = aplicar(e, accion, { ahora, azar });
    exigir(r.negado === null, `negado: ${r.negado}`);
    e = r.estado;
  };
  for (let i = 0; i < personas; i++) hacer({ tipo: 'unir', jugadorId: `j${i}`, apodo: `J${i}` });
  hacer({ tipo: 'iniciar', jugadorId: 'j0' } as Accion);
  // En una de cada cinco alguien se va a media partida.
  const seVa = n % 5 === 0 ? 20 + Math.floor(azar() * 60) : -1;

  for (let paso = 0; e.partida?.fase === 'jugando'; paso++) {
    exigir(paso < 5_000, `la partida ${n} no termina`);
    const p = e.partida;
    const turno = p.turno!;
    const puesto = p.puestos.find((x) => x.color === turno.color)!;
    const desde = e.privado.siguienteId;
    ahora = turno.desde;
    if (paso === seVa) hacer({ tipo: 'salir', jugadorId: `j${Math.floor(azar() * personas)}` });
    else if (!e.jugadores.some((j) => j.id === puesto.jugadorId) || azar() < 0.02) {
      // Lo hace el juego: se salta hasta que venza, sin que parezca una suspensión.
      e = { ...e, privado: { ...e.privado, revisado: ahora + 15_500 } };
      ahora += 15_500;
      e = avanzar(e, { ahora, azar });
    } else if (turno.paso === 'tirar') {
      hacer({ tipo: 'tirar', turnoId: turno.id, jugadorId: puesto.jugadorId });
    } else {
      const jugadas = jugadasDe(p, turno.mueve, turno.dado!);
      exigir(jugadas.length > 1, 'pide elegir sin qué elegir');
      hacer({ tipo: 'mover', turnoId: turno.id, ficha: jugadas[Math.floor(azar() * jugadas.length)]!.ficha, jugadorId: puesto.jugadorId });
    }
    revisar(p, e, desde);
    // Nada de lo que produce el motor puede rechazarse por incoherente.
    exigir(v.is(Guardado, e), 'la copia no se aceptaría');
    const ahoraP = e.partida;
    if (!ahoraP) break;
    for (const x of ahoraP.puestos) {
      exigir(x.fichas.length === (largo === 'rapido' ? 2 : 4), 'se perdió o sobra una ficha');
      exigir(x.fichas.every((a) => Number.isInteger(a) && a >= -1 && a <= 56), 'avance fuera del tablero');
    }
    if (ahoraP.fase === 'jugando') exigir(ahoraP.puestos.some((x) => x.color === ahoraP.turno!.color), 'no hay de quién sea el turno');
    else {
      expect(ahoraP.turno).toBeNull();
      expect([...ahoraP.orden].sort()).toEqual(ahoraP.puestos.map((x) => x.color));
    }
  }
}

describe.each(['clasico', 'rapido'] as const)('partidas al azar, %s', (largo) => {
  it.each([
    ['todos', 2],
    ['todos', 3],
    ['todos', 4],
    ['parejas', 4],
  ] as const)('%s con %i', { timeout: 60_000 }, (modo, personas) => {
    for (let n = 1; n <= PARTIDAS; n++) jugar(personas, modo, largo, n);
  });
});
