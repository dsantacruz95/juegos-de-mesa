// Banco de pantalla de Ocho locos: la partida con datos fijos, sin salas, red ni reloj.
// Solo lo sirve Vite en desarrollo; no entra en lo publicado.
// Parámetros: jugadores=8 · n=20 (mis cartas) · mano=29,16 · turno=j0 · castigo=8 · robo (robé una que sirve)
// una=j4,j5 (quienes tienen una sola; con j0, soy yo) · parejas · tablero (sin asiento) · reves · ausente=j3 · anchos · anuncio=grito
// sala (la pantalla entera, con sus avisos) · aviso=texto (uno que llega de fuera, como el de relevo)
// En la página: `probar('…')` cambia de caso sin recargar, `hacer(paso)` juega, `negar(motivo)` niega y `pedidos` es lo enviado.
// `cortar(true)` deja sin conexión y `reconectar()` trae la bienvenida nueva.
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '../../src/estilos/base.css';
import { Definiciones } from '../../src/juegos/ocho-locos/arte/Definiciones';
import { castigoDe, colorDe, siguiente, type CartaId, type Color, type DatosSuceso, type MotivoLocal, type MotivoNegado } from '../../src/juegos/ocho-locos/motor';
import type { VistaOcho } from '../../src/juegos/ocho-locos/red/mensajes';
import type { DatosAnuncio } from '../../src/juegos/ocho-locos/ui/Anuncio';
import type { MesaOcho } from '../../src/juegos/ocho-locos/ui/mesa';
import { Partida } from '../../src/juegos/ocho-locos/ui/Partida';
import { Sala } from '../../src/juegos/ocho-locos/ui/Sala';
import { DefinicionesNeon } from '../../src/ui/emotes/neon';

const AHORA = 1_000_000;
const APODOS = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fito', 'Gina', 'Hugo'];
const ANCHOS = ['WWWWWWWWWWWWWWWW', 'MMMMMMMMMMMMMMMM', 'Mª José de la W.', 'WMWMWMWMWMWMWMWM', 'OOOOOOOOOOOOOOOO', 'Maximiliano Wong', 'Mmmmmmmmmmmmmmmm', 'Wwwwwwwwwwwwwwww'];
const TIENEN = [0, 5, 3, 9, 7, 6, 12, 4];
/** Una mano surtida: sus primeras `n` cartas. */
const SURTIDA = [4, 14, 28, 42, 56, 62, 78, 96, 8, 33, 38, 66, 70, 84, 90, 100, 16, 20, 24, 46, 50, 58, 74, 88, 97, 2, 10, 30, 52, 60, 80, 94];

function preparar(q: URLSearchParams): VistaOcho {
  const lista = (nombre: string) => q.get(nombre)?.split(',').filter(Boolean) ?? null;
  const cuantos = Number(q.get('jugadores') ?? 7);
  const mano = (lista('mano')?.map(Number) ?? SURTIDA.slice(0, Number(q.get('n') ?? 7))) as CartaId[];
  const castigo = Number(q.get('castigo') ?? 0);
  const monton = (castigo ? [27, 9, 61, 43, 67] : [27, 9, 61, 55, 29]) as CartaId[];
  const arriba = monton.at(-1)!;
  const color = colorDe(arriba) ?? 'cian';
  const conUna = lista('una') ?? [];
  const ids = APODOS.slice(0, cuantos).map((_, i) => `j${i}`);
  const apodos = q.has('anchos') ? ANCHOS : APODOS;
  return {
    codigo: 'K7MQ2R',
    titulo: 'Sala de Ana',
    ubicacion: 'PE' as VistaOcho['ubicacion'],
    conClave: false,
    enLobby: true,
    entradaAbierta: true,
    anfitrionId: 'j0',
    fotos: {},
    quietoEn: null,
    opciones: { parejas: q.has('parejas'), acumular: true, hastaQueSalga: false, segundos: 30 },
    jugadores: ids.map((id, i) => ({ id, apodo: apodos[i]!, conectado: id !== q.get('ausente') })),
    marcador: { j0: 2, j2: 1, j5: 3 },
    partida: {
      fase: 'turno',
      puestos: ids.map((id, i) => ({ id, cartas: conUna.includes(id) ? 1 : i === 0 ? mano.length : TIENEN[i]! })),
      turno: { id: 40, jugadorId: q.get('turno') ?? 'j0', limite: AHORA + 24_000, robo: q.has('robo') },
      sentido: q.has('reves') ? -1 : 1,
      color,
      castigo,
      ventanas: conUna.map((jugadorId, i) => ({ id: 30 + i, jugadorId, minimo: AHORA, volvio: false, acusaron: [] })),
      ganadores: [],
      mazo: 46,
      descarte: { arriba: monton, total: 14 },
      manos: null,
    },
    mano: q.has('tablero') ? null : mano,
    robada: q.has('robo') ? mano.at(-1)! : null,
    grite: false,
    sucesos: [
      { id: 1, tipo: 'empieza', jugadorId: 'j1' },
      { id: 2, tipo: 'juega', jugadorId: ids.at(-1)!, carta: arriba, color, quedan: 5, ...(castigo && { castigo }) },
    ],
  };
}

type Paso =
  | { que: 'juega'; quien: string; carta: number; color?: Color }
  /** `decide`: sirve, así que el turno sigue. */
  | { que: 'roba'; quien: string; cuantas: number; mias?: number[]; decide?: boolean }
  | { que: 'vuelta' }
  | { que: 'reparte' };

/** Un paso del guion, para ver las animaciones sin motor. */
function seguir(e: VistaOcho, paso: Paso): VistaOcho {
  const p = e.partida!;
  let id = e.sucesos.at(-1)!.id;
  const con = (datos: DatosSuceso[], partida: Partial<typeof p>, mano = e.mano): VistaOcho => ({
    ...e,
    mano,
    partida: { ...p, ...partida },
    sucesos: [...e.sucesos, ...datos.map((d) => ({ ...d, id: ++id }))],
  });
  const suma = (quien: string, n: number) => p.puestos.map((x) => (x.id === quien ? { ...x, cartas: x.cartas + n } : x));
  const pasa = (quien: string) => ({ ...p.turno!, id: p.turno!.id + 1, jugadorId: siguiente(p.puestos.map((x) => x.id), quien, p.sentido), robo: false });
  switch (paso.que) {
    case 'juega': {
      const carta = paso.carta as CartaId;
      const color = paso.color ?? colorDe(carta) ?? p.color;
      const mas = castigoDe(carta);
      const mano = paso.quien === 'j0' ? e.mano!.filter((c) => c !== carta) : e.mano;
      return con(
        [{ tipo: 'juega', jugadorId: paso.quien, carta, color, quedan: 3, ...(mas && { castigo: p.castigo + mas }) }],
        {
          color,
          castigo: mas ? p.castigo + mas : 0,
          puestos: suma(paso.quien, -1),
          descarte: { arriba: [...p.descarte.arriba, carta].slice(-5), total: p.descarte.total + 1 },
          turno: pasa(paso.quien),
          // Me quedé con una: se abre mi ventana.
          ...(paso.quien === 'j0' && mano!.length === 1 && { ventanas: [...p.ventanas, { id: 90, jugadorId: 'j0', minimo: AHORA, volvio: false, acusaron: [] }] }),
        },
        mano,
      );
    }
    case 'roba':
      return con(
        [{ tipo: 'roba', jugadorId: paso.quien, cuantas: paso.cuantas, porque: 'castigo' }],
        { castigo: 0, mazo: p.mazo - paso.cuantas, puestos: suma(paso.quien, paso.cuantas), turno: paso.decide ? { ...p.turno!, robo: true } : pasa(paso.quien) },
        paso.mias ? [...e.mano!, ...(paso.mias as CartaId[])] : e.mano,
      );
    case 'vuelta': {
      const sentido = p.sentido === 1 ? -1 : 1;
      return con([{ tipo: 'vuelta', sentido }], { sentido });
    }
    case 'reparte':
      return con([{ tipo: 'empieza', jugadorId: 'j1' }], {});
  }
}

const DETALLES = { grito: 'Dani se queda con una', pillado: 'Ana pilló a Dani: roba 2', salta: 'Beto pierde el turno', vuelta: 'Ahora al revés', mal: 'Ana roba 1' };

const oyentes = new Set<(motivo: MotivoNegado | MotivoLocal) => void>();
const pedidos: unknown[][] = [];
let caido = false;
const alVolver = new Set<() => void>();
const conectado = () => !caido;
const alReconectar = (f: () => void) => {
  alVolver.add(f);
  return () => void alVolver.delete(f);
};
const anotar =
  (que: string) =>
  (...datos: unknown[]) =>
    void pedidos.push([que, ...datos]);
const alNegado: MesaOcho['alNegado'] = (f) => {
  oyentes.add(f);
  return () => void oyentes.delete(f);
};

function Banco() {
  const [caso, poner] = useState(() => ({ vez: 0, q: new URLSearchParams(location.search), estado: preparar(new URLSearchParams(location.search)) }));
  const [sinAnuncio, quitarAnuncio] = useState(-1);
  const { q, estado, vez } = caso;
  Object.assign(window, {
    pedidos,
    probar(consulta: string) {
      const q = new URLSearchParams(consulta);
      pedidos.length = 0;
      caido = false;
      flushSync(() => poner((c) => ({ vez: c.vez + 1, q, estado: preparar(q) })));
    },
    hacer: (paso: Paso) => flushSync(() => poner((c) => ({ ...c, estado: seguir(c.estado, paso) }))),
    negar: (motivo: MotivoNegado) => flushSync(() => oyentes.forEach((f) => f(motivo))),
    cortar: (si: boolean) => (caido = si),
    reconectar() {
      caido = false;
      flushSync(() => alVolver.forEach((f) => f()));
    },
  });
  const mesa: MesaOcho = {
    estado,
    yo: q.has('tablero') ? null : 'j0',
    esAnfitrion: true,
    tiempo: () => AHORA,
    alNegado,
    conectado,
    alReconectar,
    jugar: anotar('jugar'),
    robar: anotar('robar'),
    pasar: anotar('pasar'),
    gritar: anotar('gritar'),
    acusar: anotar('acusar'),
    mezclar: anotar('mezclar'),
    sentarse: anotar('sentarse'),
    iniciar: anotar('iniciar'),
    expulsar: anotar('expulsar'),
    cerrarEntrada: anotar('cerrarEntrada'),
    salir: anotar('salir'),
  };
  const tipo = q.get('anuncio') as DatosAnuncio['tipo'] | null;
  const aviso = q.get('aviso');
  if (q.has('sala'))
    return (
      <Sala
        key={vez}
        mesa={mesa}
        avisos={aviso ? [<p key="aviso" className="alerta" role="status">{aviso}</p>] : []}
      />
    );
  return (
    <Partida
      key={vez}
      mesa={mesa}
      anuncio={tipo && sinAnuncio !== vez ? { id: 1, tipo, detalle: DETALLES[tipo] } : null}
      alTerminarAnuncio={q.has('fijo') ? undefined : () => quitarAnuncio(vez)}
      // Del tamaño de los de verdad, que los pone la sala.
      botones={
        <>
          <button type="button" aria-label="Emotes">
            <svg viewBox="0 0 100 100" width="26" height="26" aria-hidden="true">
              <use href="#ne-risa" width="100" height="100" />
            </svg>
          </button>
          <button type="button">Menú</button>
        </>
      }
    />
  );
}

createRoot(document.getElementById('root')!).render(
  <>
    <Definiciones />
    <DefinicionesNeon />
    <Banco />
  </>,
);
