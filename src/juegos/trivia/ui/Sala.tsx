// Qué pantalla toca en una sala de Trivia y lo que esas pantallas pueden pedir.
import { useEffect, useRef, type ReactNode } from 'react';
import { useAvisoCorto } from '../../../ui/Ausencia';
import { ConEmotes } from '../../../ui/emotes/Emotes';
import { DefinicionesNeon } from '../../../ui/emotes/neon';
import { useDespierto } from '../../../ui/ganchos';
import { Ganador } from '../../../ui/Ganador';
import type { Avisos, MesaDeSala } from '../../../ui/mesa';
import { competidorDe, type MotivoLocal, type MotivoNegado, type Opciones } from '../motor';
import type { Materia } from '../preguntas/tipos';
import type { VistaTrivia } from '../red/mensajes';
import { EsperaTrivia } from './EsperaTrivia';
import { Final } from './Final';
import { Partida } from './Partida';
import * as sonido from './sonido';
import { NEGADOS, nombreDe } from './textos';
import { useNarracion } from './useNarracion';

export interface Jugadas {
  girar(ronda: number): void;
  elegir(partida: number, materia: Materia): void;
  responder(ronda: number, opcion: number): void;
  quitar(ronda: number): void;
  cambiarDeEquipo(equipo: number): void;
  /** Quien mira ocupa un asiento. */
  sentarse(apodo: string): void;
  /** Solo en la pestaña que dirige la sala. */
  dirigir?: {
    configurar(opciones: Opciones): void;
    mezclarEquipos(): void;
    terminar(partida: number): void;
  };
}

export type MesaTrivia = MesaDeSala<VistaTrivia, MotivoNegado | MotivoLocal> & Jugadas;

export interface PropsDeSala {
  mesa: MesaTrivia;
  avisos: Avisos;
  /** El QR de la sala; solo lo ve quien la creó. */
  qr?: ReactNode;
}

export function Sala({ mesa, avisos, qr }: PropsDeSala) {
  const { estado, yo } = mesa;
  const { partida, competidores, jugadores, sucesos } = estado;
  const [negado, negar] = useAvisoCorto();
  useEffect(() => mesa.alNegado((motivo) => negar(NEGADOS[motivo])), [mesa.alNegado]);
  const voz = useNarracion(mesa);
  const marco = useFocoSeguro();
  const fin = partida?.fase === 'finPartida';
  // Si la pantalla que dirige la sala se apaga, la sala queda en pausa; y a quien juega se le pasaría la pregunta.
  useDespierto(mesa.esAnfitrion || (!!partida && !fin));

  const alertas = [...avisos, negado].filter(Boolean).map((aviso) =>
    typeof aviso === 'string' ? (
      <p key={aviso} className="alerta" role="alert">
        {aviso}
      </p>
    ) : (
      aviso
    ),
  );
  const ganadores = fin ? partida.ganadores.flatMap((id) => competidores.filter((k) => k.id === id)) : [];
  const mio = competidorDe(competidores, yo);

  return (
    <ConEmotes mesa={mesa} lista={sonido.EMOTES_DE_TRIVIA} apodoDe={(id) => jugadores.find((j) => j.id === id)?.apodo ?? ''}>
      <DefinicionesNeon />
      {/* Arriba: al final de la página le sumaría un píxel de alto. */}
      <p className="oculto" role="status">
        {voz}
      </p>
      {/* Los navegadores no dejan sonar nada antes del primer toque. */}
      <div ref={marco} style={{ display: 'contents' }} onPointerDown={sonido.activar} onKeyDown={sonido.activar}>
        {!partida ? (
          <EsperaTrivia mesa={mesa} alertas={alertas} qr={qr} />
        ) : fin ? (
          <Final mesa={mesa} partida={partida} alertas={alertas} ganadores={ganadores} />
        ) : (
          <Partida key={partida.id} mesa={mesa} partida={partida} alertas={alertas} />
        )}
      </div>
      {/* Se monta antes de saber quién ganó: si no, no lo anuncia. */}
      <Ganador
        fin={ganadores.length ? (sucesos.findLast((s) => s.tipo === 'fin')?.id ?? null) : null}
        nombres={ganadores.map(nombreDe)}
        gane={!!mio && ganadores.includes(mio)}
      />
    </ConEmotes>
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
