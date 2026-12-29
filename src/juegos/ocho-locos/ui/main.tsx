import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../../estilos/base.css';
import { OchoLocos } from './OchoLocos';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <OchoLocos />
  </StrictMode>,
);
