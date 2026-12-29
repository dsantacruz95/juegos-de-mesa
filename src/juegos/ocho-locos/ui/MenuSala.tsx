// El menú de la sala durante la partida y al final, y el diálogo que también usa «Sentarme».
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Confirmar } from '../../../ui/Confirmar';
import { Foto } from '../../../ui/Foto';
import { Qr, QrPlegado } from '../../../ui/Qr';
import { Ayuda } from './Ayuda';
import type { MesaOcho } from './mesa';
import estilos from './MenuSala.module.css';
import { BotonSonido } from './sonido';

export function Dialogo({ titulo, alCerrar, children }: { titulo: string; alCerrar: () => void; children: ReactNode }) {
  const ventana = useRef<HTMLDialogElement>(null);
  useEffect(() => ventana.current?.showModal(), []);
  return (
    <dialog ref={ventana} className={estilos.dialogo} aria-label={titulo} onClose={alCerrar}>
      <div className={estilos.encabezado}>
        <h2>{titulo}</h2>
        <button type="button" autoFocus onClick={() => ventana.current?.close()}>
          Cerrar
        </button>
      </div>
      {children}
    </dialog>
  );
}

/** `conSonido`: en un celular angosto el silencio no cabe en la cabecera. */
export function MenuSala({ mesa, conSonido }: { mesa: MesaOcho; conSonido?: boolean }) {
  const { estado, yo, esAnfitrion } = mesa;
  const [abierto, abrir] = useState(false);
  return (
    <>
      <button type="button" className={estilos.boton} aria-label="Menú de la sala" onClick={() => abrir(true)}>
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      {abierto && (
        <Dialogo titulo={`Sala ${estado.codigo}`} alCerrar={() => abrir(false)}>
          <div className="fila">
            {conSonido && <BotonSonido />}
            {esAnfitrion && (
              <button type="button" onClick={() => mesa.cerrarEntrada(estado.entradaAbierta)}>
                {estado.entradaAbierta ? 'Cerrar entrada' : 'Abrir entrada'}
              </button>
            )}
            <Confirmar
              etiqueta={esAnfitrion ? 'Cerrar sala' : 'Salir'}
              pregunta={esAnfitrion ? '¿Cerrar la sala para todos?' : '¿Salir? Tus cartas vuelven al mazo.'}
              alConfirmar={mesa.salir}
            />
          </div>
          <QrPlegado>
            <Qr codigo={estado.codigo} juego="ocholocos" />
          </QrPlegado>
          {esAnfitrion && (
            <ul className={estilos.personas} aria-label="Personas en la sala">
              {estado.jugadores
                .filter((j) => j.id !== yo)
                .map((j) => (
                  <li key={j.id}>
                    <Foto foto={estado.fotos?.[j.id]} nombre={j.apodo} className="foto" />
                    <span>{j.apodo}</span>
                    <Confirmar etiqueta="Expulsar" nombre={`Expulsar a ${j.apodo}`} pregunta={`¿Sacar a ${j.apodo}?`} alConfirmar={() => mesa.expulsar(j.id)} />
                  </li>
                ))}
            </ul>
          )}
          <Ayuda opciones={estado.opciones} />
        </Dialogo>
      )}
    </>
  );
}
