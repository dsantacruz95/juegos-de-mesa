// El título de la pantalla, el silencio y el menú de la sala.
import { useState } from 'react';
import { Confirmar } from '../../../ui/Confirmar';
import { Copiar } from '../../../ui/Copiar';
import { Foto } from '../../../ui/Foto';
import { Titulo } from '../../../ui/Titulo';
import { Ayuda } from './Ayuda';
import { Dialogo } from './Dialogo';
import type { PropsDeSala } from './Sala';
import estilos from './Sala.module.css';
import * as sonido from './sonido';

export function Silencio() {
  const [callado, poner] = useState(sonido.estaEnSilencio);
  return (
    <button
      type="button"
      className={estilos.silencio}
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

export function Cabecera({ titulo, mesa, qr }: { titulo: string; mesa: PropsDeSala['mesa']; qr?: PropsDeSala['qr'] }) {
  const [menu, abrir] = useState(false);
  const { estado, yo, esAnfitrion } = mesa;
  const { codigo, jugadores, anfitrionId } = estado;
  const enlace = `${location.origin}${location.pathname}#sala=${codigo}`;
  return (
    <header className={estilos.cabecera}>
      <Titulo>{titulo}</Titulo>
      <Silencio />
      <button type="button" onClick={() => abrir(true)}>
        Menú
      </button>
      {menu && (
        <Dialogo titulo={`Sala ${codigo}`} alCerrar={() => abrir(false)}>
          <div className="fila">
            <Copiar texto={enlace} etiqueta="Copiar enlace" />
            <Copiar texto={codigo} etiqueta="Copiar código" />
          </div>
          {esAnfitrion && qr}
          <h3>
            Jugadores ({jugadores.length}/20)
          </h3>
          <ul className={estilos.lista}>
            {jugadores.map((j) => (
              <li key={j.id}>
                <Foto foto={estado.fotos?.[j.id]} nombre={j.apodo} className="foto" />
                <strong>{j.apodo}</strong>
                <span className="suave">
                  {[j.id === yo && 'tú', j.id === anfitrionId && 'canta', !j.juega && 'juega la próxima', !j.conectado && 'desconectado']
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                {esAnfitrion && j.id !== yo && (
                  <Confirmar etiqueta="Expulsar" nombre={`Expulsar a ${j.apodo}`} pregunta={`¿Sacar a ${j.apodo}?`} alConfirmar={() => mesa.expulsar(j.id)} />
                )}
              </li>
            ))}
          </ul>
          <Ayuda />
          {esAnfitrion ? (
            <Confirmar etiqueta="Cerrar sala" pregunta="¿Cerrar la sala para todos?" alConfirmar={mesa.salir} />
          ) : (
            <button type="button" onClick={mesa.salir}>
              Salir de la sala
            </button>
          )}
        </Dialogo>
      )}
    </header>
  );
}
