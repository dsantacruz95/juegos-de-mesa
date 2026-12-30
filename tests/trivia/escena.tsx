// Banco de la ruleta de Trivia, sola: se gira desde `window.api`. Solo lo sirve Vite en desarrollo.
// Parámetros: sinwebgl · ancho=360 · alto=360
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/estilos/base.css';
import type { Giro } from '../../src/juegos/trivia/escena/giro';
import { Ruleta } from '../../src/juegos/trivia/ui/Ruleta';
import * as sonido from '../../src/juegos/trivia/ui/sonido';

const q = new URLSearchParams(location.search);
if (q.has('sinwebgl')) {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
    return tipo.startsWith('webgl') ? null : (original as (...a: unknown[]) => unknown).call(this, tipo, ...resto);
  } as typeof original;
}

interface Datos {
  giro: (Giro & { inicio: number }) | null;
  invita: boolean;
  oculta: boolean;
  montada: boolean;
}

/** La hora de quien dirige. Cada pantalla la calcula desde su propio reloj. */
const hora = () => Date.now();
let poner: (cambio: Partial<Datos>) => void;
const api = {
  hora,
  girar: (casilla: number, semilla: number, inicio = hora()) => poner({ giro: { casilla, semilla, inicio }, invita: false }),
  poner: (cambio: Partial<Datos>) => poner(cambio),
  sonido,
};
export type Api = typeof api;
Object.assign(window, { api });

function Banco() {
  const [d, ponerDatos] = useState<Datos>({ giro: null, invita: false, oculta: false, montada: true });
  poner = (cambio) => ponerDatos((antes) => ({ ...antes, ...cambio }));
  return (
    <div id="hueco" style={{ width: Number(q.get('ancho') ?? 360), height: Number(q.get('alto') ?? 360), display: 'grid' }}>
      {d.montada && <Ruleta giro={d.giro} tiempo={hora} invita={d.invita} oculta={d.oculta} />}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Banco />);
