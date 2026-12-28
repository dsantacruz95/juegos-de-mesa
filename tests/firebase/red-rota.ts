// Un equipo con su propio paso hasta el emulador, para dejarlo mudo o cortarlo de verdad: así el servidor cumple
// lo que la página dejó dicho para cuando se desconecte.
import net from 'node:net';
import { deleteApp } from 'firebase/app';
import { inMemoryPersistence } from 'firebase/auth';
import { goOffline } from 'firebase/database';
import { abrirFirebase, entrarDePrueba, sesionDe, type Acceso, type Sesion } from '../../src/sala/firebase/sesion';
import { PUERTO_BASE } from './solo-local';

export interface Equipo {
  acceso: Acceso;
  sesion: Sesion;
  /** Deja de pasar datos sin cerrar nada: un portátil con la tapa cerrada. */
  mudo(): void;
  /** El servidor da por muerta la conexión; el equipo mudo no se entera. */
  darPorMuerto(): void;
  cortar(): void;
  cerrar(): Promise<void>;
}

let n = 0;

export async function equipo(cuenta: string): Promise<Equipo> {
  let mudo = false;
  const pares = new Set<[net.Socket, net.Socket]>();
  const paso = net.createServer((cliente) => {
    const servidor = net.connect(PUERTO_BASE, '127.0.0.1');
    pares.add([cliente, servidor]);
    cliente.on('data', (d) => void (mudo || servidor.write(d)));
    servidor.on('data', (d) => void (mudo || cliente.write(d)));
    cliente.on('close', () => void (mudo || servidor.destroy()));
    servidor.on('close', () => void (mudo || cliente.destroy()));
    cliente.on('error', () => {});
    servidor.on('error', () => {});
  });
  await new Promise<void>((listo) => paso.listen(0, '127.0.0.1', listo));
  const puerto = (paso.address() as net.AddressInfo).port;
  const acceso = await abrirFirebase({
    config: { apiKey: 'demo', projectId: 'demo-zas', appId: 'demo', databaseURL: `http://127.0.0.1:${puerto}?ns=demo-zas-default-rtdb` },
    persistencia: inMemoryPersistence,
    emulador: { host: '127.0.0.1', database: puerto, auth: Number(process.env.FIREBASE_AUTH_EMULATOR_HOST!.split(':')[1]) },
    nombre: `rota-${Date.now()}-${++n}`,
  });
  await entrarDePrueba(acceso.auth, cuenta);
  const cortar = () => {
    for (const [cliente, servidor] of pares) {
      servidor.destroy();
      cliente.destroy();
    }
  };
  return {
    acceso,
    sesion: sesionDe(acceso),
    mudo: () => (mudo = true),
    darPorMuerto: () => {
      for (const [, servidor] of pares) servidor.destroy();
    },
    cortar,
    cerrar: async () => {
      goOffline(acceso.db);
      await new Promise((listo) => setTimeout(listo, 50));
      await deleteApp(acceso.db.app).catch(() => {});
      cortar();
      paso.close();
    },
  };
}
