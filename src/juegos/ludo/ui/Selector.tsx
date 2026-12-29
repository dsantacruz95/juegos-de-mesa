// Lo primero al entrar: cada quien en su celular o un solo celular al centro.
import { useEffect, useRef } from 'react';
import { Figura, Marco, Volver } from '../../../ui/Marco';
import { TONOS } from '../escena/colores';
import { Ficha } from './identidad';
import estilos from './Selector.module.css';

const CASAS = ['rayo', 'corazon', 'trebol', 'luna'] as const;

/** El tablero en chiquito: cuatro casas y la meta. */
function Tablerito() {
  return (
    <svg viewBox="0 0 64 64">
      <rect width="64" height="64" rx="8" fill="#241a63" />
      {([[2, 36], [2, 2], [36, 2], [36, 36]] as const).map(([x, y], i) => (
        <g key={i}>
          <rect x={x} y={y} width="26" height="26" rx="6" fill={TONOS[i as 0].neon} />
          <path d={TONOS[i as 0].trazo} fill="#140b33" transform={`translate(${x + 5} ${y + 5}) scale(.25)`} />
        </g>
      ))}
      <path d="m32 22 10 10-10 10-10-10Z" fill="#fff" />
    </svg>
  );
}

export function Selector({ alElegir }: { alElegir: (modo: 'mesa' | 'salas') => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const primera = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    modal.current!.showModal();
    // Al abrir, el navegador enfoca lo primero, que es el enlace para irse.
    primera.current!.focus();
    // Ya descargado, el modo de un celular funciona aunque se corte la conexión.
    import('../mesa/Mesa').catch(() => {});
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
          <Figura animo="feliz" className={estilos.figura} />
          <h1 id="titulo-modos">¿Cómo quieren jugar?</h1>
          <p>Tira, corre y no te dejes comer.</p>
        </div>
        <div className={estilos.tarjetas}>
          <button type="button" className={estilos.tarjeta} ref={primera} onClick={() => alElegir('salas')}>
            <span className={estilos.dibujo} aria-hidden="true">
              {CASAS.slice(0, 3).map((cual, i) => (
                <span key={cual} className={estilos.pantalla} data-i={i}>
                  <Ficha cual={cual} animo={i === 1 ? 'feliz' : 'normal'} />
                </span>
              ))}
            </span>
            <strong>Cada quien en su celular</strong>
            <span>Salas para jugar de cerca o de lejos</span>
          </button>
          <button type="button" className={estilos.tarjeta} onClick={() => alElegir('mesa')}>
            <span className={estilos.dibujo} aria-hidden="true">
              <span className={estilos.alCentro}>
                <Tablerito />
              </span>
              {CASAS.map((cual, i) => (
                <span key={cual} className={estilos.alrededor} data-i={i}>
                  <Ficha cual={cual} animo={i % 2 ? 'feliz' : 'normal'} />
                </span>
              ))}
            </span>
            <strong>Un solo celular al centro</strong>
            <span>Todos alrededor, sin cuenta ni internet</span>
          </button>
        </div>
      </Marco>
    </dialog>
  );
}
