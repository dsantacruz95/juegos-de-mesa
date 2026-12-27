// Banco de palabras propio: un archivo por categoría, una palabra por línea y en orden alfabético.
import type { Banco } from '../motor/categorias';
import animales from './animales';
import comidas from './comidas';
import ingredientes from './ingredientes';
import casa from './casa';
import ropa from './ropa';
import lugares from './lugares';
import oficios from './oficios';
import deportes from './deportes';
import transporte from './transporte';
import escuela from './escuela';
import naturaleza from './naturaleza';
import tecnologia from './tecnologia';
import herramientas from './herramientas';
import fiestas from './fiestas';
import acciones from './acciones';
import cuerpo from './cuerpo';
import emociones from './emociones';
import peru from './peru';

const lista = (texto: string) => texto.trim().split('\n');

export const BANCO: Banco = {
  animales: lista(animales),
  comidas: lista(comidas),
  ingredientes: lista(ingredientes),
  casa: lista(casa),
  ropa: lista(ropa),
  lugares: lista(lugares),
  oficios: lista(oficios),
  deportes: lista(deportes),
  transporte: lista(transporte),
  escuela: lista(escuela),
  naturaleza: lista(naturaleza),
  tecnologia: lista(tecnologia),
  herramientas: lista(herramientas),
  fiestas: lista(fiestas),
  acciones: lista(acciones),
  cuerpo: lista(cuerpo),
  emociones: lista(emociones),
  peru: lista(peru),
};
