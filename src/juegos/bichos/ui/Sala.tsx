// Qué pantalla toca en una sala de BICHOS y lo que esas pantallas pueden pedir.
import type { ReactNode } from 'react';
import { Espera } from '../../../ui/Espera';
import { Ganador } from '../../../ui/Ganador';
import { useDespierto } from '../../../ui/ganchos';
import type { Avisos, MesaDeSala } from '../../../ui/mesa';
import { Definiciones } from '../arte/Definiciones';
import type { CartaId, MotivoLocal, MotivoNegado, Objetivo } from '../motor';
import type { VistaBichos } from '../red/mensajes';
import { ContextoEfectos, ContextoTregua, ContextoYo, useEfectos } from './efectos';
import { BotonEmotes, ConEmotes } from './Emotes';
import estilos from './Espera.module.css';
import { Final } from './Final';
import { Fondo } from './Fondo';
import { Partida } from './Partida';
import { QrPlegado } from './Qr';
import { Noche, treguaDe } from './Siesta';
import * as sonido from './sonido';
import { Sentarme, Tablero } from './Tablero';
import { apodoDe, BICHOS, nombreDeTiempo } from './textos';
import { Vuelos } from './Vuelos';

export interface MesaBichos extends MesaDeSala<VistaBichos, MotivoNegado | MotivoLocal> {
  jugar(turnoId: number, carta: CartaId, objetivo?: Objetivo): void;
  descartar(turnoId: number, cartas: CartaId[]): void;
  /** Usar una Burbuja contra la carta en el aire. */
  frenar(turnoId: number): void;
  /** No jugar más en un Cafecito o tras ver las cartas de otro. */
  terminar(turnoId: number): void;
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
  const { estado, yo } = props.mesa;
  const efectos = useEfectos(estado, yo);
  const gana = estado.partida?.fase === 'finPartida' ? estado.sucesos.findLast((s) => s.tipo === 'gana') : undefined;
  return (
    // Los navegadores no dejan sonar nada antes del primer toque.
    <div style={{ display: 'contents' }} onPointerDown={sonido.activar} onKeyDown={sonido.activar}>
      <Definiciones />
      <Fondo
        sucesos={estado.sucesos}
        jugando={estado.partida?.fase !== 'finPartida' && !!estado.mano && !!estado.partida?.puestos.some((p) => p.id === yo)}
      />
      <Noche estado={estado} yo={yo} />
      <ContextoEfectos value={efectos}>
        <ContextoYo value={yo}>
          <ContextoTregua value={treguaDe(estado)}>
            <ConEmotes mesa={props.mesa}>
              <Pantalla {...props} />
            </ConEmotes>
          </ContextoTregua>
        </ContextoYo>
        <Vuelos estado={estado} yo={yo} />
        <Ganador
          fin={gana?.id ?? null}
          nombres={gana?.ganadores.map((id) => apodoDe(estado, id)) ?? []}
          gane={!!yo && !!gana?.ganadores.includes(yo)}
        />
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
        <p className="panel">
          Versión: {mesa.estado.mazoCon.expansion ? 'Expansión. Cada ataque espera 5 segundos.' : 'Básica.'}
        </p>
        <p className="panel">{mesa.estado.mazoCon.viti ? 'Se juega con Viti (una sola carta).' : 'Se juega sin Viti.'}</p>
        {tablero ? <div className={estilos.qr}>{qr}</div> : <QrPlegado>{qr}</QrPlegado>}
        <Sentarme mesa={mesa} />
        <div className={estilos.emotes}>
          <BotonEmotes conTexto />
        </div>
      </Espera>
    </div>
  );
}
