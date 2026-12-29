// Lo que BINGO suma al formulario de crear sala.
import { useState } from 'react';
import { Opciones, type Opcion } from '../../../ui/Opciones';
import { faltaFigura, objetivoElegido, SelectorFigura, type Eleccion } from './SelectorFigura';
import { FIGURA } from './textos';

const JUEGA: readonly Opcion<boolean>[] = [
  {
    valor: true,
    texto: 'Sí, dame una cartilla',
    detalle: 'Cantas y juegas a la vez.',
    dibujo: (
      <svg viewBox="0 0 100 100">
        <rect x="10" y="6" width="80" height="88" rx="11" fill="#f4f2ff" />
        <path d="M10 28V17A11 11 0 0 1 21 6h58a11 11 0 0 1 11 11v11Z" fill="#ff3bd4" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <circle key={i} cx={27 + (i % 3) * 23} cy={43 + Math.floor(i / 3) * 19} r="7.500" fill={[0, 4, 5, 8].includes(i) ? '#ff3bd4' : '#cfc9ef'} />
        ))}
      </svg>
    ),
  },
  {
    valor: false,
    texto: 'No, solo canto',
    detalle: 'Tu pantalla es el bombo.',
    dibujo: (
      <svg viewBox="0 0 100 100" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 94h56M34 94l8-22M66 94l-8-22" fill="none" stroke="#f4f2ff" strokeWidth="6" />
        <circle cx="50" cy="42" r="36" fill="#0d0b20" stroke="#22e6ff" strokeWidth="5" />
        <path d="M50 6v72M14 42h72M24 17q26 22 52 0M24 67q26-22 52 0" fill="none" stroke="#22e6ff" strokeWidth="2.500" opacity="0.6" />
        <circle cx="38" cy="55" r="11" fill="#ff3bd4" />
        <circle cx="60" cy="59" r="11" fill="#ffc93b" />
        <circle cx="50" cy="38" r="11" fill="#b6ff3b" />
      </svg>
    ),
  },
];

/** `campos` va dentro del formulario; el resto es lo que este necesita saber. Sin valores de partida, nada viene elegido. */
export function useCamposDeSala(de: { juega?: boolean; eleccion?: Eleccion } = {}) {
  const [juega, ponerJuega] = useState<boolean | null>(de.juega ?? null);
  const [eleccion, elegir] = useState<Eleccion>(de.eleccion ?? { figura: null, libre: 0 });
  return {
    pideApodo: juega === true,
    objetivo: objetivoElegido(eleccion),
    validar: () => (juega === null ? 'Elige si vas a jugar.' : faltaFigura(eleccion)),
    resumen: [
      ...(eleccion.figura ? [FIGURA[eleccion.figura]] : []),
      ...(juega === null ? [] : [juega ? 'Cantas y juegas' : 'Solo cantas']),
    ],
    campos: (
      <>
        <Opciones leyenda="¿Quieres jugar también?" nombre="juega" valor={juega} alCambiar={ponerJuega} opciones={JUEGA}>
          <p className="suave">Mejor desde una PC o tablet: aquí verás el bombo.</p>
        </Opciones>
        <SelectorFigura valor={eleccion} alCambiar={elegir} />
      </>
    ),
  };
}
