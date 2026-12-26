export function Ayuda() {
  return (
    <details className="panel">
      <summary>¿Cómo se juega?</summary>
      <ul>
        <li>Cada ronda tiene una categoría y un disco con 20 letras.</li>
        <li>En tu turno escribe, en 10 segundos, una palabra de la categoría que empiece con una letra libre.</li>
        <li>Esa letra se apaga y le toca al siguiente. Si se acaba tu tiempo, quedas fuera de la ronda.</li>
        <li>
          ¿No te convence una palabra? Tienes 5 segundos para impugnarla y el resto vota. Si gana «no vale», la letra
          vuelve y quien la escribió reintenta.
        </li>
        <li>Quien queda en pie gana la ronda. Gana la partida quien llega primero a 3 puntos.</li>
      </ul>
      <p className="suave">
        No hay diccionario: decide el grupo. El navegador de quien crea la sala lleva las cuentas, así que juega con gente
        de confianza.
      </p>
    </details>
  );
}
