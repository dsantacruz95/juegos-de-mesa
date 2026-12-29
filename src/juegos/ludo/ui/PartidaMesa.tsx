// Un equipo acostado al centro. Cada color es un lado: 0 abajo, 1 a la izquierda, 2 arriba y 3 a la derecha;
// lo de cada quien se gira hacia su lado.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useEscena } from '../../../escena/useEscena';
import { Confirmar } from '../../../ui/Confirmar';
import { useDespierto } from '../../../ui/ganchos';
import { TONOS } from '../escena/colores';
import type { EstadoEscena } from '../escena/tipos';
import { distintas, jugadasDe, META, type Color, type EstadoLudo, type Suceso } from '../motor';
import { Muneco } from '../mesa/Muneco';
import { horaDe, jugarEnMesa } from '../mesa/partida';
import { BandejaDelDado } from './Dado';
import { Fondo } from './Fondo';
import { IconoMenu } from './Iconos';
import { Lienzo } from './Lienzo';
import estilos from './PartidaMesa.module.css';
import { Simbolo } from './Simbolo';
import * as sonido from './sonido';
import { REGLAS } from './textos';
import { useGuion } from './useGuion';
import { useNarracion } from './useNarracion';

interface Props {
  inicial: EstadoLudo;
  alCambiar: (estado: EstadoLudo) => void;
  alRepetir: () => void;
  alArmar: () => void;
  alSalir: () => void;
}

/** Lo que dice la bandeja de quien juega. Corto: en un celular chico cabe en poco más de 100 px. */
function rotuloDe(s: Suceso | undefined, rodando: boolean): string {
  if (s?.tipo === 'empieza') return '¡Empiezas!';
  if (s?.tipo === 'mueve') return s.come.length ? '¡Comió!' : s.a === META ? '¡A la meta!' : '';
  if (s?.tipo !== 'dado' || rodando) return '';
  if (s.nada === 'tres_seis') return 'Tres 6: pasa';
  if (s.nada === 'exacto') return 'No entra justo';
  if (s.nada) return s.n === 6 ? '6: va otra vez' : 'No hay jugada';
  return `¡${s.n}!`;
}

export function PartidaMesa({ inicial, alCambiar, alRepetir, alArmar, alSalir }: Props) {
  const [estado, poner] = useState(inicial);
  const ultimo = useRef(inicial);
  const partida = estado.partida!;
  const { turno, puestos } = partida;
  const { cuadro, actual, actos } = useGuion(partida, estado.sucesos, horaDe(estado));
  const [senalada, senalar] = useState<number | null>(null);
  const [enPausa, pausar] = useState(false);
  useDespierto(true);
  // Las frases y los sonidos, los mismos de las salas. Nadie es «tú»: la pantalla es de todos.
  const { frase } = useNarracion(partida, { actual, actos }, null);

  const jugar = (accion: Parameters<typeof jugarEnMesa>[1]) => {
    // Tras recargar, el navegador no deja sonar hasta este toque.
    sonido.activar();
    const nuevo = jugarEnMesa(ultimo.current, accion);
    if (!nuevo) return;
    ultimo.current = nuevo;
    // Se guarda antes de animar: lo que se llega a ver ya no cambia.
    alCambiar(nuevo);
    senalar(null);
    poner(nuevo);
  };

  // Lo que se está viendo puede ser todavía el turno de antes: el resultado ya está en `turno`.
  const s = actual.acto?.suceso;
  const delActo = s?.tipo === 'dado' || s?.tipo === 'empieza' ? s.color : s?.tipo === 'mueve' ? (s.por ?? s.color) : undefined;
  const viendo: Color = delActo ?? turno?.color ?? partida.orden[0]!;
  const elige = actual.libre && turno?.paso === 'elegir';
  const invita = actual.libre && turno?.paso === 'tirar';
  const jugadas = elige ? distintas(jugadasDe(partida, turno.mueve, turno.dado!)) : [];
  const apodoDe = (color: Color) => puestos.find((p) => p.color === color)!.apodo;
  const rotulo = elige ? 'Elige ficha' : actual.libre ? '' : rotuloDe(s, !!actual.dado && actual.dado.p < 1);
  const aviso = invita ? `Le toca a ${apodoDe(viendo)}.` : elige ? `${apodoDe(viendo)} sacó ${turno.dado}: elige una ficha.` : '';

  const escena: EstadoEscena = {
    porCasa: partida.largo === 'rapido' ? 2 : 4,
    frente: 0,
    mesa: true,
    turno: viendo,
    invita,
    elegibles: jugadas.map(({ ficha, de, a }) => ({ ficha, de, a, color: turno!.mueve })),
    senalada,
    cuadro,
  };
  const terminada = partida.fase === 'finPartida' && actual.libre;

  return (
    <Lienzo
      estado={escena}
      turnoId={turno?.id ?? null}
      libre={actual.libre}
      jugadas={jugadas}
      dado={turno?.dado ?? null}
      giro={viendo * 90}
      alElegir={(ficha) => jugar({ tipo: 'mover', turnoId: turno!.id, ficha })}
      alSenalar={senalar}
    >
      <Fondo turno={viendo} />
      <main className={estilos.partida} data-jugadores={puestos.length}>
        <h1 className="oculto">Ludo en la mesa</h1>
        <p className="oculto" role="status">
          {frase?.notable ? `${frase.texto}. ` : ''}
          {aviso || frase?.texto}
        </p>
        {puestos.map(({ color, apodo, fichas }) => {
          const enMeta = actual.poses.filter((p) => p.color === color && p.a === META && p.gesto !== 'camina').length;
          const activo = color === viendo;
          return (
            <section
              key={color}
              className={`${estilos.lado} ${estilos[`lugar${color}`]}`}
              aria-label={apodo}
              data-lugar={color}
              data-turno={activo || undefined}
              style={{ '--jugador': TONOS[color].neon, '--giro': `${color * 90}deg` } as CSSProperties}
            >
              <div className={estilos.girado}>
                <div className={estilos.contenido}>
                  <p className={estilos.nombre}>
                    <Simbolo color={color} className={estilos.simbolo} />
                    <b>{apodo}</b>
                    <span className={estilos.fichas} role="img" aria-label={`${enMeta} de ${fichas.length} fichas en la meta`}>
                      {fichas.map((_, i) => (
                        <i key={i} data-meta={i < enMeta || undefined} />
                      ))}
                    </span>
                  </p>
                  {activo ? (
                    <BandejaDelDado className={estilos.dado} color={color} puede={invita} dice={rotulo} alTirar={() => jugar({ tipo: 'tirar', turnoId: turno!.id })} />
                  ) : (
                    <span className={estilos.mascota} data-mascota={color} aria-hidden="true">
                      <Muneco color={color} />
                    </span>
                  )}
                </div>
              </div>
            </section>
          );
        })}
        <div className={estilos.tablero} data-zona="tablero" />
        <button type="button" className={estilos.menu} aria-label="Pausa y menú" onClick={() => pausar(true)}>
          <IconoMenu />
        </button>
      </main>
      {enPausa && !terminada && <Pausa alSeguir={() => pausar(false)} alSalir={alSalir} />}
      {terminada && <Victoria partida={partida} alRepetir={alRepetir} alArmar={alArmar} alSalir={alSalir} />}
    </Lienzo>
  );
}

/** Ventana por encima de todo: nada de lo de abajo recibe toques. */
function Ventana({ titulo, alCerrar, className, children, estilo }: { titulo: string; alCerrar?: () => void; className: string; children: ReactNode; estilo?: CSSProperties }) {
  const ventana = useRef<HTMLDialogElement>(null);
  useEffect(() => ventana.current!.showModal(), []);
  return (
    <dialog
      ref={ventana}
      className={className}
      style={estilo}
      aria-label={titulo}
      // El toque sobre la ventana no cuenta como toque sobre una ficha de abajo.
      onPointerUp={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar?.();
      }}
    >
      {children}
    </dialog>
  );
}

function Pausa({ alSeguir, alSalir }: { alSeguir: () => void; alSalir: () => void }) {
  const [ayuda, ponerAyuda] = useState(false);
  const [mudo, enmudecer] = useState(sonido.estaEnSilencio);
  return (
    <Ventana titulo="Pausa" className={estilos.pausa!} alCerrar={alSeguir}>
      <h2>En pausa</h2>
      <button type="button" className="principal" autoFocus onClick={alSeguir}>
        Seguir jugando
      </button>
      <button type="button" aria-expanded={ayuda} onClick={() => ponerAyuda(!ayuda)}>
        Cómo se juega
      </button>
      {ayuda && (
        <ul>
          {REGLAS.slice(0, -1).map((regla) => (
            <li key={regla}>{regla}</li>
          ))}
        </ul>
      )}
      <button
        type="button"
        aria-pressed={!mudo}
        onClick={() => {
          sonido.silenciar(!mudo);
          sonido.activar();
          enmudecer(!mudo);
        }}
      >
        {mudo ? 'Sonido: apagado' : 'Sonido: encendido'}
      </button>
      <Confirmar etiqueta="Salir" pregunta="¿Salir? La partida queda guardada." alConfirmar={alSalir} />
    </Ventana>
  );
}

function Victoria({ partida, alRepetir, alArmar, alSalir }: { partida: NonNullable<EstadoLudo['partida']> } & Pick<Props, 'alRepetir' | 'alArmar' | 'alSalir'>) {
  const { orden, puestos, modo } = partida;
  const apodoDe = (color: Color) => puestos.find((p) => p.color === color)!.apodo;
  const ganan = orden.slice(0, modo === 'parejas' ? 2 : 1);
  const texto = `${ganan.length > 1 ? '¡Ganan' : '¡Gana'} ${ganan.map(apodoDe).join(' y ')}!`;
  const marco = useRef<HTMLDivElement>(null);
  // Con movimiento reducido no hay confeti: ni siquiera se descarga three.
  useEscena(
    marco,
    () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? Promise.reject() : import('../../../escena/confeti').then((m) => m.crearConfeti)),
    { alMontar: () => {} },
  );
  return (
    <Ventana titulo={texto} className={estilos.victoria!} estilo={{ '--jugador': TONOS[orden[0]!].neon, '--giro': `${orden[0]! * 90}deg`, '--largo': Math.max(8, ...ganan.map((c) => apodoDe(c).length)) } as CSSProperties}>
      <div className={estilos.rayos} aria-hidden="true" />
      <div className={estilos.centro}>
        {/* Para quien mira desde el otro lado. */}
        <p className={estilos.reflejo} aria-hidden="true">
          {texto}
        </p>
        <div className={estilos.munecos}>
          {ganan.map((c) => (
            <Muneco key={c} color={c} />
          ))}
        </div>
        <h2 className={estilos.gana}>{texto}</h2>
        {orden.length > ganan.length && (
          <p className={estilos.puestos}>{orden.slice(ganan.length).map((c, i) => `${ganan.length + i + 1}.º ${apodoDe(c)}`).join(' · ')}</p>
        )}
        <button type="button" className="principal" autoFocus onClick={alRepetir}>
          Otra partida
        </button>
        <div className={estilos.otros}>
          <button type="button" onClick={alArmar}>
            Cambiar jugadores
          </button>
          <button type="button" onClick={alSalir}>
            Salir
          </button>
        </div>
      </div>
      <div ref={marco} className={estilos.confeti} aria-hidden="true" />
    </Ventana>
  );
}
