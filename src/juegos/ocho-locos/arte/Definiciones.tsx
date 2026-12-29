// Define los dibujos una sola vez; va en la raíz de Ocho locos. No usar `display: none`: se pierden los degradados.
import { COLORES } from '../motor';
import { Criatura, Estallido, Loco, POSES, LocoBravo, Remolino, Reverso, ReversoMini } from './loco';
import { DETALLE, GLIFO, Neon, PINTURA, SIMBOLO, Simbolo, TINTA, Tubo } from './pincel';

const CARTA = '0 0 100 140';

export function Definiciones() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <defs>
        {COLORES.map((color) => (
          <radialGradient key={color} id={`ol-${color}`} cx="0.3" cy="0.16" r="1.05">
            <stop offset="0" stopColor={PINTURA[color].luz} />
            <stop offset="0.42" stopColor={PINTURA[color].cuerpo} />
            <stop offset="1" stopColor={PINTURA[color].sombra} />
          </radialGradient>
        ))}
        <linearGradient id="ol-iris" x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#ff4fd2" />
          <stop offset="0.34" stopColor="#ffb52e" />
          <stop offset="0.64" stopColor="#8fe62a" />
          <stop offset="1" stopColor="#19c8ff" />
        </linearGradient>
        <linearGradient id="ol-furia" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#ff5fdc" />
          <stop offset="0.55" stopColor="#ff2f55" />
          <stop offset="1" stopColor="#8d0f3f" />
        </linearGradient>
        <radialGradient id="ol-hueco">
          <stop offset="0.25" stopColor="#1b0b3f" stopOpacity="0.9" />
          <stop offset="1" stopColor="#1b0b3f" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ol-dorso" cy="0.45" r="0.8">
          <stop offset="0" stopColor="#5a2bd6" />
          <stop offset="0.6" stopColor="#2a1180" />
          <stop offset="1" stopColor="#130640" />
        </radialGradient>
        <clipPath id="ol-recorte">
          <rect x="6" y="6" width="88" height="128" rx="8" />
        </clipPath>
      </defs>

      {COLORES.map((color) => {
        const { neon, sombra } = PINTURA[color];
        return (
          <g key={color}>
            <Simbolo id={`ol-simbolo-${color}`}>
              <path d={SIMBOLO[color]} fill={`url(#ol-${color})`} stroke={neon} strokeWidth="5" strokeLinejoin="round" />
              <path d={DETALLE[color]} fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.85" />
            </Simbolo>
            {/* El fondo de cada color: su símbolo enorme, para reconocerlo sin ver el color. */}
            <Simbolo id={`ol-fondo-${color}`} caja={CARTA}>
              <rect x="1.500" y="1.500" width="97" height="137" rx="12" fill={TINTA} stroke={neon} strokeWidth="2.600" />
              <rect x="5" y="5" width="90" height="130" rx="9" fill={`url(#ol-${color})`} />
              <g clipPath="url(#ol-recorte)">
                <g transform="translate(-8 12) scale(1.160)">
                <path d={SIMBOLO[color]} fill={sombra} opacity="0.62" />
                <path d={SIMBOLO[color]} fill="none" stroke={neon} strokeWidth="6" opacity="0.28" strokeLinejoin="round" />
                <path d={SIMBOLO[color]} fill="none" stroke={neon} strokeWidth="2.200" strokeLinejoin="round" />
                </g>
              </g>
            </Simbolo>
          </g>
        );
      })}

      {Object.entries(GLIFO).map(([letra, d]) => (
        <Simbolo key={letra} id={`ol-g-${letra === '+' ? 'mas' : letra}`} caja="0 0 60 80">
          <Tubo d={d} gas="currentColor" />
        </Simbolo>
      ))}

      {/* Salta: el turno brinca por encima de alguien, que se queda mareado. */}
      <Simbolo id="ol-salta">
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 66C14 18 70 8 84 46" stroke={TINTA} strokeWidth="21" />
          <path d="M66 44L86 54L94 32" stroke={TINTA} strokeWidth="21" />
          <path d="M10 66C14 18 70 8 84 46" stroke="#fff" strokeWidth="11" strokeDasharray="0.1 0" />
          <path d="M66 44L86 54L94 32" stroke="#fff" strokeWidth="11" />
          <path d="M10 66C14 18 70 8 84 46" stroke="currentColor" strokeWidth="3.400" opacity="0.750" />
        </g>
        <circle cx="47" cy="74" r="19" fill="currentColor" stroke={TINTA} strokeWidth="5" />
        <path d="M36 67l7 7m0-7l-7 7M51 67l7 7m0-7l-7 7M40 85q7-6 14 0" fill="none" stroke={TINTA} strokeWidth="3.600" strokeLinecap="round" />
      </Simbolo>

      {/* Vuelta: la mesa entera gira al revés. */}
      <Simbolo id="ol-vuelta">
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {[TINTA, '#fff', 'currentColor'].map((color, i) => (
            <g key={color} stroke={color} strokeWidth={[21, 11, 3.4][i]} opacity={i === 2 ? 0.75 : 1}>
              <path d="M15 58A36 36 0 0 1 76 25" />
              <path d="M85 42A36 36 0 0 1 24 75" />
              {i < 2 && <path d="M80 6L78 28L56 27M20 94L22 72L44 73" />}
            </g>
          ))}
          <circle cx="50" cy="50" r="9" fill="currentColor" stroke={TINTA} strokeWidth="4.500" />
        </g>
      </Simbolo>

      {/* +2: dos cartas que caen. */}
      <Simbolo id="ol-dos-cartas">
        {[-16, 12].map((giro, i) => (
          <g key={giro} transform={`translate(${34 + i * 30} 50) rotate(${giro})`}>
            <rect x="-22" y="-32" width="44" height="64" rx="8" fill={TINTA} />
            <rect x="-18.500" y="-28.500" width="37" height="57" rx="6" fill="#fff" />
            <rect x="-14.500" y="-24.500" width="29" height="49" rx="4" fill="currentColor" />
          </g>
        ))}
      </Simbolo>

      <Simbolo id="ol-remolino" caja={CARTA}>
        <rect x="1.500" y="1.500" width="97" height="137" rx="12" fill={TINTA} stroke="#fff" strokeWidth="2.600" />
        <Remolino />
      </Simbolo>
      <Simbolo id="ol-loco" caja={CARTA}>
        <Loco />
      </Simbolo>
      <Simbolo id="ol-estallido" caja={CARTA}>
        <rect x="1.500" y="1.500" width="97" height="137" rx="12" fill={TINTA} stroke="#fff" strokeWidth="2.600" />
        <Estallido />
      </Simbolo>
      <Simbolo id="ol-loco4" caja={CARTA}>
        <LocoBravo />
      </Simbolo>
      <Simbolo id="ol-reverso" caja={CARTA}>
        <Reverso />
      </Simbolo>
      <Simbolo id="ol-reverso-mini" caja={CARTA}>
        <ReversoMini />
      </Simbolo>
      {POSES.map((pose) => (
        <Simbolo key={pose} id={`ol-ocho-${pose}`} caja="0 -10 100 145">
          <Criatura pose={pose} />
        </Simbolo>
      ))}
      <Simbolo id="ol-ocho-solo">
        <Neon d="M50 5C66 5 74 16 74 28C74 37 70 43 64 47C74 52 80 60 80 71C80 87 66 96 50 96S20 87 20 71C20 60 26 52 36 47C30 43 26 37 26 28C26 16 34 5 50 5Z" color="#fff" relleno="url(#ol-iris)" />
      </Simbolo>
    </svg>
  );
}
