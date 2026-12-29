// Cómo se dice cada cosa. Lo leen la pantalla, el lector y la narración.
import { cartaDe, type CartaId, type Color } from '../motor';

export const COLOR: Record<Color, { nombre: string; simbolo: string }> = {
  fucsia: { nombre: 'Fucsia', simbolo: 'rayo' },
  cian: { nombre: 'Cian', simbolo: 'gota' },
  lima: { nombre: 'Lima', simbolo: 'hoja' },
  ambar: { nombre: 'Ámbar', simbolo: 'estrella' },
};

export function nombreDeCarta(id: CartaId): string {
  const carta = cartaDe(id);
  switch (carta.tipo) {
    case 'loco':
      return '8 loco';
    case 'loco4':
      return '8 loco más 4';
    case 'numero':
      return `${carta.valor} ${COLOR[carta.color].nombre}`;
    default:
      return `${{ mas2: 'Más 2', salta: 'Salta', vuelta: 'Vuelta' }[carta.tipo]} ${COLOR[carta.color].nombre}`;
  }
}
