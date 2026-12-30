// Cómo salió la ronda: la respuesta, quiénes acertaron y quién se llevó un personaje.
import { BANDA } from '../materias';
import { esEquipo, MAX_FOCOS } from '../motor';
import { concuerda, esDePersonaje } from './lectura';
import type { DePartida } from './Partida';
import estilos from './Resultado.module.css';
import { Personaje } from './Personaje';
import { conColor, Faltan, Focos, Gente } from './Piezas';
import { Tabla } from './Tabla';
import { nombreDe, unir } from './textos';

const PAPELES = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37.3) % 100}%`,
  top: `${(i * 23.7) % 88}%`,
  rotate: `${(i * 53) % 180}deg`,
  background: ['#ff3bd4', '#22e6ff', '#ffc93b', '#b6ff3b', '#ff9a3c'][i % 5],
}));

export function Resultado({ mesa, partida, l }: DePartida) {
  const { estado, yo, tiempo } = mesa;
  const { competidores } = estado;
  const notas = estado.notas ?? {};
  const { va: van, hasta } = partida;
  const { mio, va } = l;
  const { correcta, dato } = l.solucion ?? { correcta: -1, dato: null };

  const iban = competidores.filter((k) => k.id in van);
  const porPersonaje = iban.filter((k) => esDePersonaje(van[k.id]!.por));
  const ganados = porPersonaje.filter((k) => notas[k.id]?.acerto);
  const casi = porPersonaje.filter((k) => !notas[k.id]?.acerto);
  // De mi pregunta propia no se sabe de nadie más.
  const aciertan = iban.filter((k) => notas[k.id]?.acerto && van[k.id]!.materia === l.materia);
  const compiten = iban.filter((k) => van[k.id]!.materia === l.materia);
  const acerte = mio ? notas[mio.id]?.acerto : undefined;

  return (
    <div className={estilos.resultado}>
      <section className={estilos.respuesta} aria-label="La respuesta">
        <p className={estilos.texto}>{l.pregunta!.texto}</p>
        <p className={estilos.rotulo}>La respuesta era</p>
        <h2>{l.pregunta!.opciones[correcta]}</h2>
        {dato && <p className={estilos.dato}>{dato}</p>}
        {!l.propia && (
          <div className={estilos.aciertan}>
            <b>
              {aciertan.length === 1 ? 'Acertó 1' : aciertan.length ? `Acertaron ${aciertan.length}` : 'No acertó nadie'} de {compiten.length}
            </b>
            <span>
              {aciertan.slice(0, 8).map((k) => (
                <Gente key={k.id} estado={estado} id={k.capitan} color={l.color(k)} />
              ))}
              {aciertan.length > 8 && <small>+{aciertan.length - 8}</small>}
            </span>
          </div>
        )}
      </section>

      {ganados.length > 0 && (
        <section className={estilos.premio} style={conColor(BANDA[van[ganados[0]!.id]!.materia].color)}>
          <div className={estilos.papeles} aria-hidden="true">
            {PAPELES.map((estilo) => (
              <i key={estilo.left} style={estilo} />
            ))}
          </div>
          <div className={estilos.pista} aria-hidden="true">
            {ganados.slice(0, 3).map((k) => (
              <Personaje key={k.id} de={van[k.id]!.materia} />
            ))}
          </div>
          <h2>
            {ganados.length > 3
              ? `¡${ganados.length} personajes de un tirón!`
              : `¡${unir(ganados.map((k) => `${k === mio ? (esEquipo(k) ? 'Tu equipo se llevó' : 'Te llevaste') : concuerda(k, 'se llevó', 'se llevaron')} a ${BANDA[van[k.id]!.materia].personaje}`))}!`}
          </h2>
        </section>
      )}

      {va && !ganados.includes(mio!) && (
        <p className={estilos.yo} data-bien={acerte || undefined}>
          <b aria-hidden="true">{acerte ? '✓' : '✗'}</b>
          <span>{deMi({ acerte: !!acerte, por: va.por, focos: mio!.focos, personaje: BANDA[va.materia].personaje, respondio: !!yo && Object.keys(estado.mia?.votos ?? {}).length > 0, desempate: !!partida.desempate })}</span>
          {!esDePersonaje(va.por) && !partida.desempate && <Focos n={mio!.focos} />}
        </p>
      )}
      {!ganados.length && casi.some((k) => k !== mio) && (
        <p className={estilos.casi}>
          Casi: {unir(casi.filter((k) => k !== mio).slice(0, 3).map((k) => `${nombreDe(k)} con ${BANDA[van[k.id]!.materia].personaje}`))}
        </p>
      )}
      <div className={estilos.tabla}>
        <Tabla estado={estado} partida={partida} l={l} yo={yo} primeros={4} />
      </div>
      {hasta !== null && (
        <p className={estilos.sigue}>
          Seguimos en <Faltan hasta={hasta} tiempo={tiempo} />
        </p>
      )}
    </div>
  );
}

interface DeMi {
  acerte: boolean;
  por: 'foco' | 'doble' | 'personaje' | 'viti';
  focos: number;
  personaje: string;
  respondio: boolean;
  desempate: boolean;
}

function deMi({ acerte, por, focos, personaje, respondio, desempate }: DeMi): string {
  const mal = respondio ? 'Esta vez no.' : 'Se acabó el tiempo.';
  if (desempate) return acerte ? '¡Acertaste!' : mal;
  switch (por) {
    case 'personaje':
      return acerte ? `¡${personaje} es tuyo! Tus focos vuelven a cero.` : `${mal} Te quedan 2 focos para volver por ${personaje}.`;
    case 'viti':
      return acerte ? `¡${personaje} es tuyo!` : `${mal} Conservas tus focos.`;
    default:
      if (!acerte) return `${mal} No pierdes nada.`;
      return focos === MAX_FOCOS ? '¡Bien! Con 3 focos vas por un personaje.' : por === 'doble' ? '¡Bien! 2 focos más.' : '¡Bien! 1 foco más.';
  }
}
