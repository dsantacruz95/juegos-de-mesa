import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../../estilos/base.css';
import { Impostor } from './Impostor';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Impostor />
  </StrictMode>,
);
