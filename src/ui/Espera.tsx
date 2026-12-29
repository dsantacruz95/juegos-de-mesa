import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Confirmar } from './Confirmar';
import { Copiar } from './Copiar';
import { Codigo } from './Entrada';
import { Foto } from './Foto';
import estilos from './Espera.module.css';
import { useMedia, useTurno } from './ganchos';
import { useMarca } from './identidad';
import { Figura, Marco } from './Marco';
import type { JuegoEnPantalla, MesaDeSala, VistaDeJuego } from './mesa';
import { QrPlegado } from './Qr';
import { apodoDe } from './textos';
import { Titulo } from './Titulo';

/** El aro de cada asiento, para reconocerse de lejos. */
const COLORES = ['#22e6ff', '#ff3bd4', '#b6ff3b', '#ffc93b', '#a98bff', '#ff8a3b', '#ff4d6a', '#f4f2ff'];
/** Lo que dura la frase con que se recibe a alguien. */
const SALUDO_MS = 3_200;
const CONSEJO_MS = 9_000;

interface Props {
  mesa: MesaDeSala<VistaDeJuego>;
  alertas: ReactNode;
  juego: JuegoEnPantalla;
  ayuda: ReactNode;
  /** Por qué aún no se puede empezar, si el juego pide algo más que dos conectados. */
  falta?: string | null;
  /** El QR de la sala. En pantallas anchas sale solo; en el celular, si se pide. */
  qr?: ReactNode;
  /** Lo propio del juego, debajo de la invitación. */
  children?: ReactNode;
  /** Lo propio pide sitio: en PC va en una columna entre la invitación y los asientos. */
  alCentro?: boolean;
}

export function Espera({ mesa, alertas, juego, ayuda, falta, qr, children, alCentro }: Props) {
  const { estado, yo, esAnfitrion } = mesa;
  const { codigo, titulo, jugadores, anfitrionId, conClave, entradaAbierta, sucesos } = estado;
  const conectados = jugadores.filter((j) => j.conectado).length;
  const listos = conectados >= 2 && !falta;
  const enlace = `${location.origin}${location.pathname}#sala=${codigo}`;
  const invitacion = `Juega ${juego.nombre} conmigo en la sala «${titulo}»: ${enlace} (código ${codigo}).${
    conClave ? ' Tiene clave: te la paso aparte.' : ''
  }`;
  // Donde sobra sitio, o en el tablero que todos miran, el QR sale sin pedirlo.
  const qrDirecto = useMedia('(min-width: 900px)') || (esAnfitrion && yo === null);
  const saludo = useSaludo(conectados);
  // Los que faltan para llenar la última fila, para que la mesa invite sin alargar la página.
  const libres = entradaAbierta ? Math.min(juego.cupo - jugadores.length, Math.max(2, 4 - (jugadores.length % 4))) : 0;

  return (
    <Marco className={estilos.espera}>
      <div className={estilos.portal}>
        <Figura animo={listos ? 'feliz' : 'normal'} salto={conectados} className={estilos.figura} />
        <div>
          <Titulo>{titulo}</Titulo>
          <span key={saludo} className={estilos.globo} aria-hidden="true">
            {saludo ?? (listos ? (esAnfitrion ? '¡Ya se puede empezar!' : `¡Ya somos ${conectados}!`) : 'Pasa el código, que venga la gente')}
          </span>
        </div>
      </div>
      {alertas}
      {sucesos.at(-1)?.tipo === 'partida_detenida' && (
        <p className="alerta" role="alert">
          La partida se detuvo porque faltaban jugadores.
        </p>
      )}

      <section className={estilos.invitar} aria-label="Invitar">
        <div className={estilos.boleto}>
          <p>
            Código de la sala
            <strong className={estilos.codigo}>
              <Codigo>{codigo}</Codigo>
            </strong>
          </p>
          <div className={estilos.compartir}>
            <Compartir texto={invitacion} />
            <Copiar texto={invitacion} etiqueta="Copiar invitación" />
            <Copiar texto={enlace} etiqueta="Copiar enlace" />
            <Copiar texto={codigo} etiqueta="Copiar código" />
            {qr && !qrDirecto && <QrPlegado>{qr}</QrPlegado>}
          </div>
          {conClave && <p className="suave">La invitación no incluye la clave: envíala aparte.</p>}
        </div>
        {qr && qrDirecto && <div className={estilos.qr}>{qr}</div>}
      </section>

      <section className={estilos.mesa} aria-labelledby="jugadores">
        <h2 id="jugadores">Jugadores ({jugadores.length}
          {`/${juego.cupo})`}</h2>
        <ul className={estilos.jugadores}>
          {jugadores.map((jugador, i) => (
            <li key={jugador.id} data-emote={jugador.id} data-emote-lado="asiento" data-ausente={!jugador.conectado || undefined} style={{ '--aro': COLORES[i % COLORES.length], '--i': i } as CSSProperties}>
              <Foto foto={estado.fotos?.[jugador.id]} nombre={jugador.apodo} className="foto" />
              <span className={estilos.apodo}>{jugador.apodo}</span>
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
          {Array.from({ length: libres }, (_, i) => (
            <li key={`libre${i}`} className={estilos.libre} aria-hidden="true" style={{ '--i': i } as CSSProperties}>
              <span>+</span>
              Libre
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

      {children && (
        <div className={estilos.propio} data-centro={alCentro || undefined}>
          {children}
        </div>
      )}
      <Consejos />

      <div className={estilos.pie} data-pie="" data-listos={listos || undefined}>
        {esAnfitrion ? (
          <>
            <button type="button" className="principal" disabled={!listos} onClick={mesa.iniciar}>
              Empezar partida
            </button>
            <p className="suave" role="status">
              {falta || (conectados < 2 ? 'Faltan jugadores: se necesitan al menos 2.' : `Listos: ${conectados} conectados.`)}
            </p>
          </>
        ) : (
          // Sin asiento, quien creó la sala no tiene apodo.
          <p role="status" className={estilos.esperando}>
            {jugadores.some((j) => j.id === anfitrionId) ? (
              <>Esperando a que {apodoDe(jugadores, anfitrionId)} empiece la partida…</>
            ) : (
              'Esperando a que empiece la partida…'
            )}
          </p>
        )}
      </div>
      {ayuda}
      <div className={estilos.salir}>
        {esAnfitrion ? (
          <Confirmar etiqueta="Cerrar sala" pregunta="¿Cerrar la sala para todos?" alConfirmar={mesa.salir} />
        ) : (
          <button type="button" onClick={mesa.salir}>
            Salir de la sala
          </button>
        )}
        {esAnfitrion && (
          <p className="suave">
            Tu pantalla dirige la sala. Si sales un momento, te esperamos 10 minutos; si se cierra, puedes retomarla en
            menos de 1 hora.
          </p>
        )}
      </div>
    </Marco>
  );
}

/** Lo que se dice un momento cuando alguien llega o se va. Sin nombres: la lista ya los tiene. */
function useSaludo(cuantos: number) {
  const antes = useRef(cuantos);
  const [saludo, poner] = useState<string | null>(null);
  useEffect(() => {
    if (antes.current === cuantos) return;
    poner(cuantos > antes.current ? `¡Llegó alguien! Ya son ${cuantos}` : 'Uy, alguien se fue');
    antes.current = cuantos;
    const id = setTimeout(() => poner(null), SALUDO_MS);
    return () => clearTimeout(id);
  }, [cuantos]);
  return saludo;
}

/** El menú de compartir del celular: de ahí al grupo de la familia hay un toque. */
function Compartir({ texto }: { texto: string }) {
  const tactil = useMedia('(pointer: coarse)');
  if (!tactil || !navigator.share) return null;
  return (
    // Cerrar el menú sin elegir también rechaza: no hay nada que contar.
    <button type="button" className={`principal ${estilos.enviar}`} onClick={() => void navigator.share({ text: texto }).catch(() => {})}>
      Compartir
    </button>
  );
}

function Consejos() {
  const { consejos } = useMarca();
  const quieto = useMedia('(prefers-reduced-motion: reduce)');
  // Quien pide otro lo lee a su ritmo.
  const [pedido, pedir] = useState(false);
  const [turno, poner] = useTurno(CONSEJO_MS, quieto || pedido, Math.floor(Math.random() * 50));
  if (!consejos.length) return null;
  return (
    <div className={estilos.consejo}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d="M50 8a30 30 0 0 1 17 55q-5 4-5 11H38q0-7-5-11A30 30 0 0 1 50 8Z" fill="var(--neon-ambar)" />
        <path d="M40 82h20M43 92h14" stroke="#f4f2ff" strokeWidth="7" strokeLinecap="round" />
        <path d="M38 34q3-10 13-11" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      </svg>
      <p key={turno}>{consejos[turno % consejos.length]}</p>
      <button
        type="button"
        aria-label="Otro consejo"
        onClick={() => {
          pedir(true);
          poner((n) => n + 1);
        }}
      >
        →
      </button>
    </div>
  );
}
