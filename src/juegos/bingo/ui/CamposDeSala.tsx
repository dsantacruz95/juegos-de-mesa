// Lo que BINGO suma al formulario de crear sala.
import { useState } from 'react';
import { faltaFigura, objetivoElegido, SelectorFigura, type Eleccion } from './SelectorFigura';
import estilos from './Sala.module.css';

/** `campos` va dentro del formulario; el resto es lo que este necesita saber. */
export function useCamposDeSala() {
  const [juega, ponerJuega] = useState<boolean | null>(null);
  const [eleccion, elegir] = useState<Eleccion>({ figura: null, libre: 0 });
  const opcion = (valor: boolean, texto: string) => (
    <label>
      <input type="radio" name="juega" checked={juega === valor} onChange={() => ponerJuega(valor)} />
      {texto}
    </label>
  );
  return {
    pideApodo: juega === true,
    objetivo: objetivoElegido(eleccion),
    validar: () => (juega === null ? 'Elige si vas a jugar.' : faltaFigura(eleccion)),
    campos: (
      <>
        <fieldset className={estilos.opciones}>
          <legend>¿Quieres jugar también?</legend>
          {opcion(true, 'Sí, dame una cartilla')}
          {opcion(false, 'No, solo canto')}
        </fieldset>
        <SelectorFigura valor={eleccion} alCambiar={elegir} />
        <p className="suave">Mejor desde una PC o tablet: aquí verás el bombo.</p>
      </>
    ),
  };
}
