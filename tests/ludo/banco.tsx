// Banco de la partida de Ludo: `Partida` con el motor de verdad y una sala de mentira. Solo lo sirve Vite en desarrollo.
// Parámetros (o `api.caso(...)`): n=2..4 · modo=parejas · largo=clasico · yo=0..3 o tele · caso=turno | ajeno | elige |
// juntas | auto | pareja | corte | fin · sinwebgl.
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/estilos/base.css';
import { aplicar, BASE, crearEstado, META, type Accion, type AccionLudo, type EstadoLudo, type Numero } from '../../src/juegos/ludo/motor';
import { Partida } from '../../src/juegos/ludo/ui/Partida';

const inicio = new URLSearchParams(location.search);
if (inicio.has('sinwebgl')) {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
    return tipo.startsWith('webgl') ? null : (original as (...a: unknown[]) => unknown).call(this, tipo, ...resto);
  } as typeof original;
}

const APODOS = ['Ana', 'Beto', 'Caro', 'Dani'];
/** El reloj de la sala no se parece en nada al de la pantalla. */
const tiempo = () => 7_000_000 + performance.now();
const enDado = (n: Numero) => () => (n - 1) / 6 + 0.01;

interface Caso {
  n?: number;
  modo?: 'todos' | 'parejas';
  largo?: 'clasico' | 'rapido';
  yo?: number | 'tele';
  caso?: string;
}

function montar({ n = 4, modo = 'todos', largo = 'clasico', yo = 0, caso = 'turno' }: Caso) {
  let e = crearEstado({ modo, largo, segundos: 30 });
  const hacer = (accion: AccionLudo | { tipo: 'unir'; apodo: string } | { tipo: 'iniciar' }, jugadorId: string) => {
    e = aplicar(e, { ...accion, jugadorId } as Accion, { ahora: tiempo(), azar: () => 0 }).estado;
  };
  for (let i = 0; i < n; i++) hacer({ tipo: 'unir', apodo: APODOS[i]! }, `j${i}`);
  hacer({ tipo: 'iniciar' }, 'j0');
  const p = e.partida!;
  const turno = p.turno!;
  const de = yo === 'tele' ? 'j0' : `j${yo}`;
  const mio = p.puestos.find((x) => x.jugadorId === de)!;
  const color = mio.color;
  // Fichas repartidas por el tablero, para que haya de todo.
  const reparto = [[3, 20, BASE, 40], [11, BASE, 52, 8], [30, 30, BASE, META], [BASE, 25, 47, 14]];
  for (const x of p.puestos) x.fichas = largo === 'rapido' ? reparto[x.color]!.slice(0, 2) : [...reparto[x.color]!];
  const delTurno = caso === 'ajeno' ? p.puestos.find((x) => x.color !== color)!.color : color;
  Object.assign(turno, { color: delTurno, mueve: delTurno, desde: tiempo(), limite: tiempo() + 30_000 });
  e.sucesos = [];
  if (caso === 'elige') Object.assign(turno, { paso: 'elegir', dado: 6 });
  if (caso === 'juntas') {
    mio.fichas = largo === 'rapido' ? [10, 10] : [10, 10, 10, 30];
    p.puestos.find((x) => x !== mio)!.fichas[0] = (10 + 52 - 13 * (((p.puestos.find((x) => x !== mio)!.color - color + 4) % 4))) % 52;
    Object.assign(turno, { paso: 'elegir', dado: 3 });
  }
  if (caso === 'auto') mio.vencidos = 3;
  if (caso === 'corte') {
    const otro = p.puestos.find((x) => x !== mio)!;
    e.jugadores.find((j) => j.id === otro.jugadorId)!.conectado = false;
  }
  if (caso === 'pareja') {
    mio.fichas = mio.fichas.map(() => META);
    Object.assign(turno, { mueve: ((color + 2) % 4) as typeof color, paso: 'elegir', dado: 6 });
  }
  // El dado que se está eligiendo ya salió: sin su suceso la bandeja quedaría vacía.
  const { dado } = turno as { dado: Numero | null };
  if (dado) e.sucesos = [{ id: 80, t: tiempo() - 9_000, tipo: 'dado', color, n: dado }];
  if (caso === 'fin') {
    mio.fichas = mio.fichas.map(() => META);
    p.fase = 'finPartida';
    p.turno = null;
    p.orden = [color, ...p.puestos.filter((x) => x !== mio).map((x) => x.color)];
    if (modo === 'parejas') p.orden = [color, ((color + 2) % 4) as typeof color, ((color + 1) % 4) as typeof color, ((color + 3) % 4) as typeof color];
    e.sucesos = [{ id: 90, t: tiempo() - 9_000, tipo: 'gana', orden: p.orden }];
  }
  return e;
}

function Juego({ caso }: { caso: Caso }) {
  const [e, poner] = useState<EstadoLudo>(() => montar(caso));
  const [hora, ponerHora] = useState(tiempo);
  const actual = useRef(e);
  actual.current = e;
  const oyentes = useRef(new Set<(de: string, n: number) => void>());
  const yo = caso.yo === 'tele' ? null : `j${caso.yo ?? 0}`;
  const hacer = (accion: AccionLudo, jugadorId: string, n: Numero = 4) => {
    const r = aplicar(actual.current, { ...accion, jugadorId } as Accion, { ahora: tiempo(), azar: enDado(n) });
    if (r.negado) return r.negado;
    actual.current = r.estado;
    ponerHora(tiempo());
    poner(r.estado);
    return null;
  };
  const oir = (de: string, n: number) => oyentes.current.forEach((f) => f(de, n));

  useEffect(() => {
    Object.assign(window.api, {
      /** El dado de quien tiene el turno. */
      tirar: (n: Numero) => {
        const t = actual.current.partida!.turno!;
        return hacer({ tipo: 'tirar', turnoId: t.id }, actual.current.partida!.puestos.find((x) => x.color === t.color)!.jugadorId, n);
      },
      /** Un emote u objeto de otra persona. */
      oir,
      estado: () => actual.current,
    });
  });

  return (
    <Partida
      partida={e.partida!}
      jugadores={e.jugadores}
      sucesos={e.sucesos}
      hora={hora}
      yo={yo}
      tiempo={tiempo}
      tirar={(turnoId) => {
        window.api.enviados.push(['tirar', turnoId]);
        hacer({ tipo: 'tirar', turnoId }, yo!, window.api.dado);
      }}
      mover={(turnoId, ficha) => {
        window.api.enviados.push(['mover', turnoId, ficha]);
        hacer({ tipo: 'mover', turnoId, ficha }, yo!);
      }}
      volvi={() => {
        window.api.enviados.push(['volvi']);
        hacer({ tipo: 'volvi' }, yo!);
      }}
      emotear={(n) => {
        if (!yo) return false;
        window.api.enviados.push(['emote', n]);
        setTimeout(() => oir(yo, n));
        return true;
      }}
      alEmote={(f) => {
        oyentes.current.add(f);
        return () => void oyentes.current.delete(f);
      }}
      sala="K7QP"
      menu={
        <button type="button" aria-label="Menú" className="menu-banco">
          ≡
        </button>
      }
      final={(orden) =>
        orden && (
          <div role="dialog" aria-label="Final" style={{ position: 'fixed', inset: '30% 10%', zIndex: 50, background: '#1b1f52', padding: 20 }}>
            Final
          </div>
        )
      }
    />
  );
}

declare global {
  interface Window {
    api: {
      caso(c: Caso): void;
      enviados: unknown[][];
      /** Lo que saldrá cuando tire yo. */
      dado: Numero;
      tirar(n: Numero): string | null;
      oir(de: string, n: number): void;
      estado(): EstadoLudo;
    };
  }
}

window.api = { enviados: [], dado: 4 } as unknown as Window['api'];

function Banco() {
  const [{ caso, vez }, poner] = useState(() => ({
    vez: 0,
    caso: {
      n: Number(inicio.get('n') ?? 4),
      modo: (inicio.get('modo') ?? 'todos') as Caso['modo'],
      largo: (inicio.get('largo') ?? 'clasico') as Caso['largo'],
      yo: inicio.get('yo') === 'tele' ? ('tele' as const) : Number(inicio.get('yo') ?? 0),
      caso: inicio.get('caso') ?? 'turno',
    } as Caso,
  }));
  window.api.caso = (c) => {
    window.api.enviados = [];
    poner((antes) => ({ vez: antes.vez + 1, caso: c }));
  };
  return <Juego key={vez} caso={caso} />;
}

createRoot(document.getElementById('raiz')!).render(<Banco />);
