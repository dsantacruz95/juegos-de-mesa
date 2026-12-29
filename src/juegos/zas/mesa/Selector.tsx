// Lo primero al entrar: elegir entre jugar en la mesa o cada quien en su pantalla.
import { useEffect, useRef, type CSSProperties } from 'react';
import { Figura, Marco, Volver } from '../../../ui/Marco';
import { colorDe } from './puestos';
import estilos from './Selector.module.css';

export type Modo = 'mesa' | 'salas';

const PUNTOS = [0, 1, 2, 3, 4, 5, 6, 7];
const giro = (i: number, color = colorDe(i)) => ({ '--i': i, '--color': color }) as CSSProperties;

export function Selector({ alElegir }: { alElegir: (modo: Modo) => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const primera = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    modal.current!.showModal();
    // Al abrir, el navegador enfoca lo primero, que es el enlace para irse.
    primera.current!.focus();
    // Ya descargado, el modo mesa funciona aunque se corte la conexión.
    import('./Mesa').catch(() => {});
  }, []);

  return (
    <dialog
      ref={modal}
      className={estilos.modal}
      aria-labelledby="titulo-modos"
      // Cerrar con Esc lleva a lo de siempre: las salas.
      onCancel={(e) => {
        e.preventDefault();
        alElegir('salas');
      }}
    >
      <Marco volver={<Volver />} className={estilos.pagina}>
        <div className={estilos.saludo}>
          <Figura className={estilos.figura} />
          <h1 id="titulo-modos">¿Cómo quieren jugar?</h1>
        </div>
        <div className={estilos.tarjetas}>
          <button type="button" className={estilos.tarjeta} ref={primera} onClick={() => alElegir('mesa')}>
            <span className={estilos.dibujo} aria-hidden="true">
              <span className={estilos.disco} />
              {PUNTOS.slice(0, 6).map((i) => (
                <span key={i} className={estilos.persona} style={giro(i)} />
              ))}
            </span>
            <strong>En la mesa</strong>
            <span>Un celular al centro y todos alrededor</span>
          </button>
          <button type="button" className={estilos.tarjeta} onClick={() => alElegir('salas')}>
            <span className={estilos.dibujo} aria-hidden="true">
              {PUNTOS.slice(0, 3).map((i) => (
                <span key={i} className={estilos.pantalla} style={giro(i)} />
              ))}
            </span>
            <strong>Cada quien en su pantalla</strong>
            <span>Salas para jugar a distancia</span>
          </button>
        </div>
      </Marco>
    </dialog>
  );
}
