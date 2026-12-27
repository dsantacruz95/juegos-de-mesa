import { Espera } from '../../../ui/Espera';
import type { Avisos } from '../../../ui/mesa';
import { Ayuda } from './Ayuda';
import type { Mesa } from './mesa';
import { Partida } from './Partida';
import { ZAS } from './textos';

export function Sala({ mesa, avisos }: { mesa: Mesa; avisos: Avisos }) {
  const alertas = avisos.map((aviso) =>
    typeof aviso === 'string' ? (
      <p key={aviso} className="alerta" role="alert">
        {aviso}
      </p>
    ) : (
      aviso
    ),
  );
  if (mesa.estado.partida) return <Partida mesa={mesa} alertas={alertas} />;
  return <Espera mesa={mesa} alertas={alertas} juego={ZAS} ayuda={<Ayuda />} />;
}
