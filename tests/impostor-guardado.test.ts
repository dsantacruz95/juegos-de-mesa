import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { guardarAjustes, guardarRonda, guardarUsadas, leerAjustes, leerRonda, leerUsadas } from '../src/juegos/impostor/guardado';
import { AJUSTES, type Ajustes, type Ronda } from '../src/juegos/impostor/motor/motor';

function almacen() {
  const datos = new Map<string, string>();
  return {
    datos,
    getItem: (c: string) => datos.get(c) ?? null,
    setItem: (c: string, v: string) => void datos.set(c, v),
    removeItem: (c: string) => void datos.delete(c),
  };
}
let local = almacen();
let sesion = almacen();
beforeEach(() => {
  local = almacen();
  sesion = almacen();
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('sessionStorage', sesion);
});
afterEach(() => vi.unstubAllGlobals());

const ajustes: Ajustes = { ...AJUSTES, nombres: ['Ana', 'Beto', 'Carla'], categorias: ['animales'], pista: true, debate: 3, sinMantener: true };
const ronda: Ronda = {
  nombres: ['Ana', 'Beto', 'Carla'], impostores: [1], categoria: 'animales', palabra: 'pulpo', pista: false,
  empieza: 2, fase: 'reparto', turno: 1, debate: 0, fin: null,
};

describe('lo que recuerda el celular', () => {
  it('va y vuelve', () => {
    expect(leerAjustes()).toEqual(AJUSTES);
    guardarAjustes(ajustes);
    guardarUsadas(['pulpo']);
    guardarRonda(ronda);
    expect(leerAjustes()).toEqual(ajustes);
    expect(leerUsadas()).toEqual(['pulpo']);
    expect(leerRonda()).toEqual(ronda);
    // La ronda vive en la pestaña y lo demás en el celular.
    expect([...sesion.datos.keys()]).toEqual(['impostor-ronda']);
    expect([...local.datos.keys()].sort()).toEqual(['impostor-ajustes', 'impostor-usadas']);
    guardarRonda({ ...ronda, vista: true });
    expect(leerRonda()?.vista).toBe(true);
    guardarRonda(null);
    expect(leerRonda()).toBeNull();
  });

  it('ignora lo dañado sin intentar repararlo', () => {
    const danos: object[] = [
      { v: 2 }, { turno: 3 }, { empieza: -1 }, { impostores: [] }, { impostores: [0, 0] }, { impostores: [0, 1] },
      { nombres: ['Ana', 'ana', 'Beto'] }, { nombres: ['Ana', 'Beto'] }, { categoria: 'otra' }, { palabra: '' }, { fase: 'x' },
    ];
    for (const dano of danos) {
      sesion.setItem('impostor-ronda', JSON.stringify({ v: 1, ...ronda, ...dano }));
      expect(leerRonda(), JSON.stringify(dano)).toBeNull();
    }
    sesion.setItem('impostor-ronda', '{roto');
    local.setItem('impostor-ajustes', 'null');
    local.setItem('impostor-usadas', '{"v":1,"usadas":[1]}');
    expect(leerRonda()).toBeNull();
    expect(leerAjustes()).toEqual(AJUSTES);
    expect(leerUsadas()).toEqual([]);
  });

  it('sin almacenamiento, o lleno, no falla', () => {
    const falla = () => {
      throw new Error('bloqueado');
    };
    vi.stubGlobal('localStorage', { getItem: falla, setItem: falla, removeItem: falla });
    vi.stubGlobal('sessionStorage', undefined);
    expect(() => {
      guardarAjustes(ajustes);
      guardarRonda(ronda);
      guardarRonda(null);
    }).not.toThrow();
    expect(leerAjustes()).toEqual(AJUSTES);
    expect(leerRonda()).toBeNull();
  });
});
