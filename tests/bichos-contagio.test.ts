import assert from 'node:assert/strict';
import { describe, expect, it } from 'vitest';
import { maximo, recolocar, type CartaId } from '../src/juegos/bichos/motor';
import { semilla } from './bichos-apoyo';

type Destinos = Map<CartaId, CartaId[]>;
type Reparto = Map<CartaId, CartaId>;

/** Todos los repartos posibles, probando cada bicho en cada órgano o en ninguno. */
function todos(destinos: Destinos): Reparto[] {
  return [...destinos].reduce<Reparto[]>(
    (repartos, [bicho, organos]) =>
      repartos.flatMap((r) => {
        const usados = new Set(r.values());
        return [r, ...organos.filter((o) => !usados.has(o)).map((o) => new Map(r).set(bicho, o))];
      }),
    [new Map()],
  );
}

const esValido = (destinos: Destinos, r: Reparto) =>
  [...r].every(([b, o]) => destinos.get(b)!.includes(o)) && new Set(r.values()).size === r.size;

function alAzar(azar: () => number): Destinos {
  const bichos = 1 + Math.floor(azar() * 5);
  const organos = 1 + Math.floor(azar() * 7);
  const densidad = azar();
  return new Map(
    Array.from({ length: bichos }, (_, b) => [
      b as CartaId,
      Array.from({ length: organos }, (_, o) => (100 + o) as CartaId).filter(() => azar() < densidad),
    ]),
  );
}

describe('contagio contra fuerza bruta', () => {
  it('maximo y recolocar coinciden en 600 casos', () => {
    const azar = semilla(7);
    for (let caso = 0; caso < 600; caso++) {
      const destinos = alAzar(azar);
      const repartos = todos(destinos);
      const tope = Math.max(...repartos.map((r) => r.size));
      let actual = maximo(destinos);
      expect(actual.size).toBe(tope);
      expect(esValido(destinos, actual)).toBe(true);
      const mejores = repartos.filter((r) => r.size === tope);

      // Cambios encadenados, como quien va ajustando el reparto en pantalla.
      for (let cambio = 0; cambio < 4; cambio++) {
        for (const [bicho, organos] of destinos) {
          for (const organo of organos) {
            const nuevo = recolocar(destinos, actual, bicho, organo);
            const posible = mejores.some((r) => r.get(bicho) === organo);
            assert.equal(nuevo !== null, posible);
            if (!nuevo) continue;
            assert.equal(nuevo.get(bicho), organo);
            assert.equal(nuevo.size, tope);
            assert.ok(esValido(destinos, nuevo));
          }
        }
        actual = mejores[Math.floor(azar() * mejores.length)]!;
      }
    }
  });

  it('recolocar no acepta un par incompatible', () => {
    const destinos: Destinos = new Map([[1 as CartaId, [101 as CartaId]]]);
    expect(recolocar(destinos, maximo(destinos), 1 as CartaId, 102 as CartaId)).toBeNull();
    expect(recolocar(destinos, maximo(destinos), 2 as CartaId, 101 as CartaId)).toBeNull();
  });
});
