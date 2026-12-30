// La identidad de cada juego en las pantallas comunes, para mirarla antes de que tenga página:
// `identidades.html?juego=ludo&ver=animos|cargando|aviso`; de los que tienen salas menos BICHOS, también `final`.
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
import { IDENTIDAD_TRIVIA } from '../../src/juegos/trivia/ui/identidad';
import { LETRAS } from '../../src/juegos/zas/motor/letras';
import { Final as FinalZas } from '../../src/juegos/zas/ui/Final';
import type { Mesa as MesaZas } from '../../src/juegos/zas/ui/mesa';
import { IDENTIDAD_ZAS } from '../../src/juegos/zas/ui/identidad';
import { Aviso } from '../../src/ui/Aviso';
import { Cargando } from '../../src/ui/Cargando';
import { ContextoMarca, type Animo, type Identidad, type Marca } from '../../src/ui/identidad';
import { Figura, Marco, Volver } from '../../src/ui/Marco';
import { FINALES } from './finales';

const IDENTIDADES: Record<string, Identidad> = {
  zas: IDENTIDAD_ZAS,
  bichos: IDENTIDAD_BICHOS,
  bingo: IDENTIDAD_BINGO,
  impostor: IDENTIDAD_IMPOSTOR,
  ludo: IDENTIDAD_LUDO,
  ocholocos: IDENTIDAD_OCHO,
  trivia: IDENTIDAD_TRIVIA,
};

const datos = new URLSearchParams(location.search);
const juego = datos.get('juego') ?? 'zas';
const base = CATALOGO.find((j) => j.id === juego)!;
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
  final: () => FINALES[juego]?.() ?? (juego === 'zas' ? <FinalZas mesa={zas} alertas={null} /> : <FinalBingo mesa={bingo} alertas={null} />),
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
