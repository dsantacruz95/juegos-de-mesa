import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../estilos/base.css';
import { Privacidad } from './Privacidad';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Privacidad />
  </StrictMode>,
);
