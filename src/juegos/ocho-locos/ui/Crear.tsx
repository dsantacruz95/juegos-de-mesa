// Lo que Ocho locos pregunta al crear la sala, además de lo común.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { Crear } from '../../../ui/Crear';
import { useCuenta } from '../../../ui/cuenta';
import { Interruptor, Opciones, type Opcion } from '../../../ui/Opciones';
import type { PropsDeCrearSala } from '../../../ui/Salas';
import { transporte } from '../../../ui/servicios';
import { Carta, Reverso } from '../arte/Carta';
import { Ocho } from '../arte/Ocho';
import { OPCIONES_POR_DEFECTO, SEGUNDOS_DE_TURNO, type CartaId, type Segundos } from '../motor';
import { crearAnfitrion, type Anfitrion } from '../red/anfitrion';
import estilos from './Crear.module.css';
import { nombreDeTiempo, reglasDe } from './Parejas';

type Rol = 'juego' | 'tablero';

/** Cartas en abanico, o el dorso con `null`. */
function Abanico({ cartas }: { cartas: readonly (number | null)[] }) {
  return (
    <span className={estilos.abanico}>
      {cartas.map((carta, i) => (
        <span key={i} style={{ '--i': i - (cartas.length - 1) / 2 } as CSSProperties}>
          {carta === null ? <Reverso /> : <Carta carta={carta as CartaId} sinNombre />}
        </span>
      ))}
    </span>
  );
}

const Escena = ({ children }: { children: ReactNode }) => <span className={estilos.escena}>{children}</span>;

const ROLES: readonly Opcion<Rol>[] = [
  { valor: 'juego', texto: 'Voy a jugar', detalle: 'Aquí verás tus cartas.', dibujo: <Abanico cartas={[5, 96, 52]} /> },
  {
    valor: 'tablero',
    texto: 'Esta pantalla es el tablero',
    detalle: 'Cada quien juega en su celular.',
    dibujo: (
      <Escena>
        <span className={estilos.tele}>
          <Abanico cartas={[null, 100]} />
        </span>
      </Escena>
    ),
  },
];

const MODOS: readonly Opcion<boolean>[] = [
  {
    valor: false,
    texto: 'Todos contra todos',
    detalle: 'De 2 a 8, cada quien por lo suyo.',
    dibujo: (
      <Escena>
        <Ocho pose="furiosa" />
        <Ocho pose="contenta" />
        <Ocho pose="sorprendida" />
      </Escena>
    ),
  },
  {
    valor: true,
    texto: 'En parejas',
    detalle: '4, 6 u 8. Tu compañero va enfrente.',
    dibujo: (
      <Escena>
        <span className={estilos.pareja}>
          <Ocho pose="contenta" />
          <Ocho pose="contenta" />
        </span>
        <span className={estilos.pareja}>
          <Ocho pose="furiosa" />
          <Ocho pose="furiosa" />
        </span>
      </Escena>
    ),
  },
];

const ROBOS: readonly Opcion<boolean>[] = [
  { valor: false, texto: 'Robar una', detalle: 'Si no sirve, pasas.', dibujo: <Abanico cartas={[null]} /> },
  { valor: true, texto: 'Hasta que salga', detalle: 'Robas hasta poder jugar.', dibujo: <Abanico cartas={[null, null, null, null]} /> },
];

/** Un reloj con la porción de tiempo pintada; sin límite, el infinito. */
function Reloj({ segundos }: { segundos: Segundos }) {
  if (segundos === null) {
    return (
      <svg viewBox="0 0 100 100" fill="none" stroke="var(--tono, #ff4d6a)" strokeWidth="13" strokeLinecap="round">
        <path d="M50 50C36 28 12 28 12 50s24 22 38 0 38-22 38 0-24 22-38 0Z" />
      </svg>
    );
  }
  const angulo = (Math.min(segundos, 59.9) / 60) * 2 * Math.PI;
  const [x, y] = [50 + 34 * Math.sin(angulo), 50 - 34 * Math.cos(angulo)];
  return (
    <svg viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="44" fill="#0b0718" stroke="#f4f2ff" strokeWidth="7" />
      <path d={`M50 50V16A34 34 0 ${segundos > 30 ? 1 : 0} 1 ${x} ${y}Z`} fill="var(--tono, #ff4d6a)" />
    </svg>
  );
}

export function CrearOcho(props: PropsDeCrearSala<Anfitrion>) {
  const foto = useCuenta()?.foto ?? undefined;
  const [rol, ponerRol] = useState<Rol>('juego');
  const [opciones, poner] = useState(OPCIONES_POR_DEFECTO);
  const elegir = (cambio: Partial<typeof opciones>) => poner({ ...opciones, ...cambio });
  return (
    <Crear
      {...props}
      pideApodo={rol !== 'tablero'}
      resumen={[...reglasDe(opciones), ...(rol === 'tablero' ? ['Tablero'] : [])]}
      crear={(datos) => crearAnfitrion({ transport: transporte, opciones, foto, ...datos })}
    >
      <Opciones leyenda="¿Cómo usarás esta pantalla?" nombre="rol" valor={rol} alCambiar={ponerRol} opciones={ROLES}>
        {rol === 'tablero' && (
          <p className="suave">El tablero no juega. Déjalo encendido y a la vista. Si sale un momento, la sala espera 10 minutos.</p>
        )}
      </Opciones>
      <Opciones leyenda="¿Cómo se juega?" nombre="modo" valor={opciones.parejas} alCambiar={(parejas) => elegir({ parejas })} opciones={MODOS} />
      <Interruptor
        texto="Los +2 y +4 se suman"
        detalle="Responde con otro y que el castigo crezca hasta que alguien pague."
        dibujo={<Abanico cartas={[18, 100]} />}
        puesto={opciones.acumular}
        alCambiar={(acumular) => elegir({ acumular })}
      />
      <Opciones leyenda="Cuando no tienes qué jugar" nombre="robo" valor={opciones.hastaQueSalga} alCambiar={(hastaQueSalga) => elegir({ hastaQueSalga })} opciones={ROBOS} />
      <Opciones
        leyenda="Tiempo por turno"
        nombre="tiempo"
        corta
        valor={opciones.segundos}
        alCambiar={(segundos) => elegir({ segundos })}
        opciones={SEGUNDOS_DE_TURNO.map((valor) => ({ valor, texto: nombreDeTiempo(valor), dibujo: <Reloj segundos={valor} /> }))}
      />
    </Crear>
  );
}
