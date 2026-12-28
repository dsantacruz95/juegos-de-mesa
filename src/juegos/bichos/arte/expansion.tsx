// Lo demás de la expansión: el Riñón robot, las megamedicinas y los tratamientos nuevos.
import { COLORES_DE_MEDICINA, FORMAS } from './otros';
import { Brillo, Dibujo, NEON, Neon, Ojo, TINTA, Trazo } from './pincel';

const ROSA = '#ff3bd4';

const RINON = 'M42 13C66 11 84 24 83 40C82 47 70 46 70 54C70 62 84 62 82 72C77 90 58 95 41 92C20 88 8 72 8 52C8 31 20 15 42 13Z';

/** Tornillo de cabeza en cruz. */
function Tornillo({ x, y }: { x: number; y: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={3.8} fill="#dbe7f5" stroke={TINTA} strokeWidth={1.4} />
      <Trazo d={`M${x - 1.8} ${y}h3.6M${x} ${y - 1.8}v3.6`} color="#44546f" grosor={1.3} />
    </>
  );
}

function Rinon() {
  return (
    <Dibujo id="bx-organo-gris">
      {/* El conducto, de tubo corrugado. */}
      <Neon d="M70 55C90 54 93 65 92 76S88 92 95 95" color={NEON.gris} grosor={5} />
      <path d="M70 55C90 54 93 65 92 76S88 92 95 95" fill="none" stroke="#27344c" strokeWidth={5} strokeDasharray="1 5" />
      <Trazo d="M42 14V5" color={NEON.gris} grosor={3.6} />
      <circle cx={42} cy={5} r={8} fill="#22e6ff" opacity={0.3} />
      <circle cx={42} cy={5} r={4.500} fill="#8ff7ff" stroke="#fff" strokeWidth={1.2} />
      <Neon d={RINON} color={NEON.gris} relleno="url(#bx-gris)" />
      {/* Junta de las dos placas. */}
      <Trazo d="M15 30q16 6 30-2t35 4M12 74q18-6 32 3t33-2" color="#44546f" grosor={2} />
      <Brillo d="M15 46q1-17 14-25" grosor={4.5} />
      <Tornillo x={52} y={20} />
      <Tornillo x={17} y={63} />
      <Tornillo x={69} y={82} />
      <Tornillo x={74} y={34} />
      <path d="M32 83h14M34 87.500h10" stroke={TINTA} strokeWidth={2.4} />
    </Dibujo>
  );
}

/** Megamedicina: una jeringa de laboratorio cargada, con el símbolo de su color en grande. */
function Megamedicinas() {
  return (
    <>
      {COLORES_DE_MEDICINA.map((color) => {
        const liquido = color === 'multi' ? 'url(#bx-iris)' : `url(#bx-${color})`;
        return (
          <Dibujo key={color} id={`bx-medicina-${color}-fuerte`}>
            <g transform="rotate(42 50 50)">
              {/* Émbolo, aguja y barril. */}
              <Neon d="M45 16V4H32q-2-5 3-6h30q5 1 3 6H55V16Z" color={NEON[color]} relleno="#f7f4ff" grosor={2} />
              <Neon d="M45 82h10l-2 9h-6Z" color={NEON[color]} relleno="#f7f4ff" grosor={1.8} />
              <Trazo d="M50 90v13" color="#dbe7f5" grosor={3} />
              <Neon d="M24 16h52v7H68V76q0 8-8 8H40q-8 0-8-8V23H24Z" color={NEON[color]} relleno="#f7f4ff" />
              <path d="M32 33q9 6 18 0t18 0V76q0 8-8 8H40q-8 0-8-8Z" fill={liquido} stroke={NEON[color]} strokeWidth={2.4} />
              <path d="M38 76V41" fill="none" stroke="#fff" strokeWidth={4} opacity={0.65} />
              <path d="M68 44h-7M68 54h-7M68 64h-7" stroke="#fff" strokeWidth={2.4} />
              <g transform="rotate(-42 49 56) translate(36 43) scale(.26)">
                <path d={FORMAS[color]} fill="#fff" stroke={TINTA} strokeWidth={11} />
              </g>
            </g>
            <path
              d="M18 6q1.800 13 15 15q-13.200 2-15 15q-1.800-13-15-15q13.200-2 15-15ZM82 63q1.700 12 14 14q-12.300 2-14 14q-1.700-12-14-14q12.300-2 14-14ZM8 45q.8 5 6 6q-5.200 1-6 6q-.8-5-6-6q5.200-1 6-6Z"
              fill="#fff"
              stroke={NEON[color]}
              strokeWidth={1.8}
            />
          </Dibujo>
        );
      })}
    </>
  );
}

function Burbuja() {
  return (
    <Dibujo id="bx-burbuja">
      <Neon d="M55 5a43 43 0 1 0 .1 0Z" color="#22e6ff" relleno="#123a63" grosor={3} />
      {/* Adentro, feliz de la vida. */}
      <Neon d="M55 29C71 29 78 41 78 56C78 72 68 79 55 79S32 72 32 56C32 41 39 29 55 29Z" color={ROSA} relleno="url(#bx-rosa)" />
      <Trazo d="M40 51q6-9 12 0M59 51q6-9 12 0" grosor={4} />
      <path d="M44 60h22q-2 13-11 13t-11-13Z" fill={TINTA} />
      <path d="M49 70q6-5 12 0q-6 4-12 0Z" fill="#ff7d9c" />
      <Brillo d="M22 38q5-18 22-25" grosor={6} />
      <Brillo d="M86 63q-4 12-14 18" />
      <circle cx={22} cy={50} r={3.2} fill="#fff" opacity={0.7} />
      {/* El bicho que rebota. */}
      <Neon d="M13 70l4 7l8-2l-3 8l7 5l-9 2l-1 9l-6-7l-8 4l3-9l-6-5l9-1Z" color={NEON.verde} relleno="#63c51f" grosor={2} />
      <path d="M11 82h.5M19 83h.5" stroke={TINTA} strokeWidth={4.5} />
      <Trazo d="M27 74l5-5M31 87l8-1M22 68l1-6" color="#fff" grosor={2.6} />
    </Dibujo>
  );
}

function Frasco() {
  return (
    <Dibujo id="bx-frasco">
      <Neon d="M29 19h42v8q15 6 15 20v38q0 11-12 11H26q-12 0-12-11V47q0-14 15-20Z" color="#8ff7ff" relleno="#123a63" />
      <Neon d="M24 4h52q4 0 4 4v10q0 4-4 4H24q-4 0-4-4V8q0-4 4-4Z" color={ROSA} relleno="url(#bx-rosa)" />
      <Trazo d="M30 8v10M40 8v10M50 8v10M60 8v10M70 8v10" color="#520a55" grosor={2} />
      {/* El bicho apretujado contra el vidrio. */}
      <Neon d="M50 40C65 40 72 52 72 64C72 72 84 75 83 83C82 91 70 90 64 87C58 92 44 92 36 87C30 90 17 92 17 83C17 75 28 73 28 64C28 52 35 40 50 40Z" color={NEON.verde} relleno="url(#bx-verde)" grosor={2} />
      <Ojo x={39} y={61} r={9} p={3.4} dy={3} />
      <Ojo x={61} y={61} r={9} p={3.4} dy={3} />
      <Trazo d="M27 46l17 9M73 46l-17 9" grosor={4.5} />
      <Trazo d="M38 81q6-8 12-3t12 3" grosor={4} />
      <Brillo d="M21 76V48q1-9 10-13" grosor={5} />
      <Brillo d="M80 55v18" />
    </Dibujo>
  );
}

/** El frasco por partes, para verlo atrapar: el vidrio deja ver lo de dentro y la tapa baja aparte. */
function PiezasDelFrasco() {
  return (
    <>
      <Dibujo id="bx-tarro">
        <Neon d="M29 19h42v8q15 6 15 20v38q0 11-12 11H26q-12 0-12-11V47q0-14 15-20Z" color="#8ff7ff" relleno="rgb(60 170 230 / 22%)" />
        <Brillo d="M21 76V48q1-9 10-13" grosor={5} />
        <Brillo d="M80 55v18" />
      </Dibujo>
      <Dibujo id="bx-tapa">
        <Neon d="M24 4h52q4 0 4 4v10q0 4-4 4H24q-4 0-4-4V8q0-4 4-4Z" color={ROSA} relleno="url(#bx-rosa)" />
        <Trazo d="M30 8v10M40 8v10M50 8v10M60 8v10M70 8v10" color="#520a55" grosor={2} />
      </Dibujo>
    </>
  );
}

function Cafecito() {
  return (
    <Dibujo id="bx-cafecito">
      <Neon d="M36 26q-9-7 0-13t0-12M51 27q-9-7 0-13t0-12M66 26q-9-7 0-13t0-12" color="#f4f2ff" grosor={3.2} />
      <Neon d="M70 48q25-4 22 13t-25 17" color={ROSA} grosor={7} />
      <Neon d="M13 37H77L73 77q-2 17-28 17T17 77Z" color={ROSA} relleno="url(#bx-rosa)" />
      <Neon d="M13 37a32 8 0 1 0 64 0a32 8 0 1 0-64 0Z" color={ROSA} relleno="#5a2f1c" grosor={2} />
      <Brillo d="M22 50l3 26" grosor={4.5} />
      {/* Ojos como platos: va acelerada. */}
      <Ojo x={32} y={61} r={11.500} p={3} dx={1} />
      <Ojo x={58} y={59} r={13} p={3} dx={-1} />
      <path d="M28 76q4-5 8 0t8 0t8 0t9-1q-5 13-17 13t-16-12Z" fill={TINTA} />
      <path d="M33 78h23l-2 3.500H36Z" fill="#fff" />
      <Trazo d="M5 45l6 4M2 60h8M5 76l6-4M93 39l-6 5M98 84l-8-3" color="#ffd93b" grosor={3.4} />
    </Dibujo>
  );
}

/** Abanico de tres cartas con la mano que lo sostiene, mirando hacia arriba. */
function Abanico({ color }: { color: string }) {
  return (
    <>
      {[-30, 0, 30].map((giro) => (
        <g key={giro} transform={`rotate(${giro} 0 16)`}>
          <Neon d="M-9-23h18q3 0 3 3v27q0 3-3 3h-18q-3 0-3-3v-27q0-3 3-3Z" color={color} relleno="#f7f4ff" grosor={2} />
          <circle cx={0} cy={-13} r={4.500} fill={color} />
        </g>
      ))}
      <Neon d="M-14 8q4-7 10-3l5 5q6-7 12-2q4 5-1 11l-6 9H-7l-8-10q-3-6 1-10Z" color={ROSA} relleno="url(#bx-rosa)" grosor={2} />
    </>
  );
}

function Trueque() {
  return (
    <Dibujo id="bx-trueque">
      <g transform="translate(29 29) rotate(132) scale(.95)">
        <Abanico color="#3db8ff" />
      </g>
      <g transform="translate(71 71) rotate(-48) scale(.95)">
        <Abanico color="#f5ae0b" />
      </g>
      {/* El vistazo. */}
      <Neon d="M32 50Q50 32 68 50Q50 68 32 50Z" color="#fff" relleno="#f7f4ff" grosor={2} />
      <Ojo x={50} y={50} r={9} p={5.500} />
      <Neon d="M60 7Q89 9 91 36L98 34L88 50L76 37L82 36Q80 19 60 17ZM40 93Q11 91 9 64L2 66L12 50L24 63L18 64Q20 81 40 83Z" color={ROSA} relleno="url(#bx-rosa)" grosor={1.8} />
    </Dibujo>
  );
}

export function Expansion() {
  return (
    <>
      <Rinon />
      <Megamedicinas />
      <Burbuja />
      <Frasco />
      <PiezasDelFrasco />
      <Cafecito />
      <Trueque />
    </>
  );
}
