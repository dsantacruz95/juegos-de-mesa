import { useState } from 'react';

interface Props {
  etiqueta: string;
  /** Nombre completo para el lector de pantalla, si la etiqueta sola no basta. */
  nombre?: string;
  pregunta: string;
  alConfirmar: () => void;
}

export function Confirmar({ etiqueta, nombre, pregunta, alConfirmar }: Props) {
  const [preguntando, poner] = useState(false);
  if (!preguntando) {
    return (
      <button type="button" aria-label={nombre} onClick={() => poner(true)}>
        {etiqueta}
      </button>
    );
  }
  return (
    <span className="fila" role="group" aria-label={pregunta}>
      <span>{pregunta}</span>
      <button type="button" className="peligro" autoFocus onClick={alConfirmar}>
        Sí
      </button>
      <button type="button" onClick={() => poner(false)}>
        No
      </button>
    </span>
  );
}
