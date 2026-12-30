// Lo que pasa en este momento.
import type { SalaEnVivo } from '../metricas/forma';
import { MAX_CONEXIONES, resumirAhora } from './calculo';
import { Icono, Medidor, nombreDe } from './piezas';
import estilos from './Panel.module.css';
import { cuantas, numero } from './textos';

/** Desde cuántas conexiones cambia el aviso. El símbolo acompaña al color. */
const NIVELES = [
  { desde: 85, nivel: 'lleno', texto: '✕ Casi lleno' },
  { desde: 60, nivel: 'justo', texto: '! Se va llenando' },
  { desde: 0, nivel: 'bien', texto: '✓ Hay sitio' },
] as const;

export function Ahora({ salas }: { salas: readonly SalaEnVivo[] }) {
  const { jugando, esperando, juegos, conexiones } = resumirAhora(salas);
  const { nivel, texto } = NIVELES.find((n) => conexiones >= n.desde)!;
  return (
    <section className={estilos.ahora} aria-label="Ahora">
      <div className={estilos.tarjeta}>
        <h2 className={estilos.vivo}>Jugando ahora</h2>
        <p className={estilos.heroe}>{numero(jugando.personas)}</p>
        <p className="suave">
          {jugando.personas === 1 ? 'persona' : 'personas'} en {cuantas(jugando.salas, 'sala', 'salas')}
          {esperando.salas > 0 && ` · ${numero(esperando.personas)} más esperando en ${cuantas(esperando.salas, 'sala', 'salas')}`}
        </p>
      </div>
      <div className={estilos.tarjeta}>
        <h2>Salas por juego</h2>
        {juegos.length ? (
          <ul className={estilos.salas}>
            {juegos.map((j) => (
              <li key={j.id}>
                <Icono id={j.id} />
                <span>{nombreDe(j.id)}</span>
                <span>
                  <b>{j.salas}</b> {j.salas === 1 ? 'sala' : 'salas'} <span className="suave">· {cuantas(j.personas, 'persona', 'personas')}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="suave">No hay ninguna sala abierta.</p>
        )}
      </div>
      <div className={estilos.tarjeta}>
        <h2>Conexiones gratuitas en uso</h2>
        <p className={estilos.conexiones}>
          <b>{conexiones}</b>
          <span className="suave">de {MAX_CONEXIONES}, aproximado</span>
          <span className={estilos.nivel} data-nivel={nivel}>
            {texto}
          </span>
        </p>
        <Medidor parte={Math.min(100, (conexiones / MAX_CONEXIONES) * 100)} />
        <p className="suave">Cuenta las salas y este panel. No cuenta a quien solo mira la lista de salas.</p>
      </div>
    </section>
  );
}
