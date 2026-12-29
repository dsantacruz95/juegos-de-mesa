import type { ReactNode } from 'react';
import { Confirmar } from '../../../ui/Confirmar';
import { Figura, Marco } from '../../../ui/Marco';
import { Titulo } from '../../../ui/Titulo';
import { Ayuda } from './Ayuda';
import { CartillaFija } from './Cartilla';
import { Silencio } from './Cabecera';
import { CambiarObjetivo, MiCartilla, SentarmeBingo } from './EsperaBingo';
import type { PropsDeSala } from './Sala';
import estilos from './Sala.module.css';
import { FIGURA } from './textos';
import { useTregua } from './useTregua';

export function Final({ mesa, alertas }: Omit<PropsDeSala, 'avisos'> & { alertas: ReactNode }) {
  const { partida, objetivo, jugadores } = mesa.estado;
  const { ganador } = partida!;
  const conectados = jugadores.filter((j) => j.conectado).length;
  // El doble toque de "Aceptar" no empieza otra partida.
  const lista = useTregua(partida!.id, 700);

  return (
    <Marco className={estilos.final}>
      <Figura animo={ganador ? 'feliz' : 'triste'} className={estilos.festejo} />
      <Titulo>{ganador ? (ganador.jugadorId === mesa.yo ? '¡Ganaste!' : `¡${ganador.apodo} gana!`) : 'Nadie ganó esta vez'}</Titulo>
      {alertas}
      {ganador && (
        <section className={estilos.ganadora} aria-label="Cartilla ganadora">
          <CartillaFija numeros={ganador.numeros} casillas={ganador.casillas} marcas={ganador.casillas} titulo={`Cartilla de ${ganador.apodo}`} />
        </section>
      )}
      {mesa.esAnfitrion ? (
        <>
          <button type="button" className="principal" aria-disabled={!lista || conectados < 2} onClick={() => lista && conectados >= 2 && mesa.iniciar()}>
            Otra partida
          </button>
          {conectados < 2 && <p className="suave">Faltan jugadores: se necesitan al menos 2.</p>}
        </>
      ) : (
        <p role="status">Esperando a que el cantador empiece otra partida…</p>
      )}
      <SentarmeBingo mesa={mesa} />
      <p className="suave">
        Siguiente figura: <strong>{FIGURA[objetivo.figura]}</strong>
      </p>
      <div className={estilos.botones}>
        <CambiarObjetivo mesa={mesa} />
        <Silencio />
      </div>
      <MiCartilla mesa={mesa} />
      <Ayuda />
      {mesa.esAnfitrion ? (
        <Confirmar etiqueta="Cerrar sala" pregunta="¿Cerrar la sala para todos?" alConfirmar={mesa.salir} />
      ) : (
        <button type="button" onClick={mesa.salir}>
          Salir de la sala
        </button>
      )}
    </Marco>
  );
}
