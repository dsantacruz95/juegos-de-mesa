import type { CSSProperties } from 'react';
import { PUBLICADOS } from '../catalogo';
import estilos from './Portada.module.css';

/** Fichas decorativas que flotan alrededor: letra, posición en % y color. */
const FLOTANTES = [
  ['Z', 8, 18, 'cian'],
  ['A', 84, 12, 'magenta'],
  ['S', 90, 58, 'lima'],
  ['M', 5, 66, 'ambar'],
  ['P', 18, 88, 'magenta'],
  ['R', 76, 86, 'cian'],
] as const;

export function Portada() {
  return (
    <main className={estilos.portada}>
      <div className={estilos.fondo} aria-hidden="true">
        <div className={estilos.suelo} />
        {FLOTANTES.map(([letra, x, y, color], i) => (
          <span
            key={letra}
            className={`${estilos.ficha} ${estilos[color]}`}
            style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * 1.3}s` }}
          >
            {letra}
          </span>
        ))}
      </div>
      <header>
        <h1 className={estilos.titulo}>Juegos de mesa</h1>
        <p className="suave">Para jugar con tu gente, juntos o a distancia. Sin instalar nada: las salas piden entrar con Google.</p>
      </header>
      <ul className={estilos.catalogo}>
        {PUBLICADOS.map((juego, i) => (
          <li key={juego.id} className={estilos.tarjeta} style={{ '--tono': juego.tono, '--i': i } as CSSProperties}>
            <div className={estilos.emblema} style={{ viewTransitionName: `emblema-${juego.id}` }} aria-hidden="true">
              <svg className={estilos.trazo} viewBox="0 0 64 64">
                <path d={juego.emblema} />
              </svg>
            </div>
            <h2>{juego.nombre}</h2>
            <p className={estilos.jugadores}>{juego.jugadores}</p>
            <p className={estilos.resumen}>{juego.resumen}</p>
            <a className={estilos.jugar} href={juego.ruta}>
              Jugar a {juego.nombre}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
