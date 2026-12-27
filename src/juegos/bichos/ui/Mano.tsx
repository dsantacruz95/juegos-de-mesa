import { Carta } from '../arte/Carta';
import type { CartaId } from '../motor';
import estilos from './Partida.module.css';
import type { Eleccion } from './useSeleccion';

export function Mano({ cartas, eleccion }: { cartas: readonly CartaId[]; eleccion: Eleccion }) {
  const { seleccion, miTurno } = eleccion;
  return (
    <ul className={[estilos.mano, !miTurno && estilos.espera].filter(Boolean).join(' ')} aria-label="Tu mano">
      {cartas.map((carta, i) => {
        const elegida =
          (seleccion.modo === 'carta' && seleccion.carta === carta) ||
          (seleccion.modo === 'descarte' && seleccion.marcadas.includes(carta));
        return (
          <li key={carta}>
            <button
              type="button"
              data-carta={carta}
              aria-pressed={elegida}
              onClick={() => eleccion.tocarCarta(carta)}
            >
              <Carta carta={carta} />
              {/* El nombre del botón es lo que se lee en la carta, y luego su lugar. */}
              <span className="oculto">
                , carta {i + 1} de {cartas.length}
              </span>
              {elegida && seleccion.modo === 'descarte' && (
                <span className={estilos.sello} aria-hidden="true">
                  Fuera
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
