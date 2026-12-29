import type { ReactNode } from 'react';
import estilos from './Aviso.module.css';
import type { Animo } from './identidad';
import { Figura, Marco } from './Marco';
import { OBJETOS, type Objeto } from './objetos';
import { Titulo } from './Titulo';

interface Props {
  titulo: string;
  texto?: string;
  /** Lo que se dibuja junto al personaje. */
  objeto?: Objeto;
  animo?: Animo;
  children: ReactNode;
}

/** Pantalla de un solo mensaje, con lo que se puede hacer después. */
export function Aviso({ titulo, texto, objeto, animo = 'triste', children }: Props) {
  return (
    <Marco className={estilos.pagina}>
      <div className={estilos.escena}>
        <Figura animo={animo} objeto={objeto && OBJETOS[objeto]} className={estilos.figura} />
        <Titulo>{titulo}</Titulo>
        {texto && (
          <p className={estilos.texto} role="alert">
            {texto}
          </p>
        )}
        <div className={estilos.acciones}>{children}</div>
      </div>
    </Marco>
  );
}
