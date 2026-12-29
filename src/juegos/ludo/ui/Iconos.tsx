import type { ReactNode } from 'react';

const Icono = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
/** El mismo dibujo que en BICHOS. */
export const IconoEmotes = () => (
  <Icono>
    <path d="M12 3c5 0 9 3.500 9 8s-4 8-9 8c-1 0-2-.1-3-.4L4 21l1.300-4C3.900 15.500 3 13.400 3 11c0-4.500 4-8 9-8Z" />
    <path d="M8.500 12.500q3.500 3 7 0M9 8.500v.5M15 8.500v.5" />
  </Icono>
);
/** Una chancla con sus líneas de vuelo. */
export const IconoLanzar = () => (
  <Icono>
    <path d="M13.500 3.500c3-1 6.500 1 7 4.500.4 3-1.800 4-2.700 6.200-.9 2.300-.6 5.300-3.300 6.200-2.800.9-4.800-1.300-4.700-4 .1-2.300 1.600-3.500 1.700-6 .1-2.700-.6-5.900 2-6.900Z" />
    <path d="M12.500 10.500q3-3 7-2M7 6H3.500M6.500 11H2.500M7 16H4" />
  </Icono>
);
export const IconoSonido = () => (
  <Icono>
    <path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM15.500 9q2 3 0 6M18.500 6.500q4 5.500 0 11" />
  </Icono>
);
export const IconoMenu = () => (
  <Icono>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Icono>
);
