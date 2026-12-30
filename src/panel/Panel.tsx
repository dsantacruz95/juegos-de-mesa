// El panel de quien lleva los juegos: cuánto se juega ahora y cuánto se jugó. Solo números, nunca nombres.
import { useEffect, useState } from 'react';
import type { SalaEnVivo } from '../metricas/forma';
import { Aviso } from '../ui/Aviso';
import { Cargando } from '../ui/Cargando';
import { ConCuenta } from '../ui/ConCuenta';
import { Copiar } from '../ui/Copiar';
import { useCuenta } from '../ui/cuenta';
import { salirDeLaCuenta } from '../ui/MenuCuenta';
import { Titulo } from '../ui/Titulo';
import { Ahora } from './Ahora';
import { inicioDe, type Periodo } from './calculo';
import { Historial } from './Historial';
import type { Partida } from './lector';
import estilos from './Panel.module.css';
import { lector } from './servicios';

export const Panel = () => (
  <ConCuenta titulo="Entra para ver el panel" uso="Solo lo abre la cuenta de quien lleva los juegos.">
    <Dentro />
  </ConCuenta>
);

const recargar = () => location.reload();
const VISTAS = [
  ['ahora', 'Ahora'],
  ['historial', 'Historial'],
] as const;

function Dentro() {
  const [salas, ponerSalas] = useState<SalaEnVivo[]>();
  const [historia, ponerHistoria] = useState<{ dias: Periodo; partidas: Partida[] }>();
  const [negado, ponerNegado] = useState(false);
  const [conectado, ponerConectado] = useState(true);
  const [dias, ponerDias] = useState<Periodo>(30);
  /** Lo más que se pidió: con eso alcanza para los periodos más cortos. */
  const [pedidos, ponerPedidos] = useState<Periodo>(30);
  const [vista, ponerVista] = useState<'ahora' | 'historial'>('ahora');
  const negar = () => ponerNegado(true);

  useEffect(() => {
    const dejar = [lector.ahora(ponerSalas, negar), lector.conexion(ponerConectado)];
    return () => {
      for (const f of dejar) f();
    };
  }, []);
  useEffect(
    () => lector.partidas(inicioDe(pedidos, Date.now()), (partidas) => ponerHistoria({ dias: pedidos, partidas }), negar),
    [pedidos],
  );

  if (negado) return <NoEsParaTi />;
  if (!salas)
    return conectado ? (
      <Cargando
        momento="cargando"
        titulo="Panel de juegos"
        estado="Trayendo los números…"
        siTarda="Está tardando más de lo normal. Revisa tu internet; si sigue igual, recarga la página."
      />
    ) : (
      <Aviso titulo="Sin conexión" texto="No pudimos traer los números. Revisa tu internet; en cuanto vuelva, aparecen solos." objeto="cable">
        <button type="button" className="principal" onClick={recargar}>
          Volver a intentar
        </button>
      </Aviso>
    );

  return (
    <main className={estilos.panel} data-vista={vista}>
      <header className={estilos.barra}>
        <img src="../icono.svg" alt="" />
        <div>
          <Titulo>Panel de juegos</Titulo>
          <p className="suave">Solo lo abre tu cuenta. Aquí hay números, nunca nombres.</p>
        </div>
      </header>
      <p role="status" className={conectado ? 'oculto' : 'alerta'}>
        {conectado ? '' : 'Sin conexión. Esto es lo último que llegó; se pone al día solo cuando vuelva.'}
      </p>
      <div className={estilos.pestanas} role="group" aria-label="Qué ver">
        {VISTAS.map(([id, nombre]) => (
          <button key={id} type="button" aria-pressed={vista === id} onClick={() => ponerVista(id)}>
            {nombre}
          </button>
        ))}
      </div>
      <Ahora salas={salas} />
      <Historial
        partidas={historia && historia.dias >= dias ? historia.partidas : null}
        dias={dias}
        alCambiarDias={(nuevos) => {
          ponerDias(nuevos);
          if (nuevos > pedidos) ponerPedidos(nuevos);
        }}
      />
    </main>
  );
}

function NoEsParaTi() {
  const { uid } = useCuenta()!;
  return (
    <Aviso titulo="Este panel no es para ti" texto="Solo lo abre la cuenta de quien lleva los juegos." objeto="candado">
      <a className={estilos.irse} href="../">
        Ir a los juegos
      </a>
      <button type="button" onClick={() => void salirDeLaCuenta()}>
        Usar otra cuenta
      </button>
      <details className={estilos.identificador}>
        <summary>Soy quien lleva los juegos</summary>
        <p>Anota este identificador de tu cuenta en la base, dentro de «duenos», y vuelve a cargar.</p>
        <code>{uid}</code>
        <div className="fila">
          <Copiar texto={uid} etiqueta="Copiar identificador" />
          <button type="button" onClick={recargar}>
            Volver a cargar
          </button>
        </div>
      </details>
    </Aviso>
  );
}
