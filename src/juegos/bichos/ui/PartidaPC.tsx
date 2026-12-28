// La mesa de PC: los rivales enfrente, mazo y descarte en el centro y lo mío abajo. Los objetivos se tocan donde están.
import { useEffect, useLayoutEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Foto } from '../../../ui/Foto';
import { Carta, Reverso } from '../arte/Carta';
import { nombreDeCarta } from '../arte/nombres';
import { estadoDe, Organo } from '../arte/Organo';
import { cartaDe, sanos, SANOS_PARA_GANAR, type CartaId, type Pila, type PuestoPublico } from '../motor';
import { BarraAccion } from './BarraAccion';
import { DetalleRival } from './DetalleRival';
import { Afectado, BotonSonido, Destello } from './efectos';
import { BotonEmotes } from './Emotes';
import { AvisoDePaso, PierdeTurno, Ventana } from './Expansion';
import { Mano } from './Mano';
import { MenuSala } from './MenuSala';
import { nombreDeCuerpo, nombreDeOrgano, objetivosDe } from './Objetivos';
import type { PropsDePartida } from './Partida';
import estilos from './PartidaPC.module.css';
import { Registro } from './Registro';
import { Reparto } from './Reparto';
import { AvisoDeSiesta, treguaDe, VitiDormido } from './Siesta';
import type { MesaBichos } from './Sala';
import { apodoDe, nombreDePila } from './textos';
import { Tiempo } from './Tiempo';
import { tonoDe } from './tonos';
import type { Comun } from './useMesa';

/** Huecos que se dibujan siempre: los sanos que hacen falta. */
const HUECOS = SANOS_PARA_GANAR;
/** Cartas del mazo por cada capa de grosor que se dibuja. */
const POR_CAPA = 8;

const clases = (...nombres: (string | false | undefined)[]) => nombres.filter(Boolean).join(' ');

type Objetivos = ReturnType<typeof objetivosDe>;

interface PropsDeOrganos {
  mesa: MesaBichos;
  puesto: PuestoPublico;
  objetivos: Objetivos;
  eligiendo: boolean;
  senalar: (ancla: string | null) => void;
}

/** Un cuerpo con sus huecos. Mientras se elige, lo que vale es un botón y lo demás se apaga. */
function Organos({ mesa, puesto, objetivos, eligiendo, senalar }: PropsDeOrganos) {
  const entero = eligiendo && objetivos.jugadores.length > 0;
  const dibujo = (pila: Pila, conNombre: boolean) => (
    <>
      <Afectado organo={pila[0]!}>
        <Organo pila={pila} nombre={conNombre ? nombreDePila(pila) : undefined} />
      </Afectado>
      <span className={estilos.estado} aria-hidden="true">
        {estadoDe(pila) === 'inmunizado' ? 'inmune' : estadoDe(pila)}
      </span>
    </>
  );
  return (
    <ul className={estilos.organos} data-ancla={`cuerpo:${puesto.id}`} data-n={Math.max(HUECOS, puesto.cuerpo.length)}>
      {puesto.cuerpo.map((pila) => {
        const id = pila[0]!;
        const vale = eligiendo && objetivos.organos.has(id);
        const ancla = `organo:${id}`;
        return (
          <li
            key={id}
            className={clases(
              eligiendo && !entero && !vale && !objetivos.destinos.has(id) && estilos.apagado,
              eligiendo && objetivos.destinos.has(id) && estilos.destino,
            )}
          >
            {vale ? (
              <button
                type="button"
                className={estilos.objetivo}
                data-ancla={ancla}
                data-objetivo
                aria-pressed={objetivos.elegido(id)}
                aria-label={nombreDeOrgano(mesa, pila, puesto.id)}
                onClick={() => objetivos.elegir(id)}
                onPointerEnter={() => senalar(ancla)}
                onPointerLeave={() => senalar(null)}
                onFocus={() => senalar(ancla)}
                onBlur={() => senalar(null)}
              >
                {dibujo(pila, false)}
              </button>
            ) : (
              <span className={estilos.sitio} data-ancla={ancla}>
                {dibujo(pila, true)}
              </span>
            )}
          </li>
        );
      })}
      {Array.from({ length: Math.max(0, HUECOS - puesto.cuerpo.length) }, (_, i) => (
        <li key={`hueco-${i}`} className={estilos.hueco} aria-hidden="true">
          <span />
        </li>
      ))}
    </ul>
  );
}

function Falta({ puesto }: { puesto: PuestoPublico }) {
  return sanos(puesto.cuerpo) === SANOS_PARA_GANAR - 1 ? <span className={estilos.falta}>¡Le falta 1!</span> : null;
}

/** La línea de neón de la carta elegida a cada objetivo elegido o señalado. */
function Rayo({ raiz, carta, anclas }: { raiz: Comun['raiz']; carta: CartaId | null; anclas: string[] }) {
  const [trazos, poner] = useState<string[]>([]);
  const [medida, medir] = useState(0);
  useEffect(() => {
    const alCambiar = () => medir((n) => n + 1);
    addEventListener('resize', alCambiar);
    return () => removeEventListener('resize', alCambiar);
  }, []);
  useLayoutEffect(() => {
    const base = raiz.current?.getBoundingClientRect();
    // Se mide el hueco de la carta y no la carta, que se levanta al elegirla.
    const elegida = raiz.current?.querySelector(`[data-carta="${carta}"]`);
    // La carta frenada no está en la mano.
    const origen = (elegida?.closest('li') ?? elegida)?.getBoundingClientRect();
    const nuevos = !base || !origen
      ? []
      : anclas.flatMap((ancla) => {
          const destino = raiz.current!.querySelector(`[data-ancla="${ancla}"]`)?.getBoundingClientRect();
          if (!destino) return [];
          const [x1, y1] = [origen.x + origen.width / 2 - base.x, origen.y - base.y - 8];
          const [x2, y2] = [destino.x + destino.width / 2 - base.x, destino.y + destino.height / 2 - base.y];
          return [`M${x1} ${y1}Q${(x1 + x2) / 2} ${Math.min(y1, y2) - 40} ${x2} ${y2}`];
        });
    poner((antes) => (antes.join() === nuevos.join() ? antes : nuevos));
  }, [carta, anclas.join(), medida]);

  return (
    <svg className={estilos.rayo} aria-hidden="true">
      {trazos.map((d) => (
        <g key={d} data-rayo>
          <path d={d} className={estilos.rayoHalo} />
          <path d={d} className={estilos.rayoLuz} />
        </g>
      ))}
    </svg>
  );
}

export function PartidaPC({ mesa, alertas, qr, ayuda, comun }: PropsDePartida & { comun: Comun }) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const { eleccion, eligiendo, ultimo, error, voz, raiz } = comun;
  const { seleccion, opciones, objetivo, miTurno } = eleccion;
  const [senalado, senalar] = useState<string | null>(null);
  const [abierto, abrir] = useState<string | null>(null);

  const mio = p.puestos.find((puesto) => puesto.id === yo)!;
  const rivales = p.puestos.filter((puesto) => puesto.id !== yo);
  const detalle = rivales.find((puesto) => puesto.id === abierto);
  const objetivos = objetivosDe(eleccion);
  const reparto = eligiendo && opciones?.tipo === 'reparto' ? opciones : null;
  const { arriba, total } = p.descarte;
  const tono = (id: string) => tonoDe(p.puestos, id);

  const elegidas: string[] =
    !eligiendo || !objetivo
      ? []
      : 'organo' in objetivo
        ? [`organo:${objetivo.organo}`]
        : 'organos' in objetivo
          ? objetivo.organos.map((o) => `organo:${o}`)
          : 'jugador' in objetivo
            ? [`cuerpo:${objetivo.jugador}`]
            : objetivo.reparto.map(([, o]) => `organo:${o}`);
  const anclas = eligiendo && senalado && !elegidas.includes(senalado) ? [...elegidas, senalado] : elegidas;

  const propsDeOrganos = { mesa, objetivos, eligiendo, senalar };

  /** El botón que cubre un panel entero con Cambiazo. */
  const cuerpoEntero = (puesto: PuestoPublico): ReactNode =>
    eligiendo &&
    objetivos.jugadores.includes(puesto.id) && (
      <button
        type="button"
        className={estilos.entero}
        data-objetivo
        aria-pressed={objetivos.jugador === puesto.id}
        aria-label={nombreDeCuerpo(mesa, puesto)}
        onClick={() => eleccion.elegir({ jugador: puesto.id })}
        onPointerEnter={() => senalar(`cuerpo:${puesto.id}`)}
        onPointerLeave={() => senalar(null)}
        onFocus={() => senalar(`cuerpo:${puesto.id}`)}
        onBlur={() => senalar(null)}
      />
    );

  return (
    <main
      ref={raiz}
      className={clases(estilos.mesaPC, miTurno && estilos.miTurno)}
      onKeyDown={comun.alTeclear}
      onClickCapture={comun.alTocar}
    >
      <header className={estilos.barra}>
        <p className={estilos.marca}>
          <b>BICHOS</b> · Sala {estado.codigo}
        </p>
        <h1>{miTurno ? '¡Tu turno!' : p.turno ? `Turno de ${apodoDe(estado, p.turno.jugadorId)}` : 'BICHOS'}</h1>
        <div className={estilos.mandos}>
          {p.turno && (
            <Tiempo limite={p.aire?.limite ?? p.turno.limite} tiempo={mesa.tiempo} alApurar={miTurno && !p.aire ? comun.apurar : undefined} />
          )}
          <BotonEmotes />
          <BotonSonido />
          <button type="button" onClick={() => comun.ponerMenu(true)}>
            Menú
          </button>
        </div>
      </header>

      {alertas && <div className={estilos.alertas}>{alertas}</div>}

      <ul className={estilos.rivales} aria-label="Los demás" data-n={rivales.length}>
        {rivales.map((puesto) => {
          const apodo = apodoDe(estado, puesto.id);
          const juega = p.turno?.jugadorId === puesto.id;
          const fuera = !estado.jugadores.find((j) => j.id === puesto.id)?.conectado;
          return (
            <li
              key={puesto.id}
              className={clases(estilos.rival, juega && estilos.enTurno, eligiendo && objetivos.jugadores.includes(puesto.id) && estilos.encendido)}
              style={tono(puesto.id)}
            >
              <Foto foto={estado.fotos?.[puesto.id]} nombre={apodo} className={estilos.foto} />
              <button type="button" className={estilos.nombre} onClick={() => abrir(puesto.id)}>
                <span data-emote={puesto.id} data-emote-lado="derecha">
                  {apodo}
                </span>
                <span className="oculto">
                  {puesto.cartas === 1 ? ' 1 carta' : ` ${puesto.cartas} cartas`}. {juega ? 'En turno. ' : ''}Ver detalle
                </span>
              </button>
              <span className={estilos.suMano} aria-hidden="true">
                <span className={estilos.abanico} data-ancla={`mano:${puesto.id}`}>
                  {Array.from({ length: puesto.cartas }, (_, i) => (
                    <Reverso key={i} />
                  ))}
                </span>
                <span className={estilos.cuantas}>{fuera ? 'sin señal' : puesto.cartas === 1 ? '1 carta' : `${puesto.cartas} cartas`}</span>
              </span>
              <div className={estilos.zona}>
                <Organos puesto={puesto} {...propsDeOrganos} />
              </div>
              <Falta puesto={puesto} />
              <PierdeTurno mesa={mesa} jugador={puesto.id} />
              <Destello jugador={puesto.id} />
              {cuerpoEntero(puesto)}
            </li>
          );
        })}
      </ul>

      <section className={clases(estilos.centro, eligiendo && estilos.eligiendo)} aria-label="La mesa">
        <figure className={estilos.pila}>
          <span
            className={estilos.mazo}
            data-ancla="mazo"
            style={{ '--capas': Math.ceil(p.mazo / POR_CAPA) } as CSSProperties}
          >
            {p.mazo > 0 ? <Reverso /> : <span className={estilos.vacia} />}
          </span>
          <figcaption>
            Mazo <b>{p.mazo}</b>
          </figcaption>
        </figure>

        {!reparto && (
          <div className={estilos.placa} data-ancla={p.aire ? undefined : 'centro'} aria-hidden="true">
            {treguaDe(estado) ? (
              <VitiDormido />
            ) : (
              <svg viewBox="0 0 100 100">
                <use href="#bx-reverso" width="100" height="100" />
              </svg>
            )}
          </div>
        )}

        <div className={estilos.dicho} data-ancla={reparto ? 'centro' : undefined}>
          {!reparto && <AvisoDeSiesta mesa={mesa} />}
          <AvisoDePaso mesa={mesa} />
          {reparto ? (
            <Reparto mesa={mesa} eleccion={eleccion} opciones={reparto} />
          ) : eligiendo ? (
            <div className={estilos.pregunta}>
              <h2>{objetivos.titulo}</h2>
              <p>Toca lo que está encendido.{eleccion.frenada === null && ' Con Esc cancelas.'}</p>
            </div>
          ) : (
            <Registro mesa={mesa} ultimo={ultimo} />
          )}
        </div>

        <figure className={estilos.pila}>
          <span className={estilos.descarte} data-ancla="descarte">
            {arriba !== null ? <Carta carta={arriba} nombre={`Arriba del descarte: ${nombreDeCarta(cartaDe(arriba))}`} /> : <span className={estilos.vacia} />}
          </span>
          <figcaption>
            Descarte <b>{total}</b>
          </figcaption>
        </figure>
        <div className={estilos.ventana}>
          <Ventana mesa={mesa} />
        </div>
      </section>

      <div className={estilos.mia}>
        <section className={clases(estilos.cuerpo, eligiendo && objetivos.jugadores.length > 0 && estilos.apagado)} aria-labelledby="mi-cuerpo" style={tono(mio.id)} data-emote={mio.id} data-emote-lado="arriba">
          <h2 id="mi-cuerpo">
            <span>Mi cuerpo</span>
            <span className={estilos.avance} aria-hidden="true">
              {Array.from({ length: SANOS_PARA_GANAR }, (_, i) => (
                <i key={i} className={clases(i < sanos(mio.cuerpo) && estilos.lleno)} />
              ))}
            </span>
            <span>
              {sanos(mio.cuerpo)} de {SANOS_PARA_GANAR} sanos
            </span>
          </h2>
          <div className={estilos.zona}>
            <Organos puesto={mio} {...propsDeOrganos} />
          </div>
          <Falta puesto={mio} />
          <PierdeTurno mesa={mesa} jugador={mio.id} />
          <Destello jugador={mio.id} />
        </section>
        <div className={estilos.mano}>
          <Mano cartas={estado.mano!} eleccion={eleccion} />
        </div>
        <div className={estilos.accion}>
          <BarraAccion mesa={mesa} eleccion={eleccion} error={error} falta="Elige objetivo" />
        </div>
      </div>

      <Rayo raiz={raiz} carta={seleccion.modo === 'carta' ? seleccion.carta : null} anclas={anclas} />

      <p role="status" className="oculto">
        {voz}
      </p>

      {detalle && <DetalleRival mesa={mesa} puesto={detalle} alCerrar={() => abrir(null)} />}
      <MenuSala mesa={mesa} comun={comun} qr={qr} ayuda={ayuda} />
    </main>
  );
}
