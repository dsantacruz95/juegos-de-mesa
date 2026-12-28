// El lobby con varios juegos: qué viaja en el anuncio, qué se acepta al leerlo y el cupo de cada uno.
import { describe, expect, it } from 'vitest';
import { CATALOGO, juegoDe } from '../src/catalogo';
import { aValor, leerAnuncios } from '../src/sala/directorio/esquema';
import { DirectorioMemoria } from '../src/sala/directorio/memoria';
import type { AnuncioSala } from '../src/sala/directorio/tipos';
import { anunciar, anuncioDe } from '../src/sala/publicacion';
import { ordenarSalas } from '../src/sala/ubicacion';

const estado = {
  codigo: 'ABCDEF',
  titulo: 'Los viernes',
  ubicacion: 'PE' as const,
  conClave: false,
  enLobby: true,
  entradaAbierta: true,
  anfitrionId: 'tablero',
  fotos: {},
  quietoEn: null,
  jugadores: [],
  partida: null,
};
const leer = (dato: object) =>
  leerAnuncios({ ABCDEF: { t: 'Sala', u: 'PE', e: 'esperando', k: false, ts: 1, ...dato } }, 1);

describe('sala sin quien la dirija', () => {
  const dato = { ABCDEF: { t: 'Sala', u: 'PE', n: 2, e: 'esperando', k: false, ts: 1 } };

  it('en pausa sigue en la lista y lo dice; cerrada, no sale', () => {
    expect(leerAnuncios(dato, 1)[0]).not.toHaveProperty('enPausa');
    expect(leerAnuncios(dato, 1, () => 'pausa')).toEqual([expect.objectContaining({ codigo: 'ABCDEF', enPausa: true })]);
    expect(leerAnuncios(dato, 1, () => 'cerrada')).toEqual([]);
  });

  it('va detrás de las que esperan con alguien al mando', () => {
    const sala = { ubicacion: 'PE' as const, jugadores: 2, fase: 'esperando' as const };
    const orden = ordenarSalas([{ ...sala, id: 'pausa', enPausa: true }, { ...sala, id: 'activa' }], 'PE');
    expect(orden.map((s) => s.id)).toEqual(['activa', 'pausa']);
  });
});

describe('anuncio de cada juego', () => {
  it('el de ¡Zas! no lleva juego y el de BICHOS viaja como j', () => {
    expect(aValor(anuncioDe({ ...estado, jugadores: [{ conectado: true }] })!)).toEqual({ t: 'Los viernes', u: 'PE', n: 1, e: 'esperando', k: false });
    expect(anuncioDe(estado)).not.toHaveProperty('juego');
    expect(aValor(anuncioDe(estado, 'bichos')!)).toMatchObject({ n: 0, j: 'bichos' });
  });

  it('se publica y se lee con su juego, también un tablero sin nadie sentado', () => {
    const directorio = new DirectorioMemoria();
    let salas: AnuncioSala[] = [];
    directorio.observar((lista) => (salas = lista));
    anunciar(
      {
        observar: (f) => {
          f({ estado, senalActiva: true, claveBloqueadaHasta: null, terminada: null, faltan: [] });
          return () => true;
        },
      },
      directorio,
      'bichos',
    );
    expect(salas).toEqual([expect.objectContaining({ codigo: 'ABCDEF', jugadores: 0, juego: 'bichos' })]);
  });

  it('el de BINGO viaja como j, con su cupo de 20', () => {
    expect(aValor(anuncioDe(estado, 'bingo')!)).toMatchObject({ n: 0, j: 'bingo' });
    expect(leer({ n: 0, j: 'bingo' })).toHaveLength(1);
    expect(leer({ n: 20, j: 'bingo' })).toHaveLength(1);
    expect(leer({ n: 21, j: 'bingo' })).toEqual([]);
  });

  it('se descartan los cupos fuera de rango y los juegos que no existen', () => {
    expect(leer({ n: 8 })).toHaveLength(1);
    expect(leer({ n: 0 })).toEqual([]);
    expect(leer({ n: 0, j: 'bichos' })).toHaveLength(1);
    expect(leer({ n: 6, j: 'bichos' })).toHaveLength(1);
    expect(leer({ n: 7, j: 'bichos' })).toEqual([]);
    expect(leer({ n: 2, j: 'zas' })).toEqual([]);
    expect(leer({ n: 2, j: 'otro' })).toEqual([]);
  });
});

describe('catálogo y orden', () => {
  it('tiene los cuatro juegos con su página y su rango', () => {
    expect(CATALOGO.map((j) => [j.nombre, j.ruta, j.jugadores])).toEqual([
      ['¡Zas!', './zas/', '2 a 8 jugadores'],
      ['BICHOS', './bichos/', '2 a 6 jugadores'],
      ['BINGO', './bingo/', '2 a 20 jugadores'],
      ['El Impostor', './impostor/', '3 a 20 · un solo celular'],
    ]);
    // Sin sala ni cupo: el lobby no lo conoce.
    expect(CATALOGO.filter((j) => 'cupo' in j).map((j) => j.id)).toEqual(['zas', 'bichos', 'bingo']);
  });

  it('cada sala está llena según el cupo de su juego', () => {
    const salas = [
      { id: 'bichos', juego: 'bichos' as const, ubicacion: 'PE' as const, jugadores: 6, fase: 'esperando' as const },
      { id: 'zas', juego: 'zas' as const, ubicacion: 'PE' as const, jugadores: 6, fase: 'esperando' as const },
    ];
    expect(ordenarSalas(salas, 'PE', (s) => juegoDe(s.juego).cupo).map((s) => s.id)).toEqual(['zas', 'bichos']);
  });
});
