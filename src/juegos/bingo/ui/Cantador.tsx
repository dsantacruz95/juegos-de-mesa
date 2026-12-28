// La partida vista por quien canta: el bombo, lo que ha salido, la cola y, si juega, su cartilla.
import { useState } from 'react';
import { useLatido } from '../../../ui/ganchos';
import { BOLILLAS } from '../motor/constantes';
import type { Cabina } from '../red/cabina';
import { Bolilla } from './Bolilla';
import { Cabecera } from './Cabecera';
import estilos from './Cantador.module.css';
import { Cartilla } from './Cartilla';
import { Cola } from './Cola';
import { Dialogo } from './Dialogo';
import { Historial } from './Historial';
import { Bombo } from './Mesa3D';
import { Objetivo } from './Objetivo';
import { Gritar, textoDeAviso, type PropsDePartida } from './Partida';
import * as sonido from './sonido';
import { FIGURA, nombreDe } from './textos';
import { useTregua } from './useTregua';

export function Cantador(props: PropsDePartida & { cabina: Cabina }) {
  const { mesa, alertas, marcas, cabina, qr, aviso } = props;
  const { estado } = mesa;
  const { partida, mia, objetivo } = estado;
  const { id, van, bolilla } = partida!;
  const [historial, verHistorial] = useState(false);
  const { cola, salidas } = cabina;
  useLatido(250);
  const lista = useTregua(`${id}:${cola.length}`, 700);
  const enPausa = estado.quietoEn !== null;
  const espera = cabina.sacarDesde > mesa.tiempo();
  const sinBolillas = van >= BOLILLAS;
  const puede = lista && !enPausa && !espera;
  const sacar = () => {
    if (!puede) return;
    sonido.mezcla();
    mesa.cantador!.sacar(id, van);
  };
  // Con cartilla, la línea dice lo de todos; sin ella, solo lo que acaba de pasar.
  // Con la cola a la vista, que alguien cantó ya se ve: queda el castigo o la bolilla que salió.
  const { texto, fuerte } = !cola.length
    ? mia
      ? textoDeAviso(props)
      : { texto: aviso, fuerte: true }
    : !mia
      ? { texto: '', fuerte: false }
      : marcas.castigo || bolilla === null
        ? textoDeAviso(props)
        : { texto: `Salió ${nombreDe(bolilla)}`, fuerte: false };

  return (
    <main className={`${estilos.cantador} ${mia ? estilos.juega : ''} ${cola.length ? estilos.hayCola : ''}`}>
      <Cabecera titulo={mia ? 'Cantas tú' : `Cantas tú · ${estado.codigo}`} mesa={mesa} qr={qr} />
      <div className={estilos.avisos}>
        {alertas}
        {texto && <p data-fuerte={fuerte || undefined}>{texto}</p>}
      </div>
      <section className={estilos.bombo}>
        <div className={estilos.objetivo}>
          <Objetivo className={estilos.zona} casillas={objetivo.casillas} nombre={FIGURA[objetivo.figura]} vuelta={`${id}:${van}`} />
          <p>{FIGURA[objetivo.figura]}</p>
        </div>
        <Bombo className={estilos.jaula} />
        <Bolilla className={estilos.sale} bolilla={bolilla === null ? null : { clave: `${id}:${van}`, numero: bolilla }} />
        <p className={estilos.dice}>{bolilla === null ? 'Saca la primera' : nombreDe(bolilla)}</p>
      </section>
      {cola.length > 0 && <Cola mesa={mesa} cola={cola} />}
      {!cola.length && (
        <div className={estilos.sacar}>
          {sinBolillas ? (
            <TerminarSinGanador alConfirmar={() => mesa.cantador!.terminarSinGanador(id)} />
          ) : (
            <button type="button" className="principal" data-foco aria-disabled={!puede} onClick={sacar}>
              {enPausa ? 'En pausa' : espera ? 'Espera…' : 'Sacar bolilla'}
            </button>
          )}
        </div>
      )}
      {/* Quien juega no pierde su cartilla mientras revisa: puede marcar y entrar en la cola. */}
      {mia ? (
        <>
          <button type="button" className={estilos.abrir} onClick={() => verHistorial(true)}>
            Salidas: {van}
          </button>
          <Cartilla
            className={estilos.mia}
            titulo={`Tu cartilla número ${mia.cartilla.id}`}
            numeros={mia.cartilla.numeros}
            casillas={objetivo.casillas}
            marcas={mia.marcas}
            pendientes={marcas.pendientes}
            castigada={marcas.castigo ? mia.castigo!.numero : null}
            alTocar={marcas.tocar}
          />
          <Gritar mesa={mesa} />
        </>
      ) : (
        !cola.length && <Historial className={estilos.tabla} salidas={salidas} />
      )}
      {historial && (
        <Dialogo titulo="Bolillas que han salido" alCerrar={() => verHistorial(false)}>
          <Historial salidas={salidas} />
        </Dialogo>
      )}
    </main>
  );
}

function TerminarSinGanador({ alConfirmar }: { alConfirmar: () => void }) {
  const [pregunta, poner] = useState(false);
  const lista = useTregua(pregunta, 600, false);
  return pregunta ? (
    <div className="fila" role="group" aria-label="¿Terminar sin ganador?">
      <span>¿Terminar sin ganador?</span>
      <button type="button" className="peligro" aria-disabled={!lista} onClick={() => lista && alConfirmar()}>
        Sí
      </button>
      <button type="button" autoFocus onClick={() => poner(false)}>
        No
      </button>
    </div>
  ) : (
    <button type="button" data-foco onClick={() => poner(true)}>
      Terminar sin ganador
    </button>
  );
}
