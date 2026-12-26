import { describe, expect, it } from 'vitest';
import { continenteDe, nombreDe, ordenarSalas, UBICACIONES, ubicacionDeZona } from '../src/sala/ubicacion';

describe('ubicación', () => {
  it.each([
    ['America/Lima', 'PE'],
    ['America/Argentina/Salta', 'AR'],
    ['America/Buenos_Aires', 'AR'],
    ['America/Indiana/Knox', 'US'],
    ['America/Sao_Paulo', 'BR'],
    ['Atlantic/Canary', 'ES'],
    ['America/Toronto', 'otro-america'],
    ['Atlantic/Bermuda', 'otro-america'],
    ['Europe/Paris', 'otro-europa'],
    ['Africa/Cairo', 'otro-africa'],
    ['Asia/Tokyo', 'otro-asia'],
    ['Pacific/Auckland', 'otro-oceania'],
    ['UTC', 'nd'],
    [undefined, 'nd'],
  ])('%s es %s', (zona, esperado) => {
    expect(ubicacionDeZona(zona)).toBe(esperado);
  });

  it('cada ubicación tiene nombre y cabe en las reglas de la base', () => {
    for (const u of UBICACIONES) {
      expect(u).toMatch(/^([A-Z][A-Z]|otro-[a-z]{2,12}|nd)$/);
      expect(nombreDe(u).length).toBeGreaterThan(3);
    }
    expect(nombreDe('PE')).toBe('Perú');
    expect(continenteDe('ES')).toBe('europa');
    expect(continenteDe('nd')).toBeNull();
  });

  it('ordena por país, región y resto; luego cupo y estado, sin mover los empates', () => {
    const sala = (id: string, ubicacion: (typeof UBICACIONES)[number], jugadores = 2, fase: 'esperando' | 'jugando' = 'esperando') => ({ id, ubicacion, jugadores, fase });
    const salas = [
      sala('europa', 'otro-europa'),
      sala('region-llena', 'CO', 8),
      sala('region-jugando', 'CL', 3, 'jugando'),
      sala('region', 'MX'),
      sala('mia-llena', 'PE', 8),
      sala('mia-2', 'PE'),
      sala('mia-1', 'PE'),
      sala('sin', 'nd'),
    ];
    expect(ordenarSalas(salas, 'PE').map((s) => s.id)).toEqual([
      'mia-2', 'mia-1', 'mia-llena', 'region', 'region-jugando', 'region-llena', 'europa', 'sin',
    ]);
    expect(ordenarSalas(salas, 'nd')[0]!.id).toBe('europa');
  });
});
