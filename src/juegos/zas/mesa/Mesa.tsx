// Modo mesa: un solo equipo acostado al centro reemplaza al juguete. No usa salas ni red.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CATEGORIAS } from '../categorias';
import { MAX_JUGADORES, MIN_JUGADORES } from '../motor/constantes';
import { Titulo } from '../../../ui/Titulo';
import { crearMesa } from './motor';
import estilos from './Mesa.module.css';
import { colorDe, giroDe, nombreDe } from './puestos';
import { Ronda } from './Ronda';
import * as sonido from './sonido';

const CANTIDADES = Array.from({ length: MAX_JUGADORES - MIN_JUGADORES + 1 }, (_, i) => MIN_JUGADORES + i);

export function Mesa({ alSalir }: { alSalir: () => void }) {
  const [jugadores, poner] = useState(4);
  const [partida, empezar] = useState<{ n: number; mesa: ReturnType<typeof crearMesa> } | null>(null);
  const numero = useRef(0);

  // La pantalla no se apaga sola mientras se juega, si el equipo lo permite.
  const jugando = partida !== null;
  useEffect(() => {
    if (!jugando || !('wakeLock' in navigator)) return;
    let candado: WakeLockSentinel | null = null;
    let cerrado = false;
    const pedir = () => {
      if (document.hidden) return;
      navigator.wakeLock.request('screen').then(
        (nuevo) => (cerrado ? void nuevo.release() : (candado = nuevo)),
        () => {},
      );
    };
    pedir();
    // El navegador lo suelta al ocultar la pestaña.
    document.addEventListener('visibilitychange', pedir);
    return () => {
      cerrado = true;
      document.removeEventListener('visibilitychange', pedir);
      void candado?.release();
    };
  }, [jugando]);

  const nueva = () => {
    sonido.activar();
    empezar({ n: ++numero.current, mesa: crearMesa(jugadores, CATEGORIAS, performance.now(), Math.random) });
  };

  if (partida) return <Ronda key={partida.n} inicial={partida.mesa} alRepetir={nueva} alSalir={() => empezar(null)} />;

  return (
    <main className={estilos.preparacion}>
      <Titulo>En la mesa</Titulo>
      <p>Pongan el equipo acostado en el centro. Digan una palabra en voz alta y toquen su letra antes de 10 segundos.</p>
      <h2 id="cuantos">¿Cuántos juegan?</h2>
      <div className={estilos.cantidades} role="group" aria-labelledby="cuantos">
        {CANTIDADES.map((n) => (
          <button key={n} type="button" aria-pressed={n === jugadores} onClick={() => poner(n)}>
            {n}
          </button>
        ))}
      </div>
      <ul className={estilos.tabla} aria-label="Puestos alrededor del equipo">
        {Array.from({ length: jugadores }, (_, i) => (
          <li
            key={i}
            style={{ '--color': colorDe(i), '--giro': `${giroDe(i, jugadores)}deg` } as CSSProperties}
            aria-label={nombreDe(i)}
          >
            <span aria-hidden="true">{i + 1}</span>
          </li>
        ))}
      </ul>
      <button type="button" className={`principal ${estilos.empezar}`} onClick={nueva}>
        Empezar
      </button>
      <button type="button" onClick={alSalir}>
        Volver
      </button>
    </main>
  );
}
