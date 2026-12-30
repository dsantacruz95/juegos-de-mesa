import { REGLAS } from './textos';

export function Ayuda() {
  return (
    <details className="panel">
      <summary>Cómo se juega</summary>
      <ul>
        {REGLAS.map((regla) => (
          <li key={regla}>{regla}</li>
        ))}
      </ul>
    </details>
  );
}
