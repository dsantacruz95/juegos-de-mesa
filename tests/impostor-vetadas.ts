// Palabras que no pueden estar en el banco de El Impostor. Se comparan enteras (la palabra o
// expresión completa y cada una de sus palabras), nunca por trozo: "disputa" vale.
const lista = (texto: string) => texto.trim().split(/\s*[,\n]\s*/).filter(Boolean);

export const VETADAS: readonly string[] = [
  // Groserías e insultos
  ...lista(`
    mierda, carajo, puta, puto, cojudo, cojuda, huevón, huevona, cabrón, cabro, maricón, marica, idiota, imbécil,
    estúpido, tarado, baboso, pendejo, lisura, rosquete, cachudo, serrano, cholo, chola, zorra, perra
  `),
  // Partes íntimas, necesidades y doble sentido en el Perú
  ...lista(`
    culo, poto, teta, tetas, pene, vagina, ano, sexo, pinga, pichula, chucha, concha, polla, nalga, nalgas, trasero,
    pezón, mamar, chupar, cachar, cacho, coger, tirar, paja, pajero, calzón, calzoncillo, caca, pipí, pichi, pedo,
    moco, excremento
  `),
  // Armas, muerte, enfermedades graves, drogas y alcohol
  ...lista(`
    pistola, revólver, fusil, escopeta, metralleta, bala, bomba, granada de mano, puñal, muerte, muerto, cadáver,
    suicidio, asesino, asesinato, cáncer, sida, tumor, infarto, epilepsia, droga, cocaína, marihuana, cigarro,
    cigarrillo, borracho, cerveza, ron, vodka, whisky, guerra, terrorista, infierno, demonio, diablo
  `),
  // Marcas
  ...lista(`
    gillette, kleenex, curita, velcro, jacuzzi, lego, barbie, google, whatsapp, facebook, instagram, tiktok, youtube,
    netflix, playstation, nintendo, xbox, iphone, android, samsung, yape, plin, sublime, inca kola, coca cola,
    frugos, chizitos, scrabble, monopolio, jenga, uno
  `),
  // Motes que se usan como burla
  ...lista(`mariquita, babosa`),
  // El nombre del juego y los de las categorías
  ...lista(`
    impostor, impostora, animales, comidas y bebidas, frutas verduras e ingredientes, cosas de la casa,
    ropa y accesorios, lugares, oficios y profesiones, deportes y juegos, transporte y viajes, escuela y oficina,
    naturaleza y cielo, tecnología y aparatos, herramientas y materiales, fiestas arte y música, acciones,
    cuerpo y salud, ideas y emociones, del Perú
  `),
];
