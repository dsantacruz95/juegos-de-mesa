import estilos from './Sala.module.css';

export function Ayuda() {
  return (
    <details className={`panel ${estilos.ayuda}`}>
      <summary>Cómo se juega</summary>
      <ul>
        <li>Quien creó la sala canta: saca las bolillas, y solo en su pantalla se ven las que ya salieron.</li>
        <li>Tocas en tu cartilla los números que van saliendo. Nada se marca solo. Si no escuchaste, pregunta.</li>
        <li>Si tocas uno que no ha salido, esperas 3 segundos. Con cada error se duplica, hasta 30.</li>
        <li>El botón BINGO se enciende cuando completas la figura. El cantador revisa y acepta o rechaza.</li>
        <li>La cartilla se cambia antes de empezar o al terminar.</li>
        <li>Es para jugar en confianza: el equipo del cantador lo sabe todo.</li>
      </ul>
    </details>
  );
}
