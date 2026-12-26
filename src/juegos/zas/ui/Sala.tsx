import { Espera } from './Espera';
import type { Mesa } from './mesa';
import { Partida } from './Partida';

export function Sala({ mesa, avisos }: { mesa: Mesa; avisos: string[] }) {
  const alertas = avisos.map((aviso) => (
    <p key={aviso} className="alerta" role="alert">
      {aviso}
    </p>
  ));
  return mesa.estado.partida ? <Partida mesa={mesa} alertas={alertas} /> : <Espera mesa={mesa} alertas={alertas} />;
}
