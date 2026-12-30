// El silencio y el menú de la sala durante la partida: cómo van, quiénes están, invitar, terminar e irse.
import { useState } from 'react';
import { Confirmar } from '../../../ui/Confirmar';
import { Copiar } from '../../../ui/Copiar';
import { Foto } from '../../../ui/Foto';
import { MAX_JUGADORES } from '../motor';
import { Ayuda } from './Ayuda';
import { Dialogo } from './Dialogo';
import estilosDialogo from './Dialogo.module.css';
import type { DePartida } from './Partida';
import estilos from './Partida.module.css';
import type { MesaTrivia } from './Sala';
import * as sonido from './sonido';
import { Tabla } from './Tabla';

export function Silencio() {
  const [callado, poner] = useState(sonido.estaEnSilencio);
  return (
    <button
      type="button"
      className={estilos.icono}
      aria-label="Silencio"
      aria-pressed={callado}
      title={callado ? 'Activar el sonido' : 'Silenciar'}
      onClick={() => {
        sonido.silenciar(!callado);
        poner(!callado);
      }}
    >
      <span aria-hidden="true">♪</span>
    </button>
  );
}

/** Quien creó la sala puede sacar a cualquiera. */
export function Personas({ mesa }: { mesa: MesaTrivia }) {
  const { estado, yo, esAnfitrion } = mesa;
  return (
    <ul className={estilosDialogo.gente} aria-label="Personas en la sala">
      {estado.jugadores.map((j) => (
        <li key={j.id}>
          <Foto foto={estado.fotos?.[j.id]} nombre={j.apodo} className="foto" />
          <strong>{j.apodo}</strong>
          <span className="suave">
            {[j.id === yo && 'tú', j.id === estado.anfitrionId && 'creó la sala', !j.conectado && 'desconectado'].filter(Boolean).join(' · ')}
          </span>
          {esAnfitrion && j.id !== yo && (
            <Confirmar etiqueta="Expulsar" nombre={`Expulsar a ${j.apodo}`} pregunta={`¿Sacar a ${j.apodo}?`} alConfirmar={() => mesa.expulsar(j.id)} />
          )}
        </li>
      ))}
    </ul>
  );
}

export function Menu({ mesa, partida, l }: DePartida) {
  const [abierto, abrir] = useState(false);
  const { estado, yo, esAnfitrion, dirigir } = mesa;
  const { codigo, jugadores } = estado;
  return (
    <>
      <button type="button" className={estilos.icono} aria-label="Menú de la sala" aria-haspopup="dialog" onClick={() => abrir(true)}>
        <b aria-hidden="true">≡</b>
      </button>
      {abierto && (
        <Dialogo titulo={`Sala ${codigo}`} alCerrar={() => abrir(false)}>
          <h3>Cómo van</h3>
          <Tabla estado={estado} partida={partida} l={l} yo={yo} />
          <div className="fila">
            <Copiar texto={`${location.origin}${location.pathname}#sala=${codigo}`} etiqueta="Copiar enlace" />
            <Copiar texto={codigo} etiqueta="Copiar código" />
          </div>
          <p className="suave">Quien llegue con el código entra a esta partida desde cero.</p>
          <details className="panel">
            <summary>
              Personas ({jugadores.length}/{MAX_JUGADORES})
            </summary>
            <Personas mesa={mesa} />
          </details>
          <Ayuda />
          {dirigir && <Confirmar etiqueta="Terminar partida" pregunta="¿Terminar ya? Gana quien va primero." alConfirmar={() => dirigir.terminar(partida.id)} />}
          {esAnfitrion ? (
            <Confirmar etiqueta="Cerrar sala" pregunta="¿Cerrar la sala para todos?" alConfirmar={mesa.salir} />
          ) : (
            <Confirmar etiqueta="Salir de la sala" pregunta="¿Salir de la partida?" alConfirmar={mesa.salir} />
          )}
        </Dialogo>
      )}
    </>
  );
}
