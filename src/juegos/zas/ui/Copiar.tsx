import { useState } from 'react';

/** Si el navegador no deja copiar, se muestra el texto para copiarlo a mano. */
export function Copiar({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [resultado, poner] = useState<'listo' | 'manual' | null>(null);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      poner('listo');
    } catch {
      poner('manual');
    }
  };
  return (
    <>
      <button type="button" onClick={copiar}>
        {etiqueta}
      </button>
      <span role="status">{resultado === 'listo' ? 'Copiado' : ''}</span>
      {resultado === 'manual' && (
        <input readOnly value={texto} aria-label={etiqueta} onFocus={(e) => e.currentTarget.select()} />
      )}
    </>
  );
}
