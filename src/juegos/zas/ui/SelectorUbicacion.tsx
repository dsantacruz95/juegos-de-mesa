import { nombreDe, UBICACIONES, type Ubicacion } from '../../../sala/ubicacion';

const OPCIONES = UBICACIONES.map((u) => [u, nombreDe(u)] as const).sort((a, b) => a[1].localeCompare(b[1], 'es'));

interface Props {
  valor: Ubicacion;
  alCambiar: (ubicacion: Ubicacion) => void;
}

export function SelectorUbicacion({ valor, alCambiar }: Props) {
  return (
    <label>
      Mi ubicación
      <select value={valor} onChange={(e) => alCambiar(e.target.value as Ubicacion)}>
        {OPCIONES.map(([codigo, nombre]) => (
          <option key={codigo} value={codigo}>
            {nombre}
          </option>
        ))}
      </select>
    </label>
  );
}
