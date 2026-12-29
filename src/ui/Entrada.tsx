// El recibidor: el personaje saluda y, al lado, lo único que hay que responder. Lo usan la puerta, el código y la clave.
import type { ReactNode } from 'react';
import estilos from './Entrada.module.css';
import type { Animo } from './identidad';
import { Figura, Marco } from './Marco';
import { OBJETOS, type Objeto } from './objetos';
import { Titulo } from './Titulo';

interface Props {
  titulo: ReactNode;
  /** Bajo el título. */
  texto?: ReactNode;
  animo?: Animo;
  objeto?: Objeto;
  /** Cada cambio hace saltar al personaje. */
  salto?: unknown;
  volver?: ReactNode;
  children: ReactNode;
}

export function Entrada({ titulo, texto, animo, objeto, salto, volver, children }: Props) {
  return (
    <Marco volver={volver} className={estilos.pagina}>
      <div className={estilos.escena}>
        <Figura animo={animo} salto={salto} objeto={objeto && OBJETOS[objeto]} className={estilos.figura} />
        <div className={estilos.saludo}>
          <Titulo>{titulo}</Titulo>
          {texto}
        </div>
        <div className={estilos.respuesta}>{children}</div>
      </div>
    </Marco>
  );
}

/** El código, letra por letra, como en el boleto de la sala. */
export function Codigo({ children }: { children: string }) {
  return (
    <span className={estilos.codigo}>
      {[...children].map((letra, i) => (
        <span key={i}>{letra}</span>
      ))}
    </span>
  );
}
