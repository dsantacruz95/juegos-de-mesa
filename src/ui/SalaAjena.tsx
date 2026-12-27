// La pantalla de quien entró a la sala de otra persona.
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { validarNombre } from '../sala/nucleo/anfitrion';
import { guardarAsiento, olvidarAsiento } from '../sala/asiento';
import { ESPERA_MS } from '../sala/nucleo/juego';
import type { MotivoRechazo } from '../sala/nucleo/mensajes';
import type { ClienteDeSala, VistaDeCliente } from '../sala/nucleo/cliente';
import { Salio } from './Ausencia';
import { Aviso } from './Aviso';
import estilos from './Formulario.module.css';
import type { Avisos, MesaDeSala, TiposDeSala } from './mesa';
import { recuperarConexion, soltarConexion } from './servicios';
import { FALLOS, FINES, rechazos } from './textos';
import { Titulo } from './Titulo';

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

  const { situacion, estado, jugadorId, fin, fallo, ausenteDesde } = vista;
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

  if ((situacion === 'dentro' || situacion === 'reconectando') && estado) {
    const mesa: MesaDeSala<T['vista'], T['negado']> & J = { ...acciones, estado, yo: jugadorId, esAnfitrion: false, salir };
    const corte =
      ausenteDesde === null ? (
        'Se cortó la conexión. Reconectando…'
      ) : (
        <Salio
          key="salio"
          // Sin asiento, quien dirige es un tablero.
          nombre={estado.jugadores.find((j) => j.id === estado.anfitrionId)?.apodo ?? 'El tablero'}
          hasta={ausenteDesde + ESPERA_MS}
          alSalir={salir}
        />
      );
    return pintar(mesa, situacion === 'reconectando' ? [corte] : []);
  }
  if (situacion === 'rechazado' && !salta)
    return (
      <Corregir cliente={cliente} rechazo={vista.rechazo!} cupo={cupo} admiteMirar={admiteMirar} alSalir={salir} />
    );
  if (situacion === 'terminado') {
    // Se dejó de esperar a quien dirige, que aún puede volver.
    const sinVolver = fin === 'sin_respuesta' && ausenteDesde !== null;
    const quien = estado?.jugadores.find((j) => j.id === estado.anfitrionId)?.apodo;
    const texto = sinVolver
      ? `${quien ?? (estado ? 'El tablero' : 'Quien creó la sala')} aún no vuelve. Si vuelve, la sala sigue.`
      : fin
        ? FINES[fin]
        : fallo && FALLOS[fallo];
    return (
      <Aviso titulo="No estás en la sala" texto={texto ?? undefined}>
        {(fallo || fin === 'abierto_en_otra_pestana' || fin === 'sin_respuesta') && (
          <button type="button" className="principal" onClick={() => alReintentar(fallo === 'sala_inexistente' ? null : codigo)}>
            Volver a intentar
          </button>
        )}
        {!sinVolver && (
          <button type="button" onClick={alCrear}>
            Crear sala
          </button>
        )}
        <button type="button" onClick={alSalir}>
          Ir al lobby
        </button>
      </Aviso>
    );
  }
  return (
    <Aviso
      titulo={`Entrando a la sala ${codigo}…`}
      texto={ausenteDesde === null ? undefined : 'Quien creó la sala salió un momento. Entrarás en cuanto vuelva.'}
    >
      <button type="button" onClick={salir}>
        Cancelar
      </button>
    </Aviso>
  );
}

/** Lo que la persona puede arreglar tras un rechazo: la clave o el apodo. */
function Corregir<T extends TiposDeSala>({
  cliente,
  rechazo,
  cupo,
  admiteMirar,
  alSalir,
}: {
  cliente: ClienteDeSala<T>;
  rechazo: NonNullable<VistaDeCliente<T>['rechazo']>;
  cupo: number;
  admiteMirar?: boolean;
  alSalir: () => void;
}) {
  const { motivo, esperaMs } = rechazo;
  const pideClave = motivo.startsWith('clave_');
  const pideApodo = motivo === 'apodo_usado' || motivo === 'apodo_invalido';
  // Los rechazos de asiento: quien solo mira no pasa por ellos.
  const puedeMirar = admiteMirar && (pideApodo || motivo === 'sala_llena' || motivo === 'muchos_asientos');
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
    <main className={estilos.pagina}>
      <Titulo>{pideClave ? 'Sala con clave' : pideApodo ? 'Elige otro apodo' : 'No se pudo entrar'}</Titulo>
      <form className={`panel ${estilos.formulario}`} onSubmit={enviar} noValidate>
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
        <div className="fila">
          {(pideClave || pideApodo) && (
            <button type="submit" className="principal" disabled={espera > 0}>
              Entrar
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
    </main>
  );
}
