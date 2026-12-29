// El final: quién ganó, los puestos según lo avanzado y otra partida con los mismos colores.
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Confirmar } from '../../../ui/Confirmar';
import { Ganador } from '../../../ui/Ganador';
import { Marco } from '../../../ui/Marco';
import { apodoDe as apodoDeSala } from '../../../ui/textos';
import { TONOS } from '../escena/colores';
import { BASE, MAX_JUGADORES, META, MIN_JUGADORES, type Color, type Puesto } from '../motor';
import { Reglas } from './CamposDeSala';
import { Parejas } from './EsperaLudo';
import estilos from './Final.module.css';
import { Ficha } from './identidad';
import { Personas } from './Menu';
import { useTregua, type PropsDeSala } from './Sala';
import { Simbolo } from './Simbolo';
import { apodoDe, unir } from './textos';

const FICHA = ['rayo', 'corazon', 'trebol', 'luna'] as const;

interface Props {
  mesa: PropsDeSala['mesa'];
  /** Null hasta que la victoria ya se vio en el tablero. */
  orden: readonly Color[] | null;
  alertas: ReactNode;
  /** False al entrar con la partida ya terminada. */
  celebrar: boolean;
}

export function Final({ mesa, orden, alertas, celebrar }: Props) {
  const { partida, sucesos } = mesa.estado;
  // `Ganador` se monta antes de saber quién ganó: si no, no anuncia.
  const gana = celebrar && orden ? (sucesos.findLast((s) => s.tipo === 'gana')?.id ?? null) : null;
  const ganadores = orden?.slice(0, partida!.modo === 'parejas' ? 2 : 1) ?? [];
  const miColor = partida!.puestos.find((p) => p.jugadorId === mesa.yo)?.color ?? null;
  const nombres = ganadores.map((c) => apodoDe(partida!, sucesos, c));
  const gane = miColor !== null && ganadores.includes(miColor);
  return (
    <>
      {orden && <Pantalla mesa={mesa} orden={orden} alertas={alertas} nombres={nombres} gane={gane} />}
      <Ganador fin={gana} nombres={nombres} gane={gane} />
    </>
  );
}

function Pantalla({ mesa, orden, alertas, nombres, gane }: Omit<Props, 'celebrar' | 'orden'> & { orden: readonly Color[]; nombres: string[]; gane: boolean }) {
  const { estado, yo, esAnfitrion, dirigir } = mesa;
  const { partida, jugadores, anfitrionId, opciones } = estado;
  const { puestos, modo } = partida!;
  const ventana = useRef<HTMLDialogElement>(null);
  useEffect(() => ventana.current!.showModal(), []);
  const lista = useTregua(estado.sucesos.at(-1)?.id, 700);
  const conectados = jugadores.filter((j) => j.conectado).length;
  const minimo = opciones.modo === 'parejas' ? MAX_JUGADORES : MIN_JUGADORES;
  const puede = lista && conectados >= minimo;
  const enOrden = orden.flatMap((c) => puestos.filter((p) => p.color === c));
  const grupos =
    modo === 'parejas'
      ? [0, 1].map((i) => orden.slice(i * 2, i * 2 + 2).flatMap((c) => puestos.filter((p) => p.color === c))).filter((g) => g.length)
      : enOrden.map((p) => [p]);

  return (
    // Encima del tablero y sin cerrarse con Esc: de aquí se sale jugando otra o yéndose.
    <dialog ref={ventana} className={estilos.ventana} aria-labelledby="titulo-final" onCancel={(e) => e.preventDefault()}>
      <Marco className={estilos.final}>
        <h1 id="titulo-final">{gane ? '¡Ganaste!' : `¡${nombres.length > 1 ? 'Ganan' : 'Gana'} ${unir(nombres)}!`}</h1>
        {alertas}
        <ol className={estilos.puestos} aria-label="Puestos">
          {grupos.map((grupo, i) => (
            <li key={grupo[0]!.color} data-primero={i === 0 || undefined} style={{ '--jugador': TONOS[grupo[0]!.color].neon, '--i': i } as CSSProperties}>
              <span className={estilos.lugar} aria-hidden="true">
                {i + 1}
              </span>
              <span className={estilos.equipo}>
                {grupo.map((p) => (
                  <Fila key={p.color} puesto={p} animo={i === 0 ? 'feliz' : i === grupos.length - 1 ? 'triste' : 'normal'} />
                ))}
              </span>
            </li>
          ))}
        </ol>
        {opciones.modo === 'parejas' && <Parejas jugadores={jugadores.filter((j) => j.conectado)} />}
        {esAnfitrion ? (
          <>
            <button type="button" className={`principal ${estilos.otra}`} aria-disabled={!puede} onClick={() => puede && mesa.iniciar()}>
              Otra partida
            </button>
            {conectados < minimo && <p className="suave">Faltan jugadores: se necesitan al menos {minimo}.</p>}
          </>
        ) : (
          <p role="status">
            Esperando a que {jugadores.some((j) => j.id === anfitrionId) ? apodoDeSala(jugadores, anfitrionId) : 'quien creó la sala'} empiece otra partida…
          </p>
        )}
        {dirigir && (
          <details className={estilos.reglas}>
            <summary>Cambiar reglas</summary>
            <Reglas opciones={opciones} alCambiar={dirigir.cambiarOpciones} de="-final" />
          </details>
        )}
        {esAnfitrion && jugadores.some((j) => j.id !== yo) && (
          <details className={estilos.reglas}>
            <summary>Expulsar a alguien</summary>
            <Personas mesa={mesa} />
          </details>
        )}
        {esAnfitrion ? (
          <Confirmar etiqueta="Cerrar sala" pregunta="¿Cerrar la sala para todos?" alConfirmar={mesa.salir} />
        ) : (
          <button type="button" onClick={mesa.salir}>
            {jugadores.some((j) => j.id === yo) ? 'Salir de la sala' : 'Dejar de mirar'}
          </button>
        )}
      </Marco>
    </dialog>
  );
}

function Fila({ puesto, animo }: { puesto: Puesto; animo: 'feliz' | 'triste' | 'normal' }) {
  const enMeta = puesto.fichas.filter((a) => a === META).length;
  const avance = puesto.fichas.reduce((suma, a) => suma + (a - BASE), 0) / (puesto.fichas.length * (META - BASE));
  return (
    <span className={estilos.puesto} style={{ '--jugador': TONOS[puesto.color].neon } as CSSProperties}>
      <Ficha cual={FICHA[puesto.color]} animo={animo} className={estilos.ficha} />
      <b>
        {puesto.apodo} <Simbolo color={puesto.color} className={estilos.simbolo} />
      </b>
      <small>
        {enMeta} de {puesto.fichas.length} en la meta
      </small>
      <i aria-hidden="true">
        <i style={{ width: `${Math.round(avance * 100)}%` }} />
      </i>
    </span>
  );
}
