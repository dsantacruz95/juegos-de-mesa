import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../estilos/base.css';
import { Portada } from './Portada';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Portada />
  </StrictMode>,
);
