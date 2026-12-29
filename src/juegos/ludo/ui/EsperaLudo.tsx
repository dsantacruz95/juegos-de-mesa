// La sala antes de jugar: la invitación de siempre y el tablero, donde cada quien toma su casa.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { BotonEmotes, ConEmotes } from '../../../ui/emotes/Emotes';
import { DefinicionesNeon } from '../../../ui/emotes/neon';
import { Espera } from '../../../ui/Espera';
import { useMedia } from '../../../ui/ganchos';
import { TONOS } from '../escena/colores';
import { BASE, MAX_JUGADORES, type Color, type JugadorLudo } from '../motor';
import { BotonAyuda, BotonSonido } from './Ayuda';
import { NOMBRE_DE_LARGO, NOMBRE_DE_MODO, nombreDeTiempo, Reglas } from './CamposDeSala';
import estilos from './EsperaLudo.module.css';
import { Lienzo } from './Lienzo';
import type { PropsDeSala } from './Sala';
import { Simbolo } from './Simbolo';
import { activar, EMOTES_DE_LUDO } from './sonido';
import { DURACION } from './textos';

/** La misma medida que en la hoja de estilos. */
const TRES_COLUMNAS = '(min-width: 1100px) and (min-height: 600px)';
/** En el dibujo se avanza en sentido horario desde abajo a la izquierda. */
const ORDEN_EN_PANTALLA: readonly Color[] = [1, 2, 0, 3];
const PAREJAS = [
  [0, 2],
  [1, 3],
] as const;

export function EsperaLudo({ mesa, alertas, qr }: Omit<PropsDeSala, 'avisos'> & { alertas: ReactNode }) {
  const { estado, yo, esAnfitrion, dirigir } = mesa;
  const { jugadores, opciones, anfitrionId } = estado;
  const conectados = jugadores.filter((j) => j.conectado).length;
  const falta =
    opciones.modo === 'parejas' && conectados < MAX_JUGADORES
      ? `${MAX_JUGADORES - conectados === 1 ? 'Falta 1' : `Faltan ${MAX_JUGADORES - conectados}`} para jugar en parejas.`
      : null;
  const casas = <Casas mesa={mesa} />;
  // En una pantalla ancha el tablero va entre la invitación y los asientos, y ahí se ve entero.
  const ancha = useMedia(TRES_COLUMNAS);
  // Quien creó la sala ve primero cómo invitar; en un celular, a los demás les importa su casa.
  const primero = !esAnfitrion && !ancha;
  return (
    <ConEmotes mesa={mesa} lista={EMOTES_DE_LUDO} apodoDe={(id) => jugadores.find((j) => j.id === id)?.apodo ?? ''}>
      <DefinicionesNeon />
      {/* Los navegadores no dejan sonar nada antes del primer toque. */}
      <div className={estilos.sala} onPointerDown={activar} onKeyDown={activar}>
        <Espera
          mesa={mesa}
          juego={{ nombre: 'Ludo', cupo: MAX_JUGADORES }}
          falta={falta}
          ayuda={
            <div className={estilos.mandos}>
              <BotonAyuda />
              <BotonSonido />
            </div>
          }
          qr={esAnfitrion && qr}
          alCentro
          alertas={
            <>
              {alertas}
              {primero && casas}
            </>
          }
        >
          {!primero && casas}
          {jugadores.some((j) => j.id === yo) && (
            <div className={estilos.saludar}>
              <span>Saluda a la sala</span>
              <BotonEmotes />
            </div>
          )}
          <section className={estilos.reglas} aria-label="Reglas de esta sala">
            <p>
              <b>{NOMBRE_DE_MODO[opciones.modo]}</b>
              <b>
                {NOMBRE_DE_LARGO[opciones.largo]}: {DURACION[opciones.largo]}
              </b>
              <b>{nombreDeTiempo(opciones.segundos)}</b>
            </p>
            {dirigir ? (
              <details>
                <summary>Cambiar reglas</summary>
                <Reglas opciones={opciones} alCambiar={dirigir.cambiarOpciones} de="-espera" />
              </details>
            ) : (
              <p className="suave">Las reglas las pone quien creó la sala{jugadores.find((j) => j.id === anfitrionId) ? '' : ' en el tablero'}.</p>
            )}
          </section>
        </Espera>
      </div>
    </ConEmotes>
  );
}

/** Quién va con quién según las casas. */
export function Parejas({ jugadores }: { jugadores: readonly JugadorLudo[] }) {
  return (
    <ul className={estilos.parejas} aria-label="Parejas">
      {PAREJAS.map((par) => (
        <li key={par[0]}>
          <b>{par.map((c) => TONOS[c].nombre).join(' con ')}</b>
          <span>{par.map((c) => jugadores.find((j) => j.color === c)?.apodo ?? 'falta alguien').join(' y ')}</span>
        </li>
      ))}
    </ul>
  );
}

/** El mismo tablero de la partida, con las fichas de las casas tomadas; cada casa es un botón. */
function Casas({ mesa }: { mesa: PropsDeSala['mesa'] }) {
  const { estado, yo, dirigir } = mesa;
  const { jugadores, opciones } = estado;
  const [elegido, elegir] = useState<string | null>(null);
  const movido = jugadores.find((j) => j.id === elegido);
  const sentado = jugadores.find((j) => j.id === yo);
  const porCasa = opciones.largo === 'rapido' ? 2 : 4;
  const parejas = opciones.modo === 'parejas';
  const en = (color: Color) => jugadores.find((j) => j.color === color);
  const poses = jugadores.flatMap((j) =>
    Array.from({ length: porCasa }, (_, ficha) => ({ color: j.color, ficha, de: BASE, a: BASE, gesto: 'quieta' as const, p: 1 })),
  );

  const tocar = (color: Color) => {
    const dueno = en(color);
    if (movido) {
      if (movido.color !== color) dirigir!.acomodar(movido.id, color);
      elegir(null);
    } else if (!dueno) {
      if (sentado) mesa.tomarColor(color);
    } else if (dirigir) elegir(dueno.id);
  };

  return (
    <section className={estilos.casas} aria-labelledby="casas">
      <h2 id="casas">{sentado ? 'Elige tu casa' : 'Las casas'}</h2>
      <p role="status" className={estilos.pista}>
        {movido
          ? `Toca la casa a la que va ${movido.apodo}. Si está ocupada, cambian.`
          : dirigir
            ? 'Toca una casa libre para tomarla, o a alguien para moverlo.'
            : sentado
              ? 'Toca una casa libre para cambiarte.'
              : 'Quien juega elige su casa.'}
      </p>
      <Lienzo
        className={estilos.tablero}
        estado={{
          porCasa,
          frente: 0,
          mesa: false,
          turno: sentado?.color ?? null,
          invita: false,
          elegibles: [],
          senalada: null,
          cuadro: () => ({ poses, dado: null, acto: null, libre: true }),
        }}
        turnoId={null}
        libre
        jugadas={[]}
        dado={null}
        alElegir={() => {}}
        alSenalar={() => {}}
      >
        <div className={estilos.hueco} data-zona="tablero" />
        {parejas && (
          <svg className={estilos.lazos} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M25 76 75 24" stroke={TONOS[0].neon} />
            <path d="M25 24 75 76" stroke={TONOS[1].neon} />
          </svg>
        )}
        <div className={estilos.botones}>
          {ORDEN_EN_PANTALLA.map((color) => {
            const dueno = en(color);
            const nombre = TONOS[color].nombre;
            const mia = !!dueno && dueno.id === yo;
            const quien = dueno ? `${dueno.apodo}${mia ? ' (tú)' : ''}` : 'libre';
            const activa = dirigir ? !!movido || !!dueno || !!sentado : !dueno && !!sentado;
            return (
              <button
                key={color}
                type="button"
                className={estilos.casa}
                style={{ '--jugador': TONOS[color].neon } as CSSProperties}
                data-mia={mia || undefined}
                data-libre={!dueno || undefined}
                data-movida={(!!movido && dueno?.id === movido.id) || undefined}
                aria-disabled={!activa}
                aria-label={`Casa ${nombre}: ${quien}`}
                onClick={() => activa && tocar(color)}
              >
                <span>
                  <Simbolo color={color} />
                  <b>{dueno ? quien : 'Libre'}</b>
                </span>
              </button>
            );
          })}
        </div>
      </Lienzo>
      {parejas && <Parejas jugadores={jugadores} />}
    </section>
  );
}
