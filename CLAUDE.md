# Inglés paso a paso: instrucciones para Claude

## Quién usa esta app
- El dueño es Alex (GitHub: Alexreyna84). Está aprendiendo inglés desde cero con los libros **Touchstone** (2nd edition). En clase va en el **Nivel 2, Unidad 3 (Health)**.
- Su hijo **Alexito** (8 años, no sabe nada de inglés) usa el **modo niños**.
- **Responde siempre en español mexicano**, de forma clara, directa y estructurada. Alex no es programador: explica los pasos sin tecnicismos y dile exactamente qué tocar.
- Después se suma **Alexia** (18 años): usa el **modo adultos** desde el Nivel 1.
- Celulares: Alex y Alexito usan **Android**; Alexia, **iPhone**. También se usa en laptop.
- Cada quien entra con **su propia cuenta de Google**, para que no se mezclen los avances.

## Qué es la app
Una PWA (página web instalable) publicada con GitHub Pages en **https://alexreyna84.github.io/ingles-app/**.
- **Funciona sin internet.** El service worker (`sw.js`) guarda todo en caché.
- **Solo usa internet con wifi**, para no gastar datos. Ver el módulo `Net` en `js/app.js`, la opción `CFG.soloWifi` y el modo manual `CFG.sinDatos` para iPhone.
- **El progreso se sincroniza con Firebase** (proyecto `ingles-app-9239d`, inicio de sesión con Google). La configuración está en `js/firebase-config.js` y no es secreta.
- **No usa la API de Anthropic ni enlaces externos.** Todo el contenido vive dentro de la app. Por eso Bip (el robot que platica) es una conversación **guiada con reglas**, no una IA libre: dilo así de claro.
- Las voces usan Web Speech API (speechSynthesis) y el micrófono usa SpeechRecognition, con grabación de respaldo.

## Reglas importantes
1. **El contenido debe ser ORIGINAL.** El repositorio es público: nunca copies texto, diálogos, imágenes ni ejercicios de los libros Touchstone. Usa los libros solo para saber qué temas y qué gramática enseña cada unidad, y escribe tus propios ejemplos.
2. **Nunca subas los PDF de los libros al repositorio.** Alex los adjunta en el chat cuando toca armar un nivel. La app no lee PDF: Claude los convierte en archivos de nivel (ver "Agregar niveles").
3. **En cada versión nueva:**
   - sube `APP_VERSION` en `js/app.js` (por ejemplo `'1.5.0'` → `'1.6.0'`);
   - sube `VERSION` en `sw.js` (por ejemplo `'ingles-v6'` → `'ingles-v7'`);
   - agrega a `ASSETS` en `sw.js` cualquier archivo nuevo.
4. **Prueba antes de publicar:** levanta un servidor local (`python3 -m http.server`) y revisa con Playwright, en vista de celular (390×844) y de laptop, que no haya errores en la consola.
5. **Contracciones:** I'm = I am, don't = do not, etc. valen igual. La normalización (`normA`) acepta cualquier apóstrofo (’ ‘ ` ´ ʼ). No rompas eso.
6. **Errores:** cuando el usuario se equivoca, la app explica por qué y espera a que toque "Entendido". Nunca salta sola a la siguiente pregunta.
   - **Nada se reinicia:** al salir y volver se sigue en la misma pregunta. Al repetir un ejercicio solo salen las falladas (`runSet`).
   - **El micrófono nunca detiene:** tras 2 intentos fallidos aparece "Continuar" sin perder puntos.
   - Todo lo que se muestra en inglés se puede ver en español y volver a ocultar.
7. **Diseño:** las fuentes vienen incluidas (Lexend para adultos, Baloo para niños). Colores: azul petróleo `#0e3b43`, coral `#ff6b4a`, amarillo `#ffc23c`. No uses personajes ni marcas con derechos de autor.

## Archivos
| Archivo | Qué hace |
|---|---|
| `index.html` | Estructura base y barra superior; carga `js/splash.js` y `js/app.js` |
| `js/app.js` | Toda la app: rutas, modo adulto y niños, clases, juegos, examen, repasos, Mis palabras, ajustes, Firebase |
| `js/robot.js` | Bip: su dibujo (`Robot.svg`) y el corrector de inglés (`Robot.corrige`), con reglas para los errores típicos de quien habla español |
| `js/app.css` | Estilos |
| `js/splash.js` | Pantalla de bienvenida animada con el robot maestro (al abrir la app y al volver tras 10 min; botón en ⚙) |
| `sw.js` | Service worker (caché, sin internet, pausa con datos móviles) |
| `data/niveles.json` | Lista de niveles: `adulto`, `nino`, `proximos` |
| `data/nivel-1.json`, `data/nivel-2.json` | 12 unidades por nivel (adultos) |
| `data/clases-1.json`, `data/clases-2.json` | Clase completa de cada unidad y dibujos con frase del vocabulario. **Se generan** con `tools/armar_clases.ps1`: no los edites a mano |
| `data/platica.json` | Preguntas de Bip por unidad (5): `[pregunta, español, patrón, [[ejemplo, español] ×2], [reacción, español]]`. El patrón son palabras separadas por `\|` que debe traer la respuesta; vacío = pregunta de sí o no; `ing` = cualquier verbo con -ing |
| `data/verbos.json` | Sección Verbos (adultos): `formas` y `familias` con sus verbos. Regular: `[verbo, español, dibujo, ejemplo, traducción]` y la app arma las formas. Irregular: `[verbo, pasado, participio, -ing, español, dibujo, ejemplo, traducción]`; `/` separa dos formas válidas |
| `data/ninos-verbos.json` | "¡Acción! Los verbos": 4 lecciones de niños, 32 verbos sin tiempos verbales (`verbos:1`). Usa el nivel 90, reservado |
| `data/instrucciones-adultos.txt`, `data/instrucciones-ninos.txt` | Lo que Alex le da a Claude junto con el PDF para armar un nivel. La app rellena `{{NIVEL}}` y `{{EJEMPLO}}`. Si cambias el formato, cámbialo también aquí |
| `data/ninos-1.json` | 12 lecciones del modo niños (personajes Alex, Lily y el perro **Buddy**; no usar "Toby") |
| `data/diccionario.json` | Diccionario para tocar una palabra y ver qué significa (`d`: palabras, `irr`: verbos irregulares) |
| `tools/clases/nX-uY.json` | La clase de cada unidad en formato corto. **Aquí se edita el contenido** |
| `tools/armar_clases.ps1` | Junta y revisa las clases: `armar_clases.ps1 -App "<carpeta de la app>"` |
| `tools/*.py`, `tools/hoja_n2u3.json` | Lo que armó la clase de N2-U3 (histórico) |

## Formato de una unidad (`data/nivel-X.json` → `unidades[]`)
`{n, t, es, meta, g{t,x,r,e}, v, c{t,x,e}, d{t,p,l}, q, s, dx, clase}`

Cada unidad es un **camino de 9 pasos en orden** (`pathOf`): Vocabulario, Película, Clase, Práctica guiada, Ejercicios, Conversación, Juegos, Repaso final y Examen. Los pasos se marcan con palomita y abajo hay un botón "Continuar" al siguiente. Todos se pueden abrir.

**La guía** (`GUIA` y `guiaUpd`): arriba de cada paso Bip dice en qué paso vas, qué hacer, cuándo queda listo y qué sigue. En Inicio, "Continuar" abre el paso exacto. Juegos y Conversación van numerados.

**La lupa** (`lupaPon`): botón fijo; encendida, tocar cualquier palabra (también en opciones y botones) muestra qué significa sin contestar.

**Mini retos** (`retoDe`): al final de cada sección de la Clase el maestro se detiene y pone un reto que sale solo de los datos de esa sección. Se puede saltar.

**Platica con Bip** (`cBot`): pregunta con voz, el alumno habla o escribe, Bip corrige y explica en español y pide repetir; siempre se puede seguir. El avance se guarda en `u[k].pl`. Si agregas una regla a `js/robot.js`, comprueba que no marque como error ninguna oración correcta de las unidades, con y sin puntuación (el micrófono no pone puntos).

**Vocabulario** es un juego de rondas de 5 palabras: tarjeta con dibujo, qué significa, escuchar, completar la frase, parejas y escribir. Lo fallado regresa. Dos palabras con el mismo significado (hello / hi) nunca salen juntas como opciones.

**Verbos** (`verbos()`, ruta `#verbos`): 195 verbos en 39 rondas de 5, agrupados por parecido. Cada ronda: tarjeta, significado, pasado, participio, escuchar, completar, decirlo y escribirlo. Los fallados van a un repaso. Hay contrarreloj de pasados y lista con buscador. El avance vive en `ST.adulto.vb` y se une en `mergeState`.

**Modo niños:** grupos de 5 palabras; juegos con el perro Buddy (Dale, ¿Qué falta?, Arma la frase, Buddy dice). Terminar el Reto siempre da al menos una estrella.

## Agregar niveles (sin tocar el código)
1. En la app: ⚙ → Niveles → bajar las instrucciones (adultos o niños).
2. Alex se las da a Claude con el PDF. Claude entrega archivos `nivel-3-u1.json`, `nivel-3-u2.json`… (adultos, uno por unidad) o `ninos-2.json` (niños, un archivo).
3. Alex los sube a la carpeta `data` del repositorio. **No hay que cambiar la versión, `sw.js` ni `niveles.json`.**

Cómo funciona (`buscaNiveles` en `js/app.js`): 4 segundos después de abrir, al volver tras 1 hora y con el botón "Buscar niveles nuevos", la app pregunta si existe el nivel que sigue. Lo revisa (`revisaNivel`), lo guarda en la caché `ingles-niveles` y funciona sin internet. Los 404 que salen en la consola son esas preguntas y son normales.
- Un archivo con errores no entra; se queda la versión anterior y en ⚙ → Niveles sale qué corregir, con botón para copiarlo.
- Si se cambia o se borra un archivo en GitHub, la app también lo cambia o lo quita.
- Los niveles deben ir seguidos (3, luego 4). Las unidades aceptan un solo hueco.
- Si después metes un nivel a `niveles.json`, bórralo de la detección: la app ya ignora los números menores o iguales a los de esa lista.

### Formato corto de una clase (`tools/clases/nX-uY.json`)
`expandClase` en `js/app.js` lo convierte al formato `clase` de abajo.
- `vx`: `[dibujo, frase en inglés que contiene la palabra exacta, traducción]`, una por palabra de `v` y en el mismo orden.
- `hoja`: secciones `idea`, `armador`, `tabla`, `pasos`, `reaccion` y `errores`. En `voz`, cada línea es `[texto, acción, texto de la barra]`; si empieza con `>` se dice en inglés.
  - `armador`: `grupos` de botones y `res` con **todas** las combinaciones (`"0,1": [oración, traducción, porqué]`); acción `a:0,1`.
  - `tabla`: `filas` de `[inglés, español, nota]`; acción `hl:n`.
- `g`: práctica guiada. La primera es el ejemplo resuelto y debe ser de tipo verbo.
- `e`: los 5 ejercicios: verbo, pista, error, diálogo (5 respuestas en total) y sobre ti.
  - En los de opciones, la **primera** es la correcta (la app las revuelve).
- `r` resumen, `rp` repaso narrado (5) y `rq` preguntas rápidas (5).

Después de editar: corre `armar_clases.ps1`, revisa que diga "sin errores" y que las palabras nuevas estén en `data/diccionario.json`.

### `clase` (Health está escrita completa dentro de `nivel-2.json`; las otras 23 salen del formato corto)
- **`hoja`**: lista de secciones numeradas, al estilo de una hoja "Cómo se calcula". Los tipos son `idea`, `linea`, `pasos`, `builder`, `estado`, `whenif`, `reaccion` y `errores`.
  - Cada sección trae `voz`: una lista de `[idioma, texto hablado, acción, texto de la barra]`. El último es corto: la idea clave (o la traducción si la línea es en inglés), no la transcripción.
  - En una línea en español, lo que va entre `{llaves}` se dice con la voz en inglés.
  - Las acciones son `hl:n` (resaltar el elemento n; `hl:m` metas, `hl:f` frases), `tl:n` (mover la línea del tiempo), `b:sujeto,tiempo,forma` (mover el constructor de oraciones) y `w:When|If,situación,acción` (mover el armador de When / If).
  - **La pantalla sigue al maestro** (`follow` en `paneHoja`): lo resaltado siempre queda a la vista debajo de la barra. Pon acción en cada línea.
  - **La narración explica, no lee la pantalla:** da el porqué, una situación real (consulta médica, oficina), comparaciones con el español y preguntas al alumno. Ejemplos profesionales, cortos y fáciles.
  - La plantilla vigente es `tools/hoja_n2u3.json` (la de `hoja_n2u3.py` es la versión anterior).
  - El maestro narra sección por sección y la barra fija tiene Explicación con voz, Atrás, Siguiente y Detener.
- **`guiada`**: práctica guiada.
- **`ejercicios`**: **exactamente 5 ejercicios de 5 preguntas cada uno** (tipos `verbo`, `pista`, `error`, `dialogo` y `sobreti`).
  - Se aprueba con **4 de 5 (80%)**, en orden. No se puede brincar al siguiente sin aprobar el anterior.
  - Los huecos se escriben así: `[[respuesta1/respuesta2|pista]]`. Cada pregunta trae `es` (traducción) y `why` (explicación).
- **`resumen`**, **`repaso`** (5 diapositivas narradas) y **`repasoQ`** (5 preguntas rápidas). El repaso final se bloquea hasta aprobar los 5 ejercicios.
- **Las unidades están todas abiertas**, pero las que van después de la primera no aprobada muestran 🔒 "sugerido".

## Lo que sigue (pendiente)
1. **Que Alex pruebe la 1.7.0 en su celular** (voces y micrófono reales, sobre todo la plática con Bip y Verbos) y diga qué ajustar.
2. **Niveles 3 y 4:** se arman con los PDF de Touchstone 3 y 4, con los pasos de "Agregar niveles".
3. **iPhone de Alexia:** probar el micrófono con la app instalada; si falla, la app deja seguir sin él.
4. **Idea pendiente:** un ícono nuevo para la app con la carita del robot de la bienvenida (los íconos del celular no pueden ser animados).

## Historial de versiones
- 1.0–1.2: app base, modo niños, conversación, repasos, diccionario, Mis palabras (repaso espaciado).
- 1.3.0: arreglo de apóstrofos y contracciones; clase con maestro.
- 1.4.0: hoja de clase interactiva en Health; 5×5 ejercicios con 80% para pasar; unidades "sugeridas".
- 1.5.0: pantalla de bienvenida con robot animado (`js/splash.js`).
- 1.6.0: en la clase, la pantalla sigue lo que explica el maestro; narración y ejemplos de Health reescritos; la sincronización ya conserva el avance de la clase y de Conversación (`mergeState`: si agregas un dato nuevo al avance de una unidad, inclúyelo ahí o se borra al sincronizar).
- 1.7.0: clase completa en las 24 unidades; camino de 9 pasos; vocabulario como juego; se guarda el avance en todo y se repiten solo las falladas; "Despacio" palabra por palabra; micrófono más tolerante; contrarreloj con tiempo extra; niños rediseñado con Buddy y juegos nuevos; diccionario ampliado. Bip platica y corrige; guía de qué sigue en cada paso; lupa para cualquier palabra; mini retos en la clase; "Dilo tú" en vocabulario; el examen muestra lo que fallaste; traducción en toda la práctica guiada. Sección Verbos (adultos y niños) y detección automática de niveles nuevos.
