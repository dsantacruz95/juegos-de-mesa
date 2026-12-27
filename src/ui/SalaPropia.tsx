// La pantalla de quien creó la sala: su pestaña es la que manda.
import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import type { AnfitrionDeSala } from '../sala/nucleo/anfitrion';
import { Faltan } from './Ausencia';
import { Aviso } from './Aviso';
import type { Avisos, MesaDeSala, TiposDeSala } from './mesa';

interface Props<T extends TiposDeSala, J> {
  anfitrion: AnfitrionDeSala<T>;
  /** Publica la sala en el lobby y devuelve cómo dejar de hacerlo. */
  anunciar: () => () => void;
  /** Lo que la mesa suma para jugar; `avisar` lleva el motivo de una jugada negada a `alNegado`. */
  jugadas: (avisar: (motivo: T['negado'] | null) => void) => J;
  negados: Record<T['negado'], string>;
  pintar: (mesa: MesaDeSala<T['vista'], T['negado']> & J, avisos: Avisos) => ReactNode;
  alSalir: () => void;
}

export function SalaPropia<T extends TiposDeSala, J>({ anfitrion, anunciar, jugadas, negados, pintar, alSalir }: Props<T, J>) {
  const [vista, ponerVista] = useState(() => anfitrion.vista());
  const [problema, ponerProblema] = useState('');

  useEffect(() => {
    const dejar = anfitrion.observar(ponerVista);
    const dejarDeAnunciar = anunciar();
    // Si la página queda guardada para volver atrás, la sala sigue.
    const alIrse = (e: PageTransitionEvent) => {
      if (!e.persisted) anfitrion.cerrar();
    };
    // Recargar o cerrar esta pestaña termina la sala: el navegador pide confirmar.
    const alIntentarIrse = (e: BeforeUnloadEvent) => {
      if (!anfitrion.vista().terminada) e.preventDefault();
    };
    window.addEventListener('pagehide', alIrse);
    window.addEventListener('beforeunload', alIntentarIrse);
    return () => {
      dejar();
      dejarDeAnunciar();
      window.removeEventListener('pagehide', alIrse);
      window.removeEventListener('beforeunload', alIntentarIrse);
    };
  }, [anfitrion]);

  const acciones = useMemo(() => {
    const oyentes = new Set<(motivo: T['negado']) => void>();
    const avisar = (motivo: T['negado'] | null) => {
      if (motivo) for (const f of oyentes) f(motivo);
    };
    return {
      ...jugadas(avisar),
      tiempo: () => anfitrion.tiempoAnfitrion(),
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

  if (vista.terminada) {
    return (
      <Aviso
        titulo={vista.terminada === 'relevada' ? 'La sala sigue' : 'La sala terminó'}
        texto={
          // PROVISIONAL: la pantalla de relevo debe pasar aquí a la vista de jugador.
          vista.terminada === 'relevada'
            ? 'Ahora la dirige otra pantalla.'
            : vista.terminada === 'suspendida'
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

  const mesa: MesaDeSala<T['vista'], T['negado']> & J = {
    ...acciones,
    estado: vista.estado,
    // Un tablero dirige la sala sin estar entre quienes juegan.
    yo: vista.estado.jugadores.some((j) => j.id === anfitrion.anfitrionId) ? anfitrion.anfitrionId : null,
    esAnfitrion: true,
    salir: () => {
      anfitrion.cerrar();
      alSalir();
    },
  };
  const { partida, jugadores } = vista.estado;
  const faltan =
    partida && partida.fase !== 'finPartida' ? jugadores.filter((j) => vista.faltan.includes(j.id)) : [];
  const avisos = [
    faltan.length > 0 && <Faltan key="faltan" jugadores={faltan} alSeguir={() => anfitrion.seguir()} />,
    !vista.senalActiva && 'Sin conexión con el servicio de salas. Reintentando; mientras tanto nadie puede entrar.',
    vista.claveBloqueadaHasta !== null && 'Hubo muchos intentos con una clave equivocada: las entradas con clave se pausan un minuto.',
    problema,
  ].filter((a): a is string | ReactElement => !!a);
  return pintar(mesa, avisos);
}
