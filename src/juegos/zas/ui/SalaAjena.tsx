// La pantalla de quien entró a la sala de otra persona.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { validarNombre } from '../../../sala/anfitrion';
import { guardarAsiento, olvidarAsiento } from '../../../sala/asiento';
import type { Cliente, VistaCliente } from '../../../sala/cliente';
import { Aviso } from './Aviso';
import estilos from './Formulario.module.css';
import type { Mesa } from './mesa';
import { Sala } from './Sala';
import { FALLOS, FINES, RECHAZOS } from './textos';
import { Titulo } from './Titulo';

interface Props {
  cliente: Cliente;
  codigo: string;
  alSalir: () => void;
  /** Sin código, para escribirlo de nuevo. */
  alReintentar: (codigo: string | null) => void;
  alCrear: () => void;
}

export function SalaAjena({ cliente, codigo, alSalir, alReintentar, alCrear }: Props) {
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

  const { situacion, estado, jugadorId, fin, fallo } = vista;
  const apodo = estado?.jugadores.find((j) => j.id === jugadorId)?.apodo;

  useEffect(() => {
    if (situacion === 'dentro' && apodo) guardarAsiento(codigo, { apodo, secreto: cliente.secreto });
  }, [situacion, apodo, codigo, cliente]);
  useEffect(() => {
    if (fin === 'expulsado' || fin === 'anfitrion_salio') olvidarAsiento(codigo);
  }, [fin, codigo]);

  const acciones = useMemo(
    () => ({
      tiempo: () => cliente.tiempoAnfitrion(),
      jugar: (turnoId: number, palabra: string) => cliente.jugar(turnoId, palabra),
      impugnar: (jugadaId: number) => cliente.impugnar(jugadaId),
      votar: (votoId: number, vale: boolean) => cliente.votar(votoId, vale),
      alNegado: (f: Parameters<Mesa['alNegado']>[0]) => {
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
    // Cancelar antes de entrar tampoco pierde el asiento de una visita anterior.
    olvidarAsiento(codigo, !estado || enPartida);
    cliente.salir();
    alSalir();
  };

  if ((situacion === 'dentro' || situacion === 'reconectando') && estado && jugadorId) {
    const mesa: Mesa = { ...acciones, estado, yo: jugadorId, esAnfitrion: false, salir };
    return (
      <Sala
        mesa={mesa}
        avisos={situacion === 'reconectando' ? ['Se cortó la conexión. Reconectando…'] : []}
      />
    );
  }
  if (situacion === 'rechazado') return <Corregir cliente={cliente} rechazo={vista.rechazo!} alSalir={salir} />;
  if (situacion === 'terminado') {
    return (
      <Aviso titulo="No estás en la sala" texto={fin ? FINES[fin] : fallo ? FALLOS[fallo] : undefined}>
        {(fallo || fin === 'abierto_en_otra_pestana' || fin === 'sin_respuesta') && (
          <button type="button" className="principal" onClick={() => alReintentar(fallo === 'sala_inexistente' ? null : codigo)}>
            Volver a intentar
          </button>
        )}
        <button type="button" onClick={alCrear}>
          Crear sala
        </button>
        <button type="button" onClick={alSalir}>
          Ir al lobby
        </button>
      </Aviso>
    );
  }
  return (
    <Aviso titulo={`Entrando a la sala ${codigo}…`}>
      <button type="button" onClick={salir}>
        Cancelar
      </button>
    </Aviso>
  );
}

/** Lo que la persona puede arreglar tras un rechazo: la clave o el apodo. */
function Corregir({
  cliente,
  rechazo,
  alSalir,
}: {
  cliente: Cliente;
  rechazo: NonNullable<VistaCliente['rechazo']>;
  alSalir: () => void;
}) {
  const { motivo, esperaMs } = rechazo;
  const pideClave = motivo.startsWith('clave_');
  const pideApodo = motivo === 'apodo_usado' || motivo === 'apodo_invalido';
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
          {RECHAZOS[motivo]}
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
          <button type="button" onClick={alSalir}>
            Volver al lobby
          </button>
        </div>
      </form>
    </main>
  );
}
