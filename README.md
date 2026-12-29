# Juegos de mesa

Juegos para jugar en grupo, juntos o a distancia, sin instalación. Para las salas se entra con Google; jugar en un solo celular no pide cuenta.

- **¡Zas!** (de 2 a 8): escribe a tiempo una palabra de la categoría y apaga su letra del disco.
- **BICHOS** (de 2 a 6): junta cuatro órganos sanos de colores distintos mientras sueltas tus bichos a los demás.
- **BINGO** (de 2 a 20): quien crea la sala canta las bolillas y los demás marcan su cartilla.
- **Ocho locos** (de 2 a 8): descarta por color o número, suelta los 8 y grita «¡Última!» antes de que te pillen. También en parejas.
- **Ludo** (de 2 a 4): saca tus fichas, come las ajenas y llega primero a la meta. En salas o en un solo celular al centro.
- **El Impostor** (de 3 a 20): un solo celular que pasa de mano en mano. Todos ven la misma palabra, menos uno.

Es un sitio estático (Vite, React, TypeScript y Three.js). Las salas y el lobby usan Firebase Realtime Database con cuenta de Google (solo nombre y foto, sin correo). El navegador de quien crea la sala lleva las reglas del juego, así que es para grupos de confianza.

## Jugar BICHOS

1. En `/bichos/`, **Crear sala**: elige si juegas o si esa pantalla es el tablero, y el tiempo por turno (30, 60, 90 s o sin límite).
2. Los demás entran con el código, el enlace o el QR. También pueden solo mirar (hasta 4) y sentarse después.
3. Cada quien ve sus cartas en su celular. Las reglas están en «¿Cómo se juega?».

El **tablero** es una pantalla grande al centro (PC, tablet o TV): muestra el QR, los cuerpos y las jugadas, sin manos. Dirige la sala, así que déjala encendida y a la vista: si se bloquea o sales un momento, la sala espera 10 minutos; si se cierra, quien la creó puede retomarla en menos de 1 hora, y si hay partida, otra persona de la sala sigue dirigiendo.

## Jugar BINGO

1. En `/bingo/`, **Crear sala**: elige si además juegas y la figura que hay que completar.
2. Los demás entran con el código, el enlace o el QR, hasta 20 cartillas; también pueden solo mirar (hasta 4).
3. Quien canta saca las bolillas y acepta o rechaza cada BINGO. Cada quien marca a mano y solo ve la bolilla del momento.

Si quien canta se va a mitad de partida, se le pregunta a otra persona si quiere cantar.

## Jugar Ocho locos

1. En `/ocho-locos/`, **Crear sala**: elige si juegas o si esa pantalla es el tablero, todos contra todos o parejas (4, 6 u 8), si los +2 y +4 se suman, cómo se roba y el tiempo por turno.
2. Suelta una carta del mismo color o número; todo 8 cambia el color.
3. Al quedarte con una carta, toca **¡Última!**. Si se te olvida y te tocan **¡Pillado!**, robas dos; quien acusa mal roba una.

## Jugar Ludo

1. En `/ludo/`, elige **Cada quien en su celular** (salas) o **Un solo celular al centro**, que no pide cuenta y sigue sin internet una vez cargado.
2. Partida rápida (2 fichas, unos 13 minutos entre 4) o clásica (4 fichas, unos 40), todos contra todos o en parejas.
3. Con 6 se saca ficha y se repite; también se repite al comer o al meter una ficha. En la partida rápida también se sale con 1.

## Jugar El Impostor

1. En `/impostor/`, escribe los nombres y elige cuántos impostores hay, el reloj y si se muestra la categoría como pista.
2. Pasa el celular: cada quien mantiene presionada la carta para ver su palabra y suelta para taparla.
3. Den pistas, debatan y señalen todos a la vez. **Mantén para revelar** muestra quién era.

No usa salas ni Firebase ni pide cuenta. Las palabras están en `src/juegos/impostor/palabras/`, un archivo por categoría; `tests/impostor-palabras.test.ts` revisa repetidas, orden, largo y vetadas.

## Requisitos

- Node 22.12 o superior.
- Java 21, para los emuladores de Firebase (con `JAVA_HOME` y `PATH` apuntando a él).
- Google Chrome instalado, para las pruebas de navegador.

## Levantarlo

```bash
npm ci
npm run dev:emulador
```

Abre http://127.0.0.1:5173/ y, para la segunda persona, una ventana de incógnito. Todo corre en tu equipo con el proyecto de prueba `demo-zas`.

`npm run dev` también apunta a los emuladores; solo `vite --mode real`, `npm run build` y `npm run preview` usan el proyecto real.

En Windows, si el emulador de la base muere con `Unable to establish loopback connection`, define antes (PowerShell):

```powershell
New-Item -ItemType Directory -Force "$HOME\.cache\firebase\tmp" | Out-Null
$env:JAVA_TOOL_OPTIONS="-Djdk.net.unixdomain.tmpdir=$($HOME -replace '\\','/')/.cache/firebase/tmp"
```

## Probarlo

| Comando | Qué prueba |
|---|---|
| `npm run tipos` | Tipos |
| `npm test` | Reglas del juego, sala y utilidades (sin red) |
| `npm run test:firebase` | Reglas de seguridad y adaptadores, con emuladores |
| `npm run test:mesa` | Modo mesa en Chrome, sin emuladores |
| `npm run test:impostor` | El Impostor en Chrome, sin emuladores |
| `npm run test:navegador` | Partidas de ¡Zas! en Chrome, accesibilidad y publicación bajo una subruta |
| `npm run test:bichos` | BICHOS en Chrome: la pantalla de partida y salas completas, con emuladores |
| `npm run test:bingo` | BINGO en Chrome: la escena 3D, las pantallas y salas completas, con emuladores |
| `npm run build` | Sitio final en `dist/` |

Ninguna prueba toca el proyecto real.

Para afinar una pantalla de BICHOS sin salas está el banco, `tests/bichos/banco.html` con `npm run dev`; sus pruebas corren solas con `npx playwright test -c tests/bichos/playwright.config.ts --project=banco`. Con `FRENO=4` delante, las pruebas de salas van con la CPU frenada, parecido a GitHub.

Lo que ninguna prueba cubre y conviene mirar a mano: leer el QR con la cámara, que la pantalla del tablero no se apague y el sonido.

## Publicarlo

1. **Firebase** (una vez), en https://console.firebase.google.com, plan Spark:
   - crear el proyecto, sin Analytics;
   - en Authentication, habilitar **Google** como método de acceso y agregar el dominio del sitio a los dominios autorizados;
   - en Google Cloud → Credenciales, agregar ese dominio a los orígenes autorizados del cliente web y copiar su ID en `src/sala/firebase/configuracion.ts`;
   - crear la Realtime Database en `us-central1`, en modo bloqueado;
   - registrar una app web y copiar su configuración en `src/sala/firebase/configuracion.ts`. Esa configuración es pública; **nunca** subas una clave de cuenta de servicio.
2. **Reglas:** pegar el contenido de `database.rules.json` en Realtime Database → Reglas y publicar. Hazlo **antes** que el sitio, y otra vez cada vez que cambie el archivo. Con las cuentas cambiaron: se pegan cuando el pipeline termine, porque el sitio anterior, sin cuentas, deja de funcionar con ellas. Uno o dos días después se deshabilita el acceso anónimo.
3. **GitHub:** repositorio público, y en Settings → Pages elegir como origen **GitHub Actions**.
4. Subir a `main`. El flujo `.github/workflows/deploy.yml` publica solo si todas las pruebas y el build pasan.
5. Comprobar en la dirección publicada la portada, `/zas/`, `/bichos/`, `/impostor/` y un enlace de sala, y jugar una partida de cada juego (los de sala, desde dos equipos).

Para volver atrás, revierte el commit y vuelve a subir. Freno de emergencia: publicar reglas con todo denegado.

## Costo y límites

El plan gratuito admite 100 conexiones a la vez y 10 GB de descarga al mes. Si se agota, las salas dejan de funcionar hasta el mes siguiente, sin cobro.
