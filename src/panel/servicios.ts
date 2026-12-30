import { sesionDelSitio } from '../sala/firebase/sitio';
import { crearLectorFirebase, type Lector } from './lector';

export const lector: Lector = crearLectorFirebase(sesionDelSitio);
