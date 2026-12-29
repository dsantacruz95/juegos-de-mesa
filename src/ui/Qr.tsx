// El enlace de la sala como código QR. La librería se baja solo al mostrarlo.
import { useEffect, useState, type ReactNode } from 'react';
import { rutaDeSala, type IdJuego } from './enlace';
import estilos from './Qr.module.css';

/** Módulos en blanco alrededor, que los lectores necesitan. */
const MARGEN = 4;

export function Qr({ codigo, juego = 'bichos' }: { codigo: string; juego?: IdJuego }) {
  const [dibujo, poner] = useState<{ trazo: string; lado: number } | 'fallo' | null>(null);

  useEffect(() => {
    let vigente = true;
    import('lean-qr').then(
      ({ generate }) => {
        const qr = generate(new URL(rutaDeSala(juego, codigo), location.href).href);
        let trazo = '';
        for (let y = 0; y < qr.size; y++) {
          for (let x = 0; x < qr.size; x++) if (qr.get(x, y)) trazo += `M${x + MARGEN} ${y + MARGEN}h1v1h-1z`;
        }
        if (vigente) poner({ trazo, lado: qr.size + 2 * MARGEN });
      },
      () => vigente && poner('fallo'),
    );
    return () => void (vigente = false);
  }, [codigo, juego]);

  if (dibujo === 'fallo') return <p className="suave">No se pudo dibujar el QR: usa el código o el enlace.</p>;
  return (
    <div className={estilos.qr}>
      {dibujo && (
        <svg viewBox={`0 0 ${dibujo.lado} ${dibujo.lado}`} role="img" aria-label={`Código QR para entrar a la sala ${codigo}`}>
          <rect width="100%" height="100%" fill="#fff" />
          <path d={dibujo.trazo} fill="#000" shapeRendering="crispEdges" />
        </svg>
      )}
    </div>
  );
}

/** En el celular el QR ocupa media pantalla: sale solo si se pide. */
export function QrPlegado({ children }: { children: ReactNode }) {
  const [abierto, abrir] = useState(false);
  return (
    <div className={estilos.plegado}>
      <button type="button" aria-pressed={abierto} onClick={() => abrir(!abierto)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 2h8v8H2zM5 5v2h2V5zM14 2h8v8h-8zM17 5v2h2V5zM2 14h8v8H2zM5 17v2h2v-2zM14 14h3v3h-3zM19 14h3v3h-3zM14 19h3v3h-3zM18 18h4v4h-4z" fillRule="evenodd" />
        </svg>
        Mostrar QR
      </button>
      {abierto && children}
    </div>
  );
}
