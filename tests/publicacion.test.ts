import { describe, expect, it } from 'vitest';
import type { VistaAnfitrion } from '../src/sala/anfitrion';
import { DirectorioMemoria } from '../src/sala/directorio/memoria';
import type { AnuncioSala } from '../src/sala/directorio/tipos';
import type { EstadoPublico } from '../src/sala/mensajes';
import { anunciar } from '../src/sala/publicacion';

const estado: EstadoPublico = {
  codigo: 'ABCDEF',
  titulo: 'Los viernes',
  ubicacion: 'PE',
  conClave: true,
  enLobby: true,
  entradaAbierta: true,
  anfitrionId: 'a',
  fotos: {},
  quietoEn: null,
  jugadores: [{ id: 'a', apodo: 'Ana', puntos: 0, conectado: true }],
  partida: null,
  sucesos: [],
};

function montar(inicial: Partial<EstadoPublico> = {}) {
  const directorio = new DirectorioMemoria();
  let salas: AnuncioSala[] = [];
  directorio.observar((lista) => (salas = lista));
  let avisar!: (vista: VistaAnfitrion) => void;
  const cambiar = (parcial: Partial<EstadoPublico>, terminada: VistaAnfitrion['terminada'] = null) =>
    avisar({ estado: { ...estado, ...parcial }, senalActiva: true, claveBloqueadaHasta: null, terminada, faltan: [] });
  const dejar = anunciar(
    {
      observar: (f) => {
        avisar = f;
        cambiar(inicial);
        return () => true;
      },
    },
    directorio,
  );
  return { cambiar, dejar, salas: () => salas };
}

describe('anuncio en el lobby', () => {
  it('publica sin apodos ni datos de la partida', () => {
    const { salas } = montar();
    expect(salas()).toEqual([
      { codigo: 'ABCDEF', titulo: 'Los viernes', ubicacion: 'PE', jugadores: 1, fase: 'esperando', conClave: true },
    ]);
  });

  it('no publica si la sala eligió no salir', () => {
    expect(montar({ enLobby: false }).salas()).toEqual([]);
  });

  it('se retira al cerrar la entrada, al terminar o al dejar de anunciar', () => {
    const { cambiar, dejar, salas } = montar();
    cambiar({ entradaAbierta: false });
    expect(salas()).toEqual([]);
    cambiar({});
    expect(salas()).toHaveLength(1);
    cambiar({}, 'cerrada');
    expect(salas()).toEqual([]);
    cambiar({});
    dejar();
    expect(salas()).toEqual([]);
  });
});
