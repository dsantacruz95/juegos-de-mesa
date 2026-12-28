// Los BINGO por resolver, en orden de llegada.
import { useEffect, useRef, useState } from 'react';
import { apodoDe } from '../../../ui/textos';
import type { Cabina } from '../red/cabina';
import { CartillaFija } from './Cartilla';
import estilos from './Cantador.module.css';
import type { PropsDeSala } from './Sala';
import { useTregua } from './useTregua';

export function Cola({ mesa, cola }: { mesa: PropsDeSala['mesa']; cola: Cabina['cola'] }) {
  const [elegido, elegir] = useState<number | null>(null);
  const [rechaza, ponerRechaza] = useState<number | null>(null);
  const actual = cola.find((c) => c.canto === elegido) ?? cola[0]!;
  const pregunta = rechaza === actual.canto;
  // Al resolver uno, el siguiente cae bajo el mismo dedo.
  const lista = useTregua(`${actual.canto}:${pregunta}`);
  const apodo = apodoDe(mesa.estado.jugadores, actual.jugadorId);
  const resolver = (vale: boolean) => lista && mesa.cantador!.resolver(actual.canto, vale);
  // Al aparecer la cola, el foco va a ella aunque lo que lo tenía (la cartilla, el botón) siga a la vista.
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!document.querySelector('dialog[open]')) titulo.current?.focus();
  }, []);

  return (
    <section className={estilos.cola} aria-labelledby="cola">
      <h2 id="cola" ref={titulo} tabIndex={-1} data-foco>
        ¡BINGO!
      </h2>
      <ol>
        {cola.map((c, i) => (
          <li key={c.canto}>
            <button type="button" aria-pressed={c === actual} onClick={() => elegir(c.canto)}>
              {i + 1}. {apodoDe(mesa.estado.jugadores, c.jugadorId)}
            </button>
          </li>
        ))}
      </ol>
      <CartillaFija
        className={estilos.revisa}
        titulo={`Cartilla de ${apodo}`}
        numeros={actual.numeros}
        casillas={mesa.estado.objetivo.casillas}
        marcas={actual.marcas}
      />
      {pregunta ? (
        <div className={estilos.decidir} role="group" aria-label={`¿Rechazar el BINGO de ${apodo}?`}>
          <p>¿Rechazar el BINGO de {apodo}?</p>
          <button type="button" className="peligro" aria-disabled={!lista} onClick={() => resolver(false)}>
            Sí, rechazar
          </button>
          <button type="button" autoFocus onClick={() => ponerRechaza(null)}>
            No
          </button>
        </div>
      ) : (
        <div className={estilos.decidir}>
          <button type="button" className="principal" aria-disabled={!lista} onClick={() => resolver(true)}>
            Aceptar: gana {apodo}
          </button>
          <button type="button" onClick={() => ponerRechaza(actual.canto)}>
            Rechazar
          </button>
        </div>
      )}
    </section>
  );
}
