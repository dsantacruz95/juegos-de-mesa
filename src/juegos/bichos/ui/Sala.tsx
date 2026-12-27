// Qué pantalla toca en una sala de BICHOS y lo que esas pantallas pueden pedir.
import type { ReactNode } from 'react';
import { Espera } from '../../../ui/Espera';
import { useDespierto } from '../../../ui/ganchos';
import type { Avisos, MesaDeSala } from '../../../ui/mesa';
import { Definiciones } from '../arte/Definiciones';
import type { CartaId, MotivoLocal, MotivoNegado, Objetivo } from '../motor';
import type { VistaBichos } from '../red/mensajes';
import { ContextoEfectos, useEfectos } from './efectos';
import estilos from './Espera.module.css';
import { Final } from './Final';
import { Partida } from './Partida';
import { QrPlegado } from './Qr';
import * as sonido from './sonido';
import { Sentarme, Tablero } from './Tablero';
import { BICHOS, nombreDeTiempo } from './textos';

export interface MesaBichos extends MesaDeSala<VistaBichos, MotivoNegado | MotivoLocal> {
  jugar(turnoId: number, carta: CartaId, objetivo?: Objetivo): void;
  descartar(turnoId: number, cartas: CartaId[]): void;
  sentarse(apodo: string): void;
}

interface Props {
  mesa: MesaBichos;
  avisos: Avisos;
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
  const alertas = avisos.map((aviso) =>
    typeof aviso === 'string' ? (
      <p key={aviso} className="alerta" role="alert">
        {aviso}
      </p>
    ) : (
      aviso
    ),
  );
  const { partida, mano } = mesa.estado;
  const comunes = { mesa, alertas, qr, ayuda };
  if (!partida) return <EnEspera {...comunes} />;
  if (partida.fase === 'finPartida') return <Final {...comunes} />;
  if (mano && partida.puestos.some((p) => p.id === mesa.yo)) return <Partida {...comunes} />;
  return <Tablero {...comunes} />;
}

function EnEspera({ mesa, alertas, qr, ayuda }: Omit<Props, 'avisos'> & { alertas: ReactNode }) {
  // Si la pantalla que dirige la sala se apaga, la sala queda en pausa.
  useDespierto(mesa.esAnfitrion);
  const tablero = mesa.esAnfitrion && mesa.yo === null;
  return (
    <div className={tablero ? estilos.tablero : undefined}>
      <Espera mesa={mesa} alertas={alertas} juego={BICHOS} ayuda={ayuda}>
        <p className="panel">Tiempo por turno: {nombreDeTiempo(mesa.estado.segundos)}</p>
        {tablero ? <div className={estilos.qr}>{qr}</div> : <QrPlegado>{qr}</QrPlegado>}
        <Sentarme mesa={mesa} />
      </Espera>
    </div>
  );
}
