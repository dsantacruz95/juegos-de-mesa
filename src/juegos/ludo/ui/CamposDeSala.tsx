// Lo que Ludo suma al formulario de crear sala. Las reglas se vuelven a ofrecer, a quien dirige, en la espera y al final.
import { useState } from 'react';
import { Opciones, Reloj, type Opcion } from '../../../ui/Opciones';
import { SEGUNDOS_DE_TURNO, SEGUNDOS_POR_DEFECTO, type Largo, type Modo, type Opciones as DeLudo, type Segundos } from '../motor';
import { Ficha } from './identidad';
import { DURACION } from './textos';

export const NOMBRE_DE_MODO: Record<Modo, string> = { todos: 'Todos contra todos', parejas: 'En parejas' };
export const NOMBRE_DE_LARGO: Record<Largo, string> = { rapido: 'Rápido', clasico: 'Clásico' };
export const nombreDeTiempo = (s: Segundos) => (s === null ? 'Sin límite' : `${s} s por turno`);

const JUEGA: readonly Opcion<boolean>[] = [
  { valor: true, texto: 'Voy a jugar', detalle: 'Con tu casa y tu dado.', dibujo: <Ficha cual="rayo" animo="feliz" /> },
  {
    valor: false,
    texto: 'Esta pantalla es el tablero',
    detalle: 'Para la tele o la compu que todos miran.',
    dibujo: (
      <svg viewBox="0 0 100 100" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="12" width="88" height="62" rx="9" fill="#0d0b20" stroke="#22e6ff" strokeWidth="5" />
        <path d="M34 90h32M50 76v12" stroke="#f4f2ff" strokeWidth="6" />
        <rect x="31" y="22" width="18" height="18" rx="4" fill="#ff3bb0" />
        <rect x="51" y="22" width="18" height="18" rx="4" fill="#8ee21c" />
        <rect x="31" y="46" width="18" height="18" rx="4" fill="#22b8ff" />
        <rect x="51" y="46" width="18" height="18" rx="4" fill="#ff9a1f" />
      </svg>
    ),
  },
];

const MODOS: readonly Opcion<Modo>[] = [
  {
    valor: 'todos',
    texto: NOMBRE_DE_MODO.todos,
    detalle: 'Cada quien por su lado.',
    dibujo: (
      <svg viewBox="0 0 100 100">
        {[['#22b8ff', 4, 4], ['#ff3bb0', 56, 4], ['#8ee21c', 4, 56], ['#ff9a1f', 56, 56]].map(([color, x, y]) => (
          <rect key={color} x={x} y={y} width="40" height="40" rx="12" fill={color as string} />
        ))}
        <path d="M50 24 76 50 50 76 24 50Z" fill="#f4f2ff" />
      </svg>
    ),
  },
  {
    valor: 'parejas',
    texto: NOMBRE_DE_MODO.parejas,
    detalle: 'Entre 4: el de enfrente es tu pareja.',
    dibujo: (
      <svg viewBox="0 0 100 100" strokeLinecap="round">
        <path d="M24 76 76 24" stroke="#22b8ff" strokeWidth="9" strokeDasharray="1 15" />
        <path d="M24 24 76 76" stroke="#ff3bb0" strokeWidth="9" strokeDasharray="1 15" />
        {[['#22b8ff', 22, 78], ['#ff3bb0', 22, 22], ['#22b8ff', 78, 22], ['#ff3bb0', 78, 78]].map(([color, x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="18" fill={color as string} stroke="#f4f2ff" strokeWidth="4" />
        ))}
      </svg>
    ),
  },
];

const fichas = (cuantas: number) => (
  <svg viewBox="0 0 100 100">
    {Array.from({ length: cuantas }, (_, i) => {
      const x = cuantas === 2 ? 28 + i * 44 : 28 + (i % 2) * 44;
      const y = cuantas === 2 ? 50 : 27 + Math.floor(i / 2) * 46;
      return <circle key={i} cx={x} cy={y} r="19" fill="#ffc93b" stroke="#f4f2ff" strokeWidth="5" />;
    })}
  </svg>
);

const LARGOS: readonly Opcion<Largo>[] = [
  { valor: 'rapido', texto: NOMBRE_DE_LARGO.rapido, detalle: `2 fichas, ${DURACION.rapido}.`, dibujo: fichas(2) },
  { valor: 'clasico', texto: NOMBRE_DE_LARGO.clasico, detalle: `4 fichas, ${DURACION.clasico}.`, dibujo: fichas(4) },
];

const TIEMPOS: readonly Opcion<Segundos>[] = SEGUNDOS_DE_TURNO.map((valor) => ({
  valor,
  texto: valor === null ? 'Sin límite' : `${valor} segundos`,
  dibujo: <Reloj segundos={valor} vuelta={30} />,
}));

export function Reglas({ opciones, alCambiar, de = '' }: { opciones: DeLudo; alCambiar: (opciones: DeLudo) => void; de?: string }) {
  return (
    <>
      <Opciones leyenda="¿Cómo juegan?" nombre={`modo${de}`} valor={opciones.modo} alCambiar={(modo) => alCambiar({ ...opciones, modo })} opciones={MODOS} />
      <Opciones leyenda="¿Qué partida?" nombre={`largo${de}`} valor={opciones.largo} alCambiar={(largo) => alCambiar({ ...opciones, largo })} opciones={LARGOS} />
      <Opciones
        leyenda="Tiempo por turno"
        nombre={`segundos${de}`}
        corta
        valor={opciones.segundos}
        alCambiar={(segundos) => alCambiar({ ...opciones, segundos })}
        opciones={TIEMPOS}
      />
    </>
  );
}

export function useCamposDeSala() {
  const [juega, ponerJuega] = useState(true);
  const [opciones, elegir] = useState<DeLudo>({ modo: 'todos', largo: 'rapido', segundos: SEGUNDOS_POR_DEFECTO });
  return {
    pideApodo: juega,
    opciones,
    resumen: [
      NOMBRE_DE_MODO[opciones.modo],
      NOMBRE_DE_LARGO[opciones.largo],
      nombreDeTiempo(opciones.segundos),
      ...(juega ? [] : ['Esta pantalla es el tablero']),
    ],
    campos: (
      <>
        <Opciones leyenda="¿Cómo usarás esta pantalla?" nombre="juega" valor={juega} alCambiar={ponerJuega} opciones={JUEGA} />
        <Reglas opciones={opciones} alCambiar={elegir} />
      </>
    ),
  };
}
