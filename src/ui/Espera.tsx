import type { ReactNode } from 'react';
import { Confirmar } from './Confirmar';
import { Copiar } from './Copiar';
import { Foto } from './Foto';
import estilos from './Espera.module.css';
import type { JuegoEnPantalla, MesaDeSala, VistaDeJuego } from './mesa';
import { apodoDe } from './textos';
import { Titulo } from './Titulo';

interface Props {
  mesa: MesaDeSala<VistaDeJuego>;
  alertas: ReactNode;
  juego: JuegoEnPantalla;
  ayuda: ReactNode;
  /** Por qué aún no se puede empezar, si el juego pide algo más que dos conectados. */
  falta?: string | null;
  /** Lo propio del juego, debajo de la invitación. */
  children?: ReactNode;
}

export function Espera({ mesa, alertas, juego, ayuda, falta, children }: Props) {
  const { estado, yo, esAnfitrion } = mesa;
  const { codigo, titulo, jugadores, anfitrionId, conClave, entradaAbierta, sucesos } = estado;
  const conectados = jugadores.filter((j) => j.conectado).length;
  const enlace = `${location.origin}${location.pathname}#sala=${codigo}`;
  const invitacion = `Juega ${juego.nombre} conmigo en la sala «${titulo}»: ${enlace} (código ${codigo}).${
    conClave ? ' Tiene clave: te la paso aparte.' : ''
  }`;

  return (
    <main className={estilos.espera}>
      <Titulo>{titulo}</Titulo>
      {alertas}
      {sucesos.at(-1)?.tipo === 'partida_detenida' && (
        <p className="alerta" role="alert">
          La partida se detuvo porque faltaban jugadores.
        </p>
      )}

      <section className={`panel ${estilos.invitar}`} aria-label="Invitar">
        <p>
          Código de la sala
          <strong className={estilos.codigo}>{codigo}</strong>
        </p>
        <div className="fila">
          <Copiar texto={invitacion} etiqueta="Copiar invitación" />
          <Copiar texto={enlace} etiqueta="Copiar enlace" />
          <Copiar texto={codigo} etiqueta="Copiar código" />
        </div>
        {conClave && <p className="suave">La invitación no incluye la clave: envíala aparte.</p>}
      </section>
      {children}

      <section className="panel" aria-labelledby="jugadores">
        <h2 id="jugadores">Jugadores ({jugadores.length}
          {`/${juego.cupo})`}</h2>
        <ul className={estilos.jugadores}>
          {jugadores.map((jugador) => (
            <li key={jugador.id}>
              <Foto foto={estado.fotos?.[jugador.id]} nombre={jugador.apodo} className="foto" />
              <span className={estilos.apodo} data-emote={jugador.id} data-emote-lado="fila">
                {jugador.apodo}
              </span>
              <span className="suave">
                {[jugador.id === yo && 'tú', jugador.id === anfitrionId && 'creó la sala', !jugador.conectado && 'desconectado']
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              {esAnfitrion && jugador.id !== yo && (
                <Confirmar
                  etiqueta="Expulsar"
                  nombre={`Expulsar a ${jugador.apodo}`}
                  pregunta={`¿Sacar a ${jugador.apodo}?`}
                  alConfirmar={() => mesa.expulsar(jugador.id)}
                />
              )}
            </li>
          ))}
        </ul>
        {esAnfitrion && (
          <div className="fila">
            <button type="button" aria-pressed={!entradaAbierta} onClick={() => mesa.cerrarEntrada(entradaAbierta)}>
              {entradaAbierta ? 'Cerrar entrada' : 'Abrir entrada'}
            </button>
            <span className="suave">
              {entradaAbierta ? 'Pueden entrar jugadores nuevos.' : 'No entra nadie nuevo y la sala no sale en el lobby.'}
            </span>
          </div>
        )}
      </section>

      {esAnfitrion ? (
        <>
          <button type="button" className="principal" disabled={conectados < 2 || !!falta} onClick={mesa.iniciar}>
            Empezar partida
          </button>
          <p className="suave" role="status">
            {falta || (conectados < 2 ? 'Faltan jugadores: se necesitan al menos 2.' : `Listos: ${conectados} conectados.`)}
          </p>
          <p className="suave">
            Tu pantalla dirige la sala. Si sales un momento, te esperamos 10 minutos; si se cierra, puedes retomarla en
            menos de 1 hora.
          </p>
        </>
      ) : (
        // Sin asiento, quien creó la sala no tiene apodo.
        <p role="status">
          {jugadores.some((j) => j.id === anfitrionId) ? (
            <>Esperando a que {apodoDe(jugadores, anfitrionId)} empiece la partida…</>
          ) : (
            'Esperando a que empiece la partida…'
          )}
        </p>
      )}
      {ayuda}
      <div className={estilos.salir}>
        {esAnfitrion ? (
          <Confirmar etiqueta="Cerrar sala" pregunta="¿Cerrar la sala para todos?" alConfirmar={mesa.salir} />
        ) : (
          <button type="button" onClick={mesa.salir}>
            Salir de la sala
          </button>
        )}
      </div>
    </main>
  );
}
