// Qué pantalla toca en una sala de BICHOS y lo que esas pantallas pueden pedir.
import type { ReactNode } from 'react';
import type { MesaDeSala } from '../../../ui/mesa';
import { Definiciones } from '../arte/Definiciones';
import type { CartaId, MotivoLocal, MotivoNegado, Objetivo } from '../motor';
import type { VistaBichos } from '../red/mensajes';
import { ContextoEfectos, useEfectos } from './efectos';
import { Final } from './Final';
import { Partida } from './Partida';
import * as sonido from './sonido';
import { Tablero } from './Tablero';

export interface MesaBichos extends MesaDeSala<VistaBichos, MotivoNegado | MotivoLocal> {
  jugar(turnoId: number, carta: CartaId, objetivo?: Objetivo): void;
  descartar(turnoId: number, cartas: CartaId[]): void;
  sentarse(apodo: string): void;
}

interface Props {
  mesa: MesaBichos;
  avisos: string[];
  /** El QR de la sala; se pinta en los menús de quien la creó. */
  qr?: ReactNode;
  /** Las reglas; se pintan dentro de los menús. */
  ayuda?: ReactNode;
}

export function Sala(props: Props) {
  const efectos = useEfectos(props.mesa.estado, props.mesa.yo);
  return (
    // Los navegadores no dejan sonar nada antes del primer toque.
    <div style={{ display: 'contents' }} onPointerDown={sonido.activar} onKeyDown={sonido.activar}>
      <Definiciones />
      <ContextoEfectos value={efectos}>
        <Pantalla {...props} />
      </ContextoEfectos>
    </div>
  );
}

function Pantalla({ mesa, avisos, qr, ayuda }: Props) {
  const alertas = avisos.map((aviso) => (
    <p key={aviso} className="alerta" role="alert">
      {aviso}
    </p>
  ));
  const { partida, mano } = mesa.estado;
  const comunes = { mesa, alertas, qr, ayuda };
  if (!partida) {
    // Sitio de la espera, que llega con las salas.
    return (
      <main>
        {alertas}
        <h1>BICHOS</h1>
        <p>Esperando para empezar.</p>
      </main>
    );
  }
  if (partida.fase === 'finPartida') return <Final {...comunes} />;
  if (mano && partida.puestos.some((p) => p.id === mesa.yo)) return <Partida {...comunes} />;
  return <Tablero {...comunes} />;
}
