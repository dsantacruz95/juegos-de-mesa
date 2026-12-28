import { useContext } from 'react';
import { Carta } from '../arte/Carta';
import { atacaAOtros, type CartaId } from '../motor';
import { ContextoTregua, ContextoYo } from './efectos';
import estilos from './Partida.module.css';
import type { Eleccion } from './useSeleccion';

export function Mano({ cartas, eleccion }: { cartas: readonly CartaId[]; eleccion: Eleccion }) {
  const { seleccion, miTurno } = eleccion;
  const yo = useContext(ContextoYo);
  const tregua = useContext(ContextoTregua);
  return (
    <ul className={[estilos.mano, (!miTurno || eleccion.frenada !== null) && estilos.espera].filter(Boolean).join(' ')} aria-label="Tu mano" data-ancla={`mano:${yo}`}>
      {cartas.map((carta, i) => {
        const elegida =
          (seleccion.modo === 'carta' && seleccion.carta === carta) ||
          (seleccion.modo === 'descarte' && seleccion.marcadas.includes(carta));
        // Con Viti dormido, las de ataque se ven dormidas también.
        const dormida = tregua !== null && atacaAOtros(carta);
        return (
          <li key={carta}>
            <button
              type="button"
              data-carta={carta}
              className={dormida ? estilos.dormida : undefined}
              aria-pressed={elegida}
              onClick={() => eleccion.tocarCarta(carta)}
            >
              <Carta carta={carta} />
              {dormida && (
                <span className={estilos.zzz} aria-hidden="true">
                  z
                </span>
              )}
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
