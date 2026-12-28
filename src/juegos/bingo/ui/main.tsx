import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../../estilos/base.css';
import { SalasBingo } from './Salas';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <SalasBingo />
  </StrictMode>,
);
