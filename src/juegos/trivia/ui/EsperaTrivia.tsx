// La sala antes de jugar: la invitación de siempre, los equipos y las reglas.
import type { ReactNode } from 'react';
import { BotonEmotes } from '../../../ui/emotes/Emotes';
import { Espera } from '../../../ui/Espera';
import { Sentarme } from '../../../ui/Sentarme';
import { MAX_EQUIPOS, MAX_JUGADORES, MIN_EQUIPOS } from '../motor';
import type { VistaTrivia } from '../red/mensajes';
import { Ayuda } from './Ayuda';
import { Reglas } from './CamposDeSala';
import { Dialogo } from './Dialogo';
import estilos from './EsperaTrivia.module.css';
import { Silencio } from './Menu';
import { conColor, Gente } from './Piezas';
import type { MesaTrivia, PropsDeSala } from './Sala';
import { DURACION, EQUIPOS, nombreDeMeta, nombreDeModo } from './textos';

/** Desde aquí se propone jugar por equipos. */
const SON_MUCHOS = 9;

/** Por qué aún no se puede empezar por equipos. */
export const faltaEquipo = ({ opciones, jugadores }: Pick<VistaTrivia, 'opciones' | 'jugadores'>): string | null => {
  const conectados = jugadores.filter((j) => j.conectado);
  if (!opciones.equipos || conectados.length < 2) return null;
  return new Set(conectados.map((j) => j.equipo)).size < MIN_EQUIPOS ? 'Falta gente en otro equipo.' : null;
};

export function EsperaTrivia({ mesa, alertas, qr }: Omit<PropsDeSala, 'avisos'> & { alertas: ReactNode }) {
  const { estado, yo, esAnfitrion } = mesa;
  const { jugadores, opciones } = estado;
  // Quien creó la sala ve primero cómo invitar; a los demás les importa su equipo.
  const equipos = opciones.equipos > 0 && <Equipos mesa={mesa} />;
  return (
    <Espera
      mesa={mesa}
      juego={{ nombre: 'Trivia', cupo: MAX_JUGADORES }}
      falta={faltaEquipo(estado)}
      ayuda={<Ayuda />}
      qr={esAnfitrion && qr}
      alertas={
        <>
          {alertas}
          {!esAnfitrion && equipos}
        </>
      }
    >
      {esAnfitrion && equipos}
      {jugadores.some((j) => j.id === yo) && (
        <div className={estilos.saludar}>
          <span>Saluda a la sala</span>
          <BotonEmotes />
          <Silencio />
        </div>
      )}
      <ReglasDeSala mesa={mesa} de="-espera" />
      <Sentarme mesa={mesa} cupo={MAX_JUGADORES} Dialogo={Dialogo} />
    </Espera>
  );
}

/** Las reglas elegidas; quien dirige las cambia. */
export function ReglasDeSala({ mesa, de }: { mesa: MesaTrivia; de: string }) {
  const { estado, dirigir } = mesa;
  const { opciones, jugadores } = estado;
  const proponer = dirigir && !opciones.equipos && jugadores.length >= SON_MUCHOS;
  return (
    <section className={estilos.reglas} aria-label="Reglas de esta sala">
      <p>
        <b>{nombreDeModo(opciones)}</b>
        <b>
          {nombreDeMeta(opciones.meta)}, {DURACION[opciones.meta]}
        </b>
        <b>{opciones.segundos} s por pregunta</b>
      </p>
      {proponer && (
        <div className={estilos.propuesta}>
          <span>Ya son {jugadores.length}: por equipos se conversa más y nadie se queda atrás.</span>
          <button type="button" onClick={() => dirigir.configurar({ ...opciones, equipos: Math.min(MAX_EQUIPOS, Math.round(jugadores.length / 4)) })}>
            Armar equipos
          </button>
        </div>
      )}
      {dirigir ? (
        <details>
          <summary>Cambiar reglas</summary>
          <Reglas opciones={opciones} alCambiar={dirigir.configurar} de={de} />
        </details>
      ) : (
        <p className="suave">Las reglas las pone quien creó la sala.</p>
      )}
    </section>
  );
}

/** Quién va con quién. Cada persona se cambia sola; quien dirige puede mezclarlos a todos. */
export function Equipos({ mesa }: { mesa: MesaTrivia }) {
  const { estado, yo, dirigir } = mesa;
  const { jugadores, opciones } = estado;
  const sentado = jugadores.find((j) => j.id === yo);
  return (
    <section className={estilos.equipos} aria-labelledby="equipos">
      <div className={estilos.encima}>
        <h2 id="equipos">Los equipos</h2>
        {dirigir && jugadores.length > 2 && (
          <button type="button" onClick={dirigir.mezclarEquipos}>
            Mezclar
          </button>
        )}
      </div>
      <ul>
        {EQUIPOS.slice(0, opciones.equipos).map(({ nombre, color }, i) => {
          const suyos = jugadores.filter((j) => j.equipo === i);
          const mio = sentado?.equipo === i;
          return (
            <li key={nombre} style={conColor(color)} data-mio={mio || undefined}>
              <h3>
                {nombre} <small>({suyos.length})</small>
              </h3>
              <p>
                {suyos.map((j) => (
                  <span key={j.id} className={estilos.persona}>
                    <Gente estado={estado} id={j.id} color={color} />
                    {j.apodo}
                  </span>
                ))}
                {!suyos.length && <span className="suave">Todavía nadie</span>}
              </p>
              {sentado &&
                (mio ? (
                  <b className={estilos.aqui}>✓ Tu equipo</b>
                ) : (
                  <button type="button" aria-label={`Pasarme aquí: ${nombre}`} onClick={() => mesa.cambiarDeEquipo(i)}>
                    Pasarme aquí
                  </button>
                ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
