import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../../estilos/base.css';
import { Bichos } from './Bichos';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Bichos />
  </StrictMode>,
);
