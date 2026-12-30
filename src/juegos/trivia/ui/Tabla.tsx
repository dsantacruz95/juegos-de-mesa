// Cómo van: de primero a último, con su banda, sus focos y qué hace cada quien ahora.
import { BANDA } from '../materias';
import { conectadosDe, esEquipo, ordenados, puntaje, type Competidor } from '../motor';
import type { PartidaPublica, VistaTrivia } from '../red/mensajes';
import { esDePersonaje, type Lectura } from './lectura';
import { conColor, Foco, Gente, Tiras } from './Piezas';
import estilos from './Tabla.module.css';
import { conArticulo, nombreDe } from './textos';

interface Props {
  estado: VistaTrivia;
  partida: PartidaPublica | null;
  l: Pick<Lectura, 'mio' | 'color'> & { turno?: Competidor };
  yo: string | null;
  /** Solo los que van primero, y siempre yo. */
  primeros?: number;
}

export function Tabla({ estado, partida, l, yo, primeros }: Props) {
  const { competidores, opciones, jugadores, respondieron } = estado;
  const orden = ordenados(competidores);
  const muestra = primeros === undefined ? orden : orden.filter((k, i) => i < primeros || k === l.mio);
  const respondio = (id: string) => !!(respondieron & (1 << jugadores.findIndex((j) => j.id === id)));

  /** Lo de ahora, en pocas palabras. */
  const hace = (k: Competidor): string => {
    const estan = conectadosDe(k, jugadores);
    if (!estan.length) return 'Salió un momento';
    if (partida?.fase === 'pregunta') {
      const va = partida.va[k.id];
      if (!va) return '';
      if (estan.every(respondio)) return 'Listo';
      return esDePersonaje(va.por) ? `Va por ${BANDA[va.materia].personaje}` : 'Pensando…';
    }
    return l.turno === k && !partida?.desempate ? 'Con la ruleta' : '';
  };

  return (
    <ol className={estilos.tabla} data-muchos={muestra.length > 10 || undefined} aria-label="Posiciones">
      {muestra.map((k) => {
        const puesto = 1 + orden.findIndex((otro) => puntaje(otro) === puntaje(k));
        const que = hace(k);
        return (
          <li key={k.id} style={conColor(l.color(k))} data-mio={k === l.mio || undefined} data-ruleta={(l.turno === k && !partida?.desempate) || undefined} data-listo={que === 'Listo' || undefined}>
            <b className={estilos.puesto}>{puesto}</b>
            {!esEquipo(k) && <Gente estado={estado} id={k.miembros[0]!} color={l.color(k)} ancla listo={que === 'Listo'} />}
            <span className={estilos.nombre}>
              <b>{nombreDe(k)}</b>
              {k.miembros.includes(yo ?? '') && !esEquipo(k) && <small> tú</small>}
              {que && <small className={estilos.hace}>{que}</small>}
            </span>
            {esEquipo(k) && (
              <span className={estilos.suyos}>
                {k.miembros.map((id) => (
                  <Gente key={id} estado={estado} id={id} color={l.color(k)} ancla listo={partida?.fase === 'pregunta' && respondio(id)} />
                ))}
              </span>
            )}
            <Tiras personajes={k.personajes} meta={opciones.meta} />
            <span className={estilos.focos} role="img" aria-label={conArticulo(k.focos)}>
              <Foco prendido={k.focos > 0} />
              {k.focos}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
