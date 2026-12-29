import { useState, type ReactNode } from 'react';
import { Espera } from '../../../ui/Espera';
import { Sentarme } from '../../../ui/Sentarme';
import { Ayuda } from './Ayuda';
import { CartillaFija } from './Cartilla';
import { Silencio } from './Cabecera';
import { Dialogo } from './Dialogo';
import { Objetivo } from './Objetivo';
import type { PropsDeSala } from './Sala';
import estilos from './Sala.module.css';
import { faltaFigura, objetivoElegido, SelectorFigura, type Eleccion } from './SelectorFigura';
import { BINGO, FIGURA } from './textos';
import { useTregua } from './useTregua';

/** La cartilla propia mientras no se juega, con el botón para pedir otra. */
export function MiCartilla({ mesa }: { mesa: PropsDeSala['mesa'] }) {
  const { mia, objetivo } = mesa.estado;
  // Una por segundo: el segundo toque no descarta la que acaba de llegar.
  const lista = useTregua(mia?.cartilla.id, 1_000, false);
  if (!mia) return null;
  return (
    <section className={estilos.miCartilla} aria-labelledby="mi-cartilla">
      <h2 id="mi-cartilla">Tu cartilla N.º {mia.cartilla.id}</h2>
      {mia.cartilla.reemplazo && <p className="alerta">Te dimos otra cartilla: con la nueva figura coincidía con la de otra persona.</p>}
      <CartillaFija numeros={mia.cartilla.numeros} casillas={objetivo.casillas} marcas={0} titulo={`Tu cartilla número ${mia.cartilla.id}`} />
      <button type="button" aria-disabled={!lista} onClick={() => lista && mesa.cambiarCartilla(mia.cartilla.id)}>
        Cambiar cartilla
      </button>
    </section>
  );
}

/** Quien mira o fue relevado pide su cartilla sin salir de la sala; nunca en plena partida. */
export function SentarmeBingo({ mesa }: { mesa: PropsDeSala['mesa'] }) {
  return <Sentarme mesa={mesa} cupo={BINGO.cupo} Dialogo={Dialogo} />;
}

export function CambiarObjetivo({ mesa }: { mesa: PropsDeSala['mesa'] }) {
  const [eleccion, elegir] = useState<Eleccion | null>(null);
  if (!mesa.cantador) return null;
  const { figura, casillas } = mesa.estado.objetivo;
  return (
    <>
      <button type="button" onClick={() => elegir({ figura, libre: figura === 'libre' ? casillas : 0 })}>
        Cambiar objetivo
      </button>
      {eleccion && (
        <Dialogo titulo="Cambiar objetivo" alCerrar={() => elegir(null)}>
          <SelectorFigura valor={eleccion} alCambiar={elegir} />
          {faltaFigura(eleccion) && <p className="alerta">{faltaFigura(eleccion)}</p>}
          <button
            type="button"
            className="principal"
            aria-disabled={!objetivoElegido(eleccion)}
            onClick={() => {
              const nuevo = objetivoElegido(eleccion);
              if (!nuevo) return;
              mesa.cantador!.ponerObjetivo(nuevo);
              elegir(null);
            }}
          >
            Usar esta figura
          </button>
        </Dialogo>
      )}
    </>
  );
}

export function EsperaBingo({ mesa, alertas, qr }: Omit<PropsDeSala, 'avisos'> & { alertas: ReactNode }) {
  const { objetivo, jugadores, anfitrionId } = mesa.estado;
  const loMio = (
    <div className={estilos.antes}>
      <section className={estilos.meta} aria-labelledby="meta">
        <h2 id="meta">
          Hay que completar: <strong>{FIGURA[objetivo.figura]}</strong>
        </h2>
        <Objetivo className={estilos.grande} casillas={objetivo.casillas} nombre={FIGURA[objetivo.figura]} repite />
        <div className={estilos.botones}>
          <CambiarObjetivo mesa={mesa} />
          <Silencio />
        </div>
      </section>
      <MiCartilla mesa={mesa} />
    </div>
  );
  return (
    <Espera
      mesa={mesa}
      juego={BINGO}
      ayuda={<Ayuda />}
      qr={mesa.esAnfitrion && qr}
      // Quien creó la sala tiene que invitar: ve primero el código. A los demás les importa su cartilla.
      alertas={
        <>
          {alertas}
          {!mesa.esAnfitrion && loMio}
        </>
      }
    >
      {mesa.esAnfitrion && loMio}
      {jugadores.some((j) => j.id === anfitrionId) && <p className="panel">El cantador también juega.</p>}
      <SentarmeBingo mesa={mesa} />
    </Espera>
  );
}
