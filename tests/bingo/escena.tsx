// Banco de la escena de BINGO: las piezas reales en huecos como los de las pantallas, con datos inventados.
// Solo lo sirve Vite en desarrollo; no entra en lo publicado.
// Parámetros: vista=jugador (por defecto) | mira | cantador | juega | espera · figura=r · sinwebgl
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/estilos/base.css';
import './escena.css';
import { COLORES, css } from '../../src/juegos/bingo/escena/colores';
import { columnaDe, LETRAS } from '../../src/juegos/bingo/motor/cartillas';
import { bit, FIGURAS, tiene } from '../../src/juegos/bingo/motor/figuras';
import { Bolilla } from '../../src/juegos/bingo/ui/Bolilla';
import { Bombo, Ficha, Mesa3D } from '../../src/juegos/bingo/ui/Mesa3D';
import { Objetivo } from '../../src/juegos/bingo/ui/Objetivo';
import * as sonido from '../../src/juegos/bingo/ui/sonido';

const q = new URLSearchParams(location.search);
const vista = q.get('vista') ?? 'jugador';
const nombre = (q.get('figura') ?? 'r') as keyof typeof FIGURAS;
const CARTILLA = [3, 17, 34, 52, 61, 9, 22, 41, 47, 70, 12, 28, 0, 58, 66, 1, 19, 38, 60, 75, 15, 30, 45, 49, 63];

if (q.has('sinwebgl')) {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
    return tipo.startsWith('webgl') ? null : (original as (...a: unknown[]) => unknown).call(this, tipo, ...resto);
  } as typeof original;
}

interface Datos {
  bolillas: number[];
  marcas: number;
  pendientes: number;
  figura: keyof typeof FIGURAS;
  montada: boolean;
}

let poner: (cambio: (d: Datos) => Partial<Datos>) => void;
const sacar = (n: number) => {
  sonido.bolilla();
  poner((d) => ({ bolillas: [...d.bolillas, n] }));
};
const api = {
  sacar,
  marcas: (marcas: number, pendientes = 0) => poner(() => ({ marcas, pendientes })),
  figura: (figura: keyof typeof FIGURAS) => poner(() => ({ figura })),
  nueva: () => poner(() => ({ bolillas: [], marcas: 0, pendientes: 0 })),
  montar: (montada: boolean) => poner(() => ({ montada })),
  sonido,
};
Object.assign(window, { api });

function Banco() {
  const [d, ponerDatos] = useState<Datos>({ bolillas: [], marcas: 0, pendientes: 0, figura: nombre, montada: true });
  poner = (cambio) => ponerDatos((antes) => ({ ...antes, ...cambio(antes) }));
  const canta = vista === 'cantador' || vista === 'juega';
  const ultima = d.bolillas.at(-1);
  const bolilla = ultima === undefined ? null : { clave: `1:${d.bolillas.length}`, numero: ultima };
  const casillas = FIGURAS[d.figura];
  const rotulo = `Objetivo: ${d.figura.toUpperCase()}`;
  const dice = ultima === undefined ? 'Sin bolillas' : `${LETRAS[columnaDe(ultima)]} ${ultima}`;
  const estado = {
    objetivo: casillas,
    bolilla,
    marcas: d.marcas,
    pendientes: d.pendientes,
    fuera: canta ? d.bolillas : [],
    repite: vista === 'espera',
  };

  const siguiente = () => {
    const quedan = Array.from({ length: 75 }, (_, i) => i + 1).filter((n) => !d.bolillas.includes(n));
    if (!quedan.length) return;
    sonido.activar();
    sonido.mezcla();
    sacar(quedan[Math.floor(Math.random() * quedan.length)]!);
  };
  // Toque: la ficha queda en el aire medio segundo y cae; otro toque la quita.
  const tocar = (i: number) => {
    sonido.activar();
    if (d.marcas & bit(i)) return poner((x) => ({ marcas: x.marcas & ~bit(i) }));
    poner((x) => ({ pendientes: x.pendientes | bit(i) }));
    setTimeout(() => {
      sonido.marcar();
      poner((x) => ({ marcas: x.marcas | bit(i), pendientes: x.pendientes & ~bit(i) }));
    }, 500);
  };

  if (!d.montada) return null;

  const carton = (
    <section className="carton">
      <div className="letras">
        {LETRAS.map((l, i) => (
          <span key={l} style={{ background: css(COLORES[i]!) }}>
            {l}
          </span>
        ))}
      </div>
      <div className="rejilla">
        {CARTILLA.map((n, i) => {
          const centro = n === 0;
          const fase = centro || tiene(d.marcas, i) ? 'puesta' : tiene(d.pendientes, i) ? 'aire' : null;
          return (
            <div key={i} className={`casilla${tiene(casillas, i) ? ' pedida' : ''}`} data-casilla>
              <Ficha fase={fase} centro={centro} />
              <button onClick={() => !centro && tocar(i)}>{centro ? '★' : n}</button>
            </div>
          );
        })}
      </div>
    </section>
  );
  const objetivo = (
    <div className="caja obj">
      <Objetivo className="zona" casillas={casillas} nombre={d.figura.toUpperCase()} repite={vista === 'espera'} vuelta={bolilla?.clave} />
      <p className="rotulo">{rotulo}</p>
    </div>
  );
  const bombo = (
    <div className="caja caja-bombo">
      <Bombo className="zona b" />
      <Bolilla className="zona p" bolilla={bolilla} />
      <p className="rotulo">{dice}</p>
    </div>
  );
  const boton = (
    <div className="acciones texto">
      <button className="principal" onClick={siguiente}>
        Sacar bolilla
      </button>
    </div>
  );
  const gritar = (
    <button
      className="gritar texto"
      onClick={() => {
        sonido.activar();
        sonido.bingo();
      }}
    >
      BINGO
    </button>
  );

  return (
    <Mesa3D estado={estado} className={`banco ${vista}`}>
      <header className="cabecera texto">
        <h1>{canta ? 'Cantas tú' : vista === 'espera' ? 'Los viernes' : 'Sala K7PQ2M'}</h1>
        <button>Menú</button>
      </header>
      {vista === 'espera' && objetivo}
      {(vista === 'jugador' || vista === 'mira') && (
        <>
          <section className="arriba">
            {objetivo}
            <div className="caja">
              <Bolilla className="zona" bolilla={bolilla} />
              <p className="rotulo">{dice}</p>
            </div>
            <div className="caja van texto">
              <b>{d.bolillas.length}</b>de 75
            </div>
          </section>
          <p className="aviso texto">Marca los números que vayan saliendo.</p>
          {vista === 'jugador' && carton}
          {vista === 'jugador' && gritar}
        </>
      )}
      {vista === 'juega' && (
        <>
          <section className="mesa">
            {bombo}
            {objetivo}
          </section>
          {boton}
          {carton}
          {gritar}
        </>
      )}
      {vista === 'cantador' && (
        <>
          {bombo}
          <section className="caja historial texto">
            {LETRAS.map((l, c) => [
              <b key={l} style={{ color: css(COLORES[c]!) }}>
                {l}
              </b>,
              ...Array.from({ length: 15 }, (_, k) => {
                const n = c * 15 + k + 1;
                const salio = d.bolillas.includes(n);
                return (
                  <span key={n} className={`${salio ? 'salio' : ''}${n === ultima ? ' ultima' : ''}`} style={salio ? { background: css(COLORES[c]!) } : undefined}>
                    {n}
                  </span>
                );
              }),
            ])}
          </section>
          {boton}
        </>
      )}
    </Mesa3D>
  );
}

createRoot(document.getElementById('root')!).render(<Banco />);
