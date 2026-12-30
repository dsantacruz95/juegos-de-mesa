// El banco entero. Solo lo carga quien dirige la sala, con `import()`: ninguna pantalla debe importarlo.
import type { Materia, Pregunta } from './tipos';
import arte from './arte';
import ciencia from './ciencia';
import cine from './cine';
import deporte from './deporte';
import historia from './historia';
import mundo from './mundo';
import peru from './peru';

export const BANCO: Readonly<Record<Materia, readonly Pregunta[]>> = { peru, mundo, historia, ciencia, deporte, arte, cine };
