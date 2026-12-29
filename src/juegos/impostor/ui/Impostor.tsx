// El Impostor: un solo celular que se pasa de mano en mano. Sin salas ni red.
// Aquí viven la ronda y los ajustes; la preparación y la ronda solo piden cambios.
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { CATALOGO } from '../../../catalogo';
import { useDespierto } from '../../../ui/ganchos';
import { ContextoMarca, type Marca } from '../../../ui/identidad';
import { guardarAjustes, guardarRonda, guardarUsadas, leerAjustes, leerRonda, leerUsadas } from '../guardado';
import { conNombres, crearRonda, type Ajustes, type Ronda as DatosRonda } from '../motor/motor';
import { BANCO } from '../palabras';
import { IDENTIDAD_IMPOSTOR } from './identidad';
import estilos from './Impostor.module.css';
import { Preparacion } from './Preparacion';
import { Ronda } from './Ronda';
import * as sonido from './sonido';
import { useAtras } from './useAtras';

const MARCA: Marca = { ...IDENTIDAD_IMPOSTOR, ...CATALOGO.find((j) => j.id === 'impostor')! };

export function Impostor() {
  const [ajustes, ponerAjustes] = useState(leerAjustes);
  const [ronda, ponerRonda] = useState(leerRonda);
  const [saliendo, ponerSaliendo] = useState(false);

  useEffect(() => guardarAjustes(ajustes), [ajustes]);
  useEffect(() => guardarRonda(ronda), [ronda]);
  useDespierto(ronda !== null);
  useAtras(ronda !== null, () => ponerSaliendo(true));

  /** Palabra e impostores nuevos: para empezar, para "Otra ronda" y para anular. */
  const repartir = (con: Ajustes) => {
    sonido.activar();
    const nueva = crearRonda(con, BANCO, leerUsadas(), Math.random);
    guardarUsadas(nueva.usadas);
    ponerRonda(nueva.ronda);
  };

  const salir = () => {
    // Primero se quita la ronda (y con ella el aviso de "atrás"); luego se consume su entrada.
    flushSync(() => {
      ponerRonda(null);
      ponerSaliendo(false);
    });
    history.back();
  };

  return (
    <div className={estilos.juego} translate="no">
      {ronda ? (
        <Ronda
          ronda={ronda}
          alCambiar={ponerRonda as (r: DatosRonda) => void}
          sinMantener={ajustes.sinMantener}
          alPonerSinMantener={(sinMantener) => ponerAjustes({ ...ajustes, sinMantener })}
          saliendo={saliendo}
          alQuedarse={() => ponerSaliendo(false)}
          // Con quienes están jugando, aunque lo guardado haya cambiado (otra pestaña).
          alOtra={() => repartir(conNombres(ajustes, ronda.nombres))}
          alSalir={salir}
        />
      ) : (
        <ContextoMarca value={MARCA}>
          <Preparacion ajustes={ajustes} alCambiar={ponerAjustes} alRepartir={repartir} />
        </ContextoMarca>
      )}
    </div>
  );
}
