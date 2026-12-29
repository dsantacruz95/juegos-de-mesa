// Lo que BICHOS pregunta al crear la sala, además de lo común.
import type { ReactNode } from 'react';
import { Interruptor, Opciones, type Opcion } from '../../../ui/Opciones';
import { SEGUNDOS_DE_TURNO, type OpcionesDeMazo, type Segundos } from '../motor';
import { nombreDeTiempo } from './textos';

export type Rol = 'juego' | 'tablero';

const Lienzo = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 160 100">{children}</svg>;

/** Un dibujo de las cartas: `x`, `y` y el lado. */
const Pieza = ({ id, x, y, lado, giro = 0 }: { id: string; x: number; y: number; lado: number; giro?: number }) => (
  <g transform={`rotate(${giro} ${x + lado / 2} ${y + lado / 2})`}>
    <use href={`#bx-${id}`} x={x} y={y} width={lado} height={lado} />
  </g>
);

const Naipe = ({ id, x, giro, color }: { id: string; x: number; giro: number; color: string }) => (
  <g transform={`rotate(${giro} ${x + 23} 130)`}>
    <rect x={x} y="14" width="46" height="66" rx="8" fill="#f4f2ff" stroke={color} strokeWidth="4" />
    <use href={`#bx-${id}`} x={x + 5} y="29" width="36" height="36" />
  </g>
);

const ROLES: readonly Opcion<Rol>[] = [
  {
    valor: 'juego',
    texto: 'Voy a jugar',
    detalle: 'Aquí verás tus cartas.',
    dibujo: (
      <Lienzo>
        <Naipe id="organo-rojo" x={30} giro={-20} color="#ff4d6a" />
        <Naipe id="bicho-verde" x={57} giro={0} color="#6bdc2a" />
        <Naipe id="organo-azul" x={84} giro={20} color="#2f9bf0" />
      </Lienzo>
    ),
  },
  {
    valor: 'tablero',
    texto: 'Esta pantalla es el tablero',
    detalle: 'Cada quien juega en su celular.',
    dibujo: (
      <Lienzo>
        <rect x="24" y="8" width="112" height="70" rx="9" fill="#0b0718" stroke="#f4f2ff" strokeWidth="5" />
        <path d="M58 94h44M80 80v13" stroke="#f4f2ff" strokeWidth="6" strokeLinecap="round" />
        <Pieza id="organo-rojo" x={33} y={26} lado={32} />
        <Pieza id="organo-verde" x={64} y={26} lado={32} />
        <Pieza id="organo-amarillo" x={95} y={26} lado={32} />
      </Lienzo>
    ),
  },
];

const VERSIONES: readonly Opcion<boolean>[] = [
  {
    valor: false,
    texto: 'Básica',
    detalle: 'El juego de siempre.',
    dibujo: (
      <Lienzo>
        <Pieza id="organo-rojo" x={22} y={10} lado={70} giro={-8} />
        <Pieza id="bicho-azul" x={78} y={26} lado={66} giro={8} />
      </Lienzo>
    ),
  },
  {
    valor: true,
    texto: 'Expansión',
    detalle: '33 cartas más, con bichos mutantes, megamedicinas, Riñón robot y Burbuja para defenderte. Cada ataque espera 5 segundos.',
    dibujo: (
      <Lienzo>
        <Pieza id="organo-gris" x={6} y={18} lado={66} giro={-8} />
        <Pieza id="burbuja" x={96} y={24} lado={60} giro={8} />
        <Pieza id="bicho-rojo-fuerte" x={44} y={8} lado={76} />
      </Lienzo>
    ),
  },
];

/** Un reloj con la porción de tiempo pintada; sin límite, el infinito. */
function Reloj({ segundos }: { segundos: Segundos }) {
  if (segundos === null) {
    return (
      <svg viewBox="0 0 100 100" fill="none" stroke="var(--tono, #b6ff3b)" strokeWidth="13" strokeLinecap="round">
        <path d="M50 50C36 28 12 28 12 50s24 22 38 0 38-22 38 0-24 22-38 0Z" />
      </svg>
    );
  }
  const angulo = (Math.min(segundos, 89.9) / 90) * 2 * Math.PI;
  const [x, y] = [50 + 34 * Math.sin(angulo), 50 - 34 * Math.cos(angulo)];
  return (
    <svg viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="44" fill="#0b0718" stroke="#f4f2ff" strokeWidth="7" />
      <path d={`M50 50V16A34 34 0 ${segundos > 45 ? 1 : 0} 1 ${x} ${y}Z`} fill="var(--tono, #b6ff3b)" />
    </svg>
  );
}

interface Props {
  /** Null mientras no se elija. */
  rol: Rol | null;
  alCambiarRol: (rol: Rol) => void;
  segundos: Segundos;
  alCambiarSegundos: (segundos: Segundos) => void;
  mazoCon: OpcionesDeMazo;
  alCambiarMazo: (mazoCon: OpcionesDeMazo) => void;
}

export function RolYTiempo({ rol, alCambiarRol, segundos, alCambiarSegundos, mazoCon, alCambiarMazo }: Props) {
  return (
    <>
      <Opciones leyenda="¿Cómo usarás esta pantalla?" nombre="rol" valor={rol} alCambiar={alCambiarRol} opciones={ROLES}>
        {rol === 'tablero' && (
          <p className="suave">El tablero no juega. Déjalo encendido y a la vista. Si sale un momento, la sala espera 10 minutos; si se cierra, puedes retomarla en menos de 1 hora.</p>
        )}
      </Opciones>
      <Opciones
        leyenda="Versión"
        nombre="version"
        valor={mazoCon.expansion}
        alCambiar={(expansion) => alCambiarMazo({ ...mazoCon, expansion })}
        opciones={VERSIONES}
      />
      <Opciones
        leyenda="Tiempo por turno"
        nombre="tiempo"
        corta
        valor={segundos}
        alCambiar={alCambiarSegundos}
        opciones={SEGUNDOS_DE_TURNO.map((valor) => ({ valor, texto: nombreDeTiempo(valor), dibujo: <Reloj segundos={valor} /> }))}
      />
      <Interruptor
        texto="Incluir a Viti"
        detalle="Hay una sola en todo el mazo. Shhh, Viti duerme: se va un bicho de tu cuerpo y nadie puede atacar a nadie hasta tu próximo turno."
        dibujo={
          <svg viewBox="0 0 100 100">
            <use href={mazoCon.viti ? '#bx-viti-duerme' : '#bx-emote-viti-llora'} width="100" height="100" />
          </svg>
        }
        puesto={mazoCon.viti}
        alCambiar={(viti) => alCambiarMazo({ ...mazoCon, viti })}
      />
    </>
  );
}
