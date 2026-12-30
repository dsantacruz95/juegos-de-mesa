// Las salas de cualquier juego: la puerta, el lobby, crear, entrar, y dirigir o seguir la sala.
import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { contar } from '../metricas/contar';
import { leerAsiento } from '../sala/asiento';
import { normalizarCodigo } from '../sala/codigo';
import type { Cuenta } from '../sala/firebase/sitio';
import type { AnfitrionDeSala } from '../sala/nucleo/anfitrion';
import type { ClienteDeSala, OpcionesDeCliente } from '../sala/nucleo/cliente';
import type { TransporteConRelevo } from '../sala/transporte/tipos';
import type { Ubicacion } from '../sala/ubicacion';
import { ConCuenta } from './ConCuenta';
import { useCuenta } from './cuenta';
import { dirigia, marcarDirige } from './dirige';
import { Entrar } from './Entrar';
import type { IdJuego } from './enlace';
import { ConMarca, type Identidad } from './identidad';
import { Lobby } from './Lobby';
import type { Avisos, MesaDeSala, TiposDeSala } from './mesa';
import { Pendiente } from './Pendiente';
import { Retomando } from './Retomando';
import { SalaAjena } from './SalaAjena';
import { SalaPropia } from './SalaPropia';
import { apodoDelSalto, saltoA } from './salto';
import { directorio, metricas, transporte } from './servicios';
import { conTransicion } from './transicion';
import { guardarUbicacion, leerUbicacion } from './ubicacionElegida';

export interface PropsDeCrearSala<A> {
  ubicacion: Ubicacion;
  alCambiarUbicacion: (ubicacion: Ubicacion) => void;
  alCrear: (anfitrion: A) => void;
  alVolver: () => void;
}

/** Lo que cada juego pone para tener salas. */
export interface JuegoEnSalas<
  T extends TiposDeSala,
  J,
  A extends AnfitrionDeSala<T> = AnfitrionDeSala<T>,
  C extends ClienteDeSala<T> = ClienteDeSala<T>,
> {
  id: IdJuego;
  /** Su personaje, su ambiente y sus frases; sin ella, las pantallas usan el emblema del catálogo. */
  identidad?: Identidad;
  cupo: number;
  admiteMirar?: boolean;
  negados: Record<T['negado'], string>;
  /** Los textos de un juego que pregunta antes de pasar el mando. */
  pide?: { pregunta: (nombre: string) => string; si: string };
  /** Cómo se nombra a quien dirige sin asiento, si no es un tablero. */
  sinAsiento?: string;
  cliente: (opciones: OpcionesDeCliente) => C;
  tomar: (codigo: string, opciones: { transport: TransporteConRelevo; foto?: string }) => Promise<A>;
  anunciar: (anfitrion: A, donde: typeof directorio) => () => void;
  jugadasPropias: (anfitrion: A, avisar: (motivo: T['negado'] | null) => void) => J;
  jugadasAjenas: (cliente: C) => J;
  pintar: (mesa: MesaDeSala<T['vista'], T['negado']> & J, avisos: Avisos) => ReactNode;
  crear: (props: PropsDeCrearSala<A>) => ReactNode;
  /** Arriba del lobby: cómo volver. Por defecto, a los otros juegos. */
  antes?: ReactNode;
  ayuda: ReactNode;
  /** En la puerta: cómo jugar sin entrar con la cuenta, si se puede. */
  salida?: ReactNode;
}

type Pantalla<A, C> =
  | { tipo: 'lobby' }
  | { tipo: 'crear' }
  | { tipo: 'entrar'; codigo: string | null }
  /** Sin apodo no se sabe cómo entrar si no se logra: se pregunta. */
  | { tipo: 'retomar'; codigo: string; apodo?: string }
  | { tipo: 'propia'; anfitrion: A }
  /** El apodo se guarda por si la sala resulta ser de otro juego; vacío al mirar. */
  | { tipo: 'ajena'; cliente: C; codigo: string; apodo: string; relevada?: boolean };

interface Props<T extends TiposDeSala, J, A extends AnfitrionDeSala<T>, C extends ClienteDeSala<T>> {
  juego: JuegoEnSalas<T, J, A, C>;
  /** Dice si hay una sala abierta, de la que no se sale por tocar la dirección. */
  ocupada?: RefObject<(() => boolean) | null>;
  /** La dirección ya no es de salas. */
  alSalirDeSalas?: () => void;
}

export function Salas<T extends TiposDeSala, J, A extends AnfitrionDeSala<T>, C extends ClienteDeSala<T>>(
  props: Props<T, J, A, C>,
) {
  return (
    <ConMarca juego={props.juego.id} identidad={props.juego.identidad}>
      <ConCuenta salida={props.juego.salida}>
        <Dentro {...props} />
      </ConCuenta>
    </ConMarca>
  );
}

const codigoDelEnlace = () => normalizarCodigo(new URLSearchParams(location.hash.slice(1)).get('sala') ?? '');

const ponerEnlace = (codigo: string | null) =>
  history.replaceState(null, '', location.pathname + location.search + (codigo ? `#sala=${codigo}` : '#salas'));

const RECIEN_MS = 10_000;

/** La pantalla con la que se llega se decide una vez por entrada: puede abrir una conexión. */
const llegadas = new WeakMap<Cuenta, unknown>();

function Dentro<T extends TiposDeSala, J, A extends AnfitrionDeSala<T>, C extends ClienteDeSala<T>>({
  juego,
  ocupada,
  alSalirDeSalas,
}: Props<T, J, A, C>) {
  const cuenta = useCuenta()!;
  const foto = cuenta.foto ?? undefined;
  const tomar = (codigo: string) => juego.tomar(codigo, { transport: transporte, foto });

  /** Sin apodo se entra a mirar. */
  const unirse = (codigo: string, apodo: string, relevada?: boolean): Pantalla<A, C> => {
    ponerEnlace(codigo);
    const desde = performance.now();
    const { deEstaPestana, guardado } = leerAsiento(codigo);
    const cliente = juego.cliente({
      transport: transporte,
      codigo,
      apodo,
      mirar: !!juego.admiteMirar && !apodo,
      // Solo se guarda con apodo cuando ya se estuvo sentado.
      conAsiento: !!(deEstaPestana ?? guardado)?.apodo,
      foto,
      // Recién relevada, la sala puede verse en pausa un instante: no se le quita a quien la acaba de tomar.
      dirigir: () => (relevada && performance.now() - desde < RECIEN_MS ? Promise.reject() : tomar(codigo)),
    });
    return { tipo: 'ajena', codigo, apodo, cliente, relevada };
  };

  const llegada = (): Pantalla<A, C> => {
    const codigo = codigoDelEnlace();
    if (!codigo) return { tipo: 'lobby' };
    const { deEstaPestana, guardado } = leerAsiento(codigo);
    // Quien dirigía y recarga, o viene a retomarla desde otra página, vuelve a dirigir.
    if (dirigia(codigo) || new URLSearchParams(location.hash.slice(1)).has('retomar'))
      return { tipo: 'retomar', codigo, apodo: (deEstaPestana ?? guardado)?.apodo };
    // Tras una recarga se vuelve solo al mismo asiento, o a mirar.
    if (deEstaPestana) return unirse(codigo, deEstaPestana.apodo);
    // Quien viene de la otra página ya escribió su apodo.
    const apodo = apodoDelSalto();
    return apodo ? unirse(codigo, apodo) : { tipo: 'entrar', codigo };
  };

  const [pantalla, poner] = useState<Pantalla<A, C>>(() => {
    if (!llegadas.has(cuenta)) llegadas.set(cuenta, llegada());
    return llegadas.get(cuenta) as Pantalla<A, C>;
  });
  const [ubicacion, ponerUbicacion] = useState(leerUbicacion);

  // Dentro de una sala no se sale por tocar la dirección.
  const libre = () => {
    if (pantalla.tipo === 'propia' || pantalla.tipo === 'retomar') return false;
    if (pantalla.tipo !== 'ajena') return true;
    const { situacion, anfitrion } = pantalla.cliente.vista();
    return situacion === 'terminado' && !anfitrion;
  };
  if (ocupada) ocupada.current = () => !libre();

  // Un enlace de sala pegado en esta misma pestaña.
  useEffect(() => {
    const alCambiar = () => {
      if (!libre()) return;
      const codigo = codigoDelEnlace();
      if (codigo) poner({ tipo: 'entrar', codigo });
      else if (location.hash === '#salas') poner({ tipo: 'lobby' });
      else alSalirDeSalas?.();
    };
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, [pantalla]);

  const cambiarUbicacion = (nueva: Ubicacion) => {
    guardarUbicacion(nueva);
    ponerUbicacion(nueva);
  };
  const irA = (nueva: Pantalla<A, C>) => {
    if (nueva.tipo === 'lobby' || nueva.tipo === 'crear') ponerEnlace(null);
    if (nueva.tipo === 'entrar' || nueva.tipo === 'retomar') ponerEnlace(nueva.codigo);
    if (nueva.tipo === 'propia') ponerEnlace(nueva.anfitrion.codigo);
    // Con una sala de por medio el cambio es inmediato: nada queda a medias.
    // Y si mientras tanto terminó de crearse una, se queda en ella: con el lobby encima seguiría viva sin que se vea.
    const enSala = (p: Pantalla<A, C>) => p !== pantalla && ['propia', 'ajena', 'retomar'].includes(p.tipo);
    if (['lobby', 'crear', 'entrar'].includes(nueva.tipo) && libre()) conTransicion(() => poner((ahora) => (enSala(ahora) ? ahora : nueva)));
    else poner(nueva);
  };
  const alLobby = () => irA({ tipo: 'lobby' });
  const alCrear = () => irA({ tipo: 'crear' });
  const retomar = (codigo: string) => irA({ tipo: 'retomar', codigo, apodo: leerAsiento(codigo).guardado?.apodo });

  // Lo mismo para quien creó la sala y para quien tomó el mando.
  const propia = (codigo: () => string) => ({
    anunciar: (anfitrion: AnfitrionDeSala<T>) => {
      const dejarDeAnunciar = juego.anunciar(anfitrion as A, directorio);
      const dejarDeContar = contar(juego.id, anfitrion, metricas);
      return () => {
        dejarDeAnunciar();
        dejarDeContar();
      };
    },
    jugadas: (anfitrion: AnfitrionDeSala<T>, avisar: (motivo: T['negado'] | null) => void) =>
      juego.jugadasPropias(anfitrion as A, avisar),
    negados: juego.negados,
    alRelevada: (apodo: string) => irA(unirse(codigo(), apodo, true)),
  });

  switch (pantalla.tipo) {
    case 'lobby':
      return (
        <Lobby
          juego={juego.id}
          antes={juego.antes}
          ayuda={juego.ayuda}
          pendiente={<Pendiente juego={juego.id} alRetomar={retomar} />}
          ubicacion={ubicacion}
          alCambiarUbicacion={cambiarUbicacion}
          alCrear={alCrear}
          alEntrar={(codigo) => irA({ tipo: 'entrar', codigo })}
        />
      );
    case 'crear':
      return juego.crear({
        ubicacion,
        alCambiarUbicacion: cambiarUbicacion,
        alCrear: (anfitrion) => irA({ tipo: 'propia', anfitrion }),
        alVolver: alLobby,
      });
    case 'entrar': {
      const { codigo } = pantalla;
      return (
        <Entrar
          key={codigo}
          codigo={codigo}
          antes={codigo && <Pendiente juego={juego.id} codigo={codigo} alRetomar={retomar} />}
          alEntrar={(c, apodo) => irA(unirse(c, apodo))}
          alMirar={juego.admiteMirar ? (c) => irA(unirse(c, '')) : undefined}
          alVolver={alLobby}
        />
      );
    }
    case 'retomar': {
      const { codigo, apodo } = pantalla;
      return (
        <Retomando
          key={codigo}
          codigo={codigo}
          tomar={() => tomar(codigo)}
          alListo={(anfitrion) => irA({ tipo: 'propia', anfitrion })}
          alFallar={() => {
            marcarDirige(codigo, false);
            irA(apodo === undefined ? { tipo: 'entrar', codigo } : unirse(codigo, apodo, true));
          }}
          alVolver={alLobby}
        />
      );
    }
    case 'propia': {
      const { anfitrion } = pantalla;
      return (
        <SalaPropia
          key={anfitrion.codigo}
          anfitrion={anfitrion}
          {...propia(() => anfitrion.codigo)}
          pintar={juego.pintar}
          alSalir={alLobby}
        />
      );
    }
    case 'ajena': {
      const { cliente, codigo, apodo } = pantalla;
      return (
        <SalaAjena
          key={cliente.id}
          cliente={cliente}
          codigo={codigo}
          cupo={juego.cupo}
          admiteMirar={juego.admiteMirar}
          jugadas={() => juego.jugadasAjenas(cliente)}
          pintar={juego.pintar}
          propia={propia(() => codigo)}
          alRelevada={propia(() => codigo).alRelevada}
          pide={juego.pide}
          sinAsiento={juego.sinAsiento}
          relevada={pantalla.relevada}
          alDirigir={() => {
            cliente.salir();
            irA({ tipo: 'retomar', codigo, apodo });
          }}
          alVolverASala={(suyo) => irA(unirse(codigo, suyo))}
          alOtroJuego={saltoA(juego.id, codigo, apodo)}
          alSalir={alLobby}
          alReintentar={(c) => irA({ tipo: 'entrar', codigo: c })}
          alCrear={alCrear}
        />
      );
    }
  }
}
