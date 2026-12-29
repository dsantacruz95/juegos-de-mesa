// La partida en un celular, de pie o echado: el tablero a todo el ancho y el dado bajo el pulgar.
import type { CSSProperties } from 'react';
import { TONOS } from '../escena/colores';
import type { PropsDePantalla } from './Partida';
import estilos from './PartidaCelular.module.css';

export function PartidaCelular(p: PropsDePantalla) {
  return (
    <main className={estilos.partida} data-mio={p.mio || undefined}>
      <header className={estilos.barra}>
        <h1 style={{ '--jugador': p.turno === null ? '#22e6ff' : TONOS[p.turno].neon } as CSSProperties}>{p.titular}</h1>
        <div className={estilos.mandos}>{p.menu}</div>
        <p>{p.detalle}</p>
        <span className={estilos.reloj}>{p.tiempo}</span>
      </header>
      {[1, 2, 0, 3].map((lugar) => (
        <div key={lugar} className={estilos[`lugar${lugar}`]}>
          {p.placa(lugar, 'chica')}
        </div>
      ))}
      <div className={estilos.tablero} data-zona="tablero">
        {p.aviso}
      </div>
      <footer className={estilos.pie}>
        <span className={estilos.lado}>{p.emotes}</span>
        {p.dado(estilos.dado)}
        <span className={estilos.lado}>{p.lanzar(estilos.redondo)}</span>
      </footer>
    </main>
  );
}
