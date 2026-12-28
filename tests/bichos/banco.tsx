// Banco de pantalla de BICHOS: motor real con cartas elegidas, sin salas, red ni reloj.
// Solo lo sirve Vite en desarrollo; no entra en lo publicado.
// Parámetros: mano=29,16,60 · turno=j0 · jugadores=6 · anchos · vacios · sinlimite · pasado=55000
// vista=tablero|mira|tarde (sin ella, quien juega) · final=j1 (gana j1) · salio (el ganador ya no está) · cerrada · casi (me falta un órgano para ganar)
// cinco: tengo cinco órganos (usar con 5 jugadores o menos)
// lento: la respuesta llega después, como por la red
// espera: la sala antes de empezar
// crear: lo que BICHOS pregunta al crear la sala
// tregua=j1: Viti duerme y lo jugó j1
// expansion · seis=j0 (seis órganos; el que sea) · saltado=j1 (pierde su turno)
// aire=j1>0:23 (j1 juega la carta 23 contra el órgano 0) · aire=j1>todos:66 (guante). Con la carta 90 en `mano`, tengo Burbuja.
// paso=redirige|extra|trueque: lo que le queda por hacer a quien tiene el turno (la carta frenada es la 23)
import { useCallback, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/estilos/base.css';
import {
  aplicar,
  avanzar,
  crearEstado,
  TOTAL_CARTAS,
  type Accion,
  type CartaId,
  type EstadoBichos,
  type Oculta,
} from '../../src/juegos/bichos/motor';
import { vistaPara } from '../../src/juegos/bichos/red/vista';
import { Ayuda } from '../../src/juegos/bichos/ui/Ayuda';
import { RolYTiempo } from '../../src/juegos/bichos/ui/RolYTiempo';
import { Sala, type MesaBichos } from '../../src/juegos/bichos/ui/Sala';
import type { DatosDeSala } from '../../src/sala/nucleo/juego';
import { RitmoDeEmotes } from '../../src/sala/nucleo/mensajes';

const AHORA = 1_000_000;
const q = new URLSearchParams(location.search);

const APODOS = ['Fito', 'Ana', 'Beto', 'Caro', 'Dani', 'Eli'];
const ANCHOS = ['WWWWWWWWWWWWWWWW', 'MMMMMMMMMMMMMMMM', 'Mª José de la W.', 'WMWMWMWMWMWMWMWM', 'OOOOOOOOOOOOOOOO', 'Maximiliano Wong'];
const CUERPOS = [
  [[0], [5, 25], [15, 37]],
  [[10], [16, 50]],
  [[1, 21], [6]],
  [[11, 46, 47], [2]],
  [[7], [17]],
  [[12, 48], [20]],
];
const MANOS = [[29, 16, 60], [3, 22, 40], [4, 26, 41], [8, 30, 44], [9, 33, 51], [13, 34, 52]];

const contexto = { ahora: AHORA, azar: () => 0.3 };
const vista = q.get('vista');

function preparar(): EstadoBichos {
  const n = Number(q.get('jugadores') ?? 6);
  const apodos = q.has('anchos') ? ANCHOS : APODOS;
  let e = crearEstado(q.has('sinlimite') ? null : 60);
  for (let i = 0; i < n; i++) e = aplicar(e, { tipo: 'unir', jugadorId: `j${i}`, apodo: apodos[i]! }, contexto).estado;
  if (q.has('expansion')) e.mazoCon = { expansion: true, viti: true };
  if (q.has('espera')) return e;
  e = aplicar(e, { tipo: 'iniciar' }, contexto).estado;
  const p = e.partida!;
  const usadas = new Set<number>();
  const usar = (cartas: number[]) => cartas.map((c) => (usadas.add(c), c as CartaId));
  p.puestos.forEach((puesto, i) => {
    const casi = q.has('casi') && i === 0;
    const propio = q.has('cinco') && i === 0 ? [[0], [5, 25], [15, 37], [10], [20]] : casi ? [[0], [10], [18], [5, 25]] : CUERPOS[i]!;
    const seis = [[0], [5, 25], [14], [18], [20], [73]];
    // El multicolor va en el cuerpo de seis: quien lo tenía usa otro.
    const suyo = q.get('seis') === puesto.id ? seis : q.has('seis') ? propio.map((pila) => pila.map((c) => (c === 20 ? 19 : c))) : propio;
    puesto.cuerpo = q.has('vacios') ? [] : suyo.map(usar);
    const mano = i === 0 ? (q.get('mano')?.split(',').map(Number) ?? MANOS[0]!) : MANOS[i]!;
    e.privado.manos[puesto.id] = usar(mano) as number[] as Oculta[];
  });
  e.privado.mazo = Array.from({ length: TOTAL_CARTAS }, (_, i) => i as Oculta).filter((c) => !usadas.has(c));
  e.privado.descarte = e.privado.mazo.splice(30);
  p.turno = { id: 100, jugadorId: q.get('turno') ?? 'j0', limite: q.has('sinlimite') ? null : AHORA + 60_000 };
  p.tregua = q.get('tregua');
  if (q.get('jugadores') === null) e.jugadores[4]!.conectado = false;
  const aire = q.get('aire')?.match(/^(j\d)>(\w+):(\d+)$/);
  const paso = q.get('paso');
  if (aire || paso) e.mazoCon = { expansion: true, viti: true };
  if (aire) {
    const [, de, contra, carta] = aire;
    const organo = Number(contra) as CartaId;
    const dueno = p.puestos.find((x) => x.cuerpo.some((pila) => pila[0] === organo))?.id;
    p.aire = {
      carta: usar([Number(carta)])[0]!,
      jugadorId: de!,
      ...(contra !== 'todos' && { objetivo: { organo } }),
      atacados: contra === 'todos' ? p.puestos.map((x) => x.id).filter((id) => id !== de) : [dueno!],
      frenaron: [],
      limite: AHORA + 5_000,
    };
    p.turno = { id: 100, jugadorId: de!, limite: null };
  }
  if (paso === 'redirige') p.paso = { tipo: 'redirige', carta: usar([23])[0]!, protegidos: ['j2'], quedan: 0 };
  if (paso === 'extra') p.paso = { tipo: 'extra', quedan: 2 };
  if (paso === 'trueque') p.paso = { tipo: 'trueque' };
  if (paso === 'redirige') e.privado.manos[p.turno.jugadorId]!.pop();
  const saltado = q.get('saltado');
  if (saltado) p.saltados = [saltado];
  e.sucesos = [
    { id: 1, tipo: 'empieza', jugadorId: 'j1' },
    n > 2
      ? { id: 2, tipo: 'bicho', jugadorId: 'j1', duenoId: 'j2', organo: 1 as CartaId, efecto: 'infecta' }
      : { id: 2, tipo: 'organo', jugadorId: 'j1', organo: 10 as CartaId },
  ];
  e.privado.siguienteId = 101;

  const ganador = q.get('final');
  if (ganador) {
    const puesto = e.partida!.puestos.find((x) => x.id === ganador)!;
    puesto.cuerpo = [[1], [6], [11], [16]].map((pila) => pila as CartaId[]);
    e.partida!.fase = 'finPartida';
    e.partida!.turno = null;
    e.partida!.ganadores = [ganador];
    e.sucesos.push({ id: 101, tipo: 'gana', ganadores: [ganador] });
    e.privado.siguienteId = 102;
    if (q.has('salio')) e = aplicar(e, { tipo: 'salir', jugadorId: ganador }, contexto).estado;
  }
  // Quien llegó tarde está en la sala, pero sin puesto en la mesa.
  if (vista === 'tarde') e = aplicar(e, { tipo: 'unir', jugadorId: 'tarde', apodo: 'Nico' }, contexto).estado;
  return e;
}

const sala: DatosDeSala = {
  codigo: 'ABCDEF',
  titulo: 'Banco',
  ubicacion: {} as DatosDeSala['ubicacion'],
  conClave: false,
  enLobby: false,
  entradaAbierta: true,
  // En la pantalla que hace de tablero, quien creó la sala no tiene asiento.
  anfitrionId: vista === 'tablero' ? 'tablero' : 'j0',
  fotos: {},
  quietoEn: null,
};

/** Lo que la prueba lee y provoca desde fuera. */
const banco = {
  enviados: [] as Accion[],
  estado: null as EstadoBichos | null,
  hacer: (_accion: Accion) => {},
  negar: false,
  /** Pasa el tiempo de la carta en el aire. */
  vencer: () => {},
  /** Lo que la pantalla le pidió a la sala, aparte de jugar. */
  pedidos: [] as string[],
  /** Los emotes enviados desde esta pantalla. */
  emotes: [] as number[],
  /** Hace llegar el emote de otra persona. */
  emoteDe: (_de: string, _n: number) => {},
};
const ritmo = new RitmoDeEmotes();
const oyentesDeEmotes = new Set<(de: string, n: number) => void>();
banco.emoteDe = (de, n) => oyentesDeEmotes.forEach((f) => f(de, n));
export type Banco = typeof banco;
Object.assign(window, { banco });

function Banco() {
  const [estado, poner] = useState(preparar);
  const [yo, ponerYo] = useState(vista === 'tablero' || vista === 'mira' ? null : vista === 'tarde' ? 'tarde' : 'j0');
  const actual = useRef(estado);
  actual.current = estado;
  banco.estado = estado;
  const oyentes = useRef(new Set<(motivo: 'jugada_invalida') => void>());

  const hacer = (accion: Accion) => {
    const resultado = aplicar(actual.current, accion, contexto);
    actual.current = resultado.estado;
    poner(resultado.estado);
    if (resultado.negado) oyentes.current.forEach((f) => f('jugada_invalida'));
  };
  banco.hacer = hacer;
  banco.vencer = () => {
    actual.current = avanzar(actual.current, { ...contexto, ahora: AHORA + 6_000 });
    poner(actual.current);
  };
  const enviar = (accion: Accion) => {
    banco.enviados.push(accion);
    if (banco.negar) oyentes.current.forEach((f) => f('jugada_invalida'));
    else if (q.has('lento')) setTimeout(() => banco.hacer(accion), 100);
    else hacer(accion);
  };

  const mesa: MesaBichos = {
    estado: vistaPara(estado, { ...sala, entradaAbierta: !q.has('cerrada') }, yo),
    yo,
    esAnfitrion: vista === 'tablero' || (yo === 'j0' && !vista),
    tiempo: () => AHORA + Number(q.get('pasado') ?? 0),
    alNegado: useCallback((f) => {
      oyentes.current.add(f);
      return () => void oyentes.current.delete(f);
    }, []),
    iniciar: () => {
      banco.pedidos.push('iniciar');
      hacer({ tipo: 'iniciar' });
    },
    expulsar: (id) => hacer({ tipo: 'expulsar', jugadorId: id }),
    cerrarEntrada: () => {},
    frenar: (turnoId) => enviar({ tipo: 'frenar', jugadorId: 'j0', turnoId }),
    terminar: (turnoId) => enviar({ tipo: 'terminar', jugadorId: 'j0', turnoId }),
    emotear: (n) => {
      if (yo === null || !ritmo.tomar(performance.now())) return false;
      banco.emotes.push(n);
      banco.emoteDe(yo, n);
      return true;
    },
    alEmote: useCallback((f: (de: string, n: number) => void) => {
      oyentesDeEmotes.add(f);
      return () => void oyentesDeEmotes.delete(f);
    }, []),
    salir: () => banco.pedidos.push('salir'),
    jugar: (turnoId, carta, objetivo) => enviar({ tipo: 'jugar', jugadorId: 'j0', turnoId, carta, objetivo }),
    descartar: (turnoId, cartas) => enviar({ tipo: 'descartar', jugadorId: 'j0', turnoId, cartas }),
    sentarse: (apodo) => {
      banco.pedidos.push(`sentarse ${apodo}`);
      hacer({ tipo: 'unir', jugadorId: 'nuevo', apodo });
      ponerYo('nuevo');
    },
  };
  return <Sala mesa={mesa} avisos={[]} qr={<p data-testid="qr">Aquí va el QR</p>} ayuda={q.has('expansion') ? <Ayuda mazoCon={estado.mazoCon} /> : <p>Aquí van las reglas.</p>} />;
}

function Crear() {
  const [mazoCon, ponerMazo] = useState({ expansion: false, viti: true });
  return (
    <main>
      <RolYTiempo rol="juego" alCambiarRol={() => {}} segundos={60} alCambiarSegundos={() => {}} mazoCon={mazoCon} alCambiarMazo={ponerMazo} />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(q.has('crear') ? <Crear /> : <Banco />);
