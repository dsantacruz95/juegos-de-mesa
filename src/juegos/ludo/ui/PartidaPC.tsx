// La partida en PC o en la tele: cada quien en su esquina, al lado de su casa, con el dado en la de quien juega.
import type { CSSProperties } from 'react';
import { TONOS } from '../escena/colores';
import type { PropsDePantalla } from './Partida';
import estilos from './PartidaPC.module.css';

export function PartidaPC(p: PropsDePantalla) {
  return (
    <main className={estilos.partida} data-mio={p.mio || undefined}>
      <header className={estilos.barra}>
        <p className={estilos.marca}>
          <b>LUDO</b>
          {p.sala && (
            <span>
              Sala <strong>{p.sala}</strong>
            </span>
          )}
        </p>
        <div className={estilos.titular} style={{ '--jugador': p.turno === null ? '#22e6ff' : TONOS[p.turno].neon } as CSSProperties}>
          <h1>{p.titular}</h1>
          <p>{p.detalle}</p>
        </div>
        <div className={estilos.mandos}>
          {p.tiempo}
          {p.emotes}
          {p.lanzar(estilos.lanzar)}
          {p.menu}
        </div>
      </header>
      <div className={estilos.tablero} data-zona="tablero">
        {p.aviso}
      </div>
      {[0, 1, 2, 3].map((lugar) => {
        const color = p.colorEn(lugar);
        return (
          <section
            key={lugar}
            className={`${estilos.esquina} ${estilos[`lugar${lugar}`]}`}
            style={{ '--jugador': color === null ? 'transparent' : TONOS[color].neon } as CSSProperties}
            aria-label={p.apodoEn(lugar)}
          >
            {p.placa(lugar, 'grande')}
            <div className={estilos.sitio} data-juega={lugar === p.lugarDelDado || undefined}>
              {lugar === p.lugarDelDado && p.dado(estilos.dado)}
              {color !== null && <span className={estilos.mascota} data-mascota={color} aria-hidden="true" />}
            </div>
          </section>
        );
      })}
    </main>
  );
}
