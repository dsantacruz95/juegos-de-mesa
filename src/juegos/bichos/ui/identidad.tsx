// BICHOS en las pantallas comunes: los mismos cinco bichos de las cartas. Necesitan `Definiciones` en la página.
import { juegoDe } from '../../../catalogo';
import type { CSSProperties } from 'react';
import type { Animo, Identidad } from '../../../ui/identidad';
import type { Color } from '../motor/cartas';

const Bicho = ({ color, estilo }: { color: Color; estilo?: CSSProperties }) => (
  <svg viewBox="0 0 100 100" style={estilo}>
    <use href={`#bx-bicho-${color}`} width="100" height="100" />
  </svg>
);

const SEGUN: Record<Animo, Color> = { normal: 'amarillo', feliz: 'multi', triste: 'verde', busca: 'azul' };

function Personaje({ animo }: { animo: Animo }) {
  const ojos = {
    '--parpadeo': 'bx-parpadear 4s infinite',
    '--mirada': animo === 'busca' ? 'bx-mirar 2.8s ease-in-out infinite' : 'none',
  } as CSSProperties;
  return <Bicho key={SEGUN[animo]} color={SEGUN[animo]} estilo={ojos} />;
}

export const IDENTIDAD_BICHOS: Identidad = {
  apoyo: '#ff4d6a',
  Personaje,
  piezas: (['rojo', 'amarillo', 'azul', 'verde', 'multi'] as const).map((color) => <Bicho key={color} color={color} />),
  lema: juegoDe('bichos').lema,
  salas: ['Contagio en familia', 'La cuarentena', 'Sálvese quien pueda', 'Bichos a domicilio', 'Estornudo general'],
  frases: {
    cargando: ['Despertando a los bichos…', 'Desinfectando la mesa…', 'Contando los órganos…'],
    creando: ['Barajando órganos y bichos…', 'Escondiendo las medicinas…', 'Abriendo el laboratorio…'],
    entrando: ['Poniéndote la mascarilla…', 'Tomándote la temperatura…', 'Colándote en el laboratorio…'],
  },
  consejos: [
    'Gana quien junte primero cuatro órganos sanos de distinto color.',
    'Con dos medicinas, un órgano queda inmune: ya no le pasa nada.',
    'Un segundo bicho destruye el órgano que ya estaba infectado.',
    '¿Malas cartas? Descarta las que quieras y roba otras.',
    'El multicolor combina con todos, para bien y para mal.',
    'Guarda una medicina: nunca sabes quién va a estornudar.',
  ],
};
