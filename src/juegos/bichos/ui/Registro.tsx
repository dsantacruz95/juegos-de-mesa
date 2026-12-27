import { useState } from 'react';
import { Dialogo } from './DetalleRival';
import { NombreDeTratamiento } from './efectos';
import estilos from './Partida.module.css';
import type { MesaBichos } from './Sala';
import { contarSuceso } from './textos';

/** La última jugada a la vista; al tocarla, las anteriores. */
export function Registro({ mesa, ultimo }: { mesa: MesaBichos; ultimo: string }) {
  const { estado, yo } = mesa;
  const [abierto, abrir] = useState(false);
  return (
    <>
      <button type="button" className={estilos.ultima} aria-label={`Última jugada: ${ultimo}. Ver las anteriores`} onClick={() => abrir(true)}>
        <span key={estado.sucesos.at(-1)?.id}>{ultimo}</span>
        <NombreDeTratamiento />
      </button>
      {abierto && (
        <Dialogo titulo="Lo que ha pasado" alCerrar={() => abrir(false)}>
          <ol className={estilos.registro} reversed>
            {[...estado.sucesos].reverse().map((s) => (
              <li key={s.id}>{contarSuceso(s, estado, yo)}</li>
            ))}
          </ol>
        </Dialogo>
      )}
    </>
  );
}
