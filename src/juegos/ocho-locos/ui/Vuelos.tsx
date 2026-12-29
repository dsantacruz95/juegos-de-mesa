// Lo que se mueve con cada jugada. El estado ya cambió y la página ya está en su sitio final:
// cada animación sale de donde estaba la carta y termina donde ya está. Cortarla nunca deja nada a medias.
import { Component, createRef } from 'react';
import { cartaDe, type CartaId, type Suceso } from '../motor';
import type { VistaOcho } from '../red/mensajes';
import { miTurno, sonar } from './sonido';
import estilos from './Vuelos.module.css';

const QUIETO = '(prefers-reduced-motion: reduce)';
const SALE = 'cubic-bezier(0.2, 0.8, 0.3, 1)';
/** Dorsos que vuelan como mucho en un robo: con más no se distinguen. */
const MAX_DORSOS = 8;
/** De un dorso al siguiente. */
const ENTRE_MS = 85;

interface Props {
  estado: VistaOcho;
  yo: string | null;
}
type Cajas = Map<string, DOMRect>;

/** Dónde está ahora cada ancla y cada carta de mi mano. */
function mirar(): Cajas {
  const cajas: Cajas = new Map();
  for (const el of document.querySelectorAll<HTMLElement>('[data-ancla], [data-carta]')) {
    const caja = el.getBoundingClientRect();
    if (caja.width) cajas.set(el.dataset.ancla ?? `carta:${el.dataset.carta}`, caja);
  }
  return cajas;
}
const ancla = (nombre: string) => document.querySelector<HTMLElement>(`[data-ancla="${CSS.escape(nombre)}"]`);
const medio = (c: DOMRect) => ({ x: c.x + c.width / 2, y: c.y + c.height / 2 });
const ultimoId = (e: VistaOcho) => e.sucesos.at(-1)?.id ?? 0;
const dibujo = (id: string, caja = '0 0 100 100') => `<svg viewBox="${caja}"><use href="#${id}" x="${caja.split(' ')[0]}" y="${caja.split(' ')[1]}" width="${caja.split(' ')[2]}" height="${caja.split(' ')[3]}"/></svg>`;
const DORSO = dibujo('ol-reverso', '0 0 100 140');
/** Un cuadrado de lado `l` centrado en la caja. */
const sobre = (c: DOMRect, l: number) => ({ x: medio(c).x - l / 2, y: medio(c).y - l / 2, w: l, h: l });

/** Lo último que había pasado al cargar la sala: un reparto posterior sí se anima al montar la mesa. */
let cargado = Infinity;
export const alCargar = (id: number) => {
  cargado = id;
};

export class Vuelos extends Component<Props> {
  capa = createRef<HTMLDivElement>();
  /** Al entrar o recargar no se repite lo que ya pasó. */
  visto = ultimoId(this.props.estado);
  vivas = new Set<Animation>();
  cuadro = 0;

  override getSnapshotBeforeUpdate(previas: Props) {
    return previas.estado === this.props.estado ? null : mirar();
  }

  override componentDidUpdate(previas: Props, _: unknown, antes: Cajas | null) {
    if (!antes) return;
    const { estado, yo } = this.props;
    const nuevos = estado.sucesos.filter((s) => s.id > this.visto);
    this.visto = Math.max(this.visto, ultimoId(estado));
    const turno = estado.partida?.turno;
    const meToca = !!turno && turno.jugadorId === yo && turno.id !== previas.estado.partida?.turno?.id;
    if (!nuevos.length) {
      if (meToca) miTurno();
      return;
    }
    // Lo anterior salta a su final: manda siempre la última jugada.
    this.cortar();
    // Varias jugadas en un solo envío: se anima desde la última carta jugada.
    const desde = Math.max(0, nuevos.findLastIndex((s) => s.tipo === 'juega' || s.tipo === 'empieza'));
    this.seguir(nuevos.slice(desde), meToca, antes, previas.estado);
  }

  override componentDidMount() {
    document.addEventListener('visibilitychange', this.cortar);
    const { estado, yo } = this.props;
    const ultimo = estado.sucesos.at(-1);
    if (ultimo?.tipo !== 'empieza' || ultimo.id <= cargado) return;
    // La mano se acomoda recién en el primer cuadro: el reparto espera a saber dónde cae cada carta.
    this.marcar(true);
    this.cuadro = requestAnimationFrame(() => {
      this.cuadro = requestAnimationFrame(() => {
        this.cuadro = 0;
        this.seguir([ultimo], estado.partida?.turno?.jugadorId === yo, mirar(), { ...estado, mano: [] });
        this.marcar();
      });
    });
  }

  override componentWillUnmount() {
    document.removeEventListener('visibilitychange', this.cortar);
    this.cortar();
  }

  /** Suena y anima una tanda de sucesos. Con la pestaña oculta solo se avisa el turno. */
  seguir(sucesos: Suceso[], meToca: boolean, antes: Cajas, previo: VistaOcho) {
    if (document.hidden) {
      if (meToca) miTurno();
      return;
    }
    const quieto = matchMedia(QUIETO).matches;
    const ahora = mirar();
    let espera = 0;
    for (const s of sucesos) {
      sonar(s, espera);
      if (!quieto) espera += this.animar(s, antes, ahora, previo, espera);
    }
    if (meToca) miTurno(espera + 120);
    this.marcar();
  }

  /** `data-vuelos`: las pruebas esperan a «libre» en vez de contar milisegundos. */
  marcar(ocupado = this.vivas.size > 0 || this.cuadro !== 0) {
    if (this.capa.current) this.capa.current.dataset.vuelos = ocupado ? 'ocupado' : 'libre';
  }

  cortar = () => {
    cancelAnimationFrame(this.cuadro);
    this.cuadro = 0;
    for (const a of this.vivas) a.cancel();
    this.vivas.clear();
    this.capa.current?.replaceChildren();
    this.marcar();
  };

  /** Mueve algo que ya está en la página. */
  mover(el: Element | null | undefined, cuadros: Keyframe[], duration: number, delay = 0, easing = SALE) {
    if (!el) return;
    const a = el.animate(cuadros, { duration, delay, easing, fill: 'backwards' });
    this.vivas.add(a);
    a.onfinish = () => {
      this.vivas.delete(a);
      this.marcar();
    };
    this.marcar();
  }

  /** Algo que aparece, se mueve y se va solo. */
  soltar(clase: string, caja: { x: number; y: number; w: number; h: number }, contenido: string, cuadros: Keyframe[], duration: number, delay: number, easing = SALE) {
    const nodo = document.createElement('div');
    nodo.className = estilos[clase]!;
    nodo.dataset.pieza = clase;
    nodo.innerHTML = contenido;
    Object.assign(nodo.style, { left: `${caja.x}px`, top: `${caja.y}px`, width: `${caja.w}px`, height: `${caja.h}px` });
    this.capa.current!.append(nodo);
    const a = nodo.animate(cuadros, { duration, delay, easing, fill: 'both' });
    this.vivas.add(a);
    a.onfinish = () => {
      this.vivas.delete(a);
      nodo.remove();
      this.marcar();
    };
    this.marcar();
  }

  onda(en: DOMRect, delay: number, grande = 1, clase = 'onda') {
    const { x, y } = medio(en);
    const w = en.width * 1.3;
    this.soltar(clase, { x: x - w / 2, y: y - w / 2, w, h: w }, '', [{ transform: 'scale(.4)', opacity: 1 }, { transform: `scale(${3.4 * grande})`, opacity: 0 }], 620 * Math.sqrt(grande), delay);
  }

  /** Dorsos del mazo a una persona, uno tras otro. Devuelve lo que tarda el último en llegar. */
  dorsos(de: DOMRect | undefined, a: DOMRect | undefined, cuantos: number, delay: number, entre = ENTRE_MS): number {
    if (!de || !a) return 0;
    const n = Math.min(cuantos, MAX_DORSOS);
    const [d, h] = [medio(de), medio(a)];
    const escala = Math.max(0.3, Math.min(a.height, de.height) / de.height);
    for (let i = 0; i < n; i++) {
      const lado = i % 2 ? 1 : -1;
      this.soltar(
        'dorso',
        { x: de.x, y: de.y, w: de.width, h: de.height },
        DORSO,
        [
          { transform: 'none', opacity: 0 },
          { offset: 0.06, transform: 'none', opacity: 1 },
          { offset: 0.5, transform: `translate(${(h.x - d.x) / 2 + lado * 24}px, ${(h.y - d.y) / 2 - 46}px) rotate(${lado * 150}deg) scale(${(1 + escala) / 2})`, opacity: 1 },
          { offset: 0.94, transform: `translate(${h.x - d.x}px, ${h.y - d.y}px) rotate(${lado * 340}deg) scale(${escala})`, opacity: 1 },
          { transform: `translate(${h.x - d.x}px, ${h.y - d.y}px) rotate(${lado * 360}deg) scale(${escala * 0.9})`, opacity: 0 },
        ],
        460,
        delay + i * entre,
        'cubic-bezier(0.4, 0, 0.3, 1)',
      );
    }
    return 460 + (n - 1) * entre;
  }

  /** Mis cartas nuevas salen del mazo y se voltean al llegar. */
  recibir(nuevas: readonly CartaId[], mazo: DOMRect | undefined, delay: number, entre: number): number {
    if (!mazo) return 0;
    const m = medio(mazo);
    nuevas.forEach((id, i) => {
      const el = document.querySelector(`[data-carta="${id}"]`)?.closest('li');
      if (!el) return;
      const c = el.getBoundingClientRect();
      const { x, y } = medio(c);
      const giro = getComputedStyle(el).transform;
      const final = giro === 'none' ? '' : giro;
      this.mover(
        el,
        [
          { transform: `translate(${m.x - x}px, ${m.y - y}px) rotateY(90deg) scale(${mazo.width / c.width})`, opacity: 0 },
          { offset: 0.15, opacity: 1 },
          { offset: 0.6, transform: `translate(${(m.x - x) * 0.2}px, ${(m.y - y) * 0.2 - 30}px) rotateY(0deg) scale(1.12)` },
          { transform: final || 'none' },
        ],
        520,
        delay + i * entre,
      );
    });
    return 520 + (nuevas.length - 1) * entre;
  }

  jugada(s: Extract<Suceso, { tipo: 'juega' }>, antes: Cajas, ahora: Cajas, delay: number): number {
    const el = document.querySelector<HTMLElement>(`[data-tirada="${s.carta}"]`);
    const a = ahora.get('descarte');
    const de = antes.get(`carta:${s.carta}`) ?? antes.get(`cartas:${s.jugadorId}`) ?? antes.get(`foto:${s.jugadorId}`);
    if (!el || !a || !de) return 0;
    const { tipo } = cartaDe(s.carta);
    const [d, h] = [medio(de), medio(a)];
    const final = getComputedStyle(el).transform;
    const salida = { transform: `translate(${d.x - h.x}px, ${d.y - h.y}px) rotate(-24deg) scale(${Math.min(1, de.height / a.height)})`, zIndex: 9 };

    if (tipo === 'loco4') {
      // Se planta en el aire, enorme, y cae de golpe.
      this.mover(
        el,
        [
          { ...salida, easing: SALE },
          { offset: 0.34, transform: `translate(0, ${-a.height * 0.12}px) rotate(352deg) scale(2.05)`, zIndex: 9 },
          { offset: 0.66, transform: `translate(0, ${-a.height * 0.2}px) rotate(366deg) scale(2.25)`, zIndex: 9, easing: 'cubic-bezier(0.7, 0, 1, 0.6)' },
          { offset: 0.84, transform: 'rotate(360deg) scale(.86)', zIndex: 9 },
          { transform: final, zIndex: 9 },
        ],
        1_050,
        delay,
        'linear',
      );
      const cae = delay + 860;
      this.sacudir(cae, 13);
      for (let i = 0; i < 4; i++) this.onda(a, cae + i * 80, 1.9 - i * 0.25, `onda${i}`);
      return 1_250;
    }
    const loca = tipo === 'loco';
    const ms = loca ? 760 : 430;
    this.mover(
      el,
      [
        salida,
        { offset: 0.55, transform: `translate(${(d.x - h.x) * 0.12}px, ${(d.y - h.y) * 0.12 - a.height * 0.2}px) rotate(${loca ? 380 : 8}deg) scale(${loca ? 1.65 : 1.25})`, zIndex: 9 },
        { transform: loca ? `rotate(360deg) ${final}` : final, zIndex: 9 },
      ],
      ms,
      delay,
      'cubic-bezier(0.3, 0.7, 0.3, 1)',
    );
    this.onda(a, delay + ms - 60, loca ? 1.9 : 0.8);
    if (loca) this.estallar(a, s.color, delay + ms - 160);
    if (tipo === 'mas2') {
      // Cuanto más se acumula, más fuerte pega.
      const total = s.castigo ?? 2;
      this.sacudir(delay + ms - 40, 5 + total / 3);
      if (total > 2) for (let i = 1; i <= 2; i++) this.onda(a, delay + ms - 60 + i * 110, 0.8 + total / 16 + i * 0.25, 'onda3');
    }
    return ms;
  }

  /** El color elegido con un 8 loco sale disparado en todas direcciones. */
  estallar(en: DOMRect, color: string, delay: number) {
    const l = en.width * 0.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      const lejos = en.width * (i % 2 ? 1.5 : 2.1);
      const fin = `translate(${Math.cos(a) * lejos}px, ${Math.sin(a) * lejos}px)`;
      this.soltar(
        'pieza',
        sobre(en, l),
        dibujo(`ol-simbolo-${color}`),
        [
          { transform: 'scale(.2)', opacity: 0 },
          { offset: 0.15, opacity: 1 },
          { offset: 0.7, transform: `${fin} rotate(${i % 2 ? 150 : -150}deg) scale(1.3)`, opacity: 1 },
          { transform: `${fin} rotate(${i % 2 ? 200 : -200}deg) scale(.6)`, opacity: 0 },
        ],
        720,
        delay,
      );
    }
  }

  /** El turno brinca por encima de quien lo pierde. */
  brincar(en: DOMRect, lado: number, delay: number) {
    this.soltar(
      'pieza',
      sobre(en, lado),
      dibujo('ol-salta'),
      [
        { transform: `translate(${-lado}px, 0) scale(.4)`, opacity: 0 },
        { offset: 0.15, opacity: 1 },
        { offset: 0.45, transform: `translate(0, ${-lado * 0.2}px) scale(1.3)`, opacity: 1 },
        { offset: 0.75, transform: `translate(${lado * 0.7}px, 0) scale(1)`, opacity: 1 },
        { transform: `translate(${lado}px, 6px) scale(.8)`, opacity: 0 },
      ],
      800,
      delay,
      'ease-in-out',
    );
  }

  /** El personaje asoma sobre alguien y se va. */
  asomar(en: DOMRect, pose: string, lado: number, delay: number, dura = 900) {
    this.soltar(
      'pieza',
      // Arriba del todo no se sale de la pantalla.
      { ...sobre(en, lado), y: Math.max(4, sobre(en, lado).y), h: lado * 1.45 },
      dibujo(`ol-ocho-${pose}`, '0 -10 100 145'),
      [
        { transform: 'translateY(30%) scale(.2)', opacity: 0 },
        { offset: 0.2, transform: 'translateY(-6%) rotate(-10deg) scale(1.15)', opacity: 1 },
        { offset: 0.4, transform: 'translateY(0) rotate(8deg) scale(1)', opacity: 1 },
        { offset: 0.8, transform: 'translateY(0) rotate(-4deg) scale(1)', opacity: 1 },
        { transform: 'translateY(-30%) scale(.7)', opacity: 0 },
      ],
      dura,
      delay,
    );
  }

  /** El descarte vuelve al mazo, barajándose. */
  barajar(de: DOMRect, a: DOMRect, delay: number) {
    const [d, h] = [medio(de), medio(a)];
    for (let i = 0; i < 7; i++) {
      const lado = i % 2 ? 1 : -1;
      this.soltar(
        'dorso',
        { x: de.x, y: de.y, w: de.width, h: de.height },
        DORSO,
        [
          { transform: 'none', opacity: 0 },
          { offset: 0.1, opacity: 1 },
          { offset: 0.45, transform: `translate(${(h.x - d.x) / 2 + lado * de.width * 0.9}px, ${(h.y - d.y) / 2 - de.height * 0.25}px) rotate(${lado * 40}deg) scale(1.1)`, opacity: 1 },
          { offset: 0.9, transform: `translate(${h.x - d.x}px, ${h.y - d.y}px) rotate(${lado * 6}deg)`, opacity: 1 },
          { transform: `translate(${h.x - d.x}px, ${h.y - d.y}px)`, opacity: 0 },
        ],
        520,
        delay + i * 55,
        'ease-in-out',
      );
    }
  }

  /** Lluvia de cartas y de colores, con el ocho celebrando al centro. */
  celebrar(ganadores: readonly string[], ahora: Cajas, delay: number) {
    const centro = ahora.get('descarte');
    if (!centro) return;
    const [ancho, alto] = [window.innerWidth, window.innerHeight];
    const l = Math.max(28, Math.min(ancho, alto) * 0.07);
    const colores = ['fucsia', 'cian', 'lima', 'ambar'];
    const DURA = 2_100;
    for (let i = 0; i < 24; i++) {
      // Repartidas por todo el ancho sin azar: cada partida se ve igual de llena.
      const x = (((i * 7) % 24) / 24) * ancho;
      const carta = i % 3 === 0;
      this.soltar(
        'pieza',
        { x, y: -l * 2, w: l, h: carta ? l * 1.4 : l },
        carta ? DORSO : dibujo(i % 8 === 1 ? 'ol-ocho-solo' : `ol-simbolo-${colores[i % 4]}`),
        [
          { transform: 'none', opacity: 1 },
          { offset: 0.85, opacity: 1 },
          { transform: `translate(${((i % 5) - 2) * l}px, ${alto + l * 3}px) rotate(${(i % 2 ? 1 : -1) * (240 + i * 20)}deg)`, opacity: 0 },
        ],
        DURA - 500,
        delay + ((i * 5) % 12) * 40,
        'cubic-bezier(0.35, 0.2, 0.7, 1)',
      );
    }
    this.asomar(new DOMRect(ancho / 2 - centro.width / 2, centro.y, centro.width, centro.height), 'contenta', centro.width * 1.8, delay, DURA);
    // Ganen uno o dos, saltan sus caras.
    for (const id of ganadores) {
      const foto = ancla(`foto:${id}`);
      this.mover(foto, [0, -22, 0, -16, 0, -8, 0].map((y) => ({ transform: `translateY(${y}px) scale(${y ? 1.25 : 1})` })), 1_100, delay, 'ease-in-out');
    }
  }

  /** El golpe se siente en toda la mesa. */
  sacudir(delay: number, fuerza: number) {
    const mesa = ancla('mesa') ?? ancla('descarte')?.closest('section');
    const f = (x: number, y: number, r: number) => ({ transform: `translate(${x * fuerza}px, ${y * fuerza}px) rotate(${r * fuerza * 0.07}deg)` });
    this.mover(mesa, [f(0, 0, 0), f(-1, 0.6, -1), f(0.9, -0.5, 1), f(-0.6, 0.3, -0.6), f(0.3, 0, 0.3), f(0, 0, 0)], 420, delay, 'linear');
  }

  /** Devuelve lo que ocupa, para encadenar lo siguiente. */
  animar(s: Suceso, antes: Cajas, ahora: Cajas, previo: VistaOcho, delay: number): number {
    const { estado, yo } = this.props;
    const mazo = ahora.get('mazo') ?? antes.get('mazo');
    const descarte = ahora.get('descarte');
    /** Dónde está alguien: su foto o, si soy yo, mi mano. */
    const de = (id: string) => ahora.get(`foto:${id}`) ?? ahora.get(`mano:${id}`);
    const lado = (descarte?.width ?? 80) * 1.1;
    const nuevasMias = () => (estado.mano ?? []).filter((c) => !previo.mano?.includes(c));
    const roba = (id: string, cuantas: number) =>
      id === yo && estado.mano ? this.recibir(nuevasMias(), mazo, delay, ENTRE_MS) : this.dorsos(mazo, ahora.get(`cartas:${id}`) ?? ahora.get(`foto:${id}`), cuantas, delay);
    const golpeado = (id: string, clase = 'onda') => {
      const caja = de(id);
      if (caja) this.onda(caja, delay, 0.6, clase);
    };
    switch (s.tipo) {
      case 'juega':
        return this.jugada(s, antes, ahora, delay);
      case 'roba': {
        const caja = de(s.jugadorId);
        if (s.porque === 'castigo' && caja) this.asomar(caja, 'sorprendida', lado, delay);
        return roba(s.jugadorId, s.cuantas);
      }
      case 'grito':
        this.temblar(s.jugadorId, delay);
        for (let i = 0; i < 3; i++) {
          const caja = de(s.jugadorId);
          if (caja) this.onda(caja, delay + i * 130, 1, `onda${i}`);
        }
        return 0;
      case 'pillado':
        this.temblar(s.acusadoId, delay);
        golpeado(s.acusadoId, 'onda0');
        return roba(s.acusadoId, s.cuantas);
      case 'acusa_mal':
        this.temblar(s.jugadorId, delay);
        golpeado(s.acusadoId, 'onda2');
        return roba(s.jugadorId, s.cuantas);
      case 'salta': {
        this.temblar(s.jugadorId, delay);
        const caja = de(s.jugadorId);
        if (caja) this.brincar(caja, lado, delay);
        return 300;
      }
      case 'vuelta': {
        const v = s.sentido;
        this.mover(ancla('sentido'), [{ transform: `rotate(${v * -360}deg) scale(1.15)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }], 900, delay);
        this.mover(ancla('mesa'), [{ transform: `perspective(900px) rotateX(0) rotateZ(${v * -14}deg) scale(.94)` }, { offset: 0.5, transform: `perspective(900px) rotateX(16deg) rotateZ(${v * 6}deg) scale(1.03)` }, { transform: 'perspective(900px)' }], 900, delay);
        if (descarte) {
          // Por encima del montón: en el centro taparía el cartel.
          const giro = sobre(descarte, descarte.width * 1.5);
          this.soltar(
            'pieza',
            { ...giro, y: giro.y - descarte.height },
            dibujo('ol-vuelta'),
            [
              { transform: `rotate(${v * -300}deg) scale(.3)`, opacity: 0 },
              { offset: 0.3, opacity: 1 },
              { offset: 0.75, transform: `rotate(${v * 20}deg) scale(1.1)`, opacity: 0.9 },
              { transform: `rotate(${v * 60}deg) scale(1.4)`, opacity: 0 },
            ],
            900,
            delay,
          );
        }
        return 500;
      }
      case 'baraja': {
        if (!descarte || !mazo) return 0;
        this.barajar(descarte, mazo, delay);
        return 700;
      }
      case 'empieza': {
        // Una ronda corta a cada quien; las mías, de una en una.
        const ids = estado.partida!.puestos.map((p) => p.id);
        ids.forEach((id, i) => id !== yo && this.dorsos(mazo, ahora.get(`cartas:${id}`), 3, delay + i * 60, 190));
        this.mover(document.querySelector(`[data-tirada="${estado.partida!.descarte.arriba.at(-1)}"] svg`), [{ transform: 'rotateY(90deg) scale(1.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], 400, delay + 1_300);
        return estado.mano ? this.recibir(estado.mano, mazo, delay + 120, 190) : 1_700;
      }
      case 'gana':
        this.celebrar(s.ganadores, ahora, delay);
        return 0;
      default:
        return 0;
    }
  }

  /** La persona a la que le tocó. */
  temblar(id: string, delay: number) {
    const el = document.querySelector(`[data-puesto="${CSS.escape(id)}"]`)?.querySelector('[data-ancla]') ?? ancla(`mano:${id}`);
    this.mover(el, [0, -9, 8, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px) rotate(${x}deg)` })), 480, delay, 'linear');
  }

  override render() {
    return <div ref={this.capa} className={estilos.capa} data-vuelos="libre" aria-hidden="true" />;
  }
}
