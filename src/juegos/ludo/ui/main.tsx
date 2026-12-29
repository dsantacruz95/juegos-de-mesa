import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../../estilos/base.css';
import { Ludo } from './Ludo';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Ludo />
  </StrictMode>,
);
