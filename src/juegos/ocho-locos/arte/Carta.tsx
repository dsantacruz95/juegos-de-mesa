import type { CSSProperties } from 'react';
import { cartaDe, type CartaId, type Color } from '../motor';
import estilos from './arte.module.css';
import { nombreDeCarta } from './nombres';
import { PINTURA, SIMBOLO, TINTA } from './pincel';

/** Del centro: x, y y tamaño de un glifo de 60 × 80. */
function Glifo({ que, x, y, alto }: { que: string | number; x: number; y: number; alto: number }) {
  return <use href={`#ol-g-${que === '+' ? 'mas' : que}`} x={x - alto * 0.375} y={y - alto / 2} width={alto * 0.75} height={alto} />;
}

/** Lo que se ve aunque la carta de al lado la tape: va arriba a la izquierda, y girado en la otra punta. */
function Indice({ id }: { id: CartaId }) {
  const carta = cartaDe(id);
  const signo = (
    <>
      {carta.tipo === 'numero' && <Glifo que={carta.valor} x={16} y={20} alto={27} />}
      {(carta.tipo === 'mas2' || carta.tipo === 'loco4') && (
        <>
          <Glifo que="+" x={11.5} y={20} alto={17} />
          <Glifo que={carta.tipo === 'mas2' ? 2 : 4} x={22} y={20} alto={25} />
        </>
      )}
      {(carta.tipo === 'salta' || carta.tipo === 'vuelta') && <use href={`#ol-${carta.tipo}`} x="6" y="8" width="23" height="23" />}
      {carta.tipo === 'loco' && <Glifo que={8} x={16} y={20} alto={27} />}
    </>
  );
  return (
    <>
      {signo}
      {'color' in carta ? (
        <path d={SIMBOLO[carta.color]} transform="translate(6.500 36) scale(.190)" fill="#fff" stroke={TINTA} strokeWidth="26" strokeLinejoin="round" paintOrder="stroke" />
      ) : (
        Object.values(PINTURA).map(({ neon }, i) => <circle key={neon} cx={12.5 + (i % 2) * 7} cy={40.5 + (i >> 1) * 7} r="2.8" fill={neon} stroke="#0b0620" strokeWidth="1" />)
      )}
      <g transform="rotate(180 50 70)">{signo}</g>
    </>
  );
}

function Centro({ id }: { id: CartaId }) {
  const carta = cartaDe(id);
  switch (carta.tipo) {
    case 'numero':
      return <Glifo que={carta.valor} x={52} y={71} alto={74} />;
    case 'mas2':
      return (
        <>
          <use href="#ol-dos-cartas" x="22" y="22" width="68" height="68" />
          <Glifo que="+" x={27} y={82} alto={42} />
          <Glifo que={2} x={58} y={78} alto={62} />
        </>
      );
    case 'salta':
    case 'vuelta':
      return <use href={`#ol-${carta.tipo}`} x="15" y="38" width="74" height="74" />;
    case 'loco':
      return <use href="#ol-loco" x="11" y="15" width="78" height="109" />;
    case 'loco4':
      return (
        <>
          <use href="#ol-loco4" x="8" y="8" width="84" height="118" />
        </>
      );
  }
}

/** Una carta por su cara. `color` es el elegido, en un 8 loco ya jugado. */
export function Carta({ carta: id, color, sinNombre }: { carta: CartaId; color?: Color; sinNombre?: boolean }) {
  const carta = cartaDe(id);
  const suyo = 'color' in carta ? carta.color : (color ?? null);
  const fondo = 'color' in carta ? `#ol-fondo-${carta.color}` : carta.tipo === 'loco' ? '#ol-remolino' : '#ol-estallido';
  return (
    <svg
      viewBox="0 0 100 140"
      className={estilos.carta}
      style={{ color: suyo ? PINTURA[suyo].cuerpo : '#8d3bff', '--neon': suyo ? PINTURA[suyo].neon : '#fff' } as CSSProperties}
      role={sinNombre ? undefined : 'img'}
      aria-label={sinNombre ? undefined : nombreDeCarta(id)}
      aria-hidden={sinNombre}
      data-tipo={carta.tipo}
    >
      <use href={fondo} width="100" height="140" />
      <Centro id={id} />
      <Indice id={id} />
      {/* El 8 ya jugado lleva puesto el color que se eligió. */}
      {!('color' in carta) && color && (
        <g>
          <rect x="3" y="3" width="94" height="134" rx="11" fill="none" stroke={PINTURA[color].neon} strokeWidth="6" />
          <circle cx="50" cy="124" r="13" fill="#0b0620" stroke={PINTURA[color].neon} strokeWidth="2.5" />
          <use href={`#ol-simbolo-${color}`} x="41" y="115" width="18" height="18" />
        </g>
      )}
    </svg>
  );
}

export function Reverso({ mini }: { mini?: boolean }) {
  return (
    <svg viewBox="0 0 100 140" className={estilos.carta} aria-hidden="true">
      <use href={mini ? '#ol-reverso-mini' : '#ol-reverso'} width="100" height="140" />
    </svg>
  );
}
