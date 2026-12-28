// Banco de pantalla de BICHOS: motor real con cartas elegidas, sin salas, red ni reloj.
// Solo lo sirve Vite en desarrollo; no entra en lo publicado.
// Parámetros: mano=29,16,60 · turno=j0 · jugadores=6 · anchos · vacios · sinlimite · pasado=55000
// vista=tablero|mira|tarde (sin ella, quien juega) · final=j1 (gana j1) · salio (el ganador ya no está) · cerrada · casi (me falta un órgano para ganar)
// cinco: tengo cinco órganos (usar con 5 jugadores o menos)
// lento: la respuesta llega después, como por la red
import { useCallback, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/estilos/base.css';
import {
  aplicar,
  crearEstado,
  TOTAL_CARTAS,
  type Accion,
  type CartaId,
  type EstadoBichos,
  type Oculta,
} from '../../src/juegos/bichos/motor';
import { vistaPara } from '../../src/juegos/bichos/red/vista';
import { Sala, type MesaBichos } from '../../src/juegos/bichos/ui/Sala';
import type { DatosDeSala } from '../../src/sala/nucleo/juego';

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
  e = aplicar(e, { tipo: 'iniciar' }, contexto).estado;
  const p = e.partida!;
  const usadas = new Set<number>();
  const usar = (cartas: number[]) => cartas.map((c) => (usadas.add(c), c as CartaId));
  p.puestos.forEach((puesto, i) => {
    const casi = q.has('casi') && i === 0;
    const propio = q.has('cinco') && i === 0 ? [[0], [5, 25], [15, 37], [10], [20]] : casi ? [[0], [10], [18], [5, 25]] : CUERPOS[i]!;
    puesto.cuerpo = q.has('vacios') ? [] : propio.map(usar);
    const mano = i === 0 ? (q.get('mano')?.split(',').map(Number) ?? MANOS[0]!) : MANOS[i]!;
    e.privado.manos[puesto.id] = usar(mano) as number[] as Oculta[];
  });
  e.privado.mazo = Array.from({ length: TOTAL_CARTAS }, (_, i) => i as Oculta).filter((c) => !usadas.has(c));
  e.privado.descarte = e.privado.mazo.splice(30);
  p.turno = { id: 100, jugadorId: q.get('turno') ?? 'j0', limite: q.has('sinlimite') ? null : AHORA + 60_000 };
  if (q.get('jugadores') === null) e.jugadores[4]!.conectado = false;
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
  /** Lo que la pantalla le pidió a la sala, aparte de jugar. */
  pedidos: [] as string[],
};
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
    salir: () => banco.pedidos.push('salir'),
    jugar: (turnoId, carta, objetivo) => enviar({ tipo: 'jugar', jugadorId: 'j0', turnoId, carta, objetivo }),
    descartar: (turnoId, cartas) => enviar({ tipo: 'descartar', jugadorId: 'j0', turnoId, cartas }),
    sentarse: (apodo) => {
      banco.pedidos.push(`sentarse ${apodo}`);
      hacer({ tipo: 'unir', jugadorId: 'nuevo', apodo });
      ponerYo('nuevo');
    },
  };
  return <Sala mesa={mesa} avisos={[]} qr={<p data-testid="qr">Aquí va el QR</p>} ayuda={<p>Aquí van las reglas.</p>} />;
}

createRoot(document.getElementById('root')!).render(<Banco />);
