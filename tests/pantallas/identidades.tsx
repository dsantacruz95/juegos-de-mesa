// La identidad de cada juego en las pantallas comunes, para mirarla antes de que tenga página:
// `identidades.html?juego=ludo&ver=animos|cargando|aviso`; de ¡Zas! y BINGO, también `final`.
import { createRoot } from 'react-dom/client';
import '../../src/estilos/base.css';
import { CATALOGO } from '../../src/catalogo';
import { Definiciones } from '../../src/juegos/bichos/arte/Definiciones';
import { IDENTIDAD_BICHOS } from '../../src/juegos/bichos/ui/identidad';
import { Final as FinalBingo } from '../../src/juegos/bingo/ui/Final';
import type { MesaBingo } from '../../src/juegos/bingo/ui/Sala';
import { IDENTIDAD_BINGO } from '../../src/juegos/bingo/ui/identidad';
import { IDENTIDAD_IMPOSTOR } from '../../src/juegos/impostor/ui/identidad';
import { IDENTIDAD_LUDO } from '../../src/juegos/ludo/ui/identidad';
import { IDENTIDAD_OCHO } from '../../src/juegos/ocho-locos/ui/identidad';
import { LETRAS } from '../../src/juegos/zas/motor/letras';
import { Final as FinalZas } from '../../src/juegos/zas/ui/Final';
import type { Mesa as MesaZas } from '../../src/juegos/zas/ui/mesa';
import { IDENTIDAD_ZAS } from '../../src/juegos/zas/ui/identidad';
import { Aviso } from '../../src/ui/Aviso';
import { Cargando } from '../../src/ui/Cargando';
import { ContextoMarca, type Animo, type Identidad, type Marca } from '../../src/ui/identidad';
import { Figura, Marco, Volver } from '../../src/ui/Marco';

const IDENTIDADES: Record<string, Identidad> = {
  zas: IDENTIDAD_ZAS,
  bichos: IDENTIDAD_BICHOS,
  bingo: IDENTIDAD_BINGO,
  impostor: IDENTIDAD_IMPOSTOR,
  ludo: IDENTIDAD_LUDO,
  ocholocos: IDENTIDAD_OCHO,
};

// Mientras no estén en el catálogo.
const PRONTO = [
  { id: 'ludo', nombre: 'Ludo', tono: '#22e6ff', emblema: 'M4 4h24v24H4zM36 4h24v24H36zM4 36h24v24H4zM36 36h24v24H36zM16 9a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM48 9a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 41a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM48 41a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM32 22 42 32 32 42 22 32z' },
  { id: 'ocholocos', nombre: 'Ocho locos', tono: '#ff4d6a', emblema: 'M32 12C42 12 48 18 48 26C48 30 46 33.5 43 35.5C48.5 38 52 42.5 52 48C52 57 43 62 32 62S12 57 12 48C12 42.5 15.5 38 21 35.5C18 33.5 16 30 16 26C16 18 22 12 32 12ZM23 11 17 2 28 8zM29 9 32 0 35 9zM36 8 47 2 41 11zM32 18A9 7.5 0 1 0 32 33A9 7.5 0 1 0 32 18ZM20 44C20 53 25 57 32 57S44 53 44 44Z' },
];

const datos = new URLSearchParams(location.search);
const juego = datos.get('juego') ?? 'zas';
const base = [...CATALOGO, ...PRONTO].find((j) => j.id === juego)!;
const marca: Marca = { ...IDENTIDADES[juego]!, id: base.id, nombre: base.nombre, tono: base.tono, emblema: base.emblema };
const ANIMOS: Animo[] = ['normal', 'feliz', 'triste', 'busca'];

const JUGADORES = ['Ana', 'Beto', 'Caro', 'Dani'].map((apodo, i) => ({ id: apodo, apodo, conectado: true, puntos: [3, 1, 2, 0][i]! }));
const nada = () => {};
const comun = { yo: 'Ana', esAnfitrion: true, tiempo: Date.now, alNegado: () => nada, iniciar: nada, expulsar: nada, cerrarEntrada: nada, salir: nada };
const sala = { codigo: 'K7PQ2M', titulo: 'Los viernes', anfitrionId: 'Ana', entradaAbierta: true, fotos: {}, jugadores: JUGADORES, sucesos: [] };
const ORDEN = JUGADORES.map((j) => j.id);
const numeros = Array.from({ length: 25 }, (_, i) => (i === 12 ? 0 : (i % 5) * 15 + Math.floor(i / 5) * 3 + 1));

// Solo lo que estas pantallas leen.
const zas = {
  ...comun,
  estado: {
    ...sala,
    partida: { fase: 'finPartida', ronda: 5, categoria: 'Frutas', orden: ORDEN, vivos: ['Ana'], cursor: 'Ana', letras: Object.fromEntries(LETRAS.map((l) => [l, null])), turno: null, pendientes: [], jugadas: [], limiteFase: null, votacion: null, pausaDesde: null, ganadorId: 'Ana' },
  },
} as unknown as MesaZas;
const FULL = 2 ** 25 - 1;
const bingo = {
  ...comun,
  estado: {
    ...sala,
    objetivo: { figura: 'full', casillas: FULL },
    mia: { cartilla: { id: 1, numeros }, marcas: 0 },
    partida: { id: 1, fase: 'fin', ganador: { jugadorId: 'Ana', apodo: 'Ana', numeros, casillas: FULL } },
  },
} as unknown as MesaBingo;

const VISTAS: Record<string, () => React.ReactNode> = {
  cargando: () => <Cargando momento="cargando" estado="Un momento…" />,
  aviso: () => (
    <Aviso titulo="No estás en la sala" texto="La sala terminó: quien la creó salió." objeto="puerta">
      <button type="button" className="principal">
        Crear sala
      </button>
      <button type="button">Ir al lobby</button>
    </Aviso>
  ),
  final: () => (juego === 'zas' ? <FinalZas mesa={zas} alertas={null} /> : <FinalBingo mesa={bingo} alertas={null} />),
  animos: () => (
    <Marco volver={<Volver />}>
      <h1>{marca.nombre}</h1>
      <p>{marca.lema}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 16 }}>
        {ANIMOS.map((animo) => (
          <Figura key={animo} animo={animo} />
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 24 }}>
        {marca.piezas.map((pieza, i) => (
          <div key={i} style={{ width: 90, height: 90 }}>
            {pieza}
          </div>
        ))}
      </div>
    </Marco>
  ),
};

createRoot(document.getElementById('raiz')!).render(
  <ContextoMarca value={marca}>
    <Definiciones />
    {VISTAS[datos.get('ver') ?? 'animos']!()}
  </ContextoMarca>,
);
