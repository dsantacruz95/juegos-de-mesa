// Volver a dirigir una sala propia: tras recargar, desde la tarjeta o desde otro equipo.
import { useEffect, useRef } from 'react';
import { Cargando } from './Cargando';

interface Props<A> {
  codigo: string;
  tomar: () => Promise<A>;
  alListo: (anfitrion: A) => void;
  /** No se pudo: la sala terminó, o alguien más la dirige. */
  alFallar: () => void;
  alVolver: () => void;
}

export function Retomando<A extends { abandonar(): void }>({ codigo, tomar, alListo, alFallar, alVolver }: Props<A>) {
  const montado = useRef(true);
  const pedido = useRef(false);
  useEffect(() => {
    montado.current = true;
    // Una sola toma, aunque el efecto se repita.
    if (!pedido.current) {
      pedido.current = true;
      tomar().then(
        // Quien se fue mientras tanto no puede quedarse dirigiendo sin pantalla.
        (anfitrion) => (montado.current ? alListo(anfitrion) : anfitrion.abandonar()),
        () => montado.current && alFallar(),
      );
    }
    return () => void (montado.current = false);
  }, []);
  return (
    <Cargando
      momento="entrando"
      titulo={`Retomando la sala ${codigo}…`}
      siTarda="Está tardando más de lo normal. Revisa tu internet; tu sala sigue guardada."
      acciones={
        <button type="button" onClick={alVolver}>
          Volver al lobby
        </button>
      }
    />
  );
}
