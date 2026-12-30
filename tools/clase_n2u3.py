# Clase guiada original para Nivel 2, Unidad 3 "Health".
# Formato de huecos en 'verbo': [[respuesta1/respuesta2|pista]]
import json
CLASE = {
 "intro": {
  "t": "Hablar de tu salud y de tus hábitos",
  "x": "Bienvenido a la clase de Health, salud. En esta unidad vas a aprender a decir qué haces normalmente para cuidarte y qué estás haciendo estos días. También vas a explicar qué haces cuando te enfermas, usando when, que significa cuando, e if, que significa si. Y al final vas a reaccionar con sorpresa, como un nativo, y a seguir la plática con una pregunta. Esto te sirve para ir al doctor, platicar con tus compañeros del trabajo o contar cómo te sientes.",
  "metas": ["Decir qué haces normalmente y qué estás haciendo estos días", "Explicar qué haces cuando o si te enfermas", "Reaccionar con sorpresa y hacer otra pregunta"],
  "situ": [["How are you feeling these days?", "¿Cómo te sientes estos días?"], ["I'm trying to sleep more. I usually go to bed at ten.", "Estoy tratando de dormir más. Normalmente me acuesto a las diez."], ["When I have a headache, I lie down for a while.", "Cuando me duele la cabeza, me acuesto un rato."]]
 },
 "pasos": [
  {"t": "Dos presentes: costumbre o estos días",
   "x": "En inglés hay dos presentes. El presente simple es para costumbres: cosas que haces siempre, normalmente o todos los días. El presente continuo, con am, is o are y el verbo con i n g, es para lo que pasa ahorita o en estos días, algo temporal. Las palabras clave te ayudan: usually, always, every day van con presente simple. Now, right now, these days y this week van con presente continuo.",
   "reglas": ["Costumbre → presente simple: I walk · she walks", "Ahora o estos días → am / is / are + verbo-ing", "usually · always · every day → simple", "now · right now · these days · this week → continuo"],
   "ej": [["I usually walk to work.", "Normalmente camino al trabajo."], ["This week I'm taking the bus.", "Esta semana me voy en camión."], ["She drinks coffee every morning.", "Ella toma café todas las mañanas."], ["These days she's drinking tea.", "Estos días está tomando té."]],
   "ojo": [["I'm usually walk to work.", "I usually walk to work."], ["Right now I eat lunch.", "Right now I'm eating lunch."]]},
  {"t": "Verbos que casi nunca llevan -ing",
   "x": "Hay verbos que hablan de lo que quieres, necesitas, sabes o te gusta. Se llaman verbos de estado y casi nunca llevan i n g, aunque hables de ahorita. Los más comunes son want, need, know, like, love y hate. Por ejemplo: I need a vacation, no I'm needing a vacation.",
   "reglas": ["want · need · know · like · love · hate → presente simple", "Aunque digas now: I want some water now."],
   "ej": [["I need more sleep.", "Necesito dormir más."], ["Do you know a good doctor?", "¿Conoces a un buen doctor?"], ["He loves fruit, but he hates vegetables.", "Le encanta la fruta, pero odia las verduras."]],
   "ojo": [["I'm needing a vacation.", "I need a vacation."], ["She is wanting a salad.", "She wants a salad."]]},
  {"t": "Preguntas y negativas",
   "x": "Para preguntar o negar, fíjate qué presente usas. En presente simple usas do o does: Do you exercise? He doesn't smoke. En presente continuo usas am, is o are: Are you exercising these days? I'm not sleeping well. No mezcles los dos: Do you exercising está mal.",
   "reglas": ["Simple: Do you…? · Does she…? · I don't · he doesn't", "Continuo: Are you …-ing? · Is he …-ing? · I'm not · she isn't", "Después de do / does / don't / doesn't el verbo va normal, sin s ni ing"],
   "ej": [["Do you ever have trouble sleeping?", "¿Alguna vez te cuesta dormir?"], ["Are you eating well these days?", "¿Estás comiendo bien estos días?"], ["My dad doesn't drink soda.", "Mi papá no toma refresco."], ["I'm not exercising much right now.", "Ahorita no estoy haciendo mucho ejercicio."]],
   "ojo": [["Do you exercising?", "Are you exercising? / Do you exercise?"], ["She don't eat meat.", "She doesn't eat meat."]]},
  {"t": "Cuando y si: when / if",
   "x": "Para decir qué haces en cierta situación usa when, cuando, si pasa seguido, o if, si, si puede pasar o no. La pregunta es: What do you do when, o if, más la situación. Para contestar, repite la situación con I y luego di lo que haces. Si la situación va primero, pon una coma. Y ojo: después de when e if no uses will, usa presente simple.",
   "reglas": ["What do you do when / if + situación?", "When I have a cold, I drink tea. (con coma)", "I drink tea when I have a cold. (sin coma)", "Después de when / if → presente simple, no will"],
   "ej": [["What do you do if you can't sleep?", "¿Qué haces si no puedes dormir?"], ["If I can't sleep, I read a book.", "Si no puedo dormir, leo un libro."], ["I stay home when I have a fever.", "Me quedo en casa cuando tengo fiebre."]],
   "ojo": [["When I will feel sick, I stay home.", "When I feel sick, I stay home."], ["If I have a cold I drink tea.", "If I have a cold, I drink tea."]]},
  {"t": "Reaccionar con sorpresa",
   "x": "Cuando alguien te cuenta algo sorprendente, reacciona y luego haz otra pregunta para seguir platicando. Para reaccionar usa No way!, You're kidding!, Are you serious? o Really? Para la pregunta, empieza con So: So does he…? So do you…? So how do you…?",
   "reglas": ["Reacción: No way! · You're kidding! · Are you serious? · Really?", "Pregunta: So do you…? · So does she…? · So how / what…?"],
   "ej": [["I never eat breakfast. – Really? So aren't you hungry at work?", "Nunca desayuno. – ¿De veras? ¿Y no te da hambre en el trabajo?"], ["My uncle runs marathons. – No way! So does he train every day?", "Mi tío corre maratones. – ¡No inventes! ¿Y entrena diario?"]],
   "ojo": [["No way! So he trains every day?", "No way! So does he train every day?"]]}
 ],
 "guiada": [
  {"tipo": "verbo", "ejemplo": True, "conv": [["A", "These days I [['m drinking/am drinking|drink]] more water."]], "why": "These days = estos días → presente continuo: I'm drinking."},
  {"tipo": "verbo", "conv": [["A", "I usually [[walk|walk]] to work."]], "hint": "usually = costumbre → presente simple. Con I el verbo va normal.", "why": "Costumbre con I: I usually walk."},
  {"tipo": "verbo", "conv": [["A", "Right now my son [['s sleeping/is sleeping|sleep]]."]], "hint": "right now → is + verbo-ing (my son = he).", "why": "Ahorita y he → is sleeping."},
  {"tipo": "verbo", "conv": [["A", "I [[need|need]] to see a doctor."]], "hint": "need es un verbo de estado: no lleva -ing.", "why": "need casi nunca lleva -ing: I need."},
  {"tipo": "pista", "q": "What do you do when you have a fever?", "sit": "I have a fever", "cue": "stay in bed", "hint": "Empieza repitiendo la situación: When I have a fever, …"}
 ],
 "ejercicios": [
  {"tipo": "verbo", "t": "Completa con la forma correcta", "x": "Escribe el verbo de los paréntesis en presente simple o continuo. Si dice you / feel, escribe también el sujeto en su lugar.", "items": [
    {"conv": [["A", "How [[are you feeling|you / feel]] today?"], ["B", "Much better, thanks. I [['m taking/am taking|take]] some medicine this week."]], "why": "today y this week → presente continuo."},
    {"conv": [["A", "[[Do you get|you / get]] enough sleep?"], ["B", "Not really. I usually [[go|go]] to bed after midnight."]], "why": "Pregunta de costumbre → Do you get…? Con usually → presente simple."},
    {"conv": [["A", "My brother [[runs|run]] five kilometers every morning."], ["B", "Wow! I [[don't run/do not run|not run]] at all."]], "why": "every morning con he → runs. Negativa con I → don't run."},
    {"conv": [["A", "What [[are you eating|you / eat]]? It smells great!"], ["B", "It's a salad. I [['m trying/am trying|try]] to lose weight these days."]], "why": "Algo que pasa ahorita → are you eating. these days → I'm trying."},
    {"conv": [["A", "[[Does your sister exercise|your sister / exercise]] a lot?"], ["B", "Yes, she [[does|do]]. She [[loves|love]] yoga."]], "why": "your sister = she → Does… exercise? Respuesta corta: she does. love es de estado → loves."},
    {"conv": [["A", "I [[need|need]] a vacation. I'm so stressed!"], ["B", "Me too. I [['m working/am working|work]] twelve hours a day right now."]], "why": "need no lleva -ing. right now → I'm working."}
  ]},
  {"tipo": "pista", "t": "Contesta con la pista", "x": "Contesta la pregunta con when o if y la pista de los paréntesis. Puedes armarla con fichas o escribirla.", "items": [
    {"q": "What do you do when you have a headache?", "sit": "I have a headache", "cue": "lie down in a dark room"},
    {"q": "What do you do if you can't sleep?", "sit": "I can't sleep", "cue": "read a book"},
    {"q": "What do you do when you have a sore throat?", "sit": "I have a sore throat", "cue": "drink hot tea with lemon"},
    {"q": "What do you do if you feel tired at work?", "sit": "I feel tired at work", "cue": "drink a glass of water"},
    {"q": "What do you do when you get a sunburn?", "sit": "I get a sunburn", "cue": "put on aloe vera"},
    {"q": "What do you do if you have a stomachache?", "sit": "I have a stomachache", "cue": "eat light food"}
  ]},
  {"tipo": "error", "t": "Encuentra el error", "x": "Toca la parte que está mal y luego elige cómo se corrige.", "items": [
    {"s": "I am needing more sleep these days.", "bad": [1, 2], "opts": ["need", "needs", "am need"], "a": 0, "why": "need es verbo de estado: I need."},
    {"s": "She don't exercise very often.", "bad": [1], "opts": ["doesn't", "isn't", "not"], "a": 0, "why": "Con she → doesn't."},
    {"s": "Right now I study for a big test.", "bad": [3], "opts": ["am studying", "studies", "studying"], "a": 0, "why": "Right now → am studying."},
    {"s": "Do you usually eating breakfast?", "bad": [3], "opts": ["eat", "eats", "to eat"], "a": 0, "why": "Después de do el verbo va normal: eat."},
    {"s": "When I will feel sick, I stay home.", "bad": [2, 3], "opts": ["feel", "feeling", "felt"], "a": 0, "why": "Después de when no se usa will: When I feel sick."},
    {"s": "He is go to the gym every day.", "bad": [1, 2], "opts": ["goes", "go", "going"], "a": 0, "why": "every day con he → presente simple: goes."}
  ]},
  {"tipo": "dialogo", "t": "Completa el diálogo", "x": "Elige la mejor reacción para que la plática siga.", "items": [
    {"p": ["Sam", "Eva"], "l": [[0, "I only sleep four hours a night."], [1, None, [["You're kidding! So are you always tired?", 1], ["Me too. So do I.", 0], ["That's great! Good for you.", 0]]], [0, "Yes, I am. I drink a lot of coffee."], [1, None, [["Really? So how many cups do you drink?", 1], ["No, I don't. Thanks.", 0], ["I'm fine, thanks.", 0]]], [0, "About six cups a day!"], [1, None, [["No way! You should cut down on coffee.", 1], ["Me neither.", 0], ["Nice to meet you.", 0]]]]},
    {"p": ["Leo", "Ana"], "l": [[0, "My grandma swims every morning. She's eighty."], [1, None, [["Are you serious? So does she swim in the ocean?", 1], ["Neither do I.", 0], ["You're welcome.", 0]]], [0, "No, she swims at a gym near her house."], [1, None, [["Wow! What else does she do to stay healthy?", 1], ["I'm sorry to hear that.", 0], ["Yes, she is.", 0]]], [0, "She eats a lot of vegetables and she never eats junk food."], [1, None, [["That's amazing. I want to be like her!", 1], ["That's too bad.", 0], ["See you later.", 0]]]]}
  ]},
  {"tipo": "sobreti", "t": "Sobre ti", "x": "¿Es cierto para ti? Si es falso, corrígelo armando la oración negativa (o positiva).", "items": [
    {"s": "I'm drinking a lot of water these days.", "neg": "I'm not drinking a lot of water these days."},
    {"s": "I usually go to bed before eleven.", "neg": "I don't usually go to bed before eleven."},
    {"s": "I exercise three times a week.", "neg": "I don't exercise three times a week."},
    {"s": "My best friend eats a lot of junk food.", "neg": "My best friend doesn't eat a lot of junk food."},
    {"s": "I'm not getting enough sleep right now.", "neg": "I'm getting enough sleep right now."}
  ]}
 ],
 "resumen": [
  "Costumbre → presente simple (usually, every day). Estos días → am / is / are + -ing (now, these days).",
  "want, need, know, like, love y hate casi nunca llevan -ing.",
  "Simple: Do / Does + verbo normal. Continuo: Am / Is / Are + -ing.",
  "What do you do when / if…? → When I…, I… (sin will después de when / if).",
  "Reacciona (No way! Really?) y sigue con una pregunta que empiece con So…"
 ]
}
f = 'data/nivel-2.json'
j = json.load(open(f))
u = [x for x in j['unidades'] if x['n'] == 3][0]
u['clase'] = CLASE
# Validar
import re
for s in CLASE['ejercicios']:
    for it in s['items']:
        if s['tipo'] == 'error':
            toks = it['s'].split(' ')
            print('ERR', [toks[i] for i in it['bad']], '->', it['opts'][it['a']])
        if s['tipo'] == 'verbo':
            for _, line in it['conv']:
                assert re.findall(r'\[\[(.+?)\|(.+?)\]\]', line), line
json.dump(j, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
print('ok')
