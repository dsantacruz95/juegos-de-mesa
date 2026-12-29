// Modo mesa: un solo equipo al centro, sin sala, sin internet y sin cuenta.
import { useState, type CSSProperties } from 'react';
import { Titulo } from '../../../ui/Titulo';
import { TONOS } from '../escena/colores';
import type { EstadoLudo } from '../motor';
import { Fondo } from '../ui/Fondo';
import { PartidaMesa } from '../ui/PartidaMesa';
import estilos from './Mesa.module.css';
import { Muneco } from './Muneco';
import { armadoDe, borrarPartida, crearPartida, guardarPartida, leerPartida, type Armado } from './partida';
import { Preparacion } from './Preparacion';

type Vista =
  | { tipo: 'preparar'; armado: Armado | null }
  | { tipo: 'retomar'; estado: EstadoLudo }
  | { tipo: 'partida'; estado: EstadoLudo; n: number };

function alEntrar(): Vista {
  const estado = leerPartida();
  if (!estado) return { tipo: 'preparar', armado: null };
  // Terminada, se vuelve a ver quién ganó; a medias, se pregunta.
  return estado.partida!.fase === 'finPartida' ? { tipo: 'partida', estado, n: 0 } : { tipo: 'retomar', estado };
}

export default function Mesa({ alVolver }: { alVolver: () => void }) {
  const [vista, ir] = useState(alEntrar);

  const empezar = (armado: Armado) => {
    const estado = crearPartida(armado);
    guardarPartida(estado);
    ir({ tipo: 'partida', estado, n: vista.tipo === 'partida' ? vista.n + 1 : 0 });
  };

  if (vista.tipo === 'partida') {
    const armado = () => armadoDe(vista.estado);
    return (
      <PartidaMesa
        key={vista.n}
        inicial={vista.estado}
        alCambiar={guardarPartida}
        alRepetir={() => empezar(armado())}
        alArmar={() => {
          borrarPartida();
          ir({ tipo: 'preparar', armado: armado() });
        }}
        alSalir={alVolver}
      />
    );
  }

  return (
    <>
      <Fondo turno={null} />
      {vista.tipo === 'preparar' ? (
        <Preparacion inicial={vista.armado} alEmpezar={empezar} alVolver={alVolver} />
      ) : (
        <Retomar
          estado={vista.estado}
          alSeguir={() => ir({ tipo: 'partida', estado: vista.estado, n: 0 })}
          // Lo guardado no se borra hasta que empiece otra: se puede volver atrás.
          alNueva={() => ir({ tipo: 'preparar', armado: armadoDe(vista.estado) })}
          alVolver={alVolver}
        />
      )}
    </>
  );
}

function Retomar({ estado, alSeguir, alNueva, alVolver }: { estado: EstadoLudo; alSeguir: () => void; alNueva: () => void; alVolver: () => void }) {
  const { puestos, turno } = estado.partida!;
  const leToca = puestos.find((p) => p.color === turno!.color)!;
  return (
    <main className={estilos.retomar}>
      <Titulo>¡Quedó a medias!</Titulo>
      <ul>
        {puestos.map(({ color, apodo }) => (
          <li key={color} data-turno={color === leToca.color || undefined} style={{ '--jugador': TONOS[color].neon } as CSSProperties}>
            <Muneco color={color} />
            <span>{apodo}</span>
          </li>
        ))}
      </ul>
      <p>
        Le toca a <b style={{ color: TONOS[leToca.color].neon }}>{leToca.apodo}</b>.
      </p>
      <button type="button" className="principal" onClick={alSeguir}>
        Seguir la partida
      </button>
      <button type="button" onClick={alNueva}>
        Nueva
      </button>
      <button type="button" onClick={alVolver}>
        Volver
      </button>
    </main>
  );
}
