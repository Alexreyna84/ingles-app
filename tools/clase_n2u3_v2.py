# Agrega a la clase de N2-U3: guiones del maestro (es/en), repaso narrado, preguntas rápidas,
# traducciones de cada ejercicio y razones en las opciones del diálogo. Todo es material original.
import json
f = 'data/nivel-2.json'
j = json.load(open(f))
u = [x for x in j['unidades'] if x['n'] == 3][0]
c = u['clase']

c['intro']['voz'] = [
 ["es", "¡Hola! Bienvenido a la clase de hoy. El tema es Health, que significa salud."],
 ["es", "Al terminar vas a poder decir qué haces normalmente para cuidarte, qué estás haciendo estos días, y qué haces cuando te enfermas."],
 ["es", "Escucha cómo suena. Primero, alguien pregunta cómo te sientes estos días:"],
 ["en", "How are you feeling these days?", 0],
 ["es", "Y alguien contesta lo que está haciendo ahora, y lo que hace normalmente:"],
 ["en", "I'm trying to sleep more. I usually go to bed at ten.", 1],
 ["es", "Y por último, qué hace cuando le duele la cabeza:"],
 ["en", "When I have a headache, I lie down for a while.", 2],
 ["es", "Muy bien. Vamos paso a paso. Toca Empezar la explicación cuando estés listo."]
]
V = [
 [["es", "Empecemos con lo más importante de esta unidad: en inglés hay dos presentes."],
  ["es", "El primero es el presente simple. Lo usamos para costumbres, cosas que haces siempre, normalmente o todos los días. Escucha:"],
  ["en", "I usually walk to work.", 0],
  ["es", "Usually quiere decir normalmente. Es una costumbre, por eso el verbo va solo: walk."],
  ["es", "Con ella, con él o con algo, el verbo lleva una s al final:"],
  ["en", "She drinks coffee every morning.", 2],
  ["es", "El segundo es el presente continuo. Lo usamos para lo que pasa ahorita o en estos días, algo temporal. Se forma con am, is o are, más el verbo terminado en i n g. Escucha:"],
  ["en", "This week I'm taking the bus.", 1],
  ["en", "These days she's drinking tea.", 3],
  ["es", "Un truco: si ves usually, always o every day, usa el presente simple. Si ves now, right now o these days, usa el presente continuo."],
  ["es", "Ojo con este error, que es muy común: no digas I'm usually walk. Lo correcto es I usually walk, sin am."]],
 [["es", "Ahora, una regla que confunde a mucha gente."],
  ["es", "Hay verbos que hablan de lo que quieres, lo que necesitas, lo que sabes o lo que te gusta. Se llaman verbos de estado, y casi nunca llevan i n g, aunque hables de ahorita."],
  ["es", "Los más comunes son: want, need, know, like, love y hate. Escucha:"],
  ["en", "I need more sleep.", 0],
  ["en", "Do you know a good doctor?", 1],
  ["es", "Fíjate: decimos I need, no I'm needing. Y decimos She wants a salad, no She is wanting."]],
 [["es", "Vamos con las preguntas y las negativas. La clave es fijarte qué presente estás usando."],
  ["es", "En presente simple, usamos do o does para preguntar, y don't o doesn't para negar. Escucha:"],
  ["en", "Do you ever have trouble sleeping?", 0],
  ["en", "My dad doesn't drink soda.", 2],
  ["es", "Después de do, does, don't o doesn't, el verbo va normal, sin s y sin i n g."],
  ["es", "En presente continuo, usamos am, is o are, para preguntar o para negar:"],
  ["en", "Are you eating well these days?", 1],
  ["en", "I'm not exercising much right now.", 3],
  ["es", "Nunca los mezcles. Do you exercising está mal. Di Are you exercising, o Do you exercise."]],
 [["es", "Ahora vamos a hablar de qué haces en ciertas situaciones, usando when e if."],
  ["es", "When significa cuando, para algo que pasa seguido. If significa si, para algo que puede pasar o no."],
  ["es", "La pregunta siempre empieza igual: What do you do, y luego when o if, y la situación. Escucha:"],
  ["en", "What do you do if you can't sleep?", 0],
  ["es", "Para contestar, repites la situación, pero con I, y luego dices lo que haces:"],
  ["en", "If I can't sleep, I read a book.", 1],
  ["es", "Cuando la situación va primero, se escribe una coma. Y también la puedes poner al final, sin coma:"],
  ["en", "I stay home when I have a fever.", 2],
  ["es", "Último detalle: después de when o if no uses will. Di When I feel sick, no When I will feel sick."]],
 [["es", "Para terminar, algo que te hace sonar muy natural: reaccionar con sorpresa."],
  ["es", "Cuando alguien te cuenta algo sorprendente, primero reacciona. Puedes decir: No way, You're kidding, Are you serious, o Really."],
  ["es", "Y luego, sigue la plática con una pregunta que empiece con So. Escucha:"],
  ["en", "My uncle runs marathons.", -1],
  ["en", "No way! So does he train every day?", 1],
  ["es", "¿Lo notaste? La pregunta lleva does porque hablamos de él: So does he train."]]
]
for p, v in zip(c['pasos'], V): p['voz'] = v

c['repaso'] = [
 {"t": "1. Costumbre o estos días", "puntos": ["Costumbre: presente simple (usually, always, every day)", "Ahora o estos días: am / is / are + -ing (now, these days)"],
  "ej": [["I usually walk to work.", "Normalmente camino al trabajo."], ["These days I'm taking the bus.", "Estos días me voy en camión."]],
  "voz": [["es", "Repasemos. Primer punto: para costumbres usamos el presente simple."], ["en", "I usually walk to work.", 0], ["es", "Y para lo que pasa estos días, el presente continuo, con am, is o are y el verbo con i n g."], ["en", "These days I'm taking the bus.", 1]]},
 {"t": "2. Verbos de estado", "puntos": ["want, need, know, like, love, hate", "Casi nunca llevan -ing"],
  "ej": [["I need a vacation.", "Necesito vacaciones."], ["She loves yoga.", "A ella le encanta el yoga."]],
  "voz": [["es", "Segundo punto: los verbos de estado, como want, need, know, like y love, casi nunca llevan i n g."], ["en", "I need a vacation.", 0], ["en", "She loves yoga.", 1]]},
 {"t": "3. Preguntas y negativas", "puntos": ["Simple: Do / Does…? · don't / doesn't + verbo normal", "Continuo: Are you…-ing? · I'm not…-ing"],
  "ej": [["Does your sister exercise?", "¿Tu hermana hace ejercicio?"], ["I'm not sleeping well.", "No estoy durmiendo bien."]],
  "voz": [["es", "Tercer punto: en presente simple preguntamos con do o does."], ["en", "Does your sister exercise?", 0], ["es", "Y en presente continuo, con am, is o are."], ["en", "I'm not sleeping well.", 1]]},
 {"t": "4. When / If", "puntos": ["What do you do when / if…?", "When I…, I…  (sin will)"],
  "ej": [["What do you do when you have a cold?", "¿Qué haces cuando tienes gripa?"], ["When I have a cold, I drink tea.", "Cuando tengo gripa, tomo té."]],
  "voz": [["es", "Cuarto punto: para decir qué haces en una situación, usamos when o if."], ["en", "What do you do when you have a cold?", 0], ["en", "When I have a cold, I drink tea.", 1], ["es", "Recuerda: después de when o if, nada de will."]]},
 {"t": "5. Reacciona y pregunta", "puntos": ["No way! · You're kidding! · Really?", "Luego: So do you…? · So does he…?"],
  "ej": [["I never eat breakfast.", "Nunca desayuno."], ["Really? So aren't you hungry at work?", "¿De veras? ¿Y no te da hambre en el trabajo?"]],
  "voz": [["es", "Y quinto: cuando algo te sorprende, reacciona y sigue con una pregunta."], ["en", "I never eat breakfast.", 0], ["en", "Really? So aren't you hungry at work?", 1], ["es", "¡Excelente! Ahora contesta unas preguntas rápidas para ver si te quedó claro."]]}
]
c['repasoQ'] = [
 ["Right now I ___ dinner.", ["'m cooking", "cook", "cooks"], 0, "Right now = ahorita → presente continuo: I'm cooking."],
 ["My mom ___ tea every night.", ["is drinking", "drinks", "drink"], 1, "every night = costumbre, y my mom = she → drinks."],
 ["I ___ a new phone.", ["want", "'m wanting", "wants"], 0, "want es verbo de estado: I want."],
 ["What do you do if you ___ a headache?", ["will have", "have", "having"], 1, "Después de if no va will: if you have."],
 ["My brother sleeps ten hours a night. – No way! So ___ he feel tired?", ["is", "does", "do"], 1, "he en presente simple → So does he…?"]
]

# Traducciones para "Ver en español"
ES_V = [["¿Cómo te sientes hoy?", "Mucho mejor, gracias. Estoy tomando medicina esta semana."],
        ["¿Duermes lo suficiente?", "No mucho. Normalmente me acuesto después de la medianoche."],
        ["Mi hermano corre cinco kilómetros todas las mañanas.", "¡Órale! Yo no corro para nada."],
        ["¿Qué estás comiendo? ¡Huele delicioso!", "Es una ensalada. Estoy tratando de bajar de peso estos días."],
        ["¿Tu hermana hace mucho ejercicio?", "Sí. Le encanta el yoga."],
        ["Necesito vacaciones. ¡Estoy muy estresado!", "Yo también. Estoy trabajando doce horas al día ahorita."]]
E = {e['tipo']: e for e in c['ejercicios']}
for it, es in zip(E['verbo']['items'], ES_V): it['es'] = es
ES_P = ["¿Qué haces cuando te duele la cabeza? (acostarte en un cuarto oscuro)", "¿Qué haces si no puedes dormir? (leer un libro)", "¿Qué haces cuando te duele la garganta? (tomar té caliente con limón)", "¿Qué haces si te sientes cansado en el trabajo? (tomar un vaso de agua)", "¿Qué haces cuando te quemas con el sol? (ponerte sábila)", "¿Qué haces si te duele el estómago? (comer algo ligero)"]
for it, es in zip(E['pista']['items'], ES_P): it['es'] = es
ES_E = ["Estoy necesitando dormir más estos días. (incorrecta)", "Ella no hace ejercicio muy seguido. (incorrecta)", "Ahorita estudio para un examen grande. (incorrecta)", "¿Normalmente desayunas? (incorrecta)", "Cuando me sienta mal, me quedo en casa. (incorrecta)", "Él va al gimnasio todos los días. (incorrecta)"]
for it, es in zip(E['error']['items'], ES_E): it['es'] = es
ES_S = ["Estoy tomando mucha agua estos días.", "Normalmente me acuesto antes de las once.", "Hago ejercicio tres veces por semana.", "Mi mejor amigo come mucha comida chatarra.", "Ahorita no estoy durmiendo lo suficiente."]
for it, es in zip(E['sobreti']['items'], ES_S): it['es'] = es
# Diálogos: traducción de cada línea y razón de cada opción
D1 = [["Solo duermo cuatro horas por noche."],
      [["¡No manches! ¿Y siempre estás cansado?", ""], ["Yo también. Yo también.", "Me too significa 'yo también': no tiene sentido como reacción a algo sorprendente que no compartes."], ["¡Qué bien! Bien por ti.", "Dormir cuatro horas no es una buena noticia; esta reacción no encaja."]],
      ["Sí. Tomo mucho café."],
      [["¿De veras? ¿Y cuántas tazas tomas?", ""], ["No, yo no. Gracias.", "No contesta nada de lo que dijo Sam."], ["Estoy bien, gracias.", "Es la respuesta a 'How are you?', no a lo que dijo Sam."]],
      ["¡Como seis tazas al día!"],
      [["¡No inventes! Deberías tomar menos café.", ""], ["Yo tampoco.", "Me neither se usa después de algo negativo; Sam no dijo nada negativo."], ["Mucho gusto.", "Se dice al conocer a alguien, no aquí."]]]
D2 = [["Mi abuela nada todas las mañanas. Tiene ochenta años."],
      [["¿En serio? ¿Y nada en el mar?", ""], ["Yo tampoco.", "Neither do I responde a algo negativo; Leo dijo algo positivo."], ["De nada.", "Se contesta a 'Thank you', no aquí."]],
      ["No, nada en un gimnasio cerca de su casa."],
      [["¡Órale! ¿Y qué más hace para mantenerse sana?", ""], ["Siento mucho escuchar eso.", "Es para malas noticias; esto no es una mala noticia."], ["Sí, ella sí.", "No responde a lo que dijo Leo."]],
      ["Come muchas verduras y nunca come chatarra."],
      [["Increíble. ¡Quiero ser como ella!", ""], ["Qué mal.", "That's too bad es para malas noticias."], ["Nos vemos.", "Es una despedida; la plática sigue."]]]
for it, D in zip(E['dialogo']['items'], (D1, D2)):
    for line, tr in zip(it['l'], D):
        if line[1] is None:
            for opt, (es, why) in zip(line[2], tr): opt.extend([es, why])
        else:
            line.append(tr[0])
json.dump(j, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
print('ok', [len(p['voz']) for p in c['pasos']])
