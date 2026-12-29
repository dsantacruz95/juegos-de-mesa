// Lo de la sala entre partidas: con qué reglas se juega, quién va con quién y cuántas ganó cada uno.
import { Foto } from '../../../ui/Foto';
import { JUGADORES_EN_PAREJAS, parejasDe, type Opciones } from '../motor';
import type { MesaOcho } from './mesa';
import estilos from './Parejas.module.css';
import { Figura } from './Rival';
import { apodoDe } from './textos';

export const nombreDeTiempo = (segundos: number | null) => (segundos === null ? 'Sin límite' : `${segundos} segundos`);

export const reglasDe = ({ parejas, acumular, hastaQueSalga, segundos }: Opciones): string[] => [
  parejas ? 'En parejas' : 'Todos contra todos',
  acumular ? '+2 y +4 se suman' : '+2 y +4 no se suman',
  hastaQueSalga ? 'Robas hasta que salga' : 'Robas una',
  segundos === null ? 'Sin límite de tiempo' : `${nombreDeTiempo(segundos)} por turno`,
];

/** Por qué no se puede repartir todavía en parejas; null si se puede o no se juega así. */
export function faltaParaParejas({ opciones, jugadores }: MesaOcho['estado']): string | null {
  const n = jugadores.filter((j) => j.conectado).length;
  if (!opciones.parejas || JUGADORES_EN_PAREJAS.includes(n)) return null;
  return n < 4 ? `En parejas se juega de 4, 6 u 8: ${4 - n === 1 ? 'falta 1' : `faltan ${4 - n}`}.` : `En parejas se juega de 4, 6 u 8 y son ${n}: falta o sobra 1.`;
}

export function Reglas({ opciones }: { opciones: Opciones }) {
  return (
    <ul className={estilos.reglas} aria-label="Reglas de la sala">
      {reglasDe(opciones).map((regla) => (
        <li key={regla}>{regla}</li>
      ))}
    </ul>
  );
}

export function Parejas({ mesa }: { mesa: MesaOcho }) {
  const { estado, yo } = mesa;
  const ids = estado.jugadores.filter((j) => j.conectado).map((j) => j.id);
  const persona = (id: string) => (
    <span className={estilos.persona}>
      <Foto foto={estado.fotos?.[id]} nombre={apodoDe(estado, id)} className="foto" />
      <span>
        {apodoDe(estado, id)}
        {id === yo && ' (tú)'}
      </span>
    </span>
  );
  return (
    <section className={estilos.panel} aria-labelledby="parejas">
      <h2 id="parejas">Parejas</h2>
      {ids.length === 0 && <p className="suave">Se arman conforme van llegando.</p>}
      <ul className={estilos.parejas}>
        {parejasDe(ids).map(([a, b], i) => (
          <li key={`${a}${b ?? ''}`} data-mia={[a, b].includes(yo ?? '') || undefined}>
            <Figura cual={i} mia={[a, b].includes(yo ?? '')} />
            {persona(a!)}
            <b aria-label="con">&amp;</b>
            {b ? persona(b) : <span className={estilos.hueco}>Falta compañero</span>}
          </li>
        ))}
      </ul>
      {mesa.esAnfitrion && ids.length > 2 && (
        <button type="button" onClick={mesa.mezclar}>
          Mezclar parejas
        </button>
      )}
    </section>
  );
}

export function Marcador({ mesa }: { mesa: MesaOcho }) {
  const { estado, yo } = mesa;
  if (!Object.keys(estado.marcador).length) return null;
  const orden = [...estado.jugadores].sort((a, b) => (estado.marcador[b.id] ?? 0) - (estado.marcador[a.id] ?? 0));
  return (
    <section className={estilos.panel} aria-labelledby="marcador">
      <h2 id="marcador">Marcador de la sala</h2>
      <ol className={estilos.marcador}>
        {orden.map((j) => {
          const ganadas = estado.marcador[j.id] ?? 0;
          return (
            <li key={j.id}>
              <Foto foto={estado.fotos?.[j.id]} nombre={j.apodo} className="foto" />
              <span>
                {j.apodo}
                {j.id === yo && ' (tú)'}
              </span>
              <b aria-label={ganadas === 1 ? '1 partida ganada' : `${ganadas} partidas ganadas`}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 3h12v3h3v3a4 4 0 0 1-4 4 5 5 0 0 1-4 3v3h4v2H7v-2h4v-3a5 5 0 0 1-4-3 4 4 0 0 1-4-4V6h3Z" fill="currentColor" />
                </svg>
                {ganadas}
              </b>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
