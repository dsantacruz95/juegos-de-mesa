import { useEffect, useRef, useState } from 'react';

interface Props {
  etiqueta: string;
  /** Nombre completo para el lector de pantalla, si la etiqueta sola no basta. */
  nombre?: string;
  pregunta: string;
  alConfirmar: () => void;
}

export function Confirmar({ etiqueta, nombre, pregunta, alConfirmar }: Props) {
  const [preguntando, poner] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const arrepentido = useRef(false);
  // Tras «No», el foco vuelve a donde estaba en vez de perderse.
  useEffect(() => {
    if (!preguntando && arrepentido.current) boton.current?.focus();
    arrepentido.current = false;
  }, [preguntando]);
  if (!preguntando) {
    return (
      <button ref={boton} type="button" aria-label={nombre} onClick={() => poner(true)}>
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
      <button
        type="button"
        onClick={() => {
          arrepentido.current = true;
          poner(false);
        }}
      >
        No
      </button>
    </span>
  );
}
