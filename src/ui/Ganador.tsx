// La capa que anuncia a quien ganó, igual en todos los juegos con sala. Se pone encima del final de siempre.
import { useEffect, useRef, useState } from 'react';
import { useEscena } from '../escena/useEscena';
import { Ajustado } from './Ajustado';
import estilos from './Ganador.module.css';

/** Se quita sola: en una pantalla que solo mira nadie está para cerrarla. */
const DURA_MS = 8_000;

interface Props {
  /** El número del suceso que cerró la partida; null mientras se juega o si nadie ganó. */
  fin: number | null;
  nombres: readonly string[];
  gane: boolean;
}

export function Ganador({ fin, nombres, gane }: Props) {
  // Al entrar o recargar con la partida ya terminada no se celebra otra vez.
  const visto = useRef(fin);
  const [quien, anunciar] = useState<Omit<Props, 'fin'> | null>(null);
  useEffect(() => {
    if (fin === visto.current) return;
    visto.current = fin;
    anunciar(fin === null ? null : { nombres, gane });
  }, [fin]);
  return quien && <Capa key={visto.current} {...quien} alCerrar={() => anunciar(null)} />;
}

function Capa({ nombres, gane, alCerrar }: Omit<Props, 'fin'> & { alCerrar: () => void }) {
  const ventana = useRef<HTMLDialogElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  // Con movimiento reducido no hay confeti: ni siquiera se descarga three.
  const { lista } = useEscena(
    marco,
    () =>
      matchMedia('(prefers-reduced-motion: reduce)').matches
        ? Promise.reject()
        : import('../escena/confeti').then((m) => m.crearConfeti),
    { alMontar: () => {} },
  );
  useEffect(() => {
    ventana.current!.showModal();
    const id = setTimeout(() => ventana.current?.close(), DURA_MS);
    return () => clearTimeout(id);
  }, []);

  return (
    <dialog ref={ventana} className={estilos.capa} aria-labelledby="ganador" onClose={alCerrar} data-confeti={lista}>
      <div className={estilos.rayos} aria-hidden="true" />
      <div className={estilos.centro} id="ganador">
        <p className={estilos.que}>{gane ? '¡Ganaste!' : nombres.length > 1 ? 'Ganan' : 'Gana'}</p>
        <Ajustado className={estilos.nombre!} texto={nombres.join(' y ')} />
      </div>
      <button type="button" className="principal" autoFocus onClick={() => ventana.current?.close()}>
        Cerrar
      </button>
      <div ref={marco} className={estilos.lienzo} aria-hidden="true" />
    </dialog>
  );
}
