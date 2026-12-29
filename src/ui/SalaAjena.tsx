// La pantalla de quien entró a la sala de otra persona.
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { validarNombre } from '../sala/nucleo/anfitrion';
import { guardarAsiento, olvidarAsiento } from '../sala/asiento';
import type { AnfitrionDeSala } from '../sala/nucleo/anfitrion';
import { ESPERA_MS, GUARDAR_MS } from '../sala/nucleo/juego';
import type { MotivoRechazo } from '../sala/nucleo/mensajes';
import type { ClienteDeSala, VistaDeCliente } from '../sala/nucleo/cliente';
import { Pasajero, Pide, Salio, useAvisoCorto } from './Ausencia';
import { Aviso } from './Aviso';
import { Cargando } from './Cargando';
import { volverAEntrar } from './ConCuenta';
import { Entrada } from './Entrada';
import estilos from './Entrada.module.css';
import type { Avisos, MesaDeSala, TiposDeSala } from './mesa';
import type { Objeto } from './objetos';
import { Terminada, usePropia, type Propia } from './SalaPropia';
import { recuperarConexion, soltarConexion } from './servicios';
import { apodoDe, FALLOS, FINES, hora, rechazos } from './textos';

/** Qué se dibuja según por qué se dejó de estar en la sala. */
const DIBUJOS: Record<string, Objeto> = {
  anfitrion_salio: 'puerta',
  abierto_en_otra_pestana: 'pantallas',
  expulsado: 'maleta',
  sin_respuesta: 'cable',
  sala_inexistente: 'lupa',
  vetado: 'maleta',
};

interface Props<T extends TiposDeSala, J> {
  cliente: ClienteDeSala<T>;
  codigo: string;
  cupo: number;
  /** Si no hay asiento (sala llena, apodo usado) se ofrece mirar. */
  admiteMirar?: boolean;
  /** Lo que la mesa suma para jugar. */
  jugadas: () => J;
  pintar: (mesa: MesaDeSala<T['vista'], T['negado']> & J, avisos: Avisos) => ReactNode;
  /** El anfitrión habla otro protocolo: la sala puede ser de otro juego. Sin esto se avisa de la versión. */
  alOtroJuego?: () => void;
  /** Si le toca dirigir, esta misma pantalla pasa a hacerlo sin perder lo que mostraba. */
  propia: Omit<Propia<T, J>, 'alRelevada' | 'alSalir'>;
  alRelevada: (apodo: string) => void;
  /** Los textos de un juego que pregunta antes de pasar el mando. */
  pide?: { pregunta: (nombre: string) => string; si: string };
  /** Cómo se nombra a quien dirige sin asiento. */
  sinAsiento?: string;
  /** Venía dirigiendo y otra pantalla siguió. */
  relevada?: boolean;
  /** Tomar el mando desde aquí: la cuenta ya dirige la sala en otro equipo. */
  alDirigir: () => void;
  /** Tras dejar de esperar, entrar otra vez con el mismo apodo. */
  alVolverASala: (apodo: string) => void;
  alSalir: () => void;
  /** Sin código, para escribirlo de nuevo. */
  alReintentar: (codigo: string | null) => void;
  alCrear: () => void;
}

export function SalaAjena<T extends TiposDeSala, J>({
  cliente,
  codigo,
  cupo,
  admiteMirar,
  jugadas,
  pintar,
  alOtroJuego,
  alSalir,
  alReintentar,
  alCrear,
  propia: opcionesPropias,
  alRelevada,
  pide,
  sinAsiento = 'El tablero',
  relevada,
  alDirigir,
  alVolverASala,
}: Props<T, J>) {
  const [vista, ponerVista] = useState(() => cliente.vista());
  useEffect(() => {
    const dejar = cliente.observar(ponerVista);
    const alVer = () => {
      if (document.visibilityState === 'visible') cliente.alVolver();
    };
    document.addEventListener('visibilitychange', alVer);
    return () => {
      dejar();
      document.removeEventListener('visibilitychange', alVer);
    };
  }, [cliente]);

  const { situacion, estado, jugadorId, fin, fallo, ausenteDesde, puedeDirigir } = vista;
  const dirigida = vista.anfitrion as AnfitrionDeSala<T> | null;
  const propia = usePropia(dirigida, { ...opcionesPropias, alRelevada, alSalir });
  // Quién dirigía la última vez que se supo, para contar el cambio.
  const nombreDe = (id: string) => estado?.jugadores.find((j) => j.id === id)?.apodo ?? sinAsiento;
  const dueno = useRef<string | null>(null);
  const [cambio, ponerCambio] = useAvisoCorto();
  const anfitrionId = estado?.anfitrionId;
  useEffect(() => {
    if (dirigida) {
      if (dueno.current && dueno.current !== jugadorId)
        ponerCambio(`${nombreDe(dueno.current)} salió. Ahora tu pantalla dirige la partida: déjala a la vista.`);
      return;
    }
    if (!anfitrionId || situacion !== 'dentro') return;
    const antes = dueno.current;
    dueno.current = anfitrionId;
    if (anfitrionId === jugadorId) return;
    if (antes && antes !== anfitrionId) ponerCambio(`Ahora dirige ${nombreDe(anfitrionId)}.`);
    else if (!antes && relevada)
      ponerCambio(
        `${nombreDe(anfitrionId)} siguió dirigiendo mientras no estabas. ${jugadorId ? 'Estás en tu asiento.' : 'Ahora estás mirando.'}`,
      );
  }, [anfitrionId, situacion, dirigida]);
  const contado = cambio ? [<Pasajero key="relevo" texto={cambio} />] : [];
  const apodo = estado?.jugadores.find((j) => j.id === jugadorId)?.apodo;
  const salta = !!alOtroJuego && vista.rechazo?.motivo === 'version';
  useEffect(() => {
    if (salta) alOtroJuego();
  }, [salta]);

  useEffect(() => {
    // Quien mira se guarda sin apodo, para volver a mirar tras una recarga.
    if (situacion === 'dentro' && (apodo || jugadorId === null))
      guardarAsiento(codigo, { apodo: apodo ?? '' });
  }, [situacion, jugadorId, apodo, codigo, cliente]);
  useEffect(() => {
    if (fin === 'expulsado' || fin === 'anfitrion_salio') olvidarAsiento(codigo);
  }, [fin, codigo]);
  // Ya no se reintenta solo: la conexión se suelta hasta que la persona salga de este aviso.
  const rendido = fin === 'sin_respuesta';
  useEffect(() => {
    if (!rendido) return;
    soltarConexion();
    return recuperarConexion;
  }, [rendido]);

  const acciones = useMemo(
    () => ({
      ...jugadas(),
      // Sin quien dirija, el juego está detenido: los relojes se quedan donde iban.
      tiempo: () => {
        const { ausenteDesde, estado } = cliente.vista();
        // Si ya venía quieto, no hay nada que descontar.
        const quieto = ausenteDesde === null || (estado as { quietoEn?: number | null } | null)?.quietoEn != null;
        return cliente.tiempoAnfitrion() - (quieto ? 0 : Date.now() - ausenteDesde!);
      },
      emotear: (n: number) => cliente.emotear(n),
      alEmote: (f: (de: string, n: number) => void) => cliente.alEmote(f),
      alNegado: (f: (motivo: T['negado']) => void) => {
        const dejar = cliente.alNegado((_accion, motivo) => f(motivo));
        return () => void dejar();
      },
      iniciar: () => {},
      expulsar: () => {},
      cerrarEntrada: () => {},
    }),
    [cliente],
  );

  const salir = () => {
    // En plena partida el asiento se conserva: se puede volver con los puntos.
    const enPartida = !!estado?.partida && estado.partida.fase !== 'finPartida';
    // Cancelar antes de entrar tampoco pierde el asiento de una visita anterior. Sin conexión no se pudo
    // avisar la salida: el asiento sigue ocupado y hay que poder volver a él.
    olvidarAsiento(codigo, !estado || enPartida || situacion === 'reconectando');
    cliente.salir();
    alSalir();
  };

  if (fallo === 'sin_cuenta')
    return (
      <Aviso titulo="Entra con tu cuenta para volver" animo="normal" objeto="candado">
        <button type="button" className="principal" onClick={volverAEntrar}>
          Entrar
        </button>
      </Aviso>
    );
  if (propia) {
    if (propia.terminada) return <Terminada motivo={propia.terminada} alSalir={alSalir} />;
    // En el mismo sitio que la mesa de invitado: lo escrito y lo elegido se conservan.
    return pintar(propia.mesa, [...propia.avisos, ...contado]);
  }
  // Quien dirigía y ya no, sin asiento ni nombre.
  const quienDirige = estado ? apodoDe(estado.jugadores, estado.anfitrionId) : '';
  const pregunta = (nombre: string) => pide?.pregunta(nombre) ?? `${nombre} salió. ¿Quieres dirigir tú?`;
  const si = pide?.si ?? 'Dirigir yo';

  if ((situacion === 'dentro' || situacion === 'reconectando') && estado) {
    const mesa: MesaDeSala<T['vista'], T['negado']> & J = { ...acciones, estado, yo: jugadorId, esAnfitrion: false, salir };
    // Sin asiento no hay apodo que nombrar.
    const nombre = estado.jugadores.some((j) => j.id === estado.anfitrionId) ? quienDirige : sinAsiento;
    const corte =
      ausenteDesde === null ? (
        'Se cortó la conexión. Reconectando…'
      ) : puedeDirigir ? (
        <Pide
          key="pide"
          nombre={nombre}
          pregunta={pregunta(nombre)}
          si={si}
          hasta={ausenteDesde + ESPERA_MS}
          alAceptar={() => void cliente.dirigir()}
          alSalir={salir}
        />
      ) : (
        <Salio
          key="salio"
          nombre={nombre}
          hasta={ausenteDesde + ESPERA_MS}
          alSalir={salir}
        />
      );
    return pintar(mesa, situacion === 'reconectando' ? [corte, ...contado] : contado);
  }
  if (situacion === 'rechazado' && !salta)
    return (
      <Corregir
        cliente={cliente}
        rechazo={vista.rechazo!}
        cupo={cupo}
        admiteMirar={admiteMirar}
        alDirigir={alDirigir}
        alSalir={salir}
      />
    );
  if (situacion === 'terminado') {
    // Se dejó de esperar a quien dirige, que aún puede volver.
    const sinVolver = fin === 'sin_respuesta' && ausenteDesde !== null;
    const quien = estado?.jugadores.find((j) => j.id === estado.anfitrionId)?.apodo;
    const texto = sinVolver
      ? `${quien ?? (estado ? sinAsiento : 'Quien creó la sala')} aún no vuelve. La sala quedó guardada hasta las ${hora(ausenteDesde + GUARDAR_MS)}.`
      : relevada && fallo === 'sala_inexistente'
        ? 'La sala terminó.'
        : fin
          ? FINES[fin]
          : fallo && FALLOS[fallo];
    return (
      <Aviso
        titulo="No estás en la sala"
        texto={texto ?? undefined}
        objeto={sinVolver ? 'reloj' : (DIBUJOS[fin ?? fallo ?? ''] ?? 'cable')}
        animo={fin === 'abierto_en_otra_pestana' || sinVolver ? 'normal' : 'triste'}
      >
        {sinVolver && (
          <button type="button" className="principal" onClick={() => alVolverASala(apodo ?? '')}>
            Volver a la sala
          </button>
        )}
        {!sinVolver && (fallo || fin === 'abierto_en_otra_pestana' || fin === 'sin_respuesta') && (
          <button type="button" className="principal" onClick={() => alReintentar(fallo === 'sala_inexistente' ? null : codigo)}>
            Volver a intentar
          </button>
        )}
        {!sinVolver && (
          <button type="button" className={fin === 'expulsado' || fin === 'anfitrion_salio' ? 'principal' : undefined} onClick={alCrear}>
            Crear sala
          </button>
        )}
        <button type="button" onClick={alSalir}>
          Ir al lobby
        </button>
      </Aviso>
    );
  }
  const pausa = puedeDirigir
    ? pregunta('Quien dirigía')
    : ausenteDesde === null
      ? undefined
      : vista.sinMando
        ? 'Solo puede seguir quien ya juega en la sala. Espera: entrarás sin hacer nada.'
        : 'Quien creó la sala salió un momento. Entrarás en cuanto vuelva.';
  return (
    <Cargando
      momento="entrando"
      titulo={`Entrando a la sala ${codigo}…`}
      siTarda={pausa ? undefined : 'Está tardando más de lo normal. Revisa tu internet y el código.'}
      acciones={
        <>
          {puedeDirigir && (
            <button type="button" className="principal" onClick={() => void cliente.dirigir()}>
              {si}
            </button>
          )}
          <button type="button" onClick={salir}>
            Cancelar
          </button>
        </>
      }
    >
      {pausa && (
        <p className={estilos.aviso} role="alert">
          {pausa}
        </p>
      )}
    </Cargando>
  );
}

/** Lo que la persona puede arreglar tras un rechazo: la clave o el apodo. */
function Corregir<T extends TiposDeSala>({
  cliente,
  rechazo,
  cupo,
  admiteMirar,
  alDirigir,
  alSalir,
}: {
  cliente: ClienteDeSala<T>;
  rechazo: NonNullable<VistaDeCliente<T>['rechazo']>;
  cupo: number;
  admiteMirar?: boolean;
  alDirigir: () => void;
  alSalir: () => void;
}) {
  const { motivo, esperaMs } = rechazo;
  const pideClave = motivo.startsWith('clave_');
  const pideApodo = motivo === 'apodo_usado' || motivo === 'apodo_invalido';
  // Los rechazos de asiento: quien solo mira no pasa por ellos.
  const enOtra = motivo === 'muchos_asientos';
  const puedeMirar = admiteMirar && (pideApodo || motivo === 'sala_llena' || enOtra);
  const [valor, ponerValor] = useState('');
  const [espera, ponerEspera] = useState(() => Math.ceil((esperaMs ?? 0) / 1000));
  useEffect(() => {
    if (espera <= 0) return;
    const id = setTimeout(() => ponerEspera(espera - 1), 1000);
    return () => clearTimeout(id);
  }, [espera]);

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    if (espera > 0) return;
    if (pideClave && valor) cliente.reintentarEntrada({ clave: valor });
    if (pideApodo && validarNombre(valor, 16)) cliente.reintentarEntrada({ apodo: valor });
  };

  return (
    <Entrada
      titulo={pideClave ? 'Sala con clave' : pideApodo ? 'Elige otro apodo' : enOtra ? 'Ya estás en esta sala' : 'No se pudo entrar'}
      animo={motivo === 'clave_requerida' || enOtra ? 'normal' : 'triste'}
      objeto={pideClave ? 'candado' : enOtra ? 'pantallas' : motivo === 'sala_llena' || motivo === 'sin_lugar_para_mirar' ? 'lleno' : pideApodo ? undefined : 'puerta'}
      salto={rechazo}
    >
      <form className={estilos.formulario} onSubmit={enviar} noValidate>
        {/* La primera vez no es un error: solo se pide la clave. */}
        <p role={motivo === 'clave_requerida' ? undefined : 'alert'}>
          {rechazos(cupo)[motivo as MotivoRechazo]}
          {espera > 0 && ` Espera ${espera} s.`}
        </p>
        {(pideClave || pideApodo) && (
          <label>
            {pideClave ? 'Clave de la sala' : 'Tu apodo'}
            <input
              key={pideClave ? 'clave' : 'apodo'}
              type={pideClave ? 'password' : 'text'}
              value={valor}
              onChange={(e) => ponerValor(e.target.value)}
              autoComplete="off"
              autoFocus
            />
          </label>
        )}
        {pideClave && <p className="suave">No uses una contraseña de otra cuenta.</p>}
        <div className={estilos.acciones}>
          {(pideClave || pideApodo) && (
            <button type="submit" className="principal" disabled={espera > 0}>
              Entrar
            </button>
          )}
          {enOtra && (
            <button type="button" className="principal" onClick={alDirigir}>
              Dirigir desde aquí
            </button>
          )}
          {puedeMirar && (
            <button type="button" onClick={() => cliente.reintentarEntrada({ mirar: true })}>
              Solo mirar
            </button>
          )}
          <button type="button" onClick={alSalir}>
            Volver al lobby
          </button>
        </div>
      </form>
    </Entrada>
  );
}
