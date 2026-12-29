// Qué pantalla toca en una sala de Ludo y lo que esas pantallas pueden pedir.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAvisoCorto } from '../../../ui/Ausencia';
import { useDespierto } from '../../../ui/ganchos';
import type { Avisos, MesaDeSala } from '../../../ui/mesa';
import type { Color, MotivoLocal, MotivoNegado, Opciones } from '../motor';
import type { VistaLudo } from '../red/mensajes';
import { EsperaLudo } from './EsperaLudo';
import { Final } from './Final';
import { Menu } from './Menu';
import { Partida } from './Partida';
import estilos from './Sala.module.css';
import { NEGADOS } from './textos';

export interface Jugadas {
  tirar(turnoId: number): void;
  mover(turnoId: number, ficha: number): void;
  volvi(): void;
  tomarColor(color: Color): void;
  /** Solo en la pestaña que dirige la sala. */
  dirigir?: {
    acomodar(quien: string, color: Color): void;
    cambiarOpciones(opciones: Opciones): void;
  };
}

export type MesaLudo = MesaDeSala<VistaLudo, MotivoNegado | MotivoLocal> & Jugadas;

export interface PropsDeSala {
  mesa: MesaLudo;
  avisos: Avisos;
  /** El QR de la sala; solo lo ve quien la creó. */
  qr?: ReactNode;
}

export function Sala({ mesa, avisos, qr }: PropsDeSala) {
  const { estado, yo } = mesa;
  const { partida, jugadores, sucesos, hora, codigo } = estado;
  const [negado, negar] = useAvisoCorto();
  useEffect(() => mesa.alNegado((motivo) => negar(NEGADOS[motivo])), [mesa.alNegado]);
  // Si la pantalla que dirige la sala se apaga, la sala queda en pausa.
  useDespierto(mesa.esAnfitrion);

  // Al entrar o recargar con la partida ya terminada no se celebra otra vez.
  const vieja = useRef(partida?.fase === 'finPartida');
  if (partida?.fase !== 'finPartida') vieja.current = false;

  const alertas = [...avisos, negado].filter(Boolean).map((aviso) =>
    typeof aviso === 'string' ? (
      <p key={aviso} className="alerta" role="alert">
        {aviso}
      </p>
    ) : (
      aviso
    ),
  );

  if (!partida) return <EsperaLudo mesa={mesa} alertas={alertas} qr={qr} />;
  const fin = partida.fase === 'finPartida';
  return (
    <>
      <Partida
        partida={partida}
        jugadores={jugadores}
        sucesos={sucesos}
        hora={hora}
        yo={yo}
        tiempo={mesa.tiempo}
        tirar={mesa.tirar}
        mover={mesa.mover}
        volvi={mesa.volvi}
        emotear={mesa.emotear}
        alEmote={mesa.alEmote}
        sala={codigo}
        menu={<Menu mesa={mesa} />}
        final={(orden) => <Final mesa={mesa} orden={orden} alertas={alertas} celebrar={!vieja.current} />}
      />
      {!fin && alertas.length > 0 && <div className={estilos.avisos}>{alertas}</div>}
    </>
  );
}

/** Para el final: un toque de "Aceptar" que se repite no empieza otra partida. */
export function useTregua(clave: unknown, ms: number): boolean {
  const [lista, poner] = useState(false);
  useEffect(() => {
    poner(false);
    const id = setTimeout(() => poner(true), ms);
    return () => clearTimeout(id);
  }, [clave]);
  return lista;
}

