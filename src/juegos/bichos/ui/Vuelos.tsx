// Lo que vuela por la pantalla con cada jugada. El estado ya cambió: esto no retrasa ni bloquea nada.
import { Component, useLayoutEffect, useRef } from 'react';
import type { VistaBichos } from '../red/mensajes';
import { Aire } from './Aire';
import { ANCHA } from './efectos';
import estilos from './Vuelos.module.css';
import { despertar, miTurnoCruza, planear, type Caja, type Plan } from './VuelosPlanes';

/** Si llegan más jugadas de estas a la vez, las viejas se cortan. */
const MAX_JUGADAS = 2;
const QUIETO = '(prefers-reduced-motion: reduce)';

interface Props {
  estado: VistaBichos;
  yo: string | null;
}

interface Estado {
  jugadas: Plan[];
  turno: Plan | null;
}

/** Dónde está cada ancla ahora mismo. */
function mirar() {
  const cajas = new Map<string, Caja>();
  const elementos = new Map<string, Element>();
  for (const el of document.querySelectorAll('[data-ancla]')) {
    const nombre = el.getAttribute('data-ancla')!;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    cajas.set(nombre, { x: r.x, y: r.y, w: r.width, h: r.height });
    elementos.set(nombre, el);
  }
  return { cajas, elementos };
}

const ultimoId = (estado: VistaBichos) => estado.sucesos.at(-1)?.id ?? 0;

/** Es una clase por `getSnapshotBeforeUpdate`: un órgano robado o destruido hay que verlo antes de que se vaya. */
export class Vuelos extends Component<Props, Estado> {
  override state: Estado = { jugadas: [], turno: null };
  /** Al entrar o recargar no se repite lo que ya pasó. */
  visto = ultimoId(this.props.estado);
  /** La carta que ya flotaba al entrar: esa no despega. */
  flotaba = this.props.estado.partida?.aire?.carta;

  override getSnapshotBeforeUpdate(previas: Props) {
    return previas.estado === this.props.estado ? null : mirar().cajas;
  }

  override componentDidUpdate(previas: Props, _: Estado, antes: Map<string, Caja> | null) {
    const { estado, yo } = this.props;
    if (!antes) return;
    if (!estado.partida?.aire) this.flotaba = undefined;
    const nuevos = estado.sucesos.filter((s) => s.id > this.visto);
    this.visto = Math.max(this.visto, ultimoId(estado));
    const turno = estado.partida?.turno ?? null;
    // La carta en el aire y los pasos de la expansión estrenan turno sin que sea uno nuevo.
    const meToca =
      turno !== null && turno.jugadorId === yo && turno.id !== previas.estado.partida?.turno?.id && !estado.partida?.aire && !estado.partida?.paso;
    // La tregua que se acaba con la partida en marcha: Viti se despierta.
    const despierta = !!previas.estado.partida?.tregua && estado.partida?.fase === 'turno' && !estado.partida.tregua;
    if ((!nuevos.length && !meToca && !despierta) || document.hidden || matchMedia(QUIETO).matches) return;
    const ancha = matchMedia(ANCHA).matches;

    if (despierta) {
      const plan = despertar(ultimoId(estado), antes, ancha);
      this.setState((x) => ({ jugadas: [...x.jugadas, plan].slice(-MAX_JUGADAS) }));
    }

    if (nuevos.length) {
      const { cajas, elementos } = mirar();
      const escenario = { antes: { cajas: antes, estado: previas.estado }, ahora: { cajas, estado }, elementos, yo, ancha };
      // Lo que salió del mazo es para quien acaba de jugar.
      const sacadas = Math.max(0, (previas.estado.partida?.mazo ?? 0) - (estado.partida?.mazo ?? 0));
      const jugadas = nuevos.slice(-MAX_JUGADAS);
      const autor = jugadas.findLast((s) => 'jugadorId' in s && !['empieza', 'sin_cartas', 'salio'].includes(s.tipo));
      const planes = jugadas.map((s) => planear(s, escenario, s === autor ? sacadas : 0)).filter((p) => p.piezas.length || p.reales.length);
      if (planes.length) this.setState((x) => ({ jugadas: [...x.jugadas, ...planes].slice(-MAX_JUGADAS) }));
    }
    if (meToca && estado.mano) this.setState({ turno: miTurnoCruza(turno.id) });
  }

  alOcultar = () => {
    if (document.hidden) this.setState({ jugadas: [], turno: null });
    // Los bucles de CSS miran esta marca para detenerse.
    document.documentElement.toggleAttribute('data-oculta', document.hidden);
  };

  override componentDidMount() {
    document.addEventListener('visibilitychange', this.alOcultar);
  }

  override componentWillUnmount() {
    document.removeEventListener('visibilitychange', this.alOcultar);
    document.documentElement.removeAttribute('data-oculta');
  }

  terminar = (plan: Plan) =>
    this.setState((x) => ({ jugadas: x.jugadas.filter((p) => p !== plan), turno: x.turno === plan ? null : x.turno }));

  override render() {
    const { jugadas, turno } = this.state;
    const planes = turno ? [...jugadas, turno] : jugadas;
    return (
      <>
        <Aire estado={this.props.estado} yaFlotaba={this.flotaba} />
        {planes.length > 0 && (
          <div className={estilos.capa} aria-hidden="true">
            {planes.map((plan) => (
              <Escena key={`${plan.tipo}-${plan.id}`} plan={plan} alTerminar={this.terminar} />
            ))}
          </div>
        )}
      </>
    );
  }
}

function Escena({ plan, alTerminar }: { plan: Plan; alTerminar: (plan: Plan) => void }) {
  const raiz = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const nodos = raiz.current!.children;
    const animaciones = plan.reales.map((r) => r.el.animate(r.cuadros, r.opciones));
    plan.piezas.forEach((pieza, i) => {
      const animacion = nodos[i]!.animate(pieza.cuadros, {
        duration: pieza.ms,
        delay: pieza.espera,
        easing: pieza.curva ?? 'linear',
        fill: pieza.antes ? 'backwards' : 'none',
      });
      // Al cortarla la promesa se rechaza y no suena nada.
      if (pieza.alLlegar) animacion.finished.then(pieza.alLlegar, () => {});
      animaciones.push(animacion);
      if (pieza.giro) {
        const dentro = nodos[i]!.firstElementChild!;
        animaciones.push(dentro.animate(pieza.giro, { duration: pieza.ms, delay: pieza.espera, fill: 'backwards' }));
      }
    });
    let cortada = false;
    Promise.all(animaciones.map((a) => a.finished)).then(
      () => cortada || alTerminar(plan),
      () => cortada || alTerminar(plan),
    );
    return () => {
      cortada = true;
      animaciones.forEach((a) => a.cancel());
    };
  }, []);

  return (
    <div ref={raiz} data-vuelo={plan.tipo}>
      {plan.piezas.map((p, i) => (
        <div
          key={i}
          data-pieza={p.tipo}
          className={[estilos.pieza, p.clase].filter(Boolean).join(' ')}
          style={{ left: p.caja.x, top: p.caja.y, width: p.caja.w, height: p.caja.h || undefined, ...p.estilo }}
        >
          {p.contenido}
        </div>
      ))}
    </div>
  );
}
