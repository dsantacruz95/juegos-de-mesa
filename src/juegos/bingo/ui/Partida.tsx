// La partida vista por quien juega o mira. Nunca hay aquí más bolilla que la del momento.
import { useState, type ReactNode } from 'react';
import { apodoDe } from '../../../ui/textos';
import { useLatido } from '../../../ui/ganchos';
import { BOLILLAS } from '../motor/constantes';
import { completa } from '../motor/figuras';
import { esperaTrasRechazo } from '../motor/motor';
import { Bolilla } from './Bolilla';
import { Cabecera } from './Cabecera';
import { Cartilla, CartillaFija } from './Cartilla';
import { Objetivo } from './Objetivo';
import type { PropsDeSala } from './Sala';
import estilos from './Sala.module.css';
import { FIGURA, nombreDe } from './textos';
import type { Marcas } from './useMarcas';

export interface PropsDePartida extends Omit<PropsDeSala, 'avisos'> {
  alertas: ReactNode;
  marcas: Marcas;
  aviso: string;
}

/** Qué decir en la línea de aviso, de lo más urgente a lo de siempre. */
export function textoDeAviso({ mesa, marcas, aviso }: Pick<PropsDePartida, 'mesa' | 'marcas' | 'aviso'>): { texto: string; fuerte: boolean } {
  const { partida, mia, jugadores } = mesa.estado;
  if (marcas.castigo) return { texto: `El ${mia!.castigo!.numero} no ha salido. Espera ${marcas.castigo} s`, fuerte: true };
  const primero = partida?.cantos[0];
  if (primero) {
    const quien = primero.jugadorId === mesa.yo ? 'Cantaste BINGO' : `${apodoDe(jugadores, primero.jugadorId)} cantó BINGO`;
    return { texto: `${quien}. El cantador lo está revisando.`, fuerte: true };
  }
  if (aviso) return { texto: aviso, fuerte: true };
  if (mia) return { texto: 'Marca los números que vayan saliendo.', fuerte: false };
  return { texto: mesa.yo === null ? 'Estás mirando.' : 'Juegas desde la próxima partida.', fuerte: false };
}

/** El botón que canta: se enciende solo con la figura completa y confirmada. */
export function Gritar({ mesa }: { mesa: PropsDeSala['mesa'] }) {
  const { partida, mia, objetivo } = mesa.estado;
  if (!partida || !mia) return null;
  const canto = partida.cantos.some((c) => c.jugadorId === mesa.yo);
  const espera = esperaTrasRechazo(mia.rechazo, partida.van, mesa.tiempo());
  const lista = completa(mia.marcas, objetivo.casillas) && !canto && !espera;
  return (
    <button
      type="button"
      className={estilos.gritar}
      data-lista={lista || undefined}
      aria-disabled={!lista}
      onClick={() => lista && mesa.cantar(partida.id)}
    >
      {canto ? 'Cantaste: espera' : espera ? 'Espera otra bolilla' : lista ? '★ ¡BINGO! ★' : 'BINGO'}
    </button>
  );
}

export function Partida(props: PropsDePartida) {
  const { mesa, alertas, marcas, qr } = props;
  const { estado } = mesa;
  const { partida, mia, objetivo, jugadores, anfitrionId } = estado;
  const [verMia, ponerVerMia] = useState(false);
  // El botón vuelve a valer cuando pasa la espera tras un rechazo.
  useLatido(500);
  const { texto, fuerte } = textoDeAviso(props);
  const { van, bolilla, delCantador } = partida!;
  const ajena = delCantador && mesa.yo !== anfitrionId && !verMia ? delCantador : null;

  return (
    <main className={`${estilos.partida} ${mia ? '' : estilos.mira}`}>
      <Cabecera titulo={`Sala ${estado.codigo}`} mesa={mesa} qr={qr} />
      {alertas}
      <section className={estilos.arriba}>
        <div className={estilos.caja}>
          <Objetivo className={estilos.zona} casillas={objetivo.casillas} nombre={FIGURA[objetivo.figura]} vuelta={`${partida!.id}:${van}`} />
          <p className={estilos.rotulo}>{FIGURA[objetivo.figura]}</p>
        </div>
        <div className={`${estilos.caja} ${estilos.actual}`}>
          <Bolilla className={estilos.zona} bolilla={bolilla === null ? null : { clave: `${partida!.id}:${van}`, numero: bolilla }} />
          <p className={estilos.rotulo}>{bolilla === null ? 'Ya viene…' : nombreDe(bolilla)}</p>
        </div>
        <p className={`${estilos.caja} ${estilos.van}`}>
          <b>{van}</b> de {BOLILLAS}
        </p>
      </section>
      <div className={estilos.aviso} data-fuerte={fuerte || undefined}>
        <span>{texto}</span>
        {delCantador && mia && mesa.yo !== anfitrionId && (
          <button type="button" onClick={() => ponerVerMia(!verMia)}>
            {verMia ? 'Ver la del cantador' : 'Ver mi cartilla'}
          </button>
        )}
      </div>
      {ajena ? (
        <div className={estilos.ajena}>
          <p>Cartilla de {apodoDe(jugadores, anfitrionId)}</p>
          <CartillaFija numeros={ajena} casillas={objetivo.casillas} marcas={objetivo.casillas} titulo="Cartilla de quien canta" />
        </div>
      ) : (
        mia && (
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
        )
      )}
      <Gritar mesa={mesa} />
    </main>
  );
}
