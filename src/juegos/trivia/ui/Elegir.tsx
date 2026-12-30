// Por qué personaje se va: los que faltan, cada uno con su materia.
import { useState } from 'react';
import { BANDA } from '../materias';
import { faltanDe, type Competidor } from '../motor';
import type { Materia } from '../preguntas/tipos';
import estilos from './Elegir.module.css';
import { Personaje } from './Personaje';
import { conColor } from './Piezas';
import * as sonido from './sonido';

interface Props {
  titulo: string;
  mio: Competidor;
  elegido: Materia | null;
  alElegir(materia: Materia): void;
  grande?: boolean;
}

export function Elegir({ titulo, mio, elegido, alElegir, grande }: Props) {
  // Se ve al tocar, sin esperar la ida y vuelta.
  const [tocado, tocar] = useState<Materia | null>(null);
  const faltan = faltanDe(mio);
  const va = elegido ?? tocado;
  if (faltan.length === 1) {
    const [unico] = faltan;
    return (
      <section className={estilos.elegir}>
        <h2>¡3 focos! Vas por {BANDA[unico!].personaje}, el último</h2>
      </section>
    );
  }
  return (
    <section className={estilos.elegir} data-grande={grande || undefined}>
      <h2>{titulo}</h2>
      <ul>
        {faltan.map((m, i) => (
          <li key={m} style={conColor(BANDA[m].color)}>
            <button
              type="button"
              aria-pressed={va === m}
              autoFocus={grande && i === 0}
              onClick={() => {
                sonido.elegir();
                tocar(m);
                alElegir(m);
              }}
            >
              <Personaje de={m} />
              <span>
                <b>{BANDA[m].personaje}</b> <small>{BANDA[m].nombre}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
