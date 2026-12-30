// Lo que Trivia suma al formulario de crear sala. Las reglas se vuelven a ofrecer, a quien dirige, en la espera y al final.
import { useState } from 'react';
import { Opciones, Reloj, type Opcion } from '../../../ui/Opciones';
import { BANDA } from '../materias';
import { DE_SIEMPRE, METAS, SEGUNDOS, type Opciones as DeTrivia } from '../motor';
import { MATERIAS } from '../preguntas/tipos';
import { RuletaConCara } from './identidad';
import { Personaje } from './Personaje';
import { DURACION, EQUIPOS, nombreDeMeta, nombreDeModo } from './textos';

const JUEGA: readonly Opcion<boolean>[] = [
  { valor: true, texto: 'Voy a jugar', detalle: 'Giras y respondes desde aquí.', dibujo: <RuletaConCara animo="feliz" /> },
  {
    valor: false,
    texto: 'Esta pantalla es el tablero',
    detalle: 'Para la tele o la compu que todos miran.',
    dibujo: (
      <svg viewBox="0 0 100 100" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="12" width="88" height="62" rx="9" fill="#0d0b20" stroke="#22e6ff" strokeWidth="5" />
        <path d="M34 90h32M50 76v12" stroke="#f4f2ff" strokeWidth="6" />
        <path d="M41 36a9 9 0 1 1 13 8q-4 2-4 7M50 60v.1" fill="none" stroke="#ff9a3c" strokeWidth="6" />
      </svg>
    ),
  },
];

/** Una bolita por equipo, en ronda. */
const bolitas = (colores: readonly string[]) => (
  <svg viewBox="0 0 100 100" stroke="#f4f2ff" strokeWidth="4">
    {colores.map((color, i) => {
      const a = (i / colores.length) * 2 * Math.PI - Math.PI / 2;
      return <circle key={color} cx={50 + 27 * Math.cos(a)} cy={50 + 27 * Math.sin(a)} r={colores.length > 4 ? 13 : 18} fill={color} />;
    })}
  </svg>
);

const MODOS: readonly Opcion<number>[] = [
  { valor: 0, texto: 'Todos contra todos', detalle: 'Cada quien por su banda.', dibujo: bolitas(MATERIAS.map((m) => BANDA[m].color)) },
  ...[2, 3, 4].map((n) => ({
    valor: n,
    texto: `${n} equipos`,
    ...(n === 2 ? { detalle: 'Se ponen de acuerdo: vale lo más votado.' } : {}),
    dibujo: bolitas(EQUIPOS.slice(0, n).map((e) => e.color)),
  })),
];

const cabezas = (cuantas: number) => (
  <svg viewBox="0 0 100 100">
    {MATERIAS.slice(0, cuantas).map((m, i) => (
      <svg key={m} x={cuantas > 4 ? (i % 3) * 32 + (i === 6 ? 34 : 2) : (i % 2) * 47 + 4} y={cuantas > 4 ? Math.floor(i / 3) * 33 + 1 : Math.floor(i / 2) * 48 + 3} width={cuantas > 4 ? 32 : 45} height={cuantas > 4 ? 32 : 45}>
        <Personaje de={m} />
      </svg>
    ))}
  </svg>
);

const PARTIDAS: readonly Opcion<DeTrivia['meta']>[] = METAS.map((valor) => ({
  valor,
  texto: valor === 7 ? 'Completa' : 'Corta',
  detalle: `${valor} personajes, ${DURACION[valor]}.`,
  dibujo: cabezas(valor),
}));

const TIEMPOS: readonly Opcion<DeTrivia['segundos']>[] = [...SEGUNDOS]
  .sort((a, b) => a - b)
  .map((valor) => ({ valor, texto: `${valor} segundos`, dibujo: <Reloj segundos={valor} vuelta={60} /> }));

export function Reglas({ opciones, alCambiar, de = '' }: { opciones: DeTrivia; alCambiar: (opciones: DeTrivia) => void; de?: string }) {
  return (
    <>
      <Opciones leyenda="¿Cómo juegan?" nombre={`equipos${de}`} valor={opciones.equipos} alCambiar={(equipos) => alCambiar({ ...opciones, equipos })} opciones={MODOS} />
      <Opciones leyenda="¿Qué partida?" nombre={`meta${de}`} valor={opciones.meta} alCambiar={(meta) => alCambiar({ ...opciones, meta })} opciones={PARTIDAS} />
      <Opciones
        leyenda="Tiempo para responder"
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
  const [opciones, elegir] = useState<DeTrivia>(DE_SIEMPRE);
  return {
    pideApodo: juega,
    opciones,
    resumen: [
      nombreDeModo(opciones),
      nombreDeMeta(opciones.meta),
      `${opciones.segundos} s por pregunta`,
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
