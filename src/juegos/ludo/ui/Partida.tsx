// La partida en curso, en celular, PC o tele. Todo lo recibe por propiedades: no sabe de salas ni de Firebase.
// Lo que se ve (turno, fichas, frases, sonidos, ganador) sale del guion, no del estado recién llegado.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { BotonEmotes, ConEmotes, useEmotes, type MesaConEmotes } from '../../../ui/emotes/Emotes';
import { DefinicionesNeon } from '../../../ui/emotes/neon';
import { useDespierto, useLatido } from '../../../ui/ganchos';
import { distintas, equipoDe, jugadasDe, VENCIDOS_PARA_AUTOMATICO, type Color, type JugadorLudo, type Partida as PartidaDeLudo, type Suceso } from '../motor';
import { Bandeja, BotonLanzar, type Destino } from '../objetos/Bandeja';
import { DibujoDeObjeto } from '../objetos/Dibujo';
import { useObjetos, type Golpe } from '../objetos/useObjetos';
import { BotonAyuda, BotonSonido } from './Ayuda';
import { BandejaDelDado } from './Dado';
import { Fondo } from './Fondo';
import { Lienzo } from './Lienzo';
import estilos from './Partida.module.css';
import { PartidaCelular } from './PartidaCelular';
import { PartidaPC } from './PartidaPC';
import { Placa, type DatosDePlaca } from './Placa';
import { Simbolo } from './Simbolo';
import * as sonido from './sonido';
import { apodoDe, unir } from './textos';
import { useGuion } from './useGuion';
import { useNarracion } from './useNarracion';

/** La ficha que gana se ve entrar y celebrar antes de que la tape el final. */
const ANTES_DEL_FINAL_MS = 2_500;
const PANTALLA_GRANDE = '(min-width: 900px) and (min-height: 560px)';

export interface PropsDePartida {
  partida: PartidaDeLudo;
  /** Los de la sala: quién sigue conectado. */
  jugadores: readonly JugadorLudo[];
  sucesos: readonly Suceso[];
  /** `estado.hora`, la del estado que trajo estos sucesos: no el reloj medido del anfitrión. */
  hora: number;
  /** Mi id de jugador; null en la tele y para quien mira. */
  yo: string | null;
  /** El reloj de la sala, para la cuenta regresiva. */
  tiempo(): number;
  tirar(turnoId: number): void;
  mover(turnoId: number, ficha: number): void;
  volvi(): void;
  /** Sin ellos no hay emotes ni objetos. Son los de `MesaDeSala`. */
  emotear?: MesaConEmotes['emotear'];
  alEmote?: MesaConEmotes['alEmote'];
  /** El código, para quien mira la pantalla grande. */
  sala?: string;
  /** El botón de menú de la sala, en la cabecera. */
  menu?: ReactNode;
  /** Encima de la partida. `orden` es null hasta que la victoria ya se vio en el tablero. */
  final?(orden: readonly Color[] | null): ReactNode;
}

/** Lo que las dos distribuciones reciben ya resuelto: solo acomodan. */
export interface PropsDePantalla {
  /** El color del turno que se está viendo, para el título. */
  turno: Color | null;
  mio: boolean;
  titular: ReactNode;
  detalle: string;
  sala?: string;
  tiempo: ReactNode;
  menu: ReactNode;
  emotes: ReactNode;
  lanzar(className?: string): ReactNode;
  /** Por lugar de la pantalla: 0 abajo a la izquierda y en sentido horario. Con menos de 4 quedan huecos. */
  placa(lugar: number, tamano: 'chica' | 'grande'): ReactNode;
  colorEn(lugar: number): Color | null;
  apodoEn(lugar: number): string | undefined;
  lugarDelDado: number;
  dado(className: string | undefined): ReactNode;
  aviso: ReactNode;
}

function useMedia(consulta: string): boolean {
  const [cumple, poner] = useState(() => matchMedia(consulta).matches);
  useEffect(() => {
    const media = matchMedia(consulta);
    const alCambiar = () => poner(media.matches);
    media.addEventListener('change', alCambiar);
    return () => media.removeEventListener('change', alCambiar);
  }, [consulta]);
  return cumple;
}

/** La placa con lo suyo encima. Con los emotes silenciados no se le puede lanzar nada: deja de ser botón. */
function PlacaEnJuego({ datos, tamano, golpe, arriba, alTocar }: { datos: DatosDePlaca; tamano: 'chica' | 'grande'; golpe?: Golpe; arriba: boolean; alTocar?: () => void }) {
  const emotes = useEmotes();
  return (
    <>
      <Placa datos={datos} tamano={tamano} golpeada={!!golpe} alTocar={emotes && !emotes.silencio ? alTocar : undefined} />
      {golpe?.burbuja && (
        <span key={golpe.id} className={estilos.burbuja} data-arriba={arriba || undefined} data-golpe={golpe.objeto}>
          <DibujoDeObjeto objeto={golpe.objeto} />
        </span>
      )}
    </>
  );
}

/** Los segundos que quedan. Se repinta solo y vacía el aro de la placa sin mover el resto de la pantalla. */
function Cuenta({ desde, limite, tiempo, color }: { desde: number; limite: number; tiempo(): number; color: Color }) {
  useLatido(200);
  const falta = Math.max(0, Math.min(limite - desde, limite - tiempo()));
  const aro = () => document.querySelector<HTMLElement>(`[data-placa="${color}"]`);
  useEffect(() => aro()?.style.setProperty('--queda', String(falta / (limite - desde))));
  useEffect(() => () => aro()?.style.setProperty('--queda', '1'), [color]);
  const segundos = Math.ceil(falta / 1000);
  return (
    <b className={estilos.tiempo} data-apuro={segundos <= 5 || undefined} role="timer" aria-label={`${segundos} segundos`}>
      {segundos}
    </b>
  );
}

export function Partida(props: PropsDePartida) {
  const { partida, jugadores, sucesos, hora, yo, tiempo, emotear, alEmote, sala, menu, final } = props;
  const pagina = useRef<HTMLDivElement>(null);
  const grande = useMedia(PANTALLA_GRANDE);
  const guion = useGuion(partida, sucesos, hora);
  const { actual, actos, cuadro } = guion;
  const [senalada, senalar] = useState<number | null>(null);
  useDespierto(true);

  const miPuesto = partida.puestos.find((p) => p.jugadorId === yo);
  const miColor = miPuesto?.color ?? null;
  const { frase, terminada } = useNarracion(partida, guion, miColor);
  const nombre = (c: Color) => apodoDe(partida, sucesos, c);

  // De quién es lo que se está viendo: mientras se cuenta un tiro, de quien lo hizo, aunque el turno ya pasó.
  const pendiente = actos.find((a) => a.suceso.tipo !== 'salio' && a.suceso.tipo !== 'automatico' && a.fin > performance.now())?.suceso;
  const turno = partida.turno;
  const contando = pendiente && 'color' in pendiente ? pendiente : null;
  const mostrado: Color | null = terminada
    ? partida.orden[0]!
    : contando ? (contando.tipo === 'mueve' ? (contando.por ?? contando.color) : contando.color) : (turno?.color ?? null);
  const mueve: Color | null = contando ? (contando.tipo === 'mueve' ? contando.color : mostrado) : (turno?.mueve ?? mostrado);
  const porPareja = !terminada && mueve !== mostrado;
  const mio = miColor !== null && mostrado === miColor;

  const puedeJugar = actual.libre && !!turno && turno.color === miColor;
  const puedeTirar = puedeJugar && turno!.paso === 'tirar';
  const dado = actual.libre && turno?.paso === 'elegir' ? turno.dado : null;
  const jugadas = puedeJugar && dado ? distintas(jugadasDe(partida, turno.mueve, dado)) : [];

  // Un solo envío por paso: el segundo toque no viaja.
  const enviado = useRef({ id: -1, t: 0 });
  const enviar = (f: (turnoId: number) => void) => {
    const id = turno!.id;
    if (enviado.current.id === id && performance.now() - enviado.current.t < 1_500) return;
    enviado.current = { id, t: performance.now() };
    f(id);
  };

  // Con teclado, el foco sigue a lo que toca hacer: el botón de tirar desaparece al usarlo.
  const conTeclado = useRef(false);
  useEffect(() => {
    if (puedeTirar) sonido.miTurno();
  }, [puedeTirar && turno!.id]);
  const hayJugadas = jugadas.length > 0;
  useEffect(() => {
    if (!hayJugadas || !conTeclado.current) return;
    const id = setTimeout(() => pagina.current?.querySelector<HTMLElement>('[data-ficha]')?.focus(), 80);
    return () => clearTimeout(id);
  }, [hayJugadas]);

  // El botón recién usado desaparece: el foco va a la bandeja del dado, que es «Tirar» cuando me toca.
  useEffect(() => {
    if (!conTeclado.current || hayJugadas || terminada) return;
    if (document.activeElement && document.activeElement !== document.body) return;
    pagina.current?.querySelector<HTMLElement>('[data-dado]')?.focus();
  });

  const [tapar, ponerTapar] = useState(false);
  useEffect(() => {
    if (!terminada) return ponerTapar(false);
    const id = setTimeout(() => ponerTapar(true), ANTES_DEL_FINAL_MS);
    return () => clearTimeout(id);
  }, [terminada]);

  const { lanzado, golpes, recibir } = useObjetos(
    partida.puestos,
    miColor,
    () => matchMedia('(prefers-reduced-motion: reduce)').matches || !pagina.current?.querySelector('[data-escena="3d"]'),
  );

  // Las fichas de cada quien según lo que ya se contó.
  const poses = actual.poses;
  const fichasDe = (c: Color) => poses.filter((p) => p.color === c).map((p) => (p.p < 1 ? p.de : p.a));

  const frente = miColor ?? 0;
  const enLugar = (lugar: number) => partida.puestos.find((p) => p.color === (frente + lugar) % 4);
  const parejas = partida.modo === 'parejas';
  const destinos: Destino[] = miPuesto ? partida.puestos.filter((p) => p !== miPuesto && !p.salio).map((p) => ({ color: p.color, apodo: p.apodo })) : [];
  const [destino, apuntar] = useState<Color | null>(null);
  const idLanzar = useId();
  const puedeLanzar = !!emotear && !!miPuesto && 'popover' in HTMLElement.prototype;
  // Sin elegir a nadie, a quien está jugando.
  const elegido = destino ?? (mostrado !== miColor ? mostrado : null);

  const placa = (lugar: number, tamano: 'chica' | 'grande') => {
    const puesto = enLugar(lugar);
    if (!puesto) return null;
    const c = puesto.color;
    const conectado = jugadores.find((j) => j.id === puesto.jugadorId)?.conectado;
    const nota = puesto.salio
      ? 'salió'
      : !conectado
        ? 'sin señal'
        : puesto.vencidos >= VENCIDOS_PARA_AUTOMATICO
          ? 'automático'
          : porPareja && c === mueve
            ? (mio ? 'juegas tú' : `juega ${nombre(mostrado!)}`)
            : parejas && miColor !== null && c !== miColor && equipoDe(c, 'parejas') === equipoDe(miColor, 'parejas')
              ? 'tu pareja'
              : undefined;
    const datos: DatosDePlaca = {
      color: c,
      apodo: puesto.apodo,
      fichas: fichasDe(c),
      yo: c === miColor,
      enTurno: c === mostrado,
      queda: null,
      nota,
      pareja: parejas ? (((c + 2) % 4) as Color) : undefined,
      id: puesto.jugadorId,
    };
    // Mientras elijo ficha, las placas no son botones: las píldoras pueden quedarles encima.
    const tocable = puedeLanzar && !jugadas.length && destinos.some((d) => d.color === c);
    return (
      <div className={estilos.placa} data-juega={c === mostrado || undefined} data-pareja={(porPareja && c === mueve) || undefined}>
        <PlacaEnJuego
          datos={datos}
          tamano={tamano}
          golpe={golpes[c]}
          arriba={lugar === 0 || lugar === 3}
          alTocar={tocable ? () => {
            apuntar(c);
            document.getElementById(idLanzar)?.showPopover();
          } : undefined}
        />
      </div>
    );
  };

  const ganadores = partida.orden.slice(0, parejas ? 2 : 1);
  const gane = terminada && miColor !== null && ganadores.includes(miColor);
  const titular = terminada ? (
    gane ? '¡Ganaste!' : `¡${ganadores.length > 1 ? 'Ganan' : 'Ganó'} ${unir(ganadores.map(nombre))}!`
  ) : porPareja ? (
    <>
      {mio ? 'Mueves' : `${nombre(mostrado!)},`} por {nombre(mueve!)} <Simbolo color={mueve!} className={estilos.enTitulo} />
    </>
  ) : mio ? (
    '¡Tu turno!'
  ) : mostrado === null ? (
    'Ludo'
  ) : (
    `Turno de ${nombre(mostrado)}`
  );

  const deQuien = porPareja ? ` de ${nombre(mueve!)}` : '';
  const orden = puedeTirar
    ? `${porPareja ? `Mueves las fichas${deQuien}. ` : ''}Toca el dado`
    : jugadas.length
      ? `Sacaste ${dado}: elige una ficha${deQuien}`
      : null;
  const detalle = terminada
    ? (gane ? (parejas ? 'Tu pareja y tú metieron todas' : 'Metiste todas tus fichas') : 'Se acabó la partida')
    : orden
      ? (puedeTirar && frase?.notable ? `${frase.texto}. ${orden}` : orden)
      : (frase?.texto ?? (mostrado === null ? '' : `Le toca a ${nombre(mostrado)}`));
  const anuncio = terminada
    ? `${typeof titular === 'string' ? titular : ''} ${detalle}`
    : [frase?.texto, puedeTirar ? `Tu turno. ${orden}` : orden].filter(Boolean).join('. ');

  const lugarDelDado = mostrado === null ? 0 : (mostrado - frente + 4) % 4;
  const automatico = !!miPuesto && !!turno && miPuesto.vencidos >= VENCIDOS_PARA_AUTOMATICO;
  const pantalla: PropsDePantalla = {
    turno: porPareja ? mueve : mostrado,
    mio,
    titular,
    detalle,
    sala,
    tiempo: actual.libre && turno && turno.limite !== null && (
      <Cuenta desde={turno.desde} limite={turno.limite} tiempo={tiempo} color={turno.color} />
    ),
    menu: (
      <>
        {grande && <BotonSonido />}
        <BotonAyuda conSonido={!grande} />
        {menu}
      </>
    ),
    emotes: (
      <BotonEmotes>
        <Bandeja destinos={destinos} destino={elegido} alElegir={apuntar} />
      </BotonEmotes>
    ),
    lanzar: (className) => puedeLanzar && <BotonLanzar id={idLanzar} className={className} destinos={destinos} destino={elegido} alElegir={apuntar} />,
    placa,
    colorEn: (lugar) => enLugar(lugar)?.color ?? null,
    apodoEn: (lugar) => enLugar(lugar)?.apodo,
    lugarDelDado,
    dado: (className) => (
      <BandejaDelDado
        className={className}
        color={mostrado}
        puede={puedeTirar}
        dice={terminada || mostrado === null ? '' : mio ? (jugadas.length ? 'Elige una ficha' : '') : `Juega ${nombre(mostrado)}`}
        alTirar={() => enviar(props.tirar)}
      />
    ),
    aviso: automatico && (
      <div className={estilos.automatico}>
        <p>Juegas en automático</p>
        <button type="button" className="principal" onClick={props.volvi}>
          Aquí estoy
        </button>
      </div>
    ),
  };
  const Distribucion = grande ? PartidaPC : PartidaCelular;

  return (
    <ConEmotes
      mesa={{ yo, estado: { jugadores }, emotear, alEmote }}
      lista={sonido.EMOTES_DE_LUDO}
      apodoDe={(id) => jugadores.find((j) => j.id === id)?.apodo ?? ''}
      alRecibir={recibir}
    >
      <div
        ref={pagina}
        className={estilos.raiz}
        data-fin={terminada || undefined}
        onPointerDownCapture={() => {
          conTeclado.current = false;
          sonido.activar();
        }}
        onKeyDownCapture={() => {
          conTeclado.current = true;
          sonido.activar();
        }}
      >
        <DefinicionesNeon />
        <Fondo turno={mostrado} />
        <Lienzo
          estado={{
            porCasa: partida.largo === 'rapido' ? 2 : 4,
            frente,
            mesa: false,
            // Los aros van bajo las fichas que se mueven: las del compañero cuando toca.
            turno: mueve,
            invita: puedeTirar,
            elegibles: jugadas.map((j) => ({ color: turno!.mueve, ficha: j.ficha, de: j.de, a: j.a })),
            senalada,
            cuadro,
          }}
          turnoId={turno?.id ?? null}
          libre={actual.libre}
          jugadas={jugadas}
          dado={dado}
          lanzado={lanzado}
          alElegir={(ficha) => enviar((id) => props.mover(id, ficha))}
          alSenalar={senalar}
        >
          <Distribucion {...pantalla} />
        </Lienzo>
        {/* Fuera del flujo: suelto al final de la página la alargaría un píxel. */}
        <div className={estilos.lector}>
          <p className="oculto" role="status">
            {anuncio}
          </p>
        </div>
        {final?.(tapar ? partida.orden : null)}
      </div>
    </ConEmotes>
  );
}
