import { nombreDeCarta } from '../arte/nombres';
import { cartaDe } from '../motor';
import estilos from './Partida.module.css';
import type { MesaBichos } from './Sala';
import { apodoDe, porQueNo, queHace, vaAPasar } from './textos';
import type { Eleccion } from './useSeleccion';

/** Abajo, siempre en el mismo sitio: qué pasa y el botón para hacerlo. */
interface Props {
  mesa: MesaBichos;
  eleccion: Eleccion;
  error: string;
  /** Lo que dice el botón mientras falta el objetivo: en la mesa de PC no siempre está arriba. */
  falta?: string;
}

export function BarraAccion({ mesa, eleccion, error, falta = 'Elige arriba' }: Props) {
  const { estado, yo } = mesa;
  const { seleccion, opciones, objetivo, listo, miTurno, enviando } = eleccion;
  const turno = estado.partida!.turno;
  const cancelar = (
    <button type="button" onClick={eleccion.cancelar}>
      {miTurno ? 'Cancelar' : 'Cerrar'}
    </button>
  );
  let texto;
  let botones = null;

  if (seleccion.modo === 'carta') {
    const nombre = nombreDeCarta(cartaDe(seleccion.carta));
    const sinJugada = opciones?.tipo === 'ninguna';
    texto = (
      <>
        <strong>{nombre}. </strong>
        {!miTurno ? (
          <>
            {queHace(seleccion.carta)} <em>Podrás jugarla en tu turno.</em>
          </>
        ) : sinJugada ? (
          <>Ahora no se puede: {porQueNo(seleccion.carta)}</>
        ) : listo ? (
          <span className={estilos.efecto}>{vaAPasar(estado, yo!, seleccion.carta, objetivo)}</span>
        ) : (
          queHace(seleccion.carta)
        )}
      </>
    );
    botones = (
      <>
        {cancelar}
        {miTurno && sinJugada && (
          <button type="button" className="principal" onClick={() => eleccion.descartar([seleccion.carta])}>
            Descartar esta
          </button>
        )}
        {miTurno && !sinJugada && (
          <button type="button" className="principal" data-confirmar disabled={!listo} onClick={eleccion.confirmar}>
            {listo ? 'Confirmar' : falta}
          </button>
        )}
      </>
    );
  } else if (seleccion.modo === 'descarte') {
    const n = seleccion.marcadas.length;
    texto = <>Toca las cartas que quieres cambiar. Robarás otras tantas y pasa el turno.</>;
    botones = (
      <>
        {cancelar}
        <button type="button" className="principal" data-confirmar disabled={n === 0} onClick={eleccion.confirmar}>
          {n === 0 ? 'Marca alguna' : n === 1 ? 'Descartar 1 carta' : `Descartar ${n} cartas`}
        </button>
      </>
    );
  } else if (miTurno) {
    texto = enviando ? <>Enviando tu jugada…</> : <>Toca una carta para jugarla, o cambia las que no te sirvan.</>;
    botones = (
      <button type="button" disabled={enviando} onClick={() => eleccion.descartar()}>
        Descartar…
      </button>
    );
  } else {
    texto = (
      <>
        {turno ? `Juega ${apodoDe(estado, turno.jugadorId)}.` : ''} Toca una carta para ver qué hace.
      </>
    );
  }

  return (
    <div className={estilos.barra}>
      {error && (
        <p className={estilos.error} role="alert">
          {error}
        </p>
      )}
      <p>{texto}</p>
      <div className={estilos.botones}>{botones}</div>
    </div>
  );
}
