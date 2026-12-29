// La partida de quien juega: en la PC, una mesa con todos alrededor; en el celular, fichas arriba y la mano abajo.
import type { CSSProperties, ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import { nombreDeCarta } from '../arte/nombres';
import { PINTURA } from '../arte/pincel';
import { Rotulo } from '../arte/Rotulo';
import type { Color } from '../motor';
import { Anuncio, type DatosAnuncio } from './Anuncio';
import { rivalesDesde, sitioDe, tonoDe, parejaDe } from './asiento';
import { Centro, Sentido } from './Centro';
import { ElegirColor } from './ElegirColor';
import { Mano } from './Mano';
import type { MesaOcho } from './mesa';
import estilos from './Partida.module.css';
import { Figura, Rival } from './Rival';
import { apodoDe, narrar } from './textos';
import { Tiempo } from './Tiempo';
import { Ultima } from './Ultima';
import { useJugada, type Jugada } from './useJugada';
import { Vuelos } from './Vuelos';
import { Foto } from '../../../ui/Foto';

export const ANCHA = '(min-width: 900px) and (min-height: 560px)';
export const useMedia = (consulta: string) =>
  useSyncExternalStore(
    (avisar) => {
      const lista = matchMedia(consulta);
      lista.addEventListener('change', avisar);
      return () => lista.removeEventListener('change', avisar);
    },
    () => matchMedia(consulta).matches,
  );

/** El color vigente tiñe la mesa entera. */
const tinte = (color: Color) => {
  const { neon, luz, cuerpo, sombra } = PINTURA[color];
  return { '--neon': neon, '--luz': luz, '--cuerpo': cuerpo, '--sombra': sombra } as CSSProperties;
};

const GASES = ['#ff3bd4', '#0b93d6', '#4fa50e', '#f07d08'];
const Marca = () => <Rotulo texto="OCHO LOCOS" gas={GASES} className={estilos.marca} suelto />;

interface Props {
  mesa: MesaOcho;
  anuncio: DatosAnuncio | null;
  /** El cartel terminó: hay que quitarlo (con movimiento reducido no se borra solo). */
  alTerminarAnuncio?: () => void;
  /** Sonido, emotes y menú. */
  botones?: ReactNode;
  /** Van dentro de la mesa, donde no tapan a nadie. */
  avisos?: ReactNode;
}

export function Partida(props: Props) {
  const jugada = useJugada(props.mesa);
  const ancha = useMedia(ANCHA);
  const { estado } = props.mesa;
  const p = estado.partida!;
  return (
    <main
      className={[ancha ? estilos.ancha : estilos.movil, estado.mano === null && estilos.tablero].filter(Boolean).join(' ')}
      style={tinte(p.color)}
      data-castigo={p.castigo > 0 && jugada.miTurno ? '' : undefined}
      data-turno={p.turno?.id}
      aria-busy={jugada.enviando || undefined}
    >
      <Vuelos estado={estado} yo={props.mesa.yo} />
      {ancha ? <Ancha {...props} jugada={jugada} /> : <Movil {...props} jugada={jugada} />}
    </main>
  );
}

function Titulo({ mesa, jugada }: { mesa: MesaOcho; jugada: Jugada }) {
  const { turno } = mesa.estado.partida!;
  if (!turno) return <h1>Fin de la partida</h1>;
  return (
    <h1 className={jugada.miTurno ? estilos.mio : undefined}>
      <span>{jugada.miTurno ? '¡Tu turno!' : `Turno de ${apodoDe(mesa.estado, turno.jugadorId)}`}</span>
      <Tiempo limite={turno.limite} segundos={mesa.estado.opciones.segundos} tiempo={mesa.tiempo} />
    </h1>
  );
}

/** Qué puedo hacer, o lo último que pasó. */
function Consejo({ mesa, jugada }: { mesa: MesaOcho; jugada: Jugada }) {
  const { estado, yo } = mesa;
  const { castigo } = estado.partida!;
  const ultimo = estado.sucesos.findLast((s) => narrar(s, estado, yo));
  let texto = ultimo ? narrar(ultimo, estado, yo) : '';
  if (jugada.espera !== null) texto = 'Tu última carta espera: aún te pueden pillar';
  else if (jugada.miTurno && castigo) texto = jugada.valen.length ? `Suma otro o robas ${castigo}` : `No tienes con qué sumar: robas ${castigo}`;
  else if (jugada.puedePasar) texto = estado.robada === null ? '¿La juegas o pasas?' : `Robaste ${nombreDeCarta(estado.robada)}: ¿la juegas o pasas?`;
  return <p className={estilos.consejo}>{jugada.aviso ? <span role="alert">{jugada.aviso}</span> : texto}</p>;
}

/** Robar, pagar el castigo o pasar: siempre en el mismo sitio. */
function Accion({ mesa, jugada }: { mesa: MesaOcho; jugada: Jugada }) {
  const { castigo } = mesa.estado.partida!;
  const { robada } = mesa.estado;
  if (jugada.puedePasar) {
    return (
      <>
        {robada !== null && jugada.valen.includes(robada) && (
          <button type="button" className={`${estilos.accion} ${estilos.juega}`} aria-label={`Jugar ${nombreDeCarta(robada)}`} onClick={() => jugada.tocar(robada)}>
            Jugarla
          </button>
        )}
        <button type="button" className={estilos.accion} onClick={jugada.pasar}>
          Pasar
        </button>
      </>
    );
  }
  return (
    <button type="button" className={[estilos.accion, castigo > 0 && jugada.miTurno && estilos.paga].filter(Boolean).join(' ')} disabled={!jugada.puedeRobar} onClick={jugada.robar}>
      {castigo && jugada.miTurno ? `Robar ${castigo}` : 'Robar'}
    </button>
  );
}

function Movil({ mesa, anuncio, alTerminarAnuncio, botones, avisos, jugada }: Props & { jugada: Jugada }) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const rivales = rivalesDesde(p.puestos, yo);
  const echada = useMedia('(orientation: landscape) and (max-height: 500px)');
  const bajita = useMedia('(max-height: 700px)');
  return (
    <>
      <header className={estilos.cabecera}>
        <Titulo mesa={mesa} jugada={jugada} />
        {botones}
      </header>
      <ul className={estilos.fichas} data-n={rivales.length} aria-label="Los demás">
        {rivales.map(({ id }) => (
          <Rival key={id} mesa={mesa} id={id} ficha />
        ))}
      </ul>
      <section className={estilos.mesa} aria-label="La mesa">
        <Sentido sentido={p.sentido} />
        <Centro mesa={mesa} jugada={jugada} />
        {jugada.loca !== null && <ElegirColor jugada={jugada} mano={estado.mano!} />}
        {anuncio && <Anuncio dato={anuncio} alTerminar={alTerminarAnuncio} />}
        {avisos}
      </section>
      <div className={estilos.mia}>
        <Consejo mesa={mesa} jugada={jugada} />
        {/* La tele en un celular y quien mira o espera: solo la mesa. */}
        {estado.mano && (
          <>
            <div className={estilos.acciones}>
              <Accion mesa={mesa} jugada={jugada} />
              <Ultima jugada={jugada} />
            </div>
            <Mano cartas={estado.mano} jugada={jugada} yo={yo!} robada={estado.robada} alto={echada ? 150 : bajita ? 168 : 214} />
          </>
        )}
      </div>
    </>
  );
}

function Ancha({ mesa, anuncio, alTerminarAnuncio, botones, avisos, jugada }: Props & { jugada: Jugada }) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const ids = p.puestos.map((x) => x.id);
  const rivales = rivalesDesde(p.puestos, yo);
  const pareja = estado.opciones.parejas && yo && ids.includes(yo) ? parejaDe(ids, yo) : null;
  const alta = useMedia('(min-height: 860px)');
  // En una ventana baja la mano cede alto para que los de arriba no pisen la mesa.
  const baja = useMedia('(max-height: 660px)');
  return (
    <>
      <header className={estilos.cabecera}>
        <Marca />
        <Titulo mesa={mesa} jugada={jugada} />
        <div className={estilos.botones}>{botones}</div>
      </header>
      <section className={estilos.mesa} aria-label="La mesa">
        <div className={estilos.ovalo} data-ancla="mesa">
          <svg viewBox="0 0 100 100" className={estilos.emblema} aria-hidden="true">
            <use href={`#ol-simbolo-${p.color}`} width="100" height="100" />
          </svg>
          <Sentido sentido={p.sentido} />
          <Centro mesa={mesa} jugada={jugada} />
        </div>
        <ul className={estilos.asientos} aria-label="Los demás">
          {rivales.map(({ id }, i) => (
            <Rival key={id} mesa={mesa} id={id} style={sitioDe(i, rivales.length)} />
          ))}
        </ul>
        {jugada.loca !== null && <ElegirColor jugada={jugada} mano={estado.mano!} />}
        {anuncio && <Anuncio dato={anuncio} alTerminar={alTerminarAnuncio} />}
        {avisos}
      </section>
      {/* La tele y quien mira: la mesa entera, sin mano. */}
      {estado.mano && (
      <div className={estilos.mia}>
        <div className={estilos.yo} style={tonoDe(ids.indexOf(yo!))} data-emote={yo} data-emote-lado="arriba">
          <Foto foto={estado.fotos[yo!]} nombre={apodoDe(estado, yo!)} className={estilos.miFoto} />
          <b>
            {pareja && <Figura cual={pareja.cual} mia />}
            <span>{apodoDe(estado, yo!)}</span>
          </b>
          {pareja && <span className={estilos.conQuien}>con {apodoDe(estado, pareja.companero)}</span>}
          <Consejo mesa={mesa} jugada={jugada} />
          <div className={estilos.misAcciones}>
            <Accion mesa={mesa} jugada={jugada} />
          </div>
        </div>
        <Mano cartas={estado.mano} jugada={jugada} yo={yo!} robada={estado.robada} alto={alta ? 268 : baja ? 170 : 222} abanico />
        <Ultima jugada={jugada} redondo />
      </div>
      )}
    </>
  );
}
