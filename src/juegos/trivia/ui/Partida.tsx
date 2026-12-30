// La partida: la ruleta, la pregunta y el resultado comparten el centro; al lado van las posiciones y abajo lo mío.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { BotonEmotes } from '../../../ui/emotes/Emotes';
import { Sentarme } from '../../../ui/Sentarme';
import { esEquipo, GIRO_MS, MAX_JUGADORES, RULETA, type Casilla } from '../motor';
import { RUEDA_MS } from '../escena/giro';
import { BANDA } from '../materias';
import type { PartidaPublica } from '../red/mensajes';
import { Dialogo } from './Dialogo';
import { Elegir } from './Elegir';
import { concuerda, leer, type Lectura } from './lectura';
import { Menu, Silencio } from './Menu';
import estilos from './Partida.module.css';
import { Personaje } from './Personaje';
import { Album, Caras, Faltan, Focos } from './Piezas';
import { Pregunta } from './Pregunta';
import { Resultado } from './Resultado';
import { Ruleta } from './Ruleta';
import type { MesaTrivia } from './Sala';
import { Tabla } from './Tabla';
import { nombreDe, unir } from './textos';

export interface DePartida {
  mesa: MesaTrivia;
  partida: PartidaPublica;
  l: Lectura;
}

export function Partida({ mesa, partida, alertas }: Omit<DePartida, 'l'> & { alertas: ReactNode }) {
  const { estado, yo, esAnfitrion, tiempo } = mesa;
  const { fase, hasta, casilla, ronda } = partida;
  const l = leer(estado, partida, yo);
  const giro = fase === 'girando' && hasta !== null ? { casilla: casilla!, semilla: partida.id * 100 + ronda, inicio: hasta - GIRO_MS } : null;
  const cayo = useCayo(giro && `${giro.semilla}`, giro ? giro.inicio + RUEDA_MS : 0, tiempo) ? RULETA[casilla!]! : null;
  const enRuleta = fase === 'gira' || fase === 'girando';
  // El color cambia con lo que se ve, nunca antes de que la ruleta pare.
  const tema: Casilla | null = enRuleta ? cayo : fase === 'elige' ? (casilla === null ? null : 'viti') : l.materia;
  const tablero = yo === null && esAnfitrion;
  const elijo = l.eligeAntes && l.mando;

  return (
    <main className={estilos.partida} data-fase={fase} data-tablero={tablero || undefined} data-elige={elijo || undefined} style={tema ? ({ '--tono': BANDA[tema].color } as CSSProperties) : undefined}>
      <div className={estilos.fondo} data-rayos={!enRuleta || undefined} aria-hidden="true">
        <i />
      </div>
      <header className={estilos.barra}>
        <h1 tabIndex={-1}>{partida.desempate ? 'Desempate' : `Pregunta ${ronda}`}</h1>
        {!partida.desempate && (
          <p className={estilos.lleva}>
            <Caras k={l.turno} color={l.color(l.turno)} estado={estado} />
            <span>{l.meToca ? (esEquipo(l.turno) ? 'Tu equipo tiene la ruleta' : 'Tienes la ruleta') : concuerda(l.turno, 'tiene la ruleta', 'tienen la ruleta')}</span>
          </p>
        )}
        <BotonEmotes />
        <Silencio />
        <Menu mesa={mesa} partida={partida} l={l} />
      </header>
      {(alertas || hasta === null) && (
        <div className={estilos.alertas}>
          {alertas}
          {hasta === null && (
            <p className="alerta" role="alert">
              Falta con quién jugar: seguimos cuando vuelva alguien.
              {esAnfitrion && ' Si no, termina la partida desde el menú.'}
            </p>
          )}
        </div>
      )}
      <div className={estilos.centro}>
        {enRuleta && <Anuncio partida={partida} l={l} cayo={cayo} estado={estado} />}
        <Ruleta giro={giro} tiempo={tiempo} invita={fase === 'gira' && l.meToca && l.mando} oculta={!enRuleta} />
        {fase === 'gira' && <Girar mesa={mesa} partida={partida} l={l} />}
        {fase === 'elige' && <Eligiendo mesa={mesa} partida={partida} l={l} />}
        {fase === 'pregunta' && l.pregunta && <Pregunta key={ronda} mesa={mesa} partida={partida} l={l} />}
        {fase === 'resultado' && l.pregunta && <Resultado key={ronda} mesa={mesa} partida={partida} l={l} />}
      </div>
      <aside className={estilos.lado} aria-label="Cómo van">
        <Tabla estado={estado} partida={partida} l={l} yo={yo} />
      </aside>
      <footer className={estilos.mio}>
        {elijo ? (
          <Elegir
            titulo="¡Tienes 3 focos! ¿Por quién vas?"
            mio={l.mio!}
            elegido={estado.mia?.elegido ?? null}
            alElegir={(materia) => mesa.elegir(partida.id, materia)}
          />
        ) : l.mio ? (
          // Quien elige ya ve en grande los que le faltan.
          fase !== 'pregunta' && !(fase === 'elige' && l.meToca && l.mando) && <MiBanda l={l} meta={estado.opciones.meta} yo={yo} />
        ) : (
          // En todas las fases: si se quitara, cerraría la ventana de quien está escribiendo su apodo.
          <Sentarme mesa={mesa} cupo={MAX_JUGADORES} Dialogo={Dialogo} />
        )}
      </footer>
    </main>
  );
}

/** Si la ruleta ya paró, según la hora de quien dirige. */
function useCayo(clave: string | null, cuando: number, tiempo: () => number): boolean {
  const [vista, ver] = useState<string | null>(null);
  useEffect(() => {
    if (!clave) return;
    const id = setTimeout(() => ver(clave), Math.max(0, cuando - tiempo()));
    return () => clearTimeout(id);
  }, [clave]);
  return clave !== null && vista === clave;
}

function Anuncio({ partida, l, cayo, estado }: Pick<DePartida, 'partida' | 'l'> & { cayo: Casilla | null; estado: MesaTrivia['estado'] }) {
  const { fase, turno, desempate } = partida;
  const capitan = esEquipo(l.turno) ? estado.jugadores.find((j) => j.id === l.turno.capitan)?.apodo : null;
  let [titulo, detalle] = ['', ''];
  if (cayo) {
    titulo = `¡${BANDA[cayo].nombre}!`;
    detalle = cayo !== 'viti' ? `La hace ${BANDA[cayo].personaje}` : l.meToca ? 'Vas directo por un personaje' : `${concuerda(l.turno, 'va', 'van')} directo por un personaje`;
  } else if (desempate) {
    titulo = '¡Desempate!';
    detalle = unir(estado.competidores.filter((k) => desempate.entre.includes(k.id)).map(nombreDe));
  } else if (fase === 'girando') {
    titulo = 'Girando…';
    detalle = l.meToca ? 'Si aciertas, ganas 2 focos' : 'Todos van a responder';
  } else if (l.meToca && l.mando) {
    titulo = turno.seguidas > 1 ? '¡Giras otra vez!' : '¡Te toca girar!';
    detalle = 'Si aciertas, sigues con la ruleta';
  } else {
    titulo = l.meToca ? `Gira ${capitan} por ustedes` : capitan ? `Gira ${capitan}` : `Gira ${nombreDe(l.turno)}`;
    detalle = l.meToca || !capitan ? 'Todos van a responder' : `Por ${nombreDe(l.turno)}`;
  }
  return (
    <div className={estilos.anuncio} data-cayo={cayo ? '' : undefined}>
      <h2>{titulo}</h2>
      <p>{detalle}</p>
    </div>
  );
}

function Girar({ mesa, partida, l }: DePartida) {
  const [tocado, tocar] = useState(false);
  const { hasta, ronda } = partida;
  const solo = hasta !== null && <Faltan hasta={hasta} tiempo={mesa.tiempo} />;
  if (!l.meToca || !l.mando) return <p className={estilos.pista}>{solo && <>Si no gira, sale sola en {solo}</>}</p>;
  return (
    <div className={estilos.girar}>
      <button
        type="button"
        className="principal"
        data-foco=""
        autoFocus
        aria-disabled={tocado || hasta === null}
        onClick={() => {
          if (tocado || hasta === null) return;
          tocar(true);
          mesa.girar(ronda);
        }}
      >
        ¡Girar!
      </button>
      <p className={estilos.pista}>{solo && <>Gira sola en {solo}</>}</p>
    </div>
  );
}

function Eligiendo({ mesa, partida, l }: DePartida) {
  const { hasta, casilla } = partida;
  const porViti = casilla !== null;
  const solo = hasta !== null && <Faltan hasta={hasta} tiempo={mesa.tiempo} />;
  if (l.meToca && l.mando) {
    return (
      <div className={estilos.eligiendo}>
        <Elegir
          titulo={porViti ? '¡Casilla de Viti! ¿Por quién vas?' : '¡Tienes 3 focos! ¿Por quién vas?'}
          grande
          mio={l.mio!}
          elegido={null}
          alElegir={(materia) => mesa.elegir(partida.id, materia)}
        />
        <p className={estilos.pista}>
          {porViti ? 'No gastas focos. ' : ''}
          {solo && <>Si no eliges, sale uno al azar en {solo}</>}
        </p>
      </div>
    );
  }
  return (
    <div className={estilos.eligiendo}>
      <div className={estilos.anuncio}>
        <h2>{concuerda(l.turno, 'va', 'van')} por un personaje</h2>
        <p>{porViti ? 'Cayó en la casilla de Viti' : 'Ya tiene 3 focos prendidos'}</p>
      </div>
      <Personaje de="viti" className={estilos.figura} />
      <p className={estilos.pista}>{solo && <>Elige en {solo}</>}</p>
    </div>
  );
}

function MiBanda({ l, meta, yo }: { l: Lectura; meta: number; yo: string | null }) {
  const { personajes, focos, nombre, capitan } = l.mio!;
  const espera = l.eligeAntes && capitan !== yo;
  return (
    <section className={estilos.banda} aria-label={nombre ? 'Tu banda' : `Banda de ${nombreDe(l.mio!)}`}>
      <p>
        <Focos n={focos} />
        <b>{nombre ? 'Tu banda' : nombreDe(l.mio!)}</b>
        <span>
          {personajes.length} de {meta}
        </span>
      </p>
      <Album personajes={personajes} />
      {espera && <p className={estilos.pista}>Quien lleva el turno en tu equipo elige por quién van.</p>}
    </section>
  );
}
