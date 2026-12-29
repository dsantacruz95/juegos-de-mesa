import type { ReactNode } from 'react';
import { Espera } from '../../../ui/Espera';
import { Ganador } from '../../../ui/Ganador';
import type { Avisos } from '../../../ui/mesa';
import { Ayuda } from './Ayuda';
import type { Mesa } from './mesa';
import { Partida } from './Partida';
import { apodoDe, ZAS } from './textos';

export function Sala({ mesa, avisos, qr }: { mesa: Mesa; avisos: Avisos; qr?: ReactNode }) {
  const alertas = avisos.map((aviso) =>
    typeof aviso === 'string' ? (
      <p key={aviso} className="alerta" role="alert">
        {aviso}
      </p>
    ) : (
      aviso
    ),
  );
  const { partida, sucesos, jugadores } = mesa.estado;
  const gana = partida?.fase === 'finPartida' ? sucesos.findLast((s) => s.tipo === 'gana_partida') : undefined;
  return (
    <>
      {partida ? (
        <Partida mesa={mesa} alertas={alertas} />
      ) : (
        <Espera mesa={mesa} alertas={alertas} juego={ZAS} ayuda={<Ayuda />} qr={qr} />
      )}
      <Ganador
        fin={gana?.id ?? null}
        nombres={gana ? [apodoDe(jugadores, gana.jugadorId)] : []}
        gane={gana?.jugadorId === mesa.yo}
      />
    </>
  );
}
