// La entrada de cada juego. Si la pantalla se rompe (datos imposibles, o una parte que ya no está porque se publicó
// una versión nueva), en vez de quedar en blanco dice qué pasó y cómo seguir.
import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '../estilos/base.css';
import { Aviso } from './Aviso';

class Barrera extends Component<{ children: ReactNode }, { rota: boolean }> {
  override state = { rota: false };

  static getDerivedStateFromError() {
    return { rota: true };
  }

  override render() {
    if (!this.state.rota) return this.props.children;
    return (
      <Aviso titulo="Algo se rompió" texto="Vuelve a cargar la página. Si estabas en una sala, podrás entrar de nuevo." objeto="cable">
        <button type="button" className="principal" onClick={() => location.reload()}>
          Volver a cargar
        </button>
        <a href="../">Ir a los otros juegos</a>
      </Aviso>
    );
  }
}

export function montar(pagina: ReactNode) {
  createRoot(document.getElementById('raiz')!).render(
    <StrictMode>
      <Barrera>{pagina}</Barrera>
    </StrictMode>,
  );
}
