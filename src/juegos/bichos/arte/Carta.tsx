import { cartaDe, type Carta as DatosCarta, type CartaId } from '../motor/cartas';
import estilos from './arte.module.css';
import { rotulo } from './nombres';
import { Simbolo } from './Simbolo';

/** Dónde va la cara sobre cada órgano. */
export const CARAS = {
  rojo: { x: 17, y: 18, width: 66 },
  verde: { x: 36, y: 34, width: 58 },
  azul: { x: 20, y: 28, width: 60 },
  amarillo: { x: 22, y: 24, width: 58 },
  multi: { x: 17, y: 17, width: 66 },
} as const;

function Arte({ carta }: { carta: DatosCarta }) {
  if (carta.tipo === 'tratamiento') return <use href={`#bx-${carta.cual}`} width="100" height="100" />;
  return (
    <>
      <use href={`#bx-${carta.tipo}-${carta.color}`} width="100" height="100" />
      {carta.tipo === 'organo' && <use href="#bx-cara-bien" {...CARAS[carta.color]} height={CARAS[carta.color].width} />}
    </>
  );
}

/**
 * Carta de la mano. Ocupa 100 px de ancho (`--ancho` lo cambia) y todo escala con ella.
 * Usa solo `span`, así que puede ir dentro de un botón.
 */
export function Carta({ carta, nombre, className }: { carta: CartaId; nombre?: string; className?: string }) {
  const datos = cartaDe(carta);
  const [titulo, detalle] = rotulo(datos);
  const tono = datos.tipo === 'tratamiento' ? 'tratamiento' : datos.color;
  return (
    <span
      className={[estilos.carta, estilos[tono], className].filter(Boolean).join(' ')}
      role={nombre ? 'img' : undefined}
      aria-label={nombre}
    >
      <span className={estilos.cara}>
        {datos.tipo !== 'tratamiento' && <Simbolo color={datos.color} className={estilos.esquina} />}
        <svg className={estilos.arte} viewBox="0 0 100 100" aria-hidden="true">
          <Arte carta={datos} />
        </svg>
        {/* Los nombres largos se achican: hay sistemas con letra bastante más ancha. */}
        <span className={[estilos.titulo, titulo.length > 12 ? estilos.muyLargo : titulo.length > 9 && estilos.largo].filter(Boolean).join(' ')}>
          {titulo}
        </span>
        <span className={estilos.detalle}>{detalle}</span>
      </span>
    </span>
  );
}

/** Carta boca abajo: el mazo. */
export function Reverso({ nombre, className }: { nombre?: string; className?: string }) {
  return (
    <span
      className={[estilos.carta, estilos.reverso, className].filter(Boolean).join(' ')}
      role={nombre ? 'img' : undefined}
      aria-label={nombre}
      aria-hidden={nombre ? undefined : true}
    >
      <span className={estilos.cara}>
        <svg className={estilos.arte} viewBox="0 0 100 100" aria-hidden="true">
          <use href="#bx-reverso" width="100" height="100" />
        </svg>
        <span className={estilos.titulo}>BICHOS</span>
      </span>
    </span>
  );
}
