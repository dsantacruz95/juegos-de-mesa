// La sala propia que aún se puede retomar, desde cualquier equipo con la misma cuenta.
import { useEffect, useRef, useState } from 'react';
import { familiaDe } from '../catalogo';
import type { SalaGuardada } from '../sala/transporte/tipos';
import { Confirmar } from './Confirmar';
import { rutaDeSala, type IdJuego } from './enlace';
import { OBJETOS } from './objetos';
import estilos from './Pendiente.module.css';
import { transporte } from './servicios';
import { hora } from './textos';

interface Props {
  juego: IdJuego;
  /** Solo se muestra si es la sala de este código. */
  codigo?: string;
  alRetomar: (codigo: string) => void;
}

export function Pendiente({ juego, codigo, alRetomar }: Props) {
  const [sala, poner] = useState<SalaGuardada | null>(null);
  const [terminando, ponerTerminando] = useState(false);
  const [error, ponerError] = useState('');
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    transporte.guardada().then(
      (s) => montado.current && poner(s),
      // Sin conexión no hay tarjeta: el lobby ya lo avisa.
      () => {},
    );
    return () => void (montado.current = false);
  }, []);

  if (!sala || (codigo && sala.codigo !== codigo)) return null;
  // Sin versión, como en las pruebas en memoria, es de este juego.
  const suyo = sala.version === undefined ? juego : familiaDe(sala.version);

  const retomar = () => {
    if (suyo === juego) return alRetomar(sala.codigo);
    if (suyo) location.assign(`${rutaDeSala(suyo, sala.codigo)}&retomar=1`);
  };
  const terminar = () => {
    if (terminando) return;
    ponerTerminando(true);
    transporte.descartar(sala.codigo).then(
      () => {
        if (!montado.current) return;
        poner(null);
        // La tarjeta desaparece con el botón que tenía el foco.
        document.querySelector<HTMLElement>('main h1')?.focus();
      },
      () => {
        ponerTerminando(false);
        ponerError('No pudimos terminarla. Revisa tu internet e inténtalo otra vez.');
      },
    );
  };

  return (
    <section className={estilos.tarjeta} aria-label="Tu sala">
      <span className={estilos.dibujo} aria-hidden="true">
        {OBJETOS[sala.hasta === null ? 'pantallas' : 'reloj']}
      </span>
      <p>
        {sala.hasta === null
          ? `Tu sala ${sala.codigo} está abierta en otro equipo o pestaña.`
          : `Tu sala ${sala.codigo} sigue guardada hasta las ${hora(sala.hasta)}.`}
        {!suyo && ' Ábrela desde su juego.'}
      </p>
      <div className={`fila ${estilos.acciones}`}>
        {suyo && (
          <button type="button" className="principal" onClick={retomar}>
            {sala.hasta === null ? 'Dirigir desde aquí' : 'Retomar'}
          </button>
        )}
        <Confirmar etiqueta="Terminarla" pregunta="¿Terminar la sala para todos?" alConfirmar={terminar} />
      </div>
      {error && (
        <p className="alerta" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
