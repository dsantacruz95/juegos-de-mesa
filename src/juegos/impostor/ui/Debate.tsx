// Después del reparto: "¿Todos vieron?", quién empieza, el reloj, revelar y el resultado.
import { useEffect, useRef, useState } from 'react';
import { Ajustado } from '../../../ui/Ajustado';
import { useLatido } from '../../../ui/ganchos';
import type { Ronda } from '../motor/motor';
import estilos from './Ronda.module.css';
import * as sonido from './sonido';
import { useSostener } from './useSostener';

const LINEAS = [
  'Por turnos, cada quien da una pista de su palabra.',
  'Ni muy fácil ni muy rara: el impostor escucha.',
  'Debatan y señalen todos a la vez.',
];

export function Reloj({ fin }: { fin: number }) {
  useLatido(250);
  const resta = Math.max(0, Math.ceil((fin - Date.now()) / 1_000));
  const antes = useRef(resta);
  useEffect(() => {
    if (resta === 0 && antes.current > 0) sonido.tiempo();
    antes.current = resta;
  }, [resta]);
  return resta > 0 ? (
    <p className={estilos.reloj} role="timer">
      {Math.floor(resta / 60)}:{String(resta % 60).padStart(2, '0')}
    </p>
  ) : (
    <p className={estilos.seAcabo} role="alert">
      ¡Tiempo! Señalen todos a la vez
    </p>
  );
}

export function Lineas() {
  return (
    <ol className={estilos.lineas}>
      {LINEAS.map((linea) => (
        <li key={linea}>{linea}</li>
      ))}
    </ol>
  );
}

interface PropsRevelar {
  sinMantener: boolean;
  alAvanzar: (parte: number) => void;
  alRevelar: () => void;
}

/** Hay que sostenerlo 1,5 s; por teclado, o con "Ver sin mantener", pregunta. */
export function Revelar({ sinMantener, alAvanzar, alRevelar }: PropsRevelar) {
  const [parte, ponerParte] = useState(0);
  const [preguntando, ponerPreguntando] = useState(false);
  const [aviso, ponerAviso] = useState(false);
  const cuarto = useRef(0);

  const avanzar = (nueva: number) => {
    const ahora = Math.floor(nueva * 4);
    if (ahora > cuarto.current && ahora < 4) sonido.carga(nueva);
    cuarto.current = ahora;
    ponerParte(nueva);
    alAvanzar(nueva);
  };
  const sostener = useSostener(avanzar, alRevelar, () => ponerPreguntando(true));

  if (preguntando) {
    return (
      // La tecla que abrió la pregunta, sostenida, no la responde.
      <div className={estilos.pregunta} role="group" aria-label="¿Revelar?" onKeyDown={(e) => e.repeat && e.preventDefault()}>
        <span>¿Revelar?</span>
        <button type="button" className="principal" onClick={alRevelar}>
          Sí
        </button>
        <button type="button" autoFocus onClick={() => ponerPreguntando(false)}>
          No
        </button>
      </div>
    );
  }
  return (
    <button
      type="button"
      className={`principal ${estilos.revelar}`}
      style={{ '--parte': parte } as React.CSSProperties}
      data-cargando={parte > 0 || undefined}
      {...(sinMantener ? {} : sostener)}
      onPointerDown={
        sinMantener
          ? undefined
          : (e) => {
              sonido.activar();
              ponerAviso(true);
              sostener.onPointerDown(e);
            }
      }
      // Sin puntero (lector de pantalla) o con "Ver sin mantener", se confirma.
      onClick={(e) => (sinMantener || e.detail === 0) && ponerPreguntando(true)}
    >
      {sinMantener ? 'Revelar' : parte > 0 ? 'No sueltes…' : aviso ? 'Mantenlo presionado' : 'Mantén para revelar'}
    </button>
  );
}

const juntar = new Intl.ListFormat('es');

export function Resultado({ ronda }: { ronda: Ronda }) {
  const quienes = ronda.impostores.map((i) => ronda.nombres[i]!);
  return (
    <div className={estilos.resultado} data-resultado>
      <p className={estilos.rotulo}>{quienes.length > 1 ? 'Los impostores eran' : 'El impostor era'}</p>
      <Ajustado className={estilos.quienes!} texto={juntar.format(quienes)} />
      <p className={estilos.rotulo}>La palabra era</p>
      <Ajustado className={estilos.era!} texto={ronda.palabra} />
    </div>
  );
}
