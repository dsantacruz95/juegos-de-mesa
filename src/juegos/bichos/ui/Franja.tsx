// La mesa del celular: el mazo, la última jugada y lo que hay arriba del descarte.
import { Carta, Reverso } from '../arte/Carta';
import { nombreDeCarta } from '../arte/nombres';
import { cartaDe } from '../motor';
import estilos from './Partida.module.css';
import { Registro } from './Registro';
import type { MesaBichos } from './Sala';

export function Franja({ mesa, ultimo }: { mesa: MesaBichos; ultimo: string }) {
  const { mazo, descarte } = mesa.estado.partida!;
  const { arriba, total } = descarte;
  return (
    <div className={estilos.franja} data-ancla="franja">
      <figure className={estilos.pila}>
        <span className={mazo > 1 ? estilos.grueso : undefined} data-ancla="mazo">
          {mazo > 0 ? <Reverso /> : <span className={estilos.vacia} />}
        </span>
        <figcaption>
          Mazo <b>{mazo}</b>
        </figcaption>
      </figure>
      <Registro mesa={mesa} ultimo={ultimo} />
      <figure className={estilos.pila}>
        <span data-ancla="descarte">
          {arriba !== null ? <Carta carta={arriba} nombre={`Arriba del descarte: ${nombreDeCarta(cartaDe(arriba))}`} /> : <span className={estilos.vacia} />}
        </span>
        <figcaption>
          Descarte <b>{total}</b>
        </figcaption>
      </figure>
    </div>
  );
}
