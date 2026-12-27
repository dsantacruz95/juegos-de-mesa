import { Organo } from '../arte/Organo';
import { nombreDeCarta } from '../arte/nombres';
import { cartaDe, sanos, type CartaId, type PuestoPublico } from '../motor';
import estilos from './Partida.module.css';
import { Reparto } from './Reparto';
import type { MesaBichos } from './Sala';
import { apodoDe, nombreDePila, organoDe } from './textos';
import type { Eleccion } from './useSeleccion';

/** La lista de a quién se puede afectar, solo con lo válido. Reemplaza a los rivales mientras se elige. */
export function Objetivos({ mesa, eleccion }: { mesa: MesaBichos; eleccion: Eleccion }) {
  const { estado, yo } = mesa;
  const { seleccion, opciones, objetivo } = eleccion;
  if (seleccion.modo !== 'carta' || !opciones) return null;
  const { puestos } = estado.partida!;
  const nombre = nombreDeCarta(cartaDe(seleccion.carta));
  const dueno = (id: string) => (id === yo ? 'Tú' : apodoDe(estado, id));

  if (opciones.tipo === 'reparto') {
    return <Reparto mesa={mesa} eleccion={eleccion} opciones={opciones} />;
  }

  if (opciones.tipo === 'jugador') {
    const mio = puestos.find((p) => p.id === yo)!;
    const resumen = (p: PuestoPublico) => (
      <span className={estilos.minis}>
        {p.cuerpo.map((pila) => (
          <Organo key={pila[0]} pila={pila} mini />
        ))}
        {p.cuerpo.length === 0 && <span className={estilos.dato}>sin órganos</span>}
      </span>
    );
    return (
      <section className={estilos.objetivos} aria-labelledby="objetivos">
        <h2 id="objetivos">{nombre}: ¿con quién cambias tu cuerpo?</h2>
        <p className={estilos.propio}>Tu cuerpo ahora: {resumen(mio)}</p>
        {puestos
          .filter((p) => opciones.jugadores.includes(p.id))
          .map((p) => (
            <button
              key={p.id}
              type="button"
              className={estilos.objetivo}
              aria-pressed={!!objetivo && 'jugador' in objetivo && objetivo.jugador === p.id}
              aria-label={`${dueno(p.id)}: ${p.cuerpo.map(nombreDePila).join('; ') || 'sin órganos'}. ${sanos(p.cuerpo)} sanos`}
              onClick={() => eleccion.elegir({ jugador: p.id })}
            >
              <span className={estilos.apodo}>{dueno(p.id)}</span>
              {resumen(p)}
            </button>
          ))}
      </section>
    );
  }

  if (opciones.tipo !== 'organo' && opciones.tipo !== 'pareja') return null;

  // En el trasplante, con uno elegido solo quedan sus parejas.
  const primero =
    opciones.tipo === 'pareja' && opciones.parejas.some((par) => par.includes(seleccion.primero!))
      ? seleccion.primero
      : undefined;
  const validos = new Set<CartaId>(
    opciones.tipo === 'organo'
      ? opciones.organos
      : primero === undefined
        ? opciones.parejas.flat()
        : opciones.parejas.flatMap(([a, b]) => (a === primero ? [b] : b === primero ? [a] : [])),
  );
  if (primero !== undefined) validos.add(primero);
  const elegido = (organo: CartaId) =>
    organo === primero ||
    (!!objetivo &&
      (('organo' in objetivo && objetivo.organo === organo) ||
        ('organos' in objetivo && objetivo.organos.includes(organo))));
  const elegir = (organo: CartaId) => {
    if (opciones.tipo === 'organo') return eleccion.elegir({ organo });
    if (organo === primero) return eleccion.elegir(undefined);
    if (primero === undefined) return eleccion.elegir(undefined, organo);
    eleccion.elegir({ organos: [primero, organo] }, primero);
  };
  const titulo =
    opciones.tipo === 'organo'
      ? `${nombre}: elige el órgano`
      : primero === undefined
        ? `${nombre}: elige el primer órgano`
        : `Ahora, ¿por cuál se cambia el ${organoDe(primero)}?`;

  return (
    <section className={estilos.objetivos} aria-labelledby="objetivos">
      <h2 id="objetivos">{titulo}</h2>
      {puestos.map((puesto) => {
        const pilas = puesto.cuerpo.filter((pila) => validos.has(pila[0]!));
        if (!pilas.length) return null;
        return (
          <div key={puesto.id} className={estilos.grupo} role="group" aria-label={dueno(puesto.id)}>
            <span className={estilos.apodo}>{dueno(puesto.id)}</span>
            {pilas.map((pila) => (
              <button
                key={pila[0]}
                type="button"
                className={estilos.objetivo}
                aria-pressed={elegido(pila[0]!)}
                aria-label={`${nombreDePila(pila)}, de ${puesto.id === yo ? 'tu cuerpo' : dueno(puesto.id)}`}
                onClick={() => elegir(pila[0]!)}
              >
                <Organo pila={pila} />
                <span>{nombreDePila(pila)}</span>
              </button>
            ))}
          </div>
        );
      })}
    </section>
  );
}
