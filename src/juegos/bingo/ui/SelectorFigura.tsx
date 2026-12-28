// La figura a completar: las del catálogo como miniaturas y, al final, una dibujada a mano.
import { CENTRO, MIN_CASILLAS } from '../motor/constantes';
import { bit, casillasDe, FIGURAS, IDS_FIGURA, tiene, type IdFigura } from '../motor/figuras';
import estilos from './Figura.module.css';
import { FIGURA } from './textos';

/** `libre` conserva lo sombreado aunque se mire otra figura. */
export interface Eleccion {
  figura: IdFigura | null;
  libre: number;
}

/** Null si aún falta algo. */
export function objetivoElegido({ figura, libre }: Eleccion) {
  if (!figura) return null;
  if (figura !== 'libre') return { figura, casillas: FIGURAS[figura] };
  return casillasDe(libre).length >= MIN_CASILLAS ? { figura, casillas: libre } : null;
}

export const faltaFigura = (eleccion: Eleccion) =>
  objetivoElegido(eleccion) ? '' : eleccion.figura ? `Sombrea al menos ${MIN_CASILLAS} casillas.` : 'Elige una figura.';

const CASILLAS = Array.from({ length: 25 }, (_, i) => i);

export function SelectorFigura({ valor, alCambiar }: { valor: Eleccion; alCambiar: (valor: Eleccion) => void }) {
  const { figura, libre } = valor;
  const cuantas = casillasDe(libre).length;
  return (
    <fieldset className={estilos.figuras}>
      <legend>¿Qué hay que completar?</legend>
      <div className={estilos.rejilla}>
        {IDS_FIGURA.map((id) => {
          const casillas = id === 'libre' ? libre : FIGURAS[id];
          return (
            <label key={id} className={id === 'libre' ? estilos.otra : undefined}>
              <input type="radio" name="figura" checked={figura === id} onChange={() => alCambiar({ figura: id, libre })} />
              <span className={estilos.mini} aria-hidden="true">
                {CASILLAS.map((i) => (
                  <i key={i} data-pedida={tiene(casillas, i) || undefined} data-centro={i === CENTRO || undefined} />
                ))}
              </span>
              <span>{FIGURA[id]}</span>
            </label>
          );
        })}
      </div>
      {figura === 'libre' && (
        <div className={estilos.dibujo}>
          <p>Toca las casillas que hay que llenar.</p>
          <div role="group" aria-label="Dibuja la figura">
            {CASILLAS.map((i) =>
              i === CENTRO ? (
                <span key={i} title="El centro es libre">
                  ★
                </span>
              ) : (
                <button
                  key={i}
                  type="button"
                  aria-label={`Fila ${Math.floor(i / 5) + 1}, columna ${(i % 5) + 1}`}
                  aria-pressed={tiene(libre, i)}
                  onClick={() => alCambiar({ figura, libre: libre ^ bit(i) })}
                >
                  {tiene(libre, i) ? '✓' : ''}
                </button>
              ),
            )}
          </div>
          <p className="fila">
            <span role="status">{cuantas === 1 ? '1 casilla' : `${cuantas} casillas`}</span>
            <button type="button" aria-disabled={!cuantas} onClick={() => alCambiar({ figura, libre: 0 })}>
              Borrar
            </button>
          </p>
        </div>
      )}
    </fieldset>
  );
}
