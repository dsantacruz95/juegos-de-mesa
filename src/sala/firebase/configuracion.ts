// Configuración web del proyecto: es pública por diseño. Identifica, no autoriza; protegen
// las reglas de `database.rules.json`. Aquí nunca va una cuenta de servicio.
export const CONFIG_FIREBASE = {
  apiKey: 'AIzaSyCxphRYMMy9qo3b1ZTKeeqM-qiAmVHBrZE',
  authDomain: 'juegos-de-mesa-960fd.firebaseapp.com',
  databaseURL: 'https://juegos-de-mesa-960fd-default-rtdb.firebaseio.com',
  projectId: 'juegos-de-mesa-960fd',
  appId: '1:402501123539:web:5324a8886e8c6cf8150326',
};

// El ID del cliente web que creó Firebase, para entrar con Google. También es público: solo sirve desde los
// orígenes autorizados en Google Cloud.
export const CLIENTE_GOOGLE = '402501123539-7oj5pbp5an28chgvrfm5qgmqcv2b9h65.apps.googleusercontent.com';
