import { estadoDe, Organo } from '../arte/Organo';
import { sanos, SANOS_PARA_GANAR, type Pila } from '../motor';
import { Afectado, Destello } from './efectos';
import estilos from './Partida.module.css';
import { nombreDePila } from './textos';

const HUECOS = 5;

export function Cuerpo({ jugador, cuerpo }: { jugador: string; cuerpo: readonly Pila[] }) {
  return (
    <section className={estilos.cuerpo} aria-labelledby="mi-cuerpo" data-ancla={`cuerpo:${jugador}`} data-emote={jugador} data-emote-lado="propio">
      <h2 id="mi-cuerpo">
        <span>Mi cuerpo</span>
        <span className={estilos.avance} aria-hidden="true">
          {Array.from({ length: SANOS_PARA_GANAR }, (_, i) => (
            <i key={i} className={i < sanos(cuerpo) ? estilos.lleno : undefined} />
          ))}
        </span>
        <span>
          {sanos(cuerpo)} de {SANOS_PARA_GANAR} sanos
        </span>
      </h2>
      {/* Con el Riñón robot caben seis. */}
      <ul data-n={Math.max(HUECOS, cuerpo.length)}>
        {cuerpo.map((pila) => (
          <li key={pila[0]} data-ancla={`organo:${pila[0]}`}>
            <Afectado organo={pila[0]!}>
              <Organo pila={pila} nombre={nombreDePila(pila)} />
            </Afectado>
            <span aria-hidden="true">{estadoDe(pila) === 'inmunizado' ? 'inmune' : estadoDe(pila)}</span>
          </li>
        ))}
        {Array.from({ length: Math.max(0, HUECOS - cuerpo.length) }, (_, i) => (
          <li key={`hueco-${i}`} className={estilos.hueco} aria-hidden="true" />
        ))}
      </ul>
      <Destello jugador={jugador} />
    </section>
  );
}
