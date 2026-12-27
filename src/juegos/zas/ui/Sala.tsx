import { Espera } from '../../../ui/Espera';
import { Ayuda } from './Ayuda';
import type { Mesa } from './mesa';
import { Partida } from './Partida';
import { ZAS } from './textos';

export function Sala({ mesa, avisos }: { mesa: Mesa; avisos: string[] }) {
  const alertas = avisos.map((aviso) => (
    <p key={aviso} className="alerta" role="alert">
      {aviso}
    </p>
  ));
  if (mesa.estado.partida) return <Partida mesa={mesa} alertas={alertas} />;
  return <Espera mesa={mesa} alertas={alertas} juego={ZAS} ayuda={<Ayuda />} />;
}
