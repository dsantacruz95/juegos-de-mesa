// Lo que se ve mientras algo tarda: las piezas del juego haciendo la ola y lo que anda haciendo el personaje.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import estilos from './Cargando.module.css';
import { useMedia, useTurno } from './ganchos';
import { useMarca, type Identidad } from './identidad';
import { Figura, Marco } from './Marco';
import { Titulo } from './Titulo';

/** Pasado este rato, conviene decir qué hacer. */
const TARDA_MS = 7_000;

type Momento = keyof Identidad['frases'];

/** Frases que se turnan. Son adorno: lo que pasa de verdad se dice aparte, para todos. */
export function Frases({ momento }: { momento: Momento }) {
  const lista = useMarca().frases[momento];
  const [inicio] = useState(() => Math.floor(Math.random() * lista.length));
  const [turno] = useTurno(2_600, useMedia('(prefers-reduced-motion: reduce)'), inicio);
  return (
    <span key={turno} className={estilos.frase} aria-hidden="true">
      {lista[turno % lista.length]}
    </span>
  );
}

export function Ola({ className = '' }: { className?: string }) {
  const { piezas } = useMarca();
  return (
    <span className={`${estilos.ola} ${className}`} aria-hidden="true">
      {piezas.slice(0, 5).map((pieza, i) => (
        <span key={i} style={{ '--i': i } as CSSProperties}>
          {pieza}
        </span>
      ))}
    </span>
  );
}

/** Cuándo empezó la espera que está en pantalla. */
let enCurso: number | null = null;

/** Cuánto se lleva esperando. Una carga detrás de otra es, para quien mira, una sola. */
function useEspera() {
  const [desde] = useState(() => enCurso ?? performance.now());
  const [llevaba] = useState(() => performance.now() - desde);
  useEffect(() => {
    enCurso = desde;
    return () => void (enCurso = null);
  }, [desde]);
  return llevaba;
}

function useTarda(llevaba: number) {
  const [tarda, poner] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => poner(true), TARDA_MS - llevaba);
    return () => clearTimeout(id);
  }, [llevaba]);
  return tarda;
}

interface Props {
  momento: Momento;
  /** Título de la pantalla; sin él, `estado` se lee como aviso y no hay a qué llevar el foco. */
  titulo?: string;
  estado?: string;
  /** Qué hacer si tarda. */
  siTarda?: string;
  /** Algo más concreto que contar, en lugar de las frases. */
  children?: ReactNode;
  acciones?: ReactNode;
}

/** El personaje está desde el principio; lo que se lee aparece a los 300 ms, para que una carga corta no parpadee. */
export function Cargando({ momento, titulo, estado, siTarda, children, acciones }: Props) {
  const llevaba = useEspera();
  const tarda = useTarda(llevaba);
  return (
    <Marco className={estilos.pagina}>
      <div className={estilos.centro}>
        <Figura animo="busca" className={estilos.figura} />
        <div className={estilos.demora} style={{ animationDelay: `${300 - llevaba}ms` }}>
          <Ola />
          {titulo && <Titulo className={estilos.titulo}>{titulo}</Titulo>}
          {children ?? (
            <p className={estilos.linea}>
              <Frases momento={momento} />
            </p>
          )}
          <p role="status" className={titulo && !(tarda && siTarda) ? 'oculto' : 'suave'}>
            {tarda && siTarda ? siTarda : estado}
          </p>
          {acciones && <div className={estilos.acciones}>{acciones}</div>}
        </div>
      </div>
    </Marco>
  );
}
