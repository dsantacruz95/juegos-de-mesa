// Ubicación aproximada a partir de la zona horaria: sin GPS ni servicios externos.

const PAISES = [
  'AR', 'BO', 'BR', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'ES', 'GQ', 'GT',
  'HN', 'MX', 'NI', 'PA', 'PE', 'PR', 'PY', 'SV', 'US', 'UY', 'VE',
] as const;

const REGIONES = ['otro-america', 'otro-europa', 'otro-africa', 'otro-asia', 'otro-oceania'] as const;

/** Lista cerrada: es lo único que se publica. */
export const UBICACIONES = [...PAISES, ...REGIONES, 'nd'] as const;
export type Ubicacion = (typeof UBICACIONES)[number];
export type Continente = 'america' | 'europa' | 'africa' | 'asia' | 'oceania';

/** Incluye nombres antiguos de zona, que algunos equipos siguen dando. */
const ZONAS: Partial<Record<Ubicacion, string>> = {
  AR: 'America/Buenos_Aires America/Catamarca America/Cordoba America/Jujuy America/Mendoza America/Rosario',
  BO: 'America/La_Paz',
  BR: `America/Araguaina America/Bahia America/Belem America/Boa_Vista America/Campo_Grande America/Cuiaba
    America/Eirunepe America/Fortaleza America/Maceio America/Manaus America/Noronha America/Porto_Acre
    America/Porto_Velho America/Recife America/Rio_Branco America/Santarem America/Sao_Paulo`,
  CL: 'America/Santiago America/Punta_Arenas America/Coyhaique Pacific/Easter',
  CO: 'America/Bogota',
  CR: 'America/Costa_Rica',
  CU: 'America/Havana',
  DO: 'America/Santo_Domingo',
  EC: 'America/Guayaquil Pacific/Galapagos',
  ES: 'Europe/Madrid Africa/Ceuta Atlantic/Canary',
  GQ: 'Africa/Malabo',
  GT: 'America/Guatemala',
  HN: 'America/Tegucigalpa',
  MX: `America/Bahia_Banderas America/Cancun America/Chihuahua America/Ciudad_Juarez America/Ensenada
    America/Hermosillo America/Matamoros America/Mazatlan America/Merida America/Mexico_City
    America/Monterrey America/Ojinaga America/Santa_Isabel America/Tijuana`,
  NI: 'America/Managua',
  PA: 'America/Panama',
  PE: 'America/Lima',
  PR: 'America/Puerto_Rico',
  PY: 'America/Asuncion',
  SV: 'America/El_Salvador',
  US: `America/Adak America/Anchorage America/Boise America/Chicago America/Denver America/Detroit
    America/Fort_Wayne America/Indianapolis America/Juneau America/Knox_IN America/Los_Angeles
    America/Louisville America/Menominee America/Metlakatla America/New_York America/Nome America/Phoenix
    America/Shiprock America/Sitka America/Yakutat Pacific/Honolulu`,
  UY: 'America/Montevideo',
  VE: 'America/Caracas',
};

/** Familias de zonas que pertenecen enteras a un país. */
const PREFIJOS: [string, Ubicacion][] = [
  ['America/Argentina/', 'AR'],
  ['America/Indiana/', 'US'],
  ['America/Kentucky/', 'US'],
  ['America/North_Dakota/', 'US'],
  ['US/', 'US'],
  ['Mexico/', 'MX'],
  ['Brazil/', 'BR'],
  ['Chile/', 'CL'],
];

const PAIS_DE_ZONA = new Map(
  Object.entries(ZONAS).flatMap(([pais, zonas]) =>
    zonas.split(/\s+/).map((zona) => [zona, pais as Ubicacion] as const),
  ),
);

const PREFIJO_REGION: Record<string, Ubicacion> = {
  America: 'otro-america',
  Europe: 'otro-europa',
  Atlantic: 'otro-europa',
  Africa: 'otro-africa',
  Asia: 'otro-asia',
  Australia: 'otro-oceania',
  Pacific: 'otro-oceania',
};

export function ubicacionDeZona(zona: string | undefined): Ubicacion {
  if (!zona) return 'nd';
  const pais = PAIS_DE_ZONA.get(zona) ?? PREFIJOS.find(([prefijo]) => zona.startsWith(prefijo))?.[1];
  if (pais) return pais;
  if (zona === 'Atlantic/Bermuda' || zona === 'Atlantic/Stanley') return 'otro-america';
  return PREFIJO_REGION[zona.split('/')[0]!] ?? 'nd';
}

export function ubicacionDetectada(): Ubicacion {
  return ubicacionDeZona(Intl.DateTimeFormat().resolvedOptions().timeZone);
}

export function continenteDe(ubicacion: Ubicacion): Continente | null {
  if (ubicacion === 'nd') return null;
  if (ubicacion === 'ES') return 'europa';
  if (ubicacion === 'GQ') return 'africa';
  if (ubicacion.startsWith('otro-')) return ubicacion.slice('otro-'.length) as Continente;
  return 'america';
}

const NOMBRES_REGION: Record<Continente, string> = {
  america: 'Otro país de América',
  europa: 'Otro país de Europa',
  africa: 'Otro país de África',
  asia: 'Otro país de Asia',
  oceania: 'Otro país de Oceanía',
};

export function nombreDe(ubicacion: Ubicacion): string {
  if (ubicacion === 'nd') return 'Sin ubicación';
  if (ubicacion.startsWith('otro-')) return NOMBRES_REGION[continenteDe(ubicacion)!];
  return new Intl.DisplayNames(['es'], { type: 'region' }).of(ubicacion) ?? ubicacion;
}

interface SalaOrdenable {
  ubicacion: Ubicacion;
  jugadores: number;
  fase: 'esperando' | 'jugando';
  enPausa?: boolean;
}

/**
 * Mi país, mi región y el resto; dentro de cada grupo, esperando con cupo, jugando con cupo y llenas.
 * El orden de llegada (las más recientes primero) se conserva en los empates.
 */
export function ordenarSalas<T extends SalaOrdenable>(
  salas: readonly T[],
  mia: Ubicacion,
  cupoDe: (sala: T) => number = () => 8,
): T[] {
  const continente = continenteDe(mia);
  const cercania = (s: T) => {
    if (mia !== 'nd' && s.ubicacion === mia) return 0;
    return continente !== null && continenteDe(s.ubicacion) === continente ? 1 : 2;
  };
  const estado = (s: T) => (s.jugadores >= cupoDe(s) ? 2 : s.fase === 'esperando' && !s.enPausa ? 0 : 1);
  return [...salas].sort((a, b) => cercania(a) - cercania(b) || estado(a) - estado(b));
}
