import { nombreDeCarta } from '../arte/nombres';
import { Simbolo } from '../arte/Simbolo';
import { cartaDe, colorDe, infectada, maximo, recolocar, type CartaId, type Opciones } from '../motor';
import estilos from './Partida.module.css';
import type { MesaBichos } from './Sala';
import { apodoDe, nombreDePila, organoDe } from './textos';
import type { Eleccion } from './useSeleccion';

interface Props {
  mesa: MesaBichos;
  eleccion: Eleccion;
  opciones: Extract<Opciones, { tipo: 'reparto' }>;
}

const SE_QUEDA = '';

/** Estornudo: viene propuesto el máximo y cada bicho se puede cambiar de destino. */
export function Reparto({ mesa, eleccion, opciones }: Props) {
  const { estado, yo } = mesa;
  const { puestos } = estado.partida!;
  const { objetivo } = eleccion;
  const actual = new Map(objetivo && 'reparto' in objetivo ? objetivo.reparto : opciones.propuesto);
  const mio = puestos.find((p) => p.id === yo)!;

  /** El reparto completo al mandar `bicho` a `destino`, o null si se contagiaría menos. */
  const cambiar = (bicho: CartaId, destino: string): Map<CartaId, CartaId> | null => {
    if (destino !== SE_QUEDA) return recolocar(opciones.destinos, actual, bicho, Number(destino) as CartaId);
    const resto = new Map([...opciones.destinos].filter(([b]) => b !== bicho));
    const nuevo = maximo(resto, new Map([...actual].filter(([b]) => b !== bicho)));
    return nuevo.size === opciones.maximo ? nuevo : null;
  };
  const describir = (organo: CartaId) => {
    const puesto = puestos.find((p) => p.cuerpo.some((pila) => pila[0] === organo))!;
    return `el ${organoDe(organo)} de ${apodoDe(estado, puesto.id)}`;
  };

  return (
    <section className={estilos.objetivos} aria-labelledby="objetivos">
      <h2 id="objetivos">Estornudo: ¿a dónde va cada bicho?</h2>
      <p className="suave">
        Hay que contagiar todos los que se pueda ({opciones.maximo}); las opciones en gris dejarían alguno sin pasar.
      </p>
      {mio.cuerpo.filter(infectada).map((pila) => {
        const bicho = pila[1]!;
        const destinos = opciones.destinos.get(bicho);
        const nombre = `${nombreDeCarta(cartaDe(bicho))} de tu ${organoDe(pila[0]!)}`;
        return (
          <label key={bicho} className={estilos.reparto}>
            <span>
              <Simbolo color={colorDe(bicho)} /> {nombre}
            </span>
            {destinos ? (
              <select
                value={String(actual.get(bicho) ?? SE_QUEDA)}
                onChange={(e) => {
                  const nuevo = cambiar(bicho, e.target.value);
                  if (nuevo) eleccion.elegir({ reparto: [...nuevo] });
                }}
              >
                {destinos.map((organo) => {
                  const puesto = puestos.find((p) => p.cuerpo.some((otra) => otra[0] === organo))!;
                  const otra = puesto.cuerpo.find((x) => x[0] === organo)!;
                  return (
                    <option key={organo} value={organo} disabled={!cambiar(bicho, String(organo))}>
                      A {apodoDe(estado, puesto.id)}: {nombreDePila(otra)}
                    </option>
                  );
                })}
                <option value={SE_QUEDA} disabled={!cambiar(bicho, SE_QUEDA)}>
                  Se queda contigo
                </option>
              </select>
            ) : (
              <span className="suave">No tiene a dónde ir: se queda.</span>
            )}
            {destinos && actual.has(bicho) && <span className="oculto">va a {describir(actual.get(bicho)!)}</span>}
          </label>
        );
      })}
    </section>
  );
}
