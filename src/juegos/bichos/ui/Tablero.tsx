// La pantalla al centro de la mesa. También la ven quien solo mira y quien llegó tarde; nunca enseña una mano.
import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { validarNombre } from '../../../sala/nucleo/anfitrion';
import { Confirmar } from '../../../ui/Confirmar';
import { apodoSugerido, useCuenta } from '../../../ui/cuenta';
import { Foto } from '../../../ui/Foto';
import { useDespierto } from '../../../ui/ganchos';
import { Carta, Reverso } from '../arte/Carta';
import { nombreDeCarta } from '../arte/nombres';
import { estadoDe, Organo } from '../arte/Organo';
import { cartaDe, MAX_JUGADORES, sanos, SANOS_PARA_GANAR, type PuestoPublico } from '../motor';
import { Dialogo } from './DetalleRival';
import { Afectado, BotonSonido, Destello, NombreDeTratamiento, useEfectosActivos } from './efectos';
import type { MesaBichos } from './Sala';
import estilos from './Tablero.module.css';
import { apodoDe, contarSuceso, nombreDePila } from './textos';
import { Tiempo } from './Tiempo';
import { useNarracion } from './useNarracion';

/** La meta son 4 órganos; el quinto hueco solo aparece si hace falta. */
const HUECOS = SANOS_PARA_GANAR;
const ULTIMAS = 4;

/** Los cuerpos de todos, en grande. */
export function Puestos({ mesa, puestos }: { mesa: MesaBichos; puestos: readonly PuestoPublico[] }) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const { victoria } = useEfectosActivos();
  const n = puestos.length;
  // Columnas según la forma de la pantalla: apaisada, de pie o (por CSS) angosta.
  const columnas = { '--ancha': n <= 3 ? n : n === 4 ? 2 : 3, '--alta': n <= 3 ? 1 : 2 } as CSSProperties;

  return (
    <ul className={estilos.puestos} style={columnas} aria-label="Cuerpos">
      {puestos.map((puesto) => {
        const apodo = apodoDe(estado, puesto.id);
        const juega = p.turno?.jugadorId === puesto.id;
        const gana = p.ganadores.includes(puesto.id);
        const jugador = estado.jugadores.find((j) => j.id === puesto.id);
        const huecos = Math.max(HUECOS, puesto.cuerpo.length);
        return (
          <li
            key={puesto.id}
            className={[estilos.puesto, juega && estilos.enTurno, gana && estilos.gana, gana && victoria && estilos.celebra]
              .filter(Boolean)
              .join(' ')}
            aria-current={juega || undefined}
          >
            <h2>
              <span className={estilos.apodo}>
                {juega && <span aria-hidden="true">▶ </span>}
                {apodo}
                {puesto.id === yo && ' (tú)'}
              </span>
              <span className={estilos.dato}>
                {p.fase === 'finPartida'
                  ? `${sanos(puesto.cuerpo)} ${sanos(puesto.cuerpo) === 1 ? 'sano' : 'sanos'}`
                  : !jugador?.conectado
                    ? 'sin señal'
                    : puesto.cartas === 1
                      ? '1 carta'
                      : `${puesto.cartas} cartas`}
              </span>
            </h2>
            <div className={estilos.organos}>
              <ul style={{ '--n': huecos, '--m': Math.ceil(huecos / 2) } as CSSProperties} aria-label={`Cuerpo de ${apodo}`}>
                {puesto.cuerpo.map((pila) => (
                  <li key={pila[0]}>
                    <Afectado organo={pila[0]!}>
                      <Organo pila={pila} nombre={nombreDePila(pila)} />
                    </Afectado>
                    <span aria-hidden="true">{estadoDe(pila) === 'inmunizado' ? 'inmune' : estadoDe(pila)}</span>
                  </li>
                ))}
                {Array.from({ length: huecos - puesto.cuerpo.length }, (_, i) => (
                  <li key={`hueco-${i}`} className={estilos.hueco} aria-hidden="true" />
                ))}
              </ul>
            </div>
            <Destello jugador={puesto.id} />
          </li>
        );
      })}
    </ul>
  );
}

/** Con quien llegó tarde incluido: quien creó la sala puede expulsar a cualquiera. */
export function Personas({ mesa }: { mesa: MesaBichos }) {
  return (
    <ul className={estilos.lista} aria-label="Personas en la sala">
      {mesa.estado.jugadores
        .filter((j) => j.id !== mesa.yo)
        .map((j) => (
          <li key={j.id}>
            <Foto foto={mesa.estado.fotos?.[j.id]} nombre={j.apodo} className="foto" />
            <span className={estilos.apodo}>{j.apodo}</span>
            <Confirmar
              etiqueta="Expulsar"
              nombre={`Expulsar a ${j.apodo}`}
              pregunta={`¿Sacar a ${j.apodo}?`}
              alConfirmar={() => mesa.expulsar(j.id)}
            />
          </li>
        ))}
    </ul>
  );
}

/** Todo lo de quien creó la sala sin sentarse, o para expulsar y cerrar al terminar. */
export function MenuSala({ mesa, qr, ayuda }: { mesa: MesaBichos; qr?: ReactNode; ayuda?: ReactNode }) {
  const { estado } = mesa;
  const [abierto, abrir] = useState(false);
  return (
    <>
      <button type="button" onClick={() => abrir(true)}>
        Sala
      </button>
      {abierto && (
        <Dialogo titulo={`Sala ${estado.codigo}`} alCerrar={() => abrir(false)}>
          {qr}
          <Personas mesa={mesa} />
          <div className="fila">
            <button type="button" onClick={() => mesa.cerrarEntrada(estado.entradaAbierta)}>
              {estado.entradaAbierta ? 'Cerrar entrada' : 'Abrir entrada'}
            </button>
            <Confirmar etiqueta="Cerrar sala" pregunta="¿Cerrar la sala para todos?" alConfirmar={mesa.salir} />
          </div>
          {ayuda}
        </Dialogo>
      )}
    </>
  );
}

/** Quien mira ocupa un asiento libre; con la partida empezada, juega la siguiente. */
export function Sentarme({ mesa }: { mesa: MesaBichos }) {
  const { estado, yo, esAnfitrion } = mesa;
  const [abierto, abrir] = useState(false);
  const cuenta = useCuenta();
  const [apodo, ponerApodo] = useState(() => apodoSugerido(cuenta));
  const [error, ponerError] = useState('');
  if (yo !== null || esAnfitrion || !estado.entradaAbierta || estado.jugadores.length >= MAX_JUGADORES) return null;

  const sentarse = (evento: FormEvent) => {
    evento.preventDefault();
    if (!validarNombre(apodo, 16)) return ponerError('Escribe un apodo de 1 a 16 caracteres.');
    abrir(false);
    mesa.sentarse(apodo);
  };

  return (
    <>
      <button type="button" className="principal" onClick={() => abrir(true)}>
        Sentarme
      </button>
      {abierto && (
        <Dialogo titulo="Sentarme" alCerrar={() => abrir(false)}>
          <form className={estilos.formulario} onSubmit={sentarse} noValidate>
            {estado.partida?.fase === 'turno' && <p>Hay una partida en curso: jugarás desde la próxima.</p>}
            <label>
              Tu apodo
              <input value={apodo} onChange={(e) => ponerApodo(e.target.value)} autoComplete="nickname" />
            </label>
            {error && (
              <p className="alerta" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="principal">
              Ocupar un asiento
            </button>
          </form>
        </Dialogo>
      )}
    </>
  );
}

interface Props {
  mesa: MesaBichos;
  alertas?: ReactNode;
  qr?: ReactNode;
  ayuda?: ReactNode;
}

export function Tablero({ mesa, alertas, qr, ayuda }: Props) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const { ultimo, voz } = useNarracion(mesa);
  useDespierto(true);
  const { arriba, total } = p.descarte;

  return (
    <main className={estilos.tablero}>
      <header className={estilos.cabecera}>
        <span className={estilos.sala}>BICHOS · Sala {estado.codigo}</span>
        <h1>{p.turno ? `Turno de ${apodoDe(estado, p.turno.jugadorId)}` : 'BICHOS'}</h1>
        {p.turno && (
          <span className={estilos.reloj}>
            <Tiempo limite={p.turno.limite} tiempo={mesa.tiempo} />
          </span>
        )}
        <div className={estilos.botones}>
          <BotonSonido />
          {mesa.esAnfitrion ? (
            <MenuSala mesa={mesa} qr={qr} ayuda={ayuda} />
          ) : (
            <>
              <Sentarme mesa={mesa} />
              <button type="button" onClick={mesa.salir}>
                Salir
              </button>
            </>
          )}
        </div>
      </header>

      {alertas}
      {yo !== null && <p className={estilos.tarde}>Juegas desde la próxima partida.</p>}

      <Puestos mesa={mesa} puestos={p.puestos} />

      <section className={estilos.mesa} aria-label="Mazo y últimas jugadas">
        <div className={estilos.monton}>
          <Reverso />
          <span>
            Mazo <b>{p.mazo}</b>
          </span>
        </div>
        <div className={estilos.monton}>
          {arriba === null ? (
            <span className={estilos.vacio} />
          ) : (
            <Carta key={arriba} carta={arriba} nombre={`Arriba del descarte: ${nombreDeCarta(cartaDe(arriba))}`} />
          )}
          <span>
            Descarte <b>{total}</b>
          </span>
        </div>
        <div className={estilos.jugadas}>
          <NombreDeTratamiento />
          <ol aria-label={`Últimas jugadas: ${ultimo}`}>
            {estado.sucesos
              .slice(-ULTIMAS)
              .reverse()
              .map((s) => (
                <li key={s.id}>{contarSuceso(s, estado, null)}</li>
              ))}
          </ol>
        </div>
      </section>

      <p role="status" className="oculto">
        {voz}
      </p>
    </main>
  );
}
