# Hoja de clase (estilo "Cómo se calcula") para N2-U3 Health, y ejercicios de 5 preguntas.
# Voz: [idioma, texto, acción opcional]. Acciones: "hl:<n>" resalta el elemento n de la sección,
# "tl:<n>" mueve la línea de tiempo, "b:<sujeto>,<tiempo>,<forma>" mueve el constructor.
import json
f = 'data/nivel-2.json'
j = json.load(open(f))
u = [x for x in j['unidades'] if x['n'] == 3][0]
c = u['clase']

c['hoja'] = [
 {"tipo": "idea", "t": "La idea: dos presentes",
  "x": "En inglés usas un presente para lo que haces siempre y otro para lo que estás haciendo ahorita o estos días. Elegir bien cuál usar es la clave de esta unidad.",
  "ej": [["I usually go to bed at ten.", "Normalmente me acuesto a las diez. (costumbre)"], ["These days I'm going to bed at midnight.", "Estos días me estoy acostando a medianoche. (algo temporal)"]],
  "metas": ["Elegir entre presente simple y continuo", "Hacer preguntas y negativas sin mezclarlos", "Decir qué haces cuando o si te enfermas", "Reaccionar con sorpresa y seguir la plática"],
  "voz": [["es", "Hola, bienvenido a la clase de Health. Hoy vas a aprender a hablar de tu salud y de tus hábitos."],
          ["es", "La idea principal es esta: en inglés hay dos presentes. Uno para lo que haces siempre, tus costumbres. Y otro para lo que está pasando ahorita, o en estos días."],
          ["es", "Escucha la diferencia. Esta es una costumbre:"], ["en", "I usually go to bed at ten.", "hl:0"],
          ["es", "Y esta es algo temporal, de estos días:"], ["en", "These days I'm going to bed at midnight.", "hl:1"],
          ["es", "Cambió la forma del verbo: go, contra I'm going. Vamos a ver cómo saber cuál usar."]]},
 {"tipo": "linea", "t": "Dibujo: la línea del tiempo",
  "x": "Mueve la barra. Las palabras de la izquierda piden presente simple; las de la derecha, presente continuo. Mira cómo cambia el verbo.",
  "verbos": [["drink coffee", "drinking coffee", "tomar café"], ["walk to work", "walking to work", "caminar al trabajo"], ["eat salad", "eating salad", "comer ensalada"], ["sleep eight hours", "sleeping eight hours", "dormir ocho horas"]],
  "voz": [["es", "Mira este dibujo. Es una línea del tiempo con las palabras que te dicen qué presente usar."],
          ["es", "Del lado izquierdo están las costumbres: always, siempre. Usually, normalmente. Y every day, todos los días.", "tl:1"],
          ["es", "Con ellas el verbo va normal:"], ["en", "I usually drink coffee.", "tl:1"],
          ["en", "I drink coffee every day.", "tl:2"],
          ["es", "Ahora fíjate qué pasa cuando muevo la barra a la derecha, a right now, que significa ahorita.", "tl:3"],
          ["en", "Right now I'm drinking coffee.", "tl:3"],
          ["es", "El verbo cambió: ahora lleva am, y la terminación i n g. Lo mismo con these days, estos días:", "tl:4"],
          ["en", "These days I'm drinking coffee.", "tl:4"],
          ["es", "Mueve tú la barra y cambia el verbo para practicar."]]},
 {"tipo": "pasos", "t": "Paso a paso: cómo resolverlo",
  "x": "Así se piensa un ejercicio del libro, en 4 pasos.",
  "casos": [
    {"q": "These days I ____ (drink) more water.", "pasos": [["Busca la palabra clave", "these days = estos días"], ["Decide qué presente va", "algo temporal → presente continuo"], ["Arma el verbo", "I → am · drink → drinking"], ["Resultado", "These days I'm drinking more water."]]},
    {"q": "My brother ____ (run) every morning.", "pasos": [["Busca la palabra clave", "every morning = todas las mañanas"], ["Decide qué presente va", "costumbre → presente simple"], ["Arma el verbo", "my brother = he → run + s"], ["Resultado", "My brother runs every morning."]]}],
  "voz": [["es", "Ahora vamos a resolver un ejercicio como los de tu libro, paso a paso."],
          ["en", "These days I blank more water.", "hl:0"],
          ["es", "Paso uno: busca la palabra clave. Aquí es these days, estos días.", "hl:0.0"],
          ["es", "Paso dos: decide qué presente va. Estos días es algo temporal, entonces va presente continuo.", "hl:0.1"],
          ["es", "Paso tres: arma el verbo. Con I va am, y drink se vuelve drinking.", "hl:0.2"],
          ["es", "Paso cuatro, el resultado:", "hl:0.3"], ["en", "These days I'm drinking more water.", "hl:0.3"],
          ["es", "Otro ejemplo:"], ["en", "My brother blank every morning.", "hl:1"],
          ["es", "La palabra clave es every morning, todas las mañanas. Es una costumbre, así que va presente simple.", "hl:1.1"],
          ["es", "My brother es él, he. Con he, el verbo lleva una s al final: runs.", "hl:1.2"],
          ["en", "My brother runs every morning.", "hl:1.3"]]},
 {"tipo": "builder", "t": "Constructor de oraciones",
  "x": "Elige persona, tiempo y forma. La app arma la oración y te explica por qué.",
  "voz": [["es", "Este es el constructor. Aquí ves cómo cambia la oración según la persona y la forma."],
          ["es", "Con I, en presente simple, el verbo va normal.", "b:I,s,a"], ["en", "I usually exercise.", "b:I,s,a"],
          ["es", "Si cambio a she, el verbo lleva s.", "b:she,s,a"], ["en", "She usually exercises.", "b:she,s,a"],
          ["es", "Para negar en presente simple usamos doesn't, y el verbo regresa a su forma normal, sin s.", "b:she,s,n"], ["en", "She doesn't usually exercise.", "b:she,s,n"],
          ["es", "Para preguntar, empezamos con does:", "b:she,s,q"], ["en", "Does she usually exercise?", "b:she,s,q"],
          ["es", "Y en presente continuo, para preguntar empezamos con is, am o are:", "b:she,c,q"], ["en", "Is she exercising right now?", "b:she,c,q"],
          ["es", "Nunca mezcles los dos: does she exercising está mal. Ahora juega tú con el constructor."]]},
 {"tipo": "estado", "t": "Verbos que casi nunca llevan -ing",
  "x": "Toca cada verbo para ver la forma correcta.",
  "verbos": [["want", "I want some water.", "I'm wanting some water.", "quiero"], ["need", "I need more sleep.", "I'm needing more sleep.", "necesito"], ["know", "Do you know a good doctor?", "Are you knowing a good doctor?", "conoces"], ["like", "She likes vegetables.", "She's liking vegetables.", "le gustan"], ["love", "We love yoga.", "We're loving yoga.", "nos encanta"], ["hate", "He hates hospitals.", "He's hating hospitals.", "odia"]],
  "voz": [["es", "Hay un grupo de verbos especiales. Hablan de lo que quieres, necesitas, sabes o te gusta. Se llaman verbos de estado."],
          ["es", "Estos casi nunca llevan i n g, aunque hables de ahorita. Por ejemplo, need:", "hl:1"],
          ["en", "I need more sleep.", "hl:1"],
          ["es", "No se dice I'm needing. Igual con want:", "hl:0"], ["en", "I want some water.", "hl:0"],
          ["es", "Toca cada verbo para ver la forma correcta y la incorrecta."]]},
 {"tipo": "whenif", "t": "When / If: qué haces cuando…",
  "x": "Arma la respuesta: elige la situación y lo que haces.",
  "sits": [["have a headache", "I have a headache", "me duele la cabeza"], ["can't sleep", "I can't sleep", "no puedo dormir"], ["have a cold", "I have a cold", "tengo gripa"], ["feel stressed", "I feel stressed", "me siento estresado"]],
  "acts": [["take a nap", "tomo una siesta"], ["drink hot tea", "tomo té caliente"], ["go for a walk", "salgo a caminar"], ["read a book", "leo un libro"]],
  "voz": [["es", "Ahora vamos a decir qué haces en ciertas situaciones. Usamos when, que significa cuando, o if, que significa si."],
          ["es", "La pregunta siempre tiene la misma forma: What do you do, when o if, y la situación."],
          ["en", "What do you do when you have a headache?"],
          ["es", "Para contestar, repites la situación pero con I, pones una coma, y dices lo que haces:"],
          ["en", "When I have a headache, I take a nap."],
          ["es", "También puedes poner la situación al final, y ahí ya no lleva coma:"],
          ["en", "I take a nap when I have a headache."],
          ["es", "Y recuerda: después de when o if nunca va will. Elige tú una situación y una acción para armar tu respuesta."]]},
 {"tipo": "reaccion", "t": "Reacciona como nativo",
  "pasos": [["Te cuentan algo", "My uncle runs marathons.", "Mi tío corre maratones."], ["Reaccionas", "No way!", "¡No inventes!"], ["Preguntas con So…", "So does he train every day?", "¿Y entrena diario?"]],
  "frases": [["No way!", "¡No inventes!"], ["You're kidding!", "¡No manches!"], ["Are you serious?", "¿En serio?"], ["Really?", "¿De veras?"]],
  "voz": [["es", "Para sonar natural, cuando algo te sorprende haz tres cosas."],
          ["es", "Primero, alguien te cuenta algo:", "hl:0"], ["en", "My uncle runs marathons.", "hl:0"],
          ["es", "Segundo, reaccionas con sorpresa:", "hl:1"], ["en", "No way!", "hl:1"],
          ["es", "Y tercero, sigues la plática con una pregunta que empieza con So:", "hl:2"], ["en", "So does he train every day?", "hl:2"],
          ["es", "Otras reacciones que puedes usar son:"], ["en", "You're kidding! Are you serious? Really?"]]},
 {"tipo": "errores", "t": "Errores comunes",
  "ojo": [["I'm usually walk to work.", "I usually walk to work.", "Con usually no va am."], ["Right now I eat lunch.", "Right now I'm eating lunch.", "Right now pide presente continuo."], ["I'm needing a vacation.", "I need a vacation.", "need es verbo de estado."], ["Do you exercising?", "Are you exercising? / Do you exercise?", "No mezcles do con -ing."], ["She don't eat meat.", "She doesn't eat meat.", "Con she va doesn't."], ["When I will feel sick, I stay home.", "When I feel sick, I stay home.", "Después de when no va will."]],
  "voz": [["es", "Para terminar, los errores que más cometemos los que hablamos español. Revísalos bien."],
          ["es", "Uno: no pongas am con usually.", "hl:0"], ["en", "I usually walk to work.", "hl:0"],
          ["es", "Dos: si dice right now, usa am, is o are con i n g.", "hl:1"], ["en", "Right now I'm eating lunch.", "hl:1"],
          ["es", "Tres: need no lleva i n g.", "hl:2"],
          ["es", "Cuatro: no mezcles do con i n g.", "hl:3"],
          ["es", "Cinco: con she o he, se usa doesn't.", "hl:4"],
          ["es", "Y seis: después de when, nada de will.", "hl:5"],
          ["es", "Muy bien. Ya terminaste la explicación. Ahora vamos a la práctica guiada."]]}
]
# Ejercicios: exactamente 5 preguntas cada uno.
E = {e['tipo']: e for e in c['ejercicios']}
for t in ('verbo', 'pista', 'error'):
    E[t]['items'] = E[t]['items'][:5]
# Diálogo: 5 huecos en total (3 en el primero, 2 en el segundo).
d2 = E['dialogo']['items'][1]
d2['l'] = d2['l'][:4]
E['dialogo']['x'] = 'Elige la mejor reacción para que la plática siga. Son 5 respuestas en total.'
for e in c['ejercicios']:
    n = sum(sum(1 for l in it['l'] if l[1] is None) for it in e['items']) if e['tipo'] == 'dialogo' else len(e['items'])
    print(e['tipo'], n)
json.dump(j, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
