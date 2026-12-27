import { describe, expect, it } from 'vitest';
import { CADUCA_MS, guardarAsiento, leerAsiento, olvidarAsiento, type Almacenes } from '../src/sala/asiento';

function almacen() {
  const datos = new Map<string, string>();
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
    key: (i: number) => [...datos.keys()][i] ?? null,
    get length() {
      return datos.size;
    },
  };
}
const nuevos = (): Almacenes => ({ pestana: almacen(), equipo: almacen() });
const asiento = { apodo: 'Ana', secreto: 'a'.repeat(32) };

describe('asiento guardado', () => {
  it('queda en la pestaña y en el equipo, y caduca a las 24 h', () => {
    const a = nuevos();
    guardarAsiento('ABCDEF', asiento, a, 0);
    expect(leerAsiento('ABCDEF', a, 1)).toEqual({ deEstaPestana: asiento, guardado: asiento });
    expect(leerAsiento('ABCDEF', a, CADUCA_MS + 1)).toEqual({ deEstaPestana: null, guardado: null });
  });

  it('salir en plena partida solo olvida el de la pestaña', () => {
    const a = nuevos();
    guardarAsiento('ABCDEF', asiento, a);
    olvidarAsiento('ABCDEF', true, a);
    expect(leerAsiento('ABCDEF', a)).toEqual({ deEstaPestana: null, guardado: asiento });
    olvidarAsiento('ABCDEF', false, a);
    expect(leerAsiento('ABCDEF', a).guardado).toBeNull();
  });

  it('mirar desde otra pestaña no pisa ni borra el asiento de quien juega', () => {
    const juega = nuevos();
    const mira: Almacenes = { pestana: almacen(), equipo: juega.equipo };
    const mirando = { apodo: '', secreto: 'b'.repeat(32) };
    guardarAsiento('ABCDEF', asiento, juega);
    guardarAsiento('ABCDEF', mirando, mira);
    expect(leerAsiento('ABCDEF', mira)).toEqual({ deEstaPestana: mirando, guardado: asiento });
    olvidarAsiento('ABCDEF', false, mira);
    expect(leerAsiento('ABCDEF', mira)).toEqual({ deEstaPestana: null, guardado: asiento });
  });

  it('al guardar borra los viejos y tolera datos rotos o un almacenamiento bloqueado', () => {
    const a = nuevos();
    guardarAsiento('VIEJA2', asiento, a, 0);
    a.equipo.setItem('jdm:zas:ROTA22', '{');
    guardarAsiento('ABCDEF', asiento, a, CADUCA_MS + 1);
    expect(a.equipo.length).toBe(1);

    const falla = () => {
      throw new Error('bloqueado');
    };
    const bloqueado = { getItem: falla, setItem: falla, removeItem: falla, key: falla, length: 0 };
    const b = { pestana: bloqueado, equipo: bloqueado };
    expect(() => guardarAsiento('ABCDEF', asiento, b)).not.toThrow();
    expect(leerAsiento('ABCDEF', b).guardado).toBeNull();
  });
});
