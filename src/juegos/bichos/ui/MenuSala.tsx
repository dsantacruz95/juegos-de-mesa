import type { ReactNode } from 'react';
import { Confirmar } from '../../../ui/Confirmar';
import { Dialogo } from './DetalleRival';
import type { MesaBichos } from './Sala';
import { Personas } from './Tablero';
import type { Comun } from './useMesa';

/** El menú de la partida, el mismo en las dos pantallas. */
export function MenuSala({ mesa, comun, qr, ayuda }: { mesa: MesaBichos; comun: Comun; qr?: ReactNode; ayuda?: ReactNode }) {
  const { estado } = mesa;
  const { menu, ponerMenu, conQr, ponerConQr } = comun;
  if (!menu) return null;
  return (
    <Dialogo titulo={`Sala ${estado.codigo}`} alCerrar={() => ponerMenu(false)}>
      <div className="fila">
        {mesa.esAnfitrion && (
          <button type="button" onClick={() => mesa.cerrarEntrada(estado.entradaAbierta)}>
            {estado.entradaAbierta ? 'Cerrar entrada' : 'Abrir entrada'}
          </button>
        )}
        <Confirmar
          etiqueta={mesa.esAnfitrion ? 'Cerrar sala' : 'Salir'}
          pregunta={mesa.esAnfitrion ? '¿Cerrar la sala para todos?' : '¿Salir? Tus cartas van al descarte y no podrás volver a esta partida.'}
          alConfirmar={mesa.salir}
        />
        {mesa.esAnfitrion && qr && (
          <button type="button" aria-pressed={conQr} onClick={() => ponerConQr(!conQr)}>
            Mostrar QR
          </button>
        )}
      </div>
      {conQr && qr}
      {mesa.esAnfitrion && <Personas mesa={mesa} />}
      {ayuda}
    </Dialogo>
  );
}
