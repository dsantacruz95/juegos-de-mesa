import { expect, it } from 'vitest';
import * as v from 'valibot';
import { aplicar, avanzar, MAX_ENTREGADAS, objetivoDe, TODAS, claveDe } from '../src/juegos/bingo/motor';
import { bingo } from '../src/juegos/bingo/red/juego';
import { MAX_COPIA } from '../src/sala/nucleo/copia';
import { sala } from './bingo-apoyo';

it('el estado va y vuelve por JSON y se retoma donde estaba', () => {
  const s = sala(20, objetivoDe('esquinas'));
  s.iniciar();
  s.completar('j3');
  s.cantar('j3');
  s.hacer({ tipo: 'marcar', partida: s.partida(), numero: s.sinSalir('j1') }, 'j1');
  const juego = bingo(s.e.objetivo);
  const texto = JSON.stringify(s.e);
  expect(v.parse(juego.guardado, JSON.parse(texto))).toEqual(s.e);
  // El peor peso, con la memoria de descartadas llena, cabe en la copia con holgura.
  const llena = Array.from({ length: MAX_ENTREGADAS }, () => claveDe(s.puesto('j0').cartilla.numeros, TODAS));
  expect(texto.length + JSON.stringify(llena).length).toBeLessThan(MAX_COPIA / 2);
  expect(juego.relevo(s.e)).toBe('pide');
  expect(juego.relevo(sala(2).e)).toBeNull();
  expect(texto.length).toBeLessThan(8_000);

  // Retomada 40 minutos después.
  const vuelta = v.parse(juego.guardado, JSON.parse(texto));
  const ahora = s.ahora + 2_400_000;
  const despues = avanzar(vuelta, { ahora, azar: s.azar });
  expect(despues.privado.puestos.j1!.castigo!.hasta).toBe(s.puesto('j1').castigo!.hasta + ahora - s.e.privado.revisado!);
  expect(despues.partida).toEqual(s.e.partida);
  expect(despues.privado.salidas).toEqual(s.e.privado.salidas);
  const { id } = despues.partida!.cantos[0]!;
  expect(aplicar(despues, { tipo: 'aceptar', jugadorId: 'j0', canto: id }, { ahora, azar: s.azar }).negado).toBeNull();
});
