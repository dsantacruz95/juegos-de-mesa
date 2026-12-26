// Bordes que las demás pruebas no cubren.
import { describe, expect, it } from 'vitest';
import { validarNombre } from '../src/sala/anfitrion';
import { claveDePalabra, letraInicial } from '../src/juegos/zas/motor/letras';
import { Mesa } from './apoyo';

/** Rechaza la primera palabra y devuelve qué pasa al reenviar otra. */
function reintentar(rechazada: string, segunda: string) {
  const m = new Mesa(3);
  const jugada = m.jugar(rechazada);
  m.impugnar('B', jugada);
  m.votar(false, 'B', 'C');
  const turno = m.p.turno!;
  return m.probar({ tipo: 'jugar', jugadorId: turno.jugadorId, turnoId: turno.id, palabra: segunda });
}

describe('palabras', () => {
  it('la rechazada no vuelve cambiando mayúsculas, tildes o espacios', () => {
    expect(reintentar('Árbol viejo', '  arbol   VIEJO ')).toBe('ya_rechazada');
  });

  it.each(['Burbuja.', 'Burbuja!', 'Burbuja 🙂', 'Bur-buja', 'Burbu ja'])(
    'la rechazada «Burbuja» no vuelve como «%s»',
    (segunda) => {
      expect(reintentar('Burbuja', segunda)).toBe('ya_rechazada');
    },
  );

  it('tildes y diéresis cuentan como su letra; la Ñ y los signos quedan fuera', () => {
    expect(['Árbol', 'éxito', 'Ígneo', 'Óvalo', 'Úlcera', 'Ümlaut', 'arbol'].map(letraInicial)).toEqual(
      ['A', 'E', 'I', 'O', 'U', 'U', 'A'],
    );
    for (const palabra of ['Ñandú', 'n\u0303andú', 'kiwi', 'queso', 'wafle', 'xilófono', 'yogur', 'zorro', '¡Ay!', '1 pez']) {
      expect(letraInicial(palabra), palabra).toBeNull();
    }
    expect(claveDePalabra('Piña')).not.toBe(claveDePalabra('Pina'));
  });
});

describe('apodos y títulos', () => {
  it('cuenta caracteres visibles para los emojis simples', () => {
    expect(validarNombre('🎲'.repeat(16), 16)).not.toBeNull();
    expect(validarNombre('🎲'.repeat(17), 16)).toBeNull();
    expect(validarNombre('\u200b\u200d', 16)).toBeNull();
  });

  it('un emoji compuesto (familia, oficio) se conserva entero', () => {
    for (const emoji of ['👨‍👩‍👧', '👩🏽‍🚀', '🏳️‍🌈']) expect(validarNombre(emoji, 16)).toBe(emoji);
    // Fuera de ese caso el unificador sigue siendo un invisible más.
    expect(validarNombre('An\u200da', 16)).toBe('Ana');
    expect(validarNombre('🎲\u200d', 16)).toBe('🎲');
  });
});
