# Inglés paso a paso: instrucciones para Claude

## Quién usa esta app
- El dueño es Alex (GitHub: Alexreyna84). Está aprendiendo inglés desde cero con los libros **Touchstone** (2nd edition). En clase va en el **Nivel 2, Unidad 3 (Health)**.
- Su hijo **Alexito** (8 años, no sabe nada de inglés) usa el **modo niños**.
- **Responde siempre en español mexicano**, de forma clara, directa y estructurada. Alex no es programador: explica los pasos sin tecnicismos y dile exactamente qué tocar.
- Celulares: el de Alex es **Android** y el de Alexito es **iPhone**. También la usa en laptop.

## Qué es la app
Una PWA (página web instalable) publicada con GitHub Pages en **https://alexreyna84.github.io/ingles-app/**.
- **Funciona sin internet.** El service worker (`sw.js`) guarda todo en caché.
- **Solo usa internet con wifi**, para no gastar datos. Ver el módulo `Net` en `js/app.js`, la opción `CFG.soloWifi` y el modo manual `CFG.sinDatos` para iPhone.
- **El progreso se sincroniza con Firebase** (proyecto `ingles-app-9239d`, inicio de sesión con Google). La configuración está en `js/firebase-config.js` y no es secreta.
- **No usa la API de Anthropic ni enlaces externos.** Todo el contenido vive dentro de la app.
- Las voces usan Web Speech API (speechSynthesis) y el micrófono usa SpeechRecognition, con grabación de respaldo.

## Reglas importantes
1. **El contenido debe ser ORIGINAL.** El repositorio es público: nunca copies texto, diálogos, imágenes ni ejercicios de los libros Touchstone. Usa los libros solo para saber qué temas y qué gramática enseña cada unidad, y escribe tus propios ejemplos.
2. **Nunca subas los PDF de los libros al repositorio.** Alex los adjunta en el chat cuando toca armar un nivel.
3. **En cada versión nueva:**
   - sube `APP_VERSION` en `js/app.js` (por ejemplo `'1.5.0'` → `'1.6.0'`);
   - sube `VERSION` en `sw.js` (por ejemplo `'ingles-v6'` → `'ingles-v7'`);
   - agrega a `ASSETS` en `sw.js` cualquier archivo nuevo.
4. **Prueba antes de publicar:** levanta un servidor local (`python3 -m http.server`) y revisa con Playwright, en vista de celular (390×844) y de laptop, que no haya errores en la consola.
5. **Contracciones:** I'm = I am, don't = do not, etc. valen igual. La normalización (`normA`) acepta cualquier apóstrofo (’ ‘ ` ´ ʼ). No rompas eso.
6. **Errores:** cuando el usuario se equivoca, la app explica por qué y espera a que toque "Entendido". Nunca salta sola a la siguiente pregunta.
7. **Diseño:** las fuentes vienen incluidas (Lexend para adultos, Baloo para niños). Colores: azul petróleo `#0e3b43`, coral `#ff6b4a`, amarillo `#ffc23c`. No uses personajes ni marcas con derechos de autor.

## Archivos
| Archivo | Qué hace |
|---|---|
| `index.html` | Estructura base y barra superior; carga `js/splash.js` y `js/app.js` |
| `js/app.js` | Toda la app: rutas, modo adulto y niños, clases, juegos, examen, repasos, Mis palabras, ajustes, Firebase |
| `js/app.css` | Estilos |
| `js/splash.js` | Pantalla de bienvenida animada con el robot maestro (al abrir la app y al volver tras 10 min; botón en ⚙) |
| `sw.js` | Service worker (caché, sin internet, pausa con datos móviles) |
| `data/niveles.json` | Lista de niveles: `adulto`, `nino`, `proximos` |
| `data/nivel-1.json`, `data/nivel-2.json` | 12 unidades por nivel (adultos) |
| `data/ninos-1.json` | 12 lecciones del modo niños (personajes Alex, Lily y el perro Toby) |
| `data/diccionario.json` | Diccionario para tocar una palabra y ver qué significa (`d`: palabras, `irr`: verbos irregulares) |
| `tools/` | Scripts de Python que armaron la clase de N2-U3 (sirven de plantilla) |

## Formato de una unidad (`data/nivel-X.json` → `unidades[]`)
`{n, t, es, meta, g{t,x,r,e}, v, c{t,x,e}, d{t,p,l}, q, s, dx, clase}`

Las pestañas de cada unidad son Clase (solo si existe `clase`), Película, Conversación, Lección, Vocabulario, Juegos y Examen.

### `clase` (por ahora SOLO la tiene Nivel 2 · Unidad 3 "Health": es el modelo a seguir)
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
1. **Armar la `clase` completa en las otras 23 unidades** (niveles 1 y 2), con el mismo formato que N2-U3 Health: hoja interactiva con voz, práctica guiada, 5×5 ejercicios, repaso narrado y repaso rápido, con traducciones y explicaciones. Alex pidió aprobar primero Health. Pregúntale si ya la aprobó o si quiere cambios antes de seguir.
2. **Niveles 3 y 4:** cuando Alex mande los PDF de Touchstone 3 y 4, crear `data/nivel-3.json` y `data/nivel-4.json` y agregarlos a `niveles.json`.
3. **Idea pendiente:** un ícono nuevo para la app con la carita del robot de la bienvenida (los íconos del celular no pueden ser animados).

## Historial de versiones
- 1.0–1.2: app base, modo niños, conversación, repasos, diccionario, Mis palabras (repaso espaciado).
- 1.3.0: arreglo de apóstrofos y contracciones; clase con maestro.
- 1.4.0: hoja de clase interactiva en Health; 5×5 ejercicios con 80% para pasar; unidades "sugeridas".
- 1.5.0: pantalla de bienvenida con robot animado (`js/splash.js`).
- 1.6.0: en la clase, la pantalla sigue lo que explica el maestro; narración y ejemplos de Health reescritos; la sincronización ya conserva el avance de la clase y de Conversación (`mergeState`: si agregas un dato nuevo al avance de una unidad, inclúyelo ahí o se borra al sincronizar).
