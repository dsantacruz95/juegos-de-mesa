// La pantalla de quien dirige la sala: su pestaña es la que manda.
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { guardarAsiento, olvidarAsiento } from '../sala/asiento';
import type { AnfitrionDeSala, VistaDeSala } from '../sala/nucleo/anfitrion';
import { Faltan } from './Ausencia';
import { Aviso } from './Aviso';
import { marcarDirige } from './dirige';
import type { Avisos, MesaDeSala, TiposDeSala } from './mesa';
import { recuperarConexion, soltarConexion } from './servicios';

/** Con la partida en curso y este tiempo oculta, un celular suelta la conexión para que otro siga. */
const SOLTAR_MS = 3_000;
/** Un corte más corto, como el de tomar el mando, no se cuenta. */
const AVISAR_CORTE_MS = 2_000;

export interface Propia<T extends TiposDeSala, J> {
  /** Publica la sala en el lobby y devuelve cómo dejar de hacerlo. */
  anunciar: (anfitrion: AnfitrionDeSala<T>) => () => void;
  /** Lo que la mesa suma para jugar; `avisar` lleva el motivo de una jugada negada a `alNegado`. */
  jugadas: (anfitrion: AnfitrionDeSala<T>, avisar: (motivo: T['negado'] | null) => void) => J;
  negados: Record<T['negado'], string>;
  /** Otra página dirige ahora la sala. `apodo` vacío: esta pantalla no jugaba. */
  alRelevada: (apodo: string) => void;
  alSalir: () => void;
}

/** La mesa de quien dirige, o por qué dejó de hacerlo. Null mientras no se dirija. */
export function usePropia<T extends TiposDeSala, J>(
  anfitrion: AnfitrionDeSala<T> | null,
  { anunciar, jugadas, negados, alRelevada, alSalir }: Propia<T, J>,
) {
  const [leida, poner] = useState<{ de: AnfitrionDeSala<T>; vista: VistaDeSala<T['vista']> } | null>(null);
  const [problema, ponerProblema] = useState('');
  const [sinSenal, ponerSinSenal] = useState(false);
  const relevada = useRef<AnfitrionDeSala<T> | null>(null);
  const vista = !anfitrion ? null : leida?.de === anfitrion ? leida.vista : anfitrion.vista();

  useEffect(() => {
    if (!anfitrion) return;
    const { codigo, jugadores, anfitrionId } = anfitrion.vista().estado;
    const apodo = jugadores.find((j) => j.id === anfitrionId)?.apodo ?? '';
    // Para volver solo a dirigirla tras una recarga, o desde el enlace.
    marcarDirige(codigo, true);
    guardarAsiento(codigo, { apodo });
    const dejar = anfitrion.observar((v) => {
      poner({ de: anfitrion, vista: v });
      if (!v.terminada) return;
      marcarDirige(codigo, false);
      if (v.terminada === 'relevada' && relevada.current !== anfitrion) {
        relevada.current = anfitrion;
        alRelevada(apodo);
      }
    });
    const dejarDeAnunciar = anunciar(anfitrion);
    return () => {
      dejar();
      dejarDeAnunciar();
    };
  }, [anfitrion]);

  // En un celular, otro puede seguir dirigiendo sin esperar a que el sistema congele esta página.
  useEffect(() => {
    if (!anfitrion || !matchMedia('(pointer: coarse)').matches) return;
    let plazo: ReturnType<typeof setTimeout> | undefined;
    let suelta = false;
    const volver = () => {
      clearTimeout(plazo);
      if (suelta) recuperarConexion();
      suelta = false;
    };
    const revisar = () => {
      if (document.visibilityState !== 'hidden') return volver();
      clearTimeout(plazo);
      plazo = setTimeout(() => {
        const { partida } = anfitrion.vista().estado;
        if (!partida || partida.fase === 'finPartida') return;
        suelta = true;
        soltarConexion();
      }, SOLTAR_MS);
    };
    document.addEventListener('visibilitychange', revisar);
    return () => {
      document.removeEventListener('visibilitychange', revisar);
      volver();
    };
  }, [anfitrion]);

  const cortada = vista !== null && !vista.senalActiva;
  useEffect(() => {
    if (!cortada) return ponerSinSenal(false);
    const id = setTimeout(() => ponerSinSenal(true), AVISAR_CORTE_MS);
    return () => clearTimeout(id);
  }, [cortada]);

  const acciones = useMemo(() => {
    if (!anfitrion) return null;
    const oyentes = new Set<(motivo: T['negado']) => void>();
    const avisar = (motivo: T['negado'] | null) => {
      if (motivo) for (const f of oyentes) f(motivo);
    };
    return {
      ...jugadas(anfitrion, avisar),
      tiempo: () => anfitrion.tiempoAnfitrion(),
      emotear: (n: number) => anfitrion.emotear(n),
      alEmote: (f: (de: string, n: number) => void) => anfitrion.alEmote(f),
      alNegado: (f: (motivo: T['negado']) => void) => {
        oyentes.add(f);
        return () => void oyentes.delete(f);
      },
      iniciar: () => {
        const motivo = anfitrion.iniciar();
        ponerProblema(motivo ? negados[motivo] : '');
      },
      expulsar: (jugadorId: string) => anfitrion.expulsar(jugadorId),
      cerrarEntrada: (cerrada: boolean) => anfitrion.cerrarEntrada(cerrada),
    };
  }, [anfitrion]);

  if (!anfitrion || !vista || !acciones) return null;
  const mesa: MesaDeSala<T['vista'], T['negado']> & J = {
    ...acciones,
    estado: vista.estado,
    // Un tablero dirige la sala sin estar entre quienes juegan.
    yo: vista.estado.jugadores.some((j) => j.id === anfitrion.anfitrionId) ? anfitrion.anfitrionId : null,
    esAnfitrion: true,
    salir: () => {
      anfitrion.cerrar();
      olvidarAsiento(vista.estado.codigo);
      alSalir();
    },
  };
  const { partida, jugadores } = vista.estado;
  const faltan =
    partida && partida.fase !== 'finPartida' ? jugadores.filter((j) => vista.faltan.includes(j.id)) : [];
  const avisos: Avisos = [
    faltan.length > 0 && <Faltan key="faltan" jugadores={faltan} alSeguir={() => anfitrion.seguir()} />,
    sinSenal && 'Sin conexión con el servicio de salas. Reintentando; mientras tanto nadie puede entrar.',
    vista.claveBloqueadaHasta !== null && 'Hubo muchos intentos con una clave equivocada: las entradas con clave se pausan un minuto.',
    problema,
  ].filter((a): a is string | ReactElement => !!a);
  return { terminada: vista.terminada, mesa, avisos };
}

/** Lo que se ve cuando esta página ya no dirige. */
export function Terminada({ motivo, alSalir }: { motivo: NonNullable<VistaDeSala<unknown>['terminada']>; alSalir: () => void }) {
  return (
    <Aviso
      titulo={motivo === 'relevada' ? 'La sala sigue' : 'La sala terminó'}
      objeto={motivo === 'relevada' ? 'pantallas' : motivo === 'suspendida' ? 'reloj' : 'mano'}
      animo={motivo === 'suspendida' ? 'triste' : 'normal'}
      texto={
        motivo === 'relevada'
          ? 'Ahora la dirige otra pantalla.'
          : motivo === 'suspendida'
            ? 'La sala venció: este equipo estuvo fuera más de una hora. Puedes crear otra.'
            : 'Cerraste la sala.'
      }
    >
      <button type="button" className="principal" onClick={alSalir}>
        Ir al lobby
      </button>
    </Aviso>
  );
}

interface Props<T extends TiposDeSala, J> extends Propia<T, J> {
  anfitrion: AnfitrionDeSala<T>;
  pintar: (mesa: MesaDeSala<T['vista'], T['negado']> & J, avisos: Avisos) => ReactNode;
}

export function SalaPropia<T extends TiposDeSala, J>({ anfitrion, pintar, ...propia }: Props<T, J>) {
  const sala = usePropia(anfitrion, propia)!;
  if (sala.terminada) return <Terminada motivo={sala.terminada} alSalir={propia.alSalir} />;
  return pintar(sala.mesa, sala.avisos);
}
