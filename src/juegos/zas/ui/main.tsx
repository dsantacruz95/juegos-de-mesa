import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../../estilos/base.css';
import { pantallaInicial, Zas } from './Zas';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Zas inicial={pantallaInicial()} />
  </StrictMode>,
);
