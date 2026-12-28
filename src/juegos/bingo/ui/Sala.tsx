// Qué pantalla toca en una sala de BINGO y lo que esas pantallas pueden pedir.
import { useEffect, useRef, type ReactNode } from 'react';
import { useDespierto } from '../../../ui/ganchos';
import { Ganador } from '../../../ui/Ganador';
import type { Avisos, MesaDeSala } from '../../../ui/mesa';
import type { Objetivo } from '../motor/figuras';
import type { MotivoLocal, MotivoNegado } from '../motor/tipos';
import type { Cabina } from '../red/cabina';
import type { VistaBingo } from '../red/mensajes';
import { Cantador } from './Cantador';
import { EsperaBingo } from './EsperaBingo';
import { Final } from './Final';
import { Mesa3D } from './Mesa3D';
import { Partida } from './Partida';
import estilos from './Sala.module.css';
import * as sonido from './sonido';
import { useMarcas } from './useMarcas';
import { useNarracion } from './useNarracion';

/** Solo en la pestaña que dirige la sala. */
export interface Cantar {
  cabina(): Cabina;
  sacar(partida: number, van: number): void;
  resolver(canto: number, vale: boolean): void;
  terminarSinGanador(partida: number): void;
  ponerObjetivo(objetivo: Objetivo): void;
}

/** Lo que las pantallas reciben y lo que avisan. */
export interface MesaBingo extends MesaDeSala<VistaBingo, MotivoNegado | MotivoLocal> {
  marcar(partida: number, numero: number): void;
  cantar(partida: number): void;
  cambiarCartilla(cartilla: number): void;
  /** Quien mira pide una cartilla. */
  sentarse(apodo: string): void;
  cantador?: Cantar;
}

export interface PropsDeSala {
  mesa: MesaBingo;
  avisos: Avisos;
  /** El QR de la sala; solo lo ve quien la creó. */
  qr?: ReactNode;
}

export function Sala({ mesa, avisos, qr }: PropsDeSala) {
  const { estado, yo, cantador } = mesa;
  const { partida, mia, objetivo, sucesos } = estado;
  const jugando = partida?.fase === 'jugando';
  const marcas = useMarcas(mesa);
  const narracion = useNarracion(mesa);
  const marco = useFocoSeguro();
  // Si la pantalla que dirige la sala se apaga, la sala queda en pausa; y quien juega se queda mirando su
  // cartilla sin tocarla.
  useDespierto(mesa.esAnfitrion || (jugando && !!mia));
  const alertas = avisos.map((aviso) =>
    typeof aviso === 'string' ? (
      <p key={aviso} className="alerta" role="alert">
        {aviso}
      </p>
    ) : (
      aviso
    ),
  );
  const cabina = cantador && jugando ? cantador.cabina() : null;
  const escena = {
    objetivo: objetivo.casillas,
    bolilla: jugando && partida.bolilla !== null ? { clave: `${partida.id}:${partida.van}`, numero: partida.bolilla } : null,
    marcas: jugando ? (mia?.marcas ?? 0) : 0,
    pendientes: marcas.pendientes,
    fuera: cabina?.salidas ?? [],
    repite: !partida,
  };
  const comunes = { mesa, alertas, qr };
  const ganador = partida?.fase === 'finPartida' ? partida.ganador : null;

  return (
    // Los navegadores no dejan sonar nada antes del primer toque.
    <div ref={marco} style={{ display: 'contents' }} onPointerDown={sonido.activar} onKeyDown={sonido.activar}>
      <Mesa3D estado={escena} conBombo={!!cantador} className={estilos.mesa}>
        {!partida ? (
          <EsperaBingo {...comunes} />
        ) : !jugando ? (
          <Final {...comunes} />
        ) : cabina ? (
          <Cantador {...comunes} cabina={cabina} marcas={marcas} aviso={narracion.aviso} />
        ) : (
          <Partida {...comunes} marcas={marcas} aviso={narracion.aviso} />
        )}
      </Mesa3D>
      <p className="oculto" role="status">
        {narracion.voz}
      </p>
      <Ganador
        fin={ganador ? (sucesos.findLast((s) => s.tipo === 'gana')?.id ?? null) : null}
        nombres={ganador ? [ganador.apodo] : []}
        gane={!!ganador && ganador.jugadorId === yo}
      />
    </div>
  );
}

/** Si se retira lo que tenía el foco, pasa a lo principal de la pantalla: nunca queda en la página. */
function useFocoSeguro() {
  const marco = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observador = new MutationObserver(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      if (document.querySelector('dialog[open]')) return;
      const { current } = marco;
      (current?.querySelector<HTMLElement>('[data-foco]') ?? current?.querySelector('h1'))?.focus({ preventScroll: true });
    });
    observador.observe(marco.current!, { subtree: true, childList: true });
    return () => observador.disconnect();
  }, []);
  return marco;
}
