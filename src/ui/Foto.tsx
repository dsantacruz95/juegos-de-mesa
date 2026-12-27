// La foto de Google de una persona; si no la hay o no carga, su inicial. Se pide sin decir desde qué página.
import { useState } from 'react';
import { fotoValida } from '../sala/nucleo/mensajes';

export function Foto({ foto, nombre, className }: { foto?: string | null; nombre: string; className?: string }) {
  const [fallida, fallar] = useState<string>();
  const direccion = fotoValida(foto);
  // El nombre va escrito al lado: la imagen no se anuncia.
  if (!direccion || direccion === fallida) {
    return (
      <span className={className} aria-hidden="true">
        {Array.from(nombre.trim())[0]?.toLocaleUpperCase('es') ?? '?'}
      </span>
    );
  }
  return <img className={className} src={direccion} alt="" referrerPolicy="no-referrer" onError={() => fallar(direccion)} />;
}
