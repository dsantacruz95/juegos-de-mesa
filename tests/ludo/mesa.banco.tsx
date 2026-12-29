// El modo mesa solo, como lo montará la página en `#mesa`.
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/estilos/base.css';
import Mesa from '../../src/juegos/ludo/mesa/Mesa';

function Banco() {
  const [fuera, salir] = useState(false);
  return fuera ? (
    <main>
      <button type="button" onClick={() => salir(false)}>
        Volver a la mesa
      </button>
    </main>
  ) : (
    <Mesa alVolver={() => salir(true)} />
  );
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Banco />
  </StrictMode>,
);
