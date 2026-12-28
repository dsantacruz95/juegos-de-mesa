import { PUNTOS_PARA_GANAR } from '../motor';
import { Confirmar } from '../../../ui/Confirmar';
import { Foto } from '../../../ui/Foto';
import type { Mesa } from './mesa';
import estilos from './Partida.module.css';

export function Marcador({ mesa }: { mesa: Mesa }) {
  const { estado, yo, esAnfitrion } = mesa;
  const p = estado.partida!;
  const enJuego = p.fase !== 'finPartida';
  // En el orden de la ronda; quienes miran, al final. Al terminar, por puntos.
  const puesto = (id: string) => (p.orden.indexOf(id) + 1 || p.orden.length + 1);
  const jugadores = [...estado.jugadores].sort((a, b) => (enJuego ? puesto(a.id) - puesto(b.id) : b.puntos - a.puntos));

  return (
    <section className="panel" aria-labelledby="marcador">
      <h2 id="marcador">Marcador (a {PUNTOS_PARA_GANAR} puntos)</h2>
      <ol className={estilos.marcador}>
        {jugadores.map((j) => {
          const etiquetas = [
            enJuego && p.turno?.jugadorId === j.id && 'en turno',
            enJuego && !p.orden.includes(j.id) && 'mira esta ronda',
            enJuego && p.orden.includes(j.id) && !p.vivos.includes(j.id) && 'fuera',
            !j.conectado && 'desconectado',
          ].filter(Boolean);
          return (
            <li key={j.id} className={enJuego && p.turno?.jugadorId === j.id ? estilos.activo : undefined}>
              <Foto foto={estado.fotos?.[j.id]} nombre={j.apodo} className="foto" />
              <span className={estilos.apodo}>
                {j.apodo}
                {j.id === yo && ' (tú)'}
                <span className="suave"> {etiquetas.join(' · ')}</span>
              </span>
              <strong>{j.puntos === 1 ? '1 punto' : `${j.puntos} puntos`}</strong>
              {esAnfitrion && j.id !== yo && (
                <Confirmar
                  etiqueta="Expulsar"
                  nombre={`Expulsar a ${j.apodo}`}
                  pregunta={`¿Sacar a ${j.apodo}?`}
                  alConfirmar={() => mesa.expulsar(j.id)}
                />
              )}
            </li>
          );
        })}
      </ol>
      {esAnfitrion && (
        <button type="button" onClick={() => mesa.cerrarEntrada(estado.entradaAbierta)}>
          {estado.entradaAbierta ? 'Cerrar entrada' : 'Abrir entrada'}
        </button>
      )}
    </section>
  );
}
