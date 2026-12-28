import { Organo } from '../arte/Organo';
import { nombreDeCarta } from '../arte/nombres';
import { cartaDe, sanos, type CartaId, type Pila, type PuestoPublico } from '../motor';
import estilos from './Partida.module.css';
import { Reparto } from './Reparto';
import type { MesaBichos } from './Sala';
import { apodoDe, nombreDePila, organoDe } from './textos';
import { tonoDe } from './tonos';
import type { Eleccion } from './useSeleccion';

const duenoDe = (mesa: MesaBichos, id: string) => (id === mesa.yo ? 'Tú' : apodoDe(mesa.estado, id));

/** Nombres accesibles de lo que se puede tocar, iguales en la lista y en la mesa. */
export const nombreDeOrgano = (mesa: MesaBichos, pila: Pila, dueno: string) =>
  `${nombreDePila(pila)}, de ${dueno === mesa.yo ? 'tu cuerpo' : duenoDe(mesa, dueno)}`;
export const nombreDeCuerpo = (mesa: MesaBichos, p: PuestoPublico) =>
  `${duenoDe(mesa, p.id)}: ${p.cuerpo.map(nombreDePila).join('; ') || 'sin órganos'}. ${sanos(p.cuerpo)} sanos`;

/** Qué se puede tocar ahora y qué pasa al tocarlo, sin decir cómo se pinta. */
/** A ver tus cartas cambia la mano; el Cambiazo, el cuerpo. */
function cambiaCartas(carta: CartaId): boolean {
  const datos = cartaDe(carta);
  return datos.tipo === 'tratamiento' && datos.cual === 'trueque';
}

export function objetivosDe(eleccion: Eleccion) {
  const { seleccion, opciones, objetivo } = eleccion;
  const nada = {
    titulo: '',
    organos: new Set<CartaId>(),
    jugadores: [] as string[],
    elegido: (_organo: CartaId) => false,
    elegir: (_organo: CartaId) => {},
    jugador: null as string | null,
    /** Adonde van los bichos del Estornudo: se ven, pero se eligen en las listas. */
    destinos: new Set<CartaId>(),
  };
  if (seleccion.modo !== 'carta' || !opciones) return nada;
  const nombre = nombreDeCarta(cartaDe(seleccion.carta));
  if (opciones.tipo === 'jugador') {
    return {
      ...nada,
      titulo: `${nombre}: ¿con quién cambias ${cambiaCartas(seleccion.carta) ? 'tus cartas' : 'tu cuerpo'}?`,
      jugadores: opciones.jugadores,
      jugador: objetivo && 'jugador' in objetivo ? objetivo.jugador : null,
    };
  }
  if (opciones.tipo === 'reparto') {
    return { ...nada, destinos: new Set(objetivo && 'reparto' in objetivo ? objetivo.reparto.map(([, organo]) => organo) : []) };
  }
  if (opciones.tipo !== 'organo' && opciones.tipo !== 'pareja') return nada;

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
  return {
    ...nada,
    organos: validos,
    elegido: (organo: CartaId) =>
      organo === primero ||
      (!!objetivo &&
        (('organo' in objetivo && objetivo.organo === organo) ||
          ('organos' in objetivo && objetivo.organos.includes(organo)))),
    elegir: (organo: CartaId) => {
      if (opciones.tipo === 'organo') return eleccion.elegir({ organo });
      if (organo === primero) return eleccion.elegir(undefined);
      if (primero === undefined) return eleccion.elegir(undefined, organo);
      eleccion.elegir({ organos: [primero, organo] }, primero);
    },
    titulo:
      opciones.tipo === 'organo'
        ? `${nombre}: elige el órgano`
        : primero === undefined
          ? `${nombre}: elige el primer órgano`
          : `Ahora, ¿por cuál se cambia el ${organoDe(primero)}?`,
  };
}

/** La lista de a quién se puede afectar, solo con lo válido. Reemplaza a los rivales mientras se elige. */
export function Objetivos({ mesa, eleccion }: { mesa: MesaBichos; eleccion: Eleccion }) {
  const { estado, yo } = mesa;
  const { seleccion, opciones } = eleccion;
  if (seleccion.modo !== 'carta' || !opciones) return null;
  const { puestos } = estado.partida!;
  const dueno = (id: string) => duenoDe(mesa, id);
  const { titulo, organos, jugadores, elegido, elegir, jugador } = objetivosDe(eleccion);

  if (opciones.tipo === 'reparto') {
    return <Reparto mesa={mesa} eleccion={eleccion} opciones={opciones} />;
  }

  if (opciones.tipo === 'jugador') {
    const mio = puestos.find((p) => p.id === yo)!;
    const conCartas = cambiaCartas(seleccion.carta);
    const enMano = (p: PuestoPublico) => `${p.cartas} ${p.cartas === 1 ? 'carta' : 'cartas'}`;
    const resumen = (p: PuestoPublico) => (
      <span className={estilos.resumen}>
        {p.cuerpo.map((pila) => (
          <Organo key={pila[0]} pila={pila} />
        ))}
        {p.cuerpo.length === 0 && <span className={estilos.dato}>sin órganos</span>}
      </span>
    );
    return (
      <section className={estilos.objetivos} aria-labelledby="objetivos">
        <h2 id="objetivos">{titulo}</h2>
        {!conCartas && <p className={estilos.propio}>Tu cuerpo ahora: {resumen(mio)}</p>}
        {puestos
          .filter((p) => jugadores.includes(p.id))
          .map((p) => (
            <button
              key={p.id}
              type="button"
              className={estilos.objetivo}
              style={tonoDe(puestos, p.id)}
              aria-pressed={jugador === p.id}
              aria-label={conCartas ? `${dueno(p.id)}: ${enMano(p)}` : nombreDeCuerpo(mesa, p)}
              onClick={() => eleccion.elegir({ jugador: p.id })}
            >
              <span className={estilos.apodo}>{dueno(p.id)}</span>
              {conCartas ? <span className={estilos.dato}>{enMano(p)}</span> : resumen(p)}
            </button>
          ))}
      </section>
    );
  }

  if (opciones.tipo !== 'organo' && opciones.tipo !== 'pareja') return null;

  const grupos = puestos
    .map((puesto) => ({ puesto, pilas: puesto.cuerpo.filter((pila) => organos.has(pila[0]!)) }))
    .filter(({ pilas }) => pilas.length);
  // Un ataque frenado puede volver a mi cuerpo: que no sea lo primero que se ofrece.
  if (opciones.tipo === 'organo') grupos.sort((a, b) => Number(a.puesto.id === yo) - Number(b.puesto.id === yo));

  return (
    <section className={estilos.objetivos} aria-labelledby="objetivos" data-n={grupos.length}>
      <h2 id="objetivos">{titulo}</h2>
      {grupos.map(({ puesto, pilas }) => (
        <div key={puesto.id} className={estilos.grupo} role="group" aria-label={dueno(puesto.id)} style={tonoDe(puestos, puesto.id)}>
          <span className={estilos.apodo}>{dueno(puesto.id)}</span>
          <div className={estilos.suyos}>
            {pilas.map((pila) => (
              <button
                key={pila[0]}
                type="button"
                className={estilos.objetivo}
                aria-pressed={elegido(pila[0]!)}
                aria-label={nombreDeOrgano(mesa, pila, puesto.id)}
                onClick={() => elegir(pila[0]!)}
              >
                <Organo pila={pila} />
                <span>{nombreDePila(pila)}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
