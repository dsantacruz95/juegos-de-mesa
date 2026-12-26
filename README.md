# Juegos de mesa

Juegos para jugar en grupo, cada quien en su navegador, sin cuentas ni instalación. El primero es **¡Zas!**: escribe a tiempo una palabra de la categoría y apaga su letra del disco (de 2 a 8 jugadores).

Es un sitio estático (Vite, React, TypeScript y Three.js). Las salas y el lobby usan Firebase Realtime Database con sesión anónima. El navegador de quien crea la sala lleva las reglas del juego, así que es para grupos de confianza.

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
| `npm run test:navegador` | Partidas en Chrome, accesibilidad y publicación bajo una subruta |
| `npm run build` | Sitio final en `dist/` |

Ninguna prueba toca el proyecto real.

## Publicarlo

1. **Firebase** (una vez), en https://console.firebase.google.com, plan Spark:
   - crear el proyecto, sin Analytics;
   - en Authentication, habilitar solo el acceso anónimo;
   - crear la Realtime Database en `us-central1`, en modo bloqueado;
   - registrar una app web y copiar su configuración en `src/sala/firebase/configuracion.ts`. Esa configuración es pública; **nunca** subas una clave de cuenta de servicio.
2. **Reglas:** pegar el contenido de `database.rules.json` en Realtime Database → Reglas y publicar. Hazlo **antes** que el sitio, y otra vez cada vez que cambie el archivo.
3. **GitHub:** repositorio público, y en Settings → Pages elegir como origen **GitHub Actions**.
4. Subir a `main`. El flujo `.github/workflows/deploy.yml` publica solo si todas las pruebas y el build pasan.
5. Comprobar en la dirección publicada la portada, `/zas/` y un enlace de sala, y jugar una partida desde dos equipos.

Para volver atrás, revierte el commit y vuelve a subir. Freno de emergencia: publicar reglas con todo denegado.

## Costo y límites

El plan gratuito admite 100 conexiones a la vez y 10 GB de descarga al mes. Si se agota, las salas dejan de funcionar hasta el mes siguiente, sin cobro.
