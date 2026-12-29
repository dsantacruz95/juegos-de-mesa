import { useEffect, useState } from 'react';
import estilos from './Copiar.module.css';

const LISTO_MS = 2_500;

/** Si el navegador no deja copiar, se muestra el texto para copiarlo a mano. */
export function Copiar({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [resultado, poner] = useState<'listo' | 'manual' | null>(null);
  useEffect(() => {
    if (resultado !== 'listo') return;
    const id = setTimeout(() => poner(null), LISTO_MS);
    return () => clearTimeout(id);
  }, [resultado]);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      poner('listo');
    } catch {
      poner('manual');
    }
  };
  return (
    <span className={estilos.copiar}>
      <button type="button" onClick={copiar}>
        {etiqueta}
      </button>
      <span role="status">{resultado === 'listo' ? 'Copiado' : ''}</span>
      {resultado === 'manual' && (
        <input readOnly value={texto} aria-label={etiqueta} onFocus={(e) => e.currentTarget.select()} />
      )}
    </span>
  );
}
