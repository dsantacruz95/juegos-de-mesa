// Cómo se juega, cuánto dura y el sonido.
import { useRef, useState } from 'react';
import estilos from './Ayuda.module.css';
import * as sonido from './sonido';
import { DURACION, REGLAS } from './textos';
import { IconoSonido } from './Iconos';

export function BotonSonido({ conTexto }: { conTexto?: boolean }) {
  const [silencio, poner] = useState(sonido.estaEnSilencio);
  return (
    <button
      type="button"
      className={conTexto ? estilos.sonido : estilos.icono}
      aria-label={conTexto ? undefined : 'Sonido'}
      aria-pressed={!silencio}
      onClick={() => {
        sonido.silenciar(!silencio);
        sonido.activar();
        poner(!silencio);
      }}
    >
      <IconoSonido />
      {!conTexto && silencio && <i aria-hidden="true" />}
      {conTexto && <span>{silencio ? 'Sonido apagado' : 'Sonido activado'}</span>}
    </button>
  );
}

export function BotonAyuda({ conSonido }: { conSonido?: boolean }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={estilos.icono} aria-label="Cómo se juega" aria-haspopup="dialog" onClick={() => dialogo.current!.showModal()}>
        <b aria-hidden="true">?</b>
      </button>
      <dialog ref={dialogo} className={estilos.ayuda} aria-labelledby="ayuda-ludo">
        <h2 id="ayuda-ludo">Cómo se juega</h2>
        <ul>
          {REGLAS.map((regla) => (
            <li key={regla}>{regla}</li>
          ))}
        </ul>
        <p>
          <b>Rápido</b> (2 fichas): {DURACION.rapido}. <b>Clásico</b> (4 fichas): {DURACION.clasico}.
        </p>
        <div className={estilos.pie}>
          {conSonido && <BotonSonido conTexto />}
          <button type="button" className="principal" autoFocus onClick={() => dialogo.current!.close()}>
            Entendido
          </button>
        </div>
      </dialog>
    </>
  );
}
