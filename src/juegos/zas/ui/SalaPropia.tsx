// La pantalla de quien creó la sala: su pestaña es la que manda.
import { useEffect, useMemo, useState } from 'react';
import type { Anfitrion } from '../../../sala/anfitrion';
import { anunciar } from '../../../sala/publicacion';
import { Aviso } from './Aviso';
import type { Mesa } from './mesa';
import { Sala } from './Sala';
import { directorio } from './servicios';
import { NEGADOS } from './textos';

export function SalaPropia({ anfitrion, alSalir }: { anfitrion: Anfitrion; alSalir: () => void }) {
  const [vista, ponerVista] = useState(() => anfitrion.vista());
  const [problema, ponerProblema] = useState('');

  useEffect(() => {
    const dejar = anfitrion.observar(ponerVista);
    const dejarDeAnunciar = anunciar(anfitrion, directorio);
    const alIrse = () => anfitrion.cerrar();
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
    const oyentes = new Set<Parameters<Mesa['alNegado']>[0]>();
    const avisar = (motivo: ReturnType<Anfitrion['iniciar']>) => {
      if (motivo) for (const f of oyentes) f(motivo);
    };
    return {
      tiempo: () => anfitrion.tiempoAnfitrion(),
      jugar: (turnoId: number, palabra: string) => avisar(anfitrion.jugar(turnoId, palabra)),
      impugnar: (jugadaId: number) => avisar(anfitrion.impugnar(jugadaId)),
      votar: (votoId: number, vale: boolean) => avisar(anfitrion.votar(votoId, vale)),
      alNegado: (f: Parameters<Mesa['alNegado']>[0]) => {
        oyentes.add(f);
        return () => void oyentes.delete(f);
      },
      iniciar: () => {
        const motivo = anfitrion.iniciar();
        ponerProblema(motivo ? NEGADOS[motivo] : '');
      },
      expulsar: (jugadorId: string) => anfitrion.expulsar(jugadorId),
      cerrarEntrada: (cerrada: boolean) => anfitrion.cerrarEntrada(cerrada),
    };
  }, [anfitrion]);

  if (vista.terminada) {
    return (
      <Aviso
        titulo="La sala terminó"
        texto={
          vista.terminada === 'suspendida'
            ? 'Este equipo estuvo suspendido demasiado tiempo y la sala se cerró. Puedes crear otra.'
            : 'Cerraste la sala.'
        }
      >
        <button type="button" className="principal" onClick={alSalir}>
          Ir al lobby
        </button>
      </Aviso>
    );
  }

  const mesa: Mesa = {
    ...acciones,
    estado: vista.estado,
    yo: anfitrion.anfitrionId,
    esAnfitrion: true,
    salir: () => {
      anfitrion.cerrar();
      alSalir();
    },
  };
  const avisos = [
    !vista.senalActiva && 'Sin conexión con el servicio de salas. Reintentando; mientras tanto nadie puede entrar.',
    vista.claveBloqueadaHasta !== null && 'Hubo muchos intentos con una clave equivocada: las entradas con clave se pausan un minuto.',
    problema,
  ].filter((a): a is string => !!a);
  return <Sala mesa={mesa} avisos={avisos} />;
}
