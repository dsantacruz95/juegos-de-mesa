// El muñequito de cada color, para las pantallas sin escena: el mismo personaje de las pantallas comunes.
import type { Color } from '../motor';
import { Ficha } from '../ui/identidad';

const DE = ['rayo', 'corazon', 'trebol', 'luna'] as const;

export const Muneco = ({ color, className }: { color: Color; className?: string }) => <Ficha cual={DE[color]} animo="normal" className={className} />;
