import { Rotulo } from '../arte/Rotulo';
import estilos from './Ultima.module.css';
import type { Jugada } from './useJugada';

/** Siempre está en su sitio, apagado, para que se sepa que existe. */
export function Ultima({ jugada, redondo }: { jugada: Jugada; redondo?: boolean }) {
  const { ultima, armada, anotada } = jugada;
  return (
    <button
      type="button"
      className={[estilos.ultima, redondo && estilos.redondo, ultima && estilos.lista, armada && estilos.armada].filter(Boolean).join(' ')}
      disabled={!ultima}
      aria-pressed={armada}
      aria-label="¡Última!"
      onClick={jugada.gritar}
    >
      <Rotulo texto="¡ÚLTIMA!" gas={[armada ? '#2fae00' : '#ff2f55']} sinNombre />
      {armada && <small>{anotada ? '¡anotado!' : 'gritarás al jugar'}</small>}
    </button>
  );
}
