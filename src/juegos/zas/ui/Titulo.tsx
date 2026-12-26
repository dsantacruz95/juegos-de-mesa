import { useEffect, useRef, type ReactNode } from 'react';

/** Título de pantalla: recibe el foco al aparecer, para teclado y lector de pantalla. */
export function Titulo({ children, className }: { children: ReactNode; className?: string }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);
  return (
    <h1 ref={titulo} tabIndex={-1} className={className}>
      {children}
    </h1>
  );
}
