import type { Objeto } from '../escena/listaDeObjetos';

const DIBUJOS = [
  // Chancla: suela y tira.
  <>
    <path d="M22 4c9 0 14 7 13 15-1 7-4 9-4 14 0 6-3 11-9 11s-10-5-10-11c0-6-3-9-3-15C9 10 14 4 22 4Z" fill="#1479ff" stroke="#bfe0ff" strokeWidth="2.5" />
    <path d="M12 24q6-10 11-13 5 4 11 13" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
  </>,
  // Tomate.
  <>
    <circle cx="24" cy="28" r="17" fill="#ff2a2a" />
    <ellipse cx="17" cy="23" rx="5" ry="3" fill="#ff9a86" transform="rotate(-35 17 23)" />
    <path d="M24 14l-9-4 9 1 2-8 2 8 9-1-9 5 3 6-7-4-6 4Z" fill="#7ddc1f" />
  </>,
  // Beso.
  <>
    <path d="M4 24c6-6 10-12 15-12 3 0 4 3 5 3s2-3 5-3c5 0 9 6 15 12-6 9-12 14-20 14S10 33 4 24Z" fill="#ff3b7b" />
    <path d="M6 24q9 3 18 1 9 2 18-1" fill="none" stroke="#7a0b35" strokeWidth="3" strokeLinecap="round" />
  </>,
  // Globo de agua.
  <>
    <path d="M24 6c10 0 17 9 17 19S33 42 24 42 7 35 7 25 14 6 24 6Z" fill="#35b9ff" />
    <path d="M21 41h6l2 5H19Z" fill="#2f8dff" />
    <path d="M14 22q2-8 9-10" fill="none" stroke="#d9f7ff" strokeWidth="4" strokeLinecap="round" />
  </>,
  // Pastel.
  <>
    <path d="M6 24h36v18H6Z" fill="#c98a4b" />
    <path d="M6 24q0-8 18-8t18 8q-3 8-6 2-3 8-6 0-3 7-6 0-3 8-6 0-3 6-6-2Z" fill="#fff3dc" />
    <circle cx="24" cy="11" r="5" fill="#ff3b7b" />
  </>,
];

export const DibujoDeObjeto = ({ objeto }: { objeto: Objeto }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    {DIBUJOS[objeto]}
  </svg>
);
