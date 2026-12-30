# Los Juegos de Viti

Juegos para jugar en grupo, juntos o a distancia, sin instalación. Para las salas se entra con Google; jugar en un solo celular no pide cuenta.

- **¡Zas!** (de 2 a 8): escribe a tiempo una palabra de la categoría y apaga su letra del disco.
- **BICHOS** (de 2 a 6): junta cuatro órganos sanos de colores distintos mientras sueltas tus bichos a los demás.
- **BINGO** (de 2 a 20): quien crea la sala canta las bolillas y los demás marcan su cartilla.
- **Ocho locos** (de 2 a 8): descarta por color o número, suelta los 8 y grita «¡Última!» antes de que te pillen. También en parejas.
- **Ludo** (de 2 a 4): saca tus fichas, come las ajenas y llega primero a la meta. En salas o en un solo celular al centro.
- **El Impostor** (de 3 a 20): un solo celular que pasa de mano en mano. Todos ven la misma palabra, menos uno.
- **Trivia** (de 2 a 20): gira la ruleta, respondan todos a la vez y junta a los 7 personajes. Individual o por equipos. Su página funciona, pero todavía no sale en la portada: falta pasar `listo` a `true` en `src/catalogo.ts`.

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

## Jugar Trivia

1. En `/trivia/`, **Crear sala**: elige si juegas o si esa pantalla es el tablero, todos contra todos o de 2 a 4 equipos, 7 personajes (completa) o 4 (corta) y el tiempo por pregunta (15, 20 o 30 s).
2. Quien tiene la ruleta gira y todos responden la misma pregunta. Acertar prende un foco, o dos con la ruleta; quien acierta con ella gira otra vez, hasta tres seguidas, y quien falla la pasa.
3. Con 3 focos, tu siguiente pregunta es por el personaje que elijas. En la casilla de Viti se va directo por uno. Gana quien junte primero a todos.

Las preguntas están en `src/juegos/trivia/preguntas/`, un archivo por materia; `tests/trivia-banco.test.ts` revisa cantidad, repetidas, opciones y largos. Solo las carga el navegador de quien dirige la sala, y la respuesta correcta sale de ahí recién con el resultado. Quien dirige podría verlas con las herramientas de desarrollador, y el banco es público en este repositorio.

## Panel de métricas

`/panel/` muestra cuánto se juega: salas y personas en este momento, partidas por día, horas pico, duración y opciones preferidas. Solo lo abre la cuenta anotada en la base, no sale en buscadores y ninguna página lleva a él.

- **Qué se cuenta:** lo escribe la página de quien dirige la sala (`src/metricas/`), solo números. Si la base no lo admite o no hay conexión, la partida sigue igual y se deja de contar. Cada cuenta puede contar una partida cada 20 s: si empiezas otra antes, esa no se cuenta. El Impostor y los modos de un solo celular no usan salas y no se cuentan.
- **«Se terminan»:** partidas que llegaron a su final. Las que se cortaron porque se fue la gente cuentan como partidas, no como terminadas.
- **Quién entra:** en la consola de Firebase, `duenos/<identificador de la cuenta>` con valor `true` (booleano). La página muestra el identificador a quien entra y no está anotado. Nadie puede leer ni escribir `duenos` desde la web.
- **Un juego nuevo** se cuenta solo; toma nombre y color de `src/catalogo.ts`. Para contar sus opciones, agrégalas en `OPCIONES` (`src/metricas/contar.ts`) y en `GUSTOS` (`src/panel/calculo.ts`).
- **Visitas:** Cloudflare Web Analytics, sin cookies. Se activa en **Workers & Pages** → `juegosdeviti` → **Metrics** → **Enable**, y empieza con la siguiente publicación.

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
| `npm run test:navegador` | Partidas de ¡Zas! en Chrome, accesibilidad y publicación en la raíz y bajo una subruta |
| `npm run test:bichos` | BICHOS en Chrome: la pantalla de partida y salas completas, con emuladores |
| `npm run test:bingo` | BINGO en Chrome: la escena 3D, las pantallas y salas completas, con emuladores |
| `npm run test:trivia-pantallas` · `test:trivia-escena` | Trivia en Chrome, sin emuladores: las pantallas y la ruleta 3D |
| `npm run test:trivia-salas` | Trivia en salas completas, con emuladores |
| `npm run test:panel` | El panel de métricas en Chrome, y que lo jugado en una sala se cuente, con emuladores |
| `npm run build` | Sitio final en `dist/` |

Ninguna prueba toca el proyecto real.

Para afinar una pantalla de BICHOS sin salas está el banco, `tests/bichos/banco.html` con `npm run dev`; sus pruebas corren solas con `npx playwright test -c tests/bichos/playwright.config.ts --project=banco`. Con `FRENO=4` delante, las pruebas de salas van con la CPU frenada, parecido a GitHub.

Lo que ninguna prueba cubre y conviene mirar a mano: leer el QR con la cámara, que la pantalla del tablero no se apague y el sonido.

## Publicarlo

El flujo `.github/workflows/deploy.yml` (**Publicar**, en la pestaña Actions) publica solo si todas las pruebas y el build pasan:

| Subes a | Se publica en |
|---|---|
| `main` | https://juegosdeviti.pages.dev (Cloudflare) |
| `feature/…` | solo https://prueba.juegosdeviti.pages.dev |

La dirección vieja, https://dsantacruz95.github.io/juegos-de-mesa/ (GitHub Pages), solo lleva a la nueva y conserva el código de la sala: lo arma `mudanza.mjs` y se publica después de Cloudflare.

Sin los dos secretos de Cloudflare no se publica nada, y la corrida deja un aviso.

### 1. Cloudflare (una vez)

1. Crea la cuenta en https://dash.cloudflare.com (plan Free).
2. Token: **Manage account → Settings → Access management → Account API tokens → Create Token → Custom token → Get started**. En **Permissions** elige solo **Account · Cloudflare Pages · Edit** y crea el token. Se muestra una sola vez. Si lo creas desde **My Profile → API Tokens**, en **Account Resources** incluye solo tu cuenta.
3. ID de cuenta: **Workers & Pages → Account Details → Account ID**.
4. En GitHub: **Settings → Secrets and variables → Actions → Secrets → New repository secret**, dos veces: `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`. No los pegues en archivos ni en chats.
5. **Actions → Publicar → Run workflow**, elige la rama. El proyecto `juegosdeviti` se crea solo.
6. La dirección final sale en el resumen de la corrida. Si el nombre estaba tomado, Cloudflare asigna otra: úsala en los pasos siguientes y guárdala (con `/` final) en **Settings → Secrets and variables → Actions → Variables** como `SITIO`.

### 2. Entrada con Google (una vez)

Sin esto el sitio se ve, pero nadie puede entrar a las salas.

1. https://console.cloud.google.com, en el proyecto de Firebase: **Google Auth Platform → Clientes** → el cliente web → **Orígenes autorizados de JavaScript**. Agrega, sin `/` final:
   - `https://juegosdeviti.pages.dev`
   - `https://prueba.juegosdeviti.pages.dev`
2. https://console.firebase.google.com: **Authentication → Configuración → Dominios autorizados**. Agrega `juegosdeviti.pages.dev` y `prueba.juegosdeviti.pages.dev`.
3. Si la clave de API web tiene restricción por sitios web (Google Cloud → **Credenciales**), agrega ahí las dos direcciones.

Google puede tardar unos minutos (a veces horas) en aplicar el cambio.

### Probar en el celular

Sube tu rama `feature/…`, espera el visto verde en **Actions** y abre https://prueba.juegosdeviti.pages.dev. Es una sola dirección para todas las ramas: queda la última que terminó. No sale en buscadores, pero es pública y usa la base real: las salas de prueba se ven en el lobby.

La primera vez, no pases nada a `main` hasta ver la prueba publicada y confirmar la dirección que asignó Cloudflare: los enlaces para compartir ya apuntan a ella.

### Comprobar y volver atrás

Después de publicar `main`, abre la portada, `/zas/`, `/bichos/`, `/impostor/` y un enlace de sala, y juega una partida de cada juego (los de sala, desde dos equipos).

- Rápido: **Workers & Pages** → `juegosdeviti` → **Deployments** → en la versión anterior de producción, menú **⋯ → Rollback to this deployment**.
- Definitivo: revierte el commit y vuelve a subir.
- Freno de emergencia: publicar reglas con todo denegado.

### Dominio propio (cuando lo compres)

1. Cómpralo en la misma cuenta, en la página **Register domains** (Cloudflare Registrar).
2. **Workers & Pages** → `juegosdeviti` → **Custom domains → Set up a custom domain**, escribe el dominio y confirma. Cloudflare crea el registro DNS y el certificado.
3. Agrega `https://<dominio>` a los orígenes de Google y `<dominio>` a los dominios autorizados de Firebase.
4. Cambia la variable `SITIO` a `https://<dominio>/` y lanza **Publicar** en `main`.

### Firebase y GitHub Pages (una vez)

- Firebase, plan Spark y sin Analytics: en Authentication habilita **Google**; crea la Realtime Database en `us-central1`, en modo bloqueado; registra una app web y copia su configuración y el ID del cliente web en `src/sala/firebase/configuracion.ts`. Esa configuración es pública; **nunca** subas una clave de cuenta de servicio.
- **Reglas:** pega `database.rules.json` en Realtime Database → Reglas y publica. Hazlo **antes** de publicar el sitio, y cada vez que cambie el archivo.
- GitHub: repositorio público y, en **Settings → Pages**, origen **GitHub Actions**.

## Costo y límites

El plan gratuito admite 100 conexiones a la vez y 10 GB de descarga al mes. Si se agota, las salas dejan de funcionar hasta el mes siguiente, sin cobro.
