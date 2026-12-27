// Texto lo más grande que quepa en su caja, sin cortar palabras ni salirse.
import { useLayoutEffect, useRef } from 'react';

interface Props {
  texto: string;
  /** La caja: su tamaño manda y su `font-size` es el máximo. */
  className: string;
  oculto?: boolean;
}

export function Ajustado({ texto, className, oculto }: Props) {
  const caja = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const marco = caja.current!;
    const letra = marco.firstElementChild as HTMLElement;
    const ajustar = () => {
      // Medidas de maquetación: los giros y las animaciones no las cambian.
      let [cabe, no] = [6, Math.floor(parseFloat(getComputedStyle(marco).fontSize)) + 1];
      while (no - cabe > 1) {
        const medio = (cabe + no) >> 1;
        letra.style.fontSize = `${medio}px`;
        if (letra.offsetHeight <= marco.clientHeight && letra.scrollWidth <= marco.clientWidth) cabe = medio;
        else no = medio;
      }
      letra.style.fontSize = `${cabe}px`;
    };
    ajustar();
    const tamano = new ResizeObserver(ajustar);
    tamano.observe(marco);
    const cambios = new MutationObserver(ajustar);
    cambios.observe(letra, { childList: true, characterData: true, subtree: true });
    return () => {
      tamano.disconnect();
      cambios.disconnect();
    };
  }, [texto]);

  return (
    <div ref={caja} className={className} data-ajuste aria-hidden={oculto}>
      <span>{texto}</span>
    </div>
  );
}
