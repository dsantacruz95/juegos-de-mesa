import type { ReactNode } from 'react';
import estilos from './Formulario.module.css';
import { Titulo } from './Titulo';

/** Pantalla de un solo mensaje, con lo que se puede hacer después. */
export function Aviso({ titulo, texto, children }: { titulo: string; texto?: string; children: ReactNode }) {
  return (
    <main className={estilos.pagina}>
      <Titulo>{titulo}</Titulo>
      {texto && (
        <p className="panel" role="alert">
          {texto}
        </p>
      )}
      <div className="fila">{children}</div>
    </main>
  );
}
