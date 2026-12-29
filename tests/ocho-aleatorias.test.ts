// Partidas al azar con todas las opciones: siempre terminan y las 104 cartas están en cada paso.
import assert from 'node:assert/strict';
import { describe, expect, it } from 'vitest';
import {
  aplicar,
  avanzar,
  crearEstado,
  JUGADORES_EN_PAREJAS,
  MAX_CASTIGO,
  OPCIONES_POR_DEFECTO,
  type Accion,
  type EstadoOcho,
  type Opciones,
} from '../src/juegos/ocho-locos/motor';
import { vistaPara } from '../src/juegos/ocho-locos/red/vista';
import type { DatosDeSala } from '../src/sala/nucleo/juego';
import { comprobarCartas, elegirJugada, semilla } from './ocho-apoyo';

const MEZCLAS = [false, true].flatMap((parejas) =>
  [false, true].flatMap((acumular) => [false, true].map((hastaQueSalga) => ({ parejas, acumular, hastaQueSalga }))),
);

function comprobar(e: EstadoOcho): void {
  const p = e.partida;
  if (!p) return;
  comprobarCartas(e);
  // `assert` y no `expect`: se llama decenas de miles de veces.
  assert.ok(p.castigo >= 0 && p.castigo <= MAX_CASTIGO, `castigo ${p.castigo}`);
  assert.equal(p.turno !== null, p.fase === 'turno');
  if (p.turno) {
    assert.ok(p.puestos.includes(p.turno.jugadorId));
    assert.equal(p.turno.robo, e.privado.robada !== null);
    // Con castigo pendiente nunca se está decidiendo una robada.
    assert.ok(!(p.turno.robo && p.castigo > 0));
  }
  // Se puede acusar solo a quien tiene una.
  for (const w of p.ventanas) assert.equal(e.privado.manos[w.jugadorId]!.length, 1);
  assert.ok(e.privado.gritaron.every((id) => p.ventanas.some((w) => w.id === id)));
}

function partida(opciones: Opciones, n: number, azar: () => number) {
  let e = crearEstado(opciones);
  let ahora = 0;
  const hacer = (a: Accion) => {
    const r = aplicar(e, a, { ahora, azar });
    e = r.estado;
    return r.negado;
  };
  for (let i = 0; i < n; i++) hacer({ tipo: 'unir', jugadorId: `J${i}`, apodo: `J${i}` });
  assert.equal(hacer({ tipo: 'iniciar' }), null);

  const vistos = { jugadas: 0, pillados: 0, barajas: 0, salidas: 0 };
  let pasos = 0;
  while (e.partida?.fase === 'turno') {
    assert.ok(++pasos < 6_000, 'no termina');
    ahora += 1 + Math.floor(azar() * 1_500);
    e = avanzar(e, { ahora, azar });
    comprobar(e);
    const p = e.partida;
    if (p?.fase !== 'turno') break;
    const alguien = () => p.puestos[Math.floor(azar() * p.puestos.length)]!;
    const ventana = p.ventanas[Math.floor(azar() * p.ventanas.length)];
    if (ventana && azar() < 0.4) {
      const quien = alguien();
      const gritar = azar() < 0.4;
      hacer({
        tipo: gritar ? 'gritar' : 'acusar',
        ventanaId: ventana.id,
        jugadorId: gritar ? ventana.jugadorId : quien,
      });
    } else if (p.puestos.length > 2 && azar() < 0.004) {
      assert.equal(hacer({ tipo: 'salir', jugadorId: alguien() }), null);
      vistos.salidas++;
    } else if (azar() < 0.03) {
      // Deja que venza.
      ahora = Math.max(ahora, (p.turno!.limite ?? ahora) + 600);
      for (let t = e.privado.revisado!; t < ahora; ) e = avanzar(e, { ahora: (t = Math.min(ahora, t + 1_500)), azar });
    } else {
      const { jugadorId } = p.turno!;
      const jugada = elegirJugada(vistaPara(e, {} as DatosDeSala, jugadorId), jugadorId, azar)!;
      const negado = hacer({ ...jugada, jugadorId } as Accion);
      // Lo único que se le puede negar a quien juega desde su vista es su última carta que espera.
      const espera = e.partida?.ventanas.some((w) => w.jugadorId === jugadorId);
      if (negado) assert.ok(espera, `${jugada.tipo}: ${negado}`);
      else if (jugada.tipo === 'jugar') vistos.jugadas++;
    }
    comprobar(e);
    for (const s of e.sucesos.slice(-3)) {
      if (s.tipo === 'pillado') vistos.pillados++;
      if (s.tipo === 'baraja') vistos.barajas++;
    }
  }
  return { e, vistos };
}

describe('partidas al azar', () => {
  it.each(MEZCLAS)('parejas $parejas, acumular $acumular, hasta que salga $hastaQueSalga', { timeout: 30_000 }, (mezcla) => {
    const tamanos = mezcla.parejas ? JUGADORES_EN_PAREJAS : [2, 3, 4, 5, 6, 7, 8];
    const total = { jugadas: 0, pillados: 0, barajas: 0, salidas: 0 };
    for (const n of tamanos) {
      for (let caso = 0; caso < 3; caso++) {
        const azar = semilla(n * 100 + caso * 7 + Number(mezcla.acumular) * 3 + Number(mezcla.hastaQueSalga));
        const segundos = ([20, 30, null] as const)[caso]!;
        const { e, vistos } = partida({ ...OPCIONES_POR_DEFECTO, ...mezcla, segundos }, n, azar);
        // Termina con ganador, o se detiene porque alguien de una pareja salió.
        if (e.partida) {
          assert.equal(e.partida.fase, 'finPartida');
          assert.ok(e.partida.ganadores.length > 0);
        } else assert.ok(mezcla.parejas);
        for (const clave of Object.keys(total) as (keyof typeof total)[]) total[clave] += vistos[clave];
      }
    }
    expect(total.jugadas).toBeGreaterThan(100);
    expect(total.pillados).toBeGreaterThan(0);
  });
});
