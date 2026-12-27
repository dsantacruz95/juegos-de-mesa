import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../../estilos/base.css';
import { Bichos, pantallaInicial } from './Bichos';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Bichos inicial={pantallaInicial()} />
  </StrictMode>,
);
