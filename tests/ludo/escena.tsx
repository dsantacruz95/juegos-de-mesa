// Banco de la escena de Ludo: `Lienzo` y `useGuion` en huecos como los de las pantallas, con datos inventados.
// Solo lo sirve Vite en desarrollo. Parámetros: momento=elige (por defecto) | tira | espera · mesa · quieta ·
// sinwebgl · hace=ms desde que salió el dado al entrar.
import { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/estilos/base.css';
import './escena.css';
import type { Lanzado } from '../../src/juegos/ludo/escena/tipos';
import type { Objeto } from '../../src/juegos/ludo/escena/listaDeObjetos';
import { BASE, distintas, duraDe, jugadasDe, type Color, type DatosSuceso, type Numero, type Partida, type Suceso } from '../../src/juegos/ludo/motor';
import { Fondo } from '../../src/juegos/ludo/ui/Fondo';
import { Lienzo } from '../../src/juegos/ludo/ui/Lienzo';
import { reloj, useGuion } from '../../src/juegos/ludo/ui/useGuion';

const q = new URLSearchParams(location.search);
if (q.has('sinwebgl')) {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
    return tipo.startsWith('webgl') ? null : (original as (...a: unknown[]) => unknown).call(this, tipo, ...resto);
  } as typeof original;
}

const momento = q.get('momento') ?? 'elige';
const mesa = q.has('mesa');
/** El reloj de la sala no se parece en nada al de la pantalla. */
const HORA = 7_000_000;
const APODOS = ['Ana', 'Beto', 'Caro', 'Dani'];
const FICHAS = [
  [11, 12, 3, BASE],
  [3, 20, BASE, 56],
  [BASE, BASE, 40, 8],
  [52, 25, 25, BASE],
];

interface Datos {
  partida: Partida;
  sucesos: Suceso[];
  hora: number;
}

const inicial = (): Datos => ({
  partida: {
    fase: 'jugando',
    modo: 'todos',
    largo: 'clasico',
    puestos: FICHAS.map((fichas, c) => ({ color: c as Color, jugadorId: `j${c}`, apodo: APODOS[c]!, fichas: [...fichas], vencidos: 0 })),
    // «espera»: juega otra persona y aquí no hay nada que tocar.
    turno: { id: 40, color: momento === 'espera' ? 1 : 0, mueve: momento === 'espera' ? 1 : 0, paso: momento === 'elige' ? 'elegir' : 'tirar', dado: momento === 'elige' ? 5 : null, seises: 0, desde: HORA, limite: null },
    orden: [],
  },
  sucesos: momento === 'elige' ? [{ tipo: 'dado', color: 0, n: 5, id: 7, t: HORA - Number(q.get('hace') ?? 9_000) }] : [],
  hora: HORA,
});

/** El dado y, con él, la primera ficha que pueda moverse; después le toca al siguiente. */
function tirada({ partida, sucesos, hora }: Datos, n: Numero): Datos {
  const p = structuredClone(partida);
  const turno = p.turno!;
  const nuevos = [...sucesos];
  let t = hora + 1_000;
  const anotar = (s: DatosSuceso) => {
    nuevos.push({ ...s, id: (nuevos.at(-1)?.id ?? 7) + 1, t });
    t += duraDe(s);
  };
  const jugada = distintas(jugadasDe(p, turno.mueve, n))[0];
  anotar({ tipo: 'dado', color: turno.color, n });
  if (jugada) {
    p.puestos[turno.mueve]!.fichas[jugada.ficha] = jugada.a;
    for (const c of jugada.come) p.puestos[c.color]!.fichas[c.ficha] = BASE;
    anotar({ tipo: 'mueve', color: turno.mueve, ...jugada });
  }
  Object.assign(turno, { id: turno.id + 1, color: (turno.color + 1) % 4, mueve: (turno.color + 1) % 4, paso: 'tirar', dado: null, desde: t });
  return { partida: p, sucesos: nuevos, hora: hora + 1_000 };
}

function Juego() {
  const [datos, poner] = useState(inicial);
  const [lanzado, lanzar] = useState<Lanzado | null>(null);
  const [golpes, contar] = useState(0);
  const [senalada, senalar] = useState<number | null>(null);
  const { cuadro, actual } = useGuion(datos.partida, datos.sucesos, datos.hora);
  const turno = datos.partida.turno!;
  const s = actual.acto?.suceso;
  const enPantalla = s && 'color' in s ? s.color : turno.color;
  const mio = turno.color === 0 || mesa;
  const dado = actual.libre && turno.paso === 'elegir' ? turno.dado : null;
  const jugadas = useMemo(() => (mio && dado ? distintas(jugadasDe(datos.partida, turno.mueve, dado)) : []), [mio, dado, datos]);
  const invita = mio && actual.libre && turno.paso === 'tirar';

  Object.assign(window, {
    api: {
      tirar: (n: Numero) => poner((d) => tirada(d, n)),
      lanzar: (objeto: Objeto, a: Color) => lanzar((l) => ({ id: (l?.id ?? 0) + 1, objeto, de: 0, a, desde: reloj() })),
      /** Algo de la pantalla que no es cosa del tablero, como el contador del turno. */
      repintar: () => contar((n) => n + 1),
    },
  });

  return (
    <>
      <Fondo turno={enPantalla} />
      <Lienzo
        estado={{ porCasa: 4, frente: 0, mesa, turno: enPantalla, invita, elegibles: jugadas.map((j) => ({ color: turno.mueve, ficha: j.ficha, de: j.de, a: j.a })), senalada, cuadro }}
        turnoId={turno.id}
        libre={actual.libre}
        jugadas={jugadas}
        dado={dado}
        lanzado={lanzado}
        quieta={q.has('quieta')}
        alElegir={() => poner((d) => tirada(d, d.partida.turno!.dado!))}
        alSenalar={senalar}
      >
        <main className="banco">
          <h1 className="barra" data-golpes={golpes}>
            Turno de {APODOS[enPantalla]}
          </h1>
          {[0, 1, 2, 3].map((c) => (
            <div key={c} className={`placa lugar${c}`} data-placa={c}>
              {APODOS[c]}
            </div>
          ))}
          {[0, 1, 2, 3].map((c) => (
            <div key={c} className="mascota" style={{ gridArea: `m${c}` }} data-mascota={c} />
          ))}
          <div className="tablero" data-zona="tablero" />
          <button type="button" className="dado" aria-label="Tirar el dado" disabled={!invita} onClick={() => poner((d) => tirada(d, 4))}>
            <span data-zona="dado" />
          </button>
        </main>
      </Lienzo>
    </>
  );
}

function Banco() {
  const [montada, montar] = useState(true);
  Object.assign(window, { montar });
  return montada ? <Juego /> : <p>Fuera</p>;
}

createRoot(document.getElementById('raiz')!).render(<Banco />);
