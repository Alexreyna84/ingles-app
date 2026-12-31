/* Bip, el robot que platica: su dibujo y el corrector de inglés.
   El corrector trabaja con reglas en el propio dispositivo: no usa internet ni manda nada a ningún lado.
   Detecta los errores más comunes de quien habla español y los explica en español. */
(function () {
  'use strict';

  /* ---------- DIBUJO ---------- */
  let nid = 0;
  function svg(full) {
    const i = 'bp' + (++nid);
    const head = `<g class="bot-h"><line x1="0" y1="-150" x2="0" y2="-186" stroke="#a7b6c8" stroke-width="6" stroke-linecap="round"/><circle class="bot-o" cx="0" cy="-192" r="12" fill="#ff6b4a"/>
      <rect x="-118" y="-156" width="236" height="122" rx="58" fill="url(#${i}s)"/><path d="M-106 -128 Q0 -196 106 -128" fill="none" stroke="#38c9de" stroke-width="8" stroke-linecap="round"/>
      <rect x="-138" y="-118" width="30" height="62" rx="15" fill="#38c9de"/><rect x="108" y="-118" width="30" height="62" rx="15" fill="#38c9de"/>
      <rect x="-92" y="-147" width="184" height="104" rx="46" fill="url(#${i}v)"/>
      <g class="bot-e" fill="#5ff0ff"><rect x="-56" y="-123" width="32" height="40" rx="16"/><rect x="24" y="-123" width="32" height="40" rx="16"/></g>
      <g class="bot-f" fill="none" stroke="#5ff0ff" stroke-width="9" stroke-linecap="round"><path d="M-58 -96 Q-40 -122 -22 -96"/><path d="M22 -96 Q40 -122 58 -96"/></g>
      <path class="bot-m" d="M-20 -70 Q0 -54 20 -70" fill="none" stroke="#5ff0ff" stroke-width="6" stroke-linecap="round"/><ellipse class="bot-t" cx="0" cy="-65" rx="17" ry="10" fill="#5ff0ff"/></g>`;
    const body = full ? `<g><g class="bot-l"><rect x="-101" y="16" width="30" height="80" rx="15" fill="url(#${i}s)"/><circle cx="-86" cy="102" r="18" fill="#eef3f8"/></g>
      <path d="M-84 0 Q-92 -18 -64 -22 L64 -22 Q92 -18 84 0 L72 110 Q62 132 32 134 L-32 134 Q-62 132 -72 110Z" fill="url(#${i}s)"/><rect x="-44" y="16" width="88" height="54" rx="18" fill="url(#${i}v)"/>
      <text x="0" y="54" text-anchor="middle" font-size="32" font-weight="800" fill="#5ff0ff" font-family="Lexend,system-ui">Aa</text>
      <g class="bot-r"><rect x="71" y="-62" width="30" height="86" rx="15" fill="url(#${i}s)"/><circle cx="86" cy="-70" r="20" fill="#eef3f8"/></g><rect x="-22" y="-44" width="44" height="26" rx="8" fill="#8fa0b5"/></g>` : '';
    return `<svg class="bot" viewBox="${full ? '-150 -210 300 352' : '-145 -208 290 180'}" aria-hidden="true"><defs><linearGradient id="${i}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#dfe7f0"/><stop offset="1" stop-color="#a7b6c8"/></linearGradient><linearGradient id="${i}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10213a"/><stop offset="1" stop-color="#03070f"/></linearGradient></defs>${body}${head}</svg>`;
  }

  /* ---------- VERBOS ---------- */
  const IRR = {}; // forma normal → pasado
  'go went,have had,do did,see saw,eat ate,buy bought,make made,get got,sleep slept,take took,come came,meet met,drink drank,write wrote,run ran,speak spoke,break broke,fall fell,grow grew,leave left,drive drove,sing sang,win won,lose lost,find found,think thought,feel felt,give gave,wear wore,know knew,say said,tell told,sell sold,send sent,spend spent,swim swam,teach taught,bring brought,build built,ride rode,forget forgot,understand understood,keep kept,hear heard,read read,cut cut,put put,hurt hurt,pay paid,wake woke,sit sat,stand stood,choose chose,fly flew,draw drew'
    .split(',').forEach(p => { const [a, b] = p.split(' '); IRR[a] = b; });
  const REG = 'work live like want need play study watch cook walk talk love hate help call clean visit learn start finish travel stay listen dance use move enjoy wash look ask answer wait arrive rest exercise save text practice prefer paint cry laugh relax collect download post celebrate invite decorate borrow pack burn remember share rain snow retire smoke turn worry order'.split(' ');
  const BASE = Object.keys(IRR).concat(REG);
  const third = v => v === 'have' ? 'has' : /(s|sh|ch|x|o|z)$/.test(v) ? v + 'es' : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + 'ies' : v + 's';
  const past = v => IRR[v] || (/e$/.test(v) ? v + 'd' : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + 'ied' : v === 'travel' ? 'traveled' : v + 'ed');
  const ing = v => /ie$/.test(v) ? v.slice(0, -2) + 'ying' : /[^e]e$/.test(v) ? v.slice(0, -1) + 'ing' : /^(run|swim|get|win|cut|put|forget|sit)$/.test(v) ? v + v.slice(-1) + 'ing' : v + 'ing';
  const T2B = {}, P2B = {}, I2B = {};
  BASE.forEach(v => { T2B[third(v)] = v; if (past(v) !== v) P2B[past(v)] = v; I2B[ing(v)] = v; });
  const INF = Object.assign({}, P2B, T2B); // cualquier forma cambiada → normal
  const alt = a => a.slice().sort((x, y) => y.length - x.length).join('|');
  const rBASE = alt(BASE), rTHIRD = alt(Object.keys(T2B)), rINF = alt(Object.keys(INF)), rING = alt(Object.keys(I2B));
  // Verbos que no se confunden con un sustantivo ("need help" está bien, "need go" no).
  const PURE = 'go have do see eat buy make get take come meet read write speak grow drive sing win lose find think give wear know say tell sell send spend teach bring build forget understand put keep hear live learn stay listen enjoy arrive prefer relax collect celebrate invite decorate borrow remember'.split(' ');
  const rPURE = alt(PURE), rWANT = alt(PURE.concat('play study travel dance cook swim visit watch start finish retire'.split(' '))), rLIKE = alt(PURE.concat('play cook watch visit study'.split(' ')));

  const MAL = {}; // goed, maked, buyed… → went, made, bought
  for (const v in IRR) if (IRR[v] !== v) MAL[/e$/.test(v) ? v + 'd' : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + 'ied' : v + 'ed'] = IRR[v];
  const GENTE = 'wife|husband|son|daughter|mother|father|mom|dad|brother|sister|friend|boss|dog|cat|teacher|neighbor|roommate|coworker|cousin|uncle|aunt|grandmother|grandfather|family|girlfriend|boyfriend|house|job|room|city|phone|car';
  const rSING = `he|she|it|(?:my|your|his|her|our|their) (?:best |new |old |little |older |younger )?(?:${GENTE})`;
  const NUM = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  const rNUM = `\\d+|(?:${alt(NUM)})(?:[ -](?:${alt(NUM.slice(0, 9))}))?`;
  const PAS = /\b(yesterday|last (?:night|week|month|year|weekend|summer|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:days?|weeks?|months?|years?|hours?) ago|in (?:19|20)\d\d)\b/;
  const AUX = /^(do|does|did|can|cannot|will|would|should|might|may|could|must|let|not|to|make|makes|made|help|and|or|bet)$/;
  const OFICIO = 'teacher|engineer|nurse|student|doctor|driver|accountant|technician|lawyer|mechanic|secretary|dentist|waiter|waitress|cashier|manager|designer|programmer|operator|supervisor|housewife|receptionist|electrician|carpenter|police officer|artist|musician|salesperson|robot|chef';
  const an = w => /^(hour|honest|honor)/.test(w) || (/^[aeiou]/.test(w) && !/^(uni(?!n|m)|use|usu|euro|one\b|once\b|ukulele)/.test(w)) ? 'an ' : 'a ';
  const be = s => s === 'i' ? 'am' : /^(you|we|they|people)$/.test(s) ? 'are' : 'is';
  const PLUR = { child: 'children', person: 'people', man: 'men', woman: 'women', foot: 'feet', family: 'families', city: 'cities', baby: 'babies', party: 'parties' };
  const NOM = 'brother|sister|son|daughter|kid|dog|cat|child|friend|hour|year|day|week|month|car|book|cousin|person|room|bedroom|egg|taco|cup|class|minute|phone|block|park|store|restaurant|coworker|roommate|language|movie|song|game|suitcase|lamp|picture|plan|goal|neighbor';
  const plural = w => PLUR[w] || (/(s|sh|ch|x)$/.test(w) ? w + 'es' : w + 's');
  const COLOR = 'red|blue|green|black|white|yellow|brown|gray|orange|pink|purple|big|small|long|short|new|old|curly|straight';
  const COSA = 'car|house|dog|cat|hair|eyes|shirt|dress|shoes|jacket|pants|bag|phone|lamp|kitchen|bedroom|closet|sweater|skirt|hat|cap|city|beard';
  const ADJ = 'hungry|thirsty|sleepy|tired|afraid|scared';
  const CUAL = 'fine|good|great|bad|nice|funny|shy|quiet|smart|friendly|happy|sad|tired|busy|sick|hungry|thirsty|late|married|single|tall|short|old|young|big|small|beautiful|boring|strict|bored|ready|sleepy|clean|noisy|expensive|cheap';
  const CORTO = { cheap: 1, fast: 1, easy: 'easier', big: 'bigger', small: 1, old: 1, tall: 1, short: 1, quick: 1, hard: 1, nice: 'nicer', slow: 1, happy: 'happier', long: 1, new: 1, clean: 1, good: 'better', bad: 'worse' };
  const CMP = 'better|worse|bigger|smaller|cheaper|faster|easier|older|taller|shorter|younger|slower|nicer|newer|harder|happier|longer|quieter|(?:more|less) (?:expensive|convenient|important|interesting|difficult|polite|formal|useful|beautiful|comfortable|popular)';

  /* ---------- REGLAS: [qué busca, cómo se corrige, por qué] ---------- */
  const re = s => new RegExp('\\b(?:' + s + ')\\b', 'g');
  const R = [
    [re(`(i|he|she|they|we|you|${rSING}) (?:have|has) (${rNUM}) years?(?: old)?(?! (?:of|in|with|working|living))`), (m, s, n) => `${s} ${be(s)} ${n} years old`, 'La edad va con be: I am 30 years old. En inglés no se “tienen” años.'],
    [re(`(i|he|she|they|we|you) (?:have|has) (${ADJ})`), (m, s, a) => `${s} ${be(s)} ${a}`, 'Hambre, sed, sueño y miedo van con be: I am hungry.'],
    [re(`in (my|the|this) (city|house|neighborhood|town|street|kitchen|room|office|country),? (?:have|has|exist|exists|is|are) (a|an|many|two|three|some|a lot of)`), (m, d, l, x) => `in ${d} ${l} there ${/^an?$/.test(x) ? 'is' : 'are'} ${x}`, 'Hay = there is (uno) o there are (varios).'],
    [re(`(my (?:${GENTE})) (?:he|she|it) (?=(?:is|was|has|can|does|will|${rTHIRD}|${rBASE})\\b)`.replace(/ $/, '')), (m, s) => s + ' ', 'No repitas quién: My mom is nice, sin she.'],
    [re('(went|go|goes|going) (?:at|in) (the|a|my) (beach|park|bank|movies|store|market|mall|gym|doctor|party|concert|school|house|office|museum)'), (m, g, a, x) => `${g} to ${a} ${x}`, 'Ir a un lugar = go to.'],
    [re('i am agree'), () => 'i agree', 'Estoy de acuerdo = I agree, sin am.'],
    [re('i(?: am)? born'), () => 'i was born', 'Nací siempre lleva was: I was born.'],
    [/^((?:yes|no|because|and|but)[ ,]+)?am (?!i\b)/g, (m, y) => `${y || ''}i am `, 'Falta I: en inglés siempre se dice quién.'],
    [re(`(i|he|she|${rSING}) (?:have|has) (${rNUM})(?= and\\b|[.,!]|$)`), (m, s, n) => (/^\d+$/.test(n) ? +n : /ty|teen/.test(n) ? 20 : 1) < 13 ? null : `${s} ${be(s)} ${n}`, 'La edad va con be: I am 30.'],
    [re('do you (can|would|will)'), (m, a) => `${a} you`, 'Can, would y will preguntan solos, sin do.'],
    [re('do you are'), () => 'are you', 'Are pregunta solo, sin do.'],
    [re('did you (?:were|was|be)'), () => 'were you', 'Were pregunta solo, sin did.'],
    [re('(?:do|does) not can'), () => 'cannot', 'No puedo = can’t, sin don’t.'],
    [re('(can|will|might|should)s'), (m, a) => a, 'Can, will, might y should nunca llevan -s.'],
    [re(`(${alt(Object.keys(MAL))})`), m => MAL[m], 'Ese verbo es irregular: en pasado cambia por completo.'],
    [re('do not never'), () => 'never', 'Never ya es negativo: va sin don’t.'],
    [re('(i|you|we|they|he|she|it) (always|usually|never|sometimes|often) (am|is|are)'), (m, s, f, b) => `${s} ${b} ${f}`, 'Con am, is o are, always y never van después: I am always…'],
    [re('this are'), () => 'these are', 'Varios de cerca = these.'],
    [/\bmy name (?!is\b|was\b)(?=[a-zà-ÿ])/g, () => 'my name is ', 'Falta is: My name is…'],
    [re(`(i|you|we|they|he|she|it|${rSING}) ((?:very |so |really |not )*)(from|${CUAL})(?= |[.,!]|$)`), (m, s, x, c, o, t) => /\b(am|is|are|was|were|do|does|did|and|or|but|than|like|with|for|make|makes|can|will|how|about|of|to|in|on|at|by|love|if)$/.test(t.slice(0, o).trim()) && !/\b(yes|no|and|but)$/.test(t.slice(0, o).trim()) || /^(old|new|big|small|long|short|clean)$/.test(c) && /^ [a-z]/.test(t.slice(o + m.length)) ? null : `${s} ${be(s)} ${x}${c}`, 'Falta am, is o are: I am tired, he is nice.'],
    [re(`(a|an|the|my) (person|man|woman|girl|boy|teacher|place|friend|day|job|movie) ((?:very )?(?:${CUAL}))(?= and\\b|[.,!]|$)`), (m, d, n, c, o, t) => /\b(is|are|was|were)$/.test(t.slice(0, o).trim()) && !/^an?$/.test(d) ? null : `${/^an?$/.test(d) ? an(c).trim() : d} ${c} ${n}`, 'La cualidad va antes de la cosa: a nice person.'],
    [re('in (the|my) (table|desk|floor|wall|sofa|couch|chair)'), (m, d, c) => `on ${d} ${c}`, 'Encima de algo = on: on the table.'],
    [re(`((?:one|two|three|four|five|six|\\d+) times?|once|twice) (?:for|by|per|in the|to the|at the|in|the) (day|week|month|year)`), (m, n, x) => `${n === 'two times' ? 'twice' : n === 'one time' ? 'once' : n} a ${x}`, 'Dos veces por semana = twice a week.'],
    [re('(will|might)( not)? (in|at|here|there|happy|rich|tired|retired|ok|fine|busy|married|ready)'), (m, a, n, x) => `${a}${n || ''} be ${x}`, 'Voy a estar = I will be. No olvides be.'],
    [re('(look|looks) like to'), (m, l) => `${l} like`, 'Parecerse a alguien = look like, sin to.'],
    [re('turn (?:to|at|on) (?:the )?(left|right)'), (m, d) => `turn ${d}`, 'Da vuelta a la izquierda = turn left.'],
    [re('hisself'), () => 'himself', 'Él mismo = himself.'],
    [re('(broke|cut|hurt|burned) (me|him|her) (?:the|my|his|her) (arm|leg|hand|finger|back|foot|head|knee|ankle)'), (m, v, q, p) => `${v} ${{ me: 'my', him: 'his', her: 'her' }[q]} ${p}`, 'La parte del cuerpo va con my, his o her: I broke my arm.'],
    [re('(importan|expensiv|convenien|beautifu|interestin|difficul)(?:t|e|l|g)*er'), (m, a) => `more ${{ importan: 'important', expensiv: 'expensive', convenien: 'convenient', beautifu: 'beautiful', interestin: 'interesting', difficul: 'difficult' }[a]}`, 'Las palabras largas llevan more, no -er.'],
    [re('less (friends|messages|calls|people|meetings|cars|books|emails|hours|days|kids)'), (m, w) => `fewer ${w}`, 'Menos de lo que se cuenta = fewer.'],
    [re(`before (${rNUM}) (days|weeks|months|years|hours)`), (m, n, w) => `${n} ${w} ago`, 'Hace dos años = two years ago.'],
    [re('how (get|go) to'), (m, v) => `how to ${v} to`, 'Cómo llegar = how to get.'],
    [re('(at|in) (my|your|the) (left|right)(?=[.,!]| of\\b|$)'), (m, a, b, c) => `on ${b} ${c}`, 'A tu izquierda = on your left.'],
    [re(`(mine|yours|ours|theirs) (${COSA}|${GENTE}|pen|book|name|parents|friends)`), (m, p, c) => `${{ mine: 'my', yours: 'your', ours: 'our', theirs: 'their' }[p]} ${c}`, 'Si dices la cosa, usa my, your, our o their.'],
    [/\b(is|are) (my|our|their|your)(?=[.,!]|$)/g, (m, b, p) => `${b} ${{ my: 'mine', our: 'ours', their: 'theirs', your: 'yours' }[p]}`, 'Si no dices la cosa, usa mine, yours, ours o theirs.'],
    [re('(i|he|she|they|we|you) (?:am|is|are) ((?:(?:very )?(?:long|short|curly|straight|black|brown|red|gray|blond)) (?:hair|eyes))'), (m, s, x) => `${s} ${/^(he|she)$/.test(s) ? 'has' : 'have'} ${x}`, 'Tengo el pelo corto = I have short hair.'],
    [re('(have|has) the (hair|eyes) (long|short|curly|straight|black|brown|green|blue|red|gray|big|small)'), (m, h, n, c) => `${h} ${c} ${n}`, 'La cualidad va antes y sin the: long hair.'],
    [re('(do|does|did|is|are|was|were) not( (?:have|want|need|like|eat|drink|buy))? some'), (m, a, v, o, t) => /why/.test(t.slice(0, o)) ? null : `${a} not${v || ''} any`, 'En negativo, some cambia a any.'],
    [re(`(have|has|had|want|wants|need|needs|like|likes) to (${rINF})`), (m, a, v) => v === 'had' || v === 'did' ? null : `${a} to ${INF[v]}`, 'Después de to el verbo va en su forma normal.'],
    [re(`(can|cannot|will|should|might|could)( not)? (${rING})`), (m, a, n, v) => `${a}${n || ''} ${I2B[v]}`, 'Después de can, should, might o will el verbo va en su forma normal.'],
    [re(`(was|were)( not)? (sleep|cook|eat|run|walk|work|watch|study|play|drive|talk|read|dance|swim|listen|clean|wait|travel)(?! (?:shoes|clothes))`), (m, a, n, v) => `${a}${n || ''} ${ing(v)}`, 'Estaba haciendo algo = was o were + verbo con -ing.'],
    [re(`(i|you|we|they|he|she|it) (?:no|not) (am|is|are|was|were)`), (m, s, b) => `${s} ${b} not`, 'La negación va después de am, is o are.'],
    [re(`(i|you|we|they|he|she|it) (?:no|not) can`), (m, s) => `${s} cannot`, 'No puedo = I can’t.'],
    [re(`(i|you|we|they) (?:no|not) (${rBASE})`), (m, s, v) => `${s} do not ${v}`, 'Para negar una acción necesitas don’t: I don’t like.'],
    [re(`(${rSING}) (?:no|not) (${rBASE}|${rTHIRD})`), (m, s, v) => `${s} does not ${INF[v] || v}`, 'Con he, she o it la negación es doesn’t + verbo normal.'],
    [re(`i can to`), () => 'i can', 'Después de can el verbo va directo, sin to.'],
    [re(`(can|cannot|should|might|will|could|would|must)( not)? to (${rBASE})`), (m, a, n, v) => `${a}${n || ''} ${v}`, 'Después de can, should, might o will el verbo va sin to.'],
    [re(`(can|cannot|should|might|will|could|must)( not)?( (?:i|you|he|she|it|we|they))? (${rINF})`), (m, a, n, s, v) => s && (n || a === 'cannot') ? null : `${a}${n || ''}${s || ''} ${INF[v]}`, 'Después de can, should, might o will el verbo va en su forma normal.'],
    [re(`(does|did|do)( not)?( (?:i|you|we|they|${rSING}))? (${rINF})`), (m, a, n, s, v, o, t) => (n && s) || (/^(did|does|do|had|has)$/.test(v) || /\b(i|you|he|she|it|we|they|there)$/.test(t.slice(0, o).trim()) && !n) ? null : `${a}${n || ''}${s || ''} ${INF[v]}`, 'Después de do, does o did el verbo va en su forma normal.'],
    [re(`did not used to`), () => 'did not use to', 'Con didn’t se escribe use to, sin d.'],
    [re(`used to (${rINF}|${rING})`), (m, v) => `used to ${INF[v] || I2B[v]}`, 'Después de used to el verbo va en su forma normal.'],
    [re(`(${rSING}) do not`), (m, s) => `${s} does not`, 'Con he, she o it se usa doesn’t, no don’t.'],
    [re(`(i|you|we|they) does not`), (m, s) => `${s} do not`, 'Con I, you, we o they se usa don’t, no doesn’t.'],
    [re(`i (am not|am) (${OFICIO})`), (m, b, o) => `i ${b} ${an(o)}${o}`, 'Los oficios llevan a o an: I’m a teacher.'],
    [re(`(he|she|${rSING}) is( not)? (${OFICIO})`), (m, s, n, o) => `${s} is${n || ''} ${an(o)}${o}`, 'Los oficios llevan a o an: She’s a nurse.'],
    [re(`(i|you|we|they|he|she|it) (?:am|is|are)( not)? (${rPURE}|work|like|want|need|play|study|love|hate)`), (m, s, n, v) => n ? `${s} ${/^(he|she|it)$/.test(s) ? 'does' : 'do'} not ${v}` : `${s} ${/^(he|she|it)$/.test(s) ? third(v) : v}`, 'No juntes am, is o are con otro verbo normal. O usas I am…, o usas I work.'],
    [re(`(i|you|we|they|he|she|it) going to`), (m, s, o, t) => /\b(am|is|are|was|were|not)$/.test(t.slice(0, o).trim()) ? null : `${s} ${be(s)} going to`, 'Para un plan faltó am, is o are: I’m going to…'],
    [re(`(am|is|are)( not)? going (?!to\\b)(${rPURE}|play|study|travel|visit|watch|cook|clean|work|rest|celebrate)`), (m, b, n, v) => `${b}${n || ''} going to ${v}`, 'Para un plan va going to + verbo.'],
    [re(`going to (${rINF}|${rING})`), (m, v) => `going to ${INF[v] || I2B[v]}`, 'Después de going to el verbo va en su forma normal.'],
    [re(`(i|we|they|he|she) (${rING})`), (m, s, v, o, t) => /(^|\b(yes|no|because|and|but|now|today|days|moment|weekend))[ ,.]*$/.test(t.slice(0, o)) && v !== 'going' ? `${s} ${be(s)} ${v}` : null, 'Con el verbo en -ing falta am, is o are: I’m working.'],
    [re('(i|you|we|they|he|she|it) (?:no|not)(?= (?:an?|the|from|at|in|on|here|there|very|so|my|sure|good|happy|sad|tired|hungry|thirsty|married|sick|ready|busy|shy|old|tall|short|free|late|interested|\\w+ing)\\b)'), (m, s, o, t) => /\b(am|is|are|was|were|do|does|did|can|and|or|but)$/.test(t.slice(0, o).trim()) ? null : `${s} ${be(s)} not`, 'Para negar cómo eres o dónde estás: I am not…'],
    [re(`(want|wants|need|needs|wanted|needed|would like) (${rWANT})`), (m, w, v) => `${w} to ${v}`, 'Entre want, need o would like y el otro verbo va to.'],
    [re(`(like|love|hate|likes|loves|hates) (${rLIKE})`), (m, w, v, o, t) => /\b(look|looks|would|is|be)$/.test(t.slice(0, o).trim()) ? null : `${w} to ${v}`, 'Después de like o love: to + verbo, o el verbo con -ing.'],
    [re(`(enjoy|enjoys|enjoyed) (?:to )?(${rBASE})`), (m, w, v) => `${w} ${ing(v)}`, 'Después de enjoy el verbo lleva -ing.'],
    [re(`good for (${rING}|${rPURE}|cook|dance|play|swim|draw)`), (m, v) => `good at ${I2B[v] ? v : v === 'draw' ? 'drawing' : ing(v)}`, 'Bueno para = good at + verbo con -ing.'],
    [re(`(good at|bad at|interested in|into|thinking about|scared of) (?:to )?(${rPURE}|play|cook|dance|swim|sing|travel|study|exercise)`), (m, w, v) => `${w} ${ing(v)}`, 'Después de at, in, of o about el verbo lleva -ing.'],
    [re('interested on'), () => 'interested in', 'Interesado en = interested in.'],
    [re(`for (${rPURE}|study|play|visit|travel)(?! (?:is|was))`), (m, v) => `to ${v}`, 'Para + verbo = to + verbo: to study.'],
    [re('people (is|was|has)'), (m, b) => `people ${{ is: 'are', was: 'were', has: 'have' }[b]}`, 'People es plural: people are.'],
    [re(`(i|you|we|they|he|she|it|${rSING}) (am|is|are|was|were)`), (m, s, b, o, t) => {
      const p = t.slice(0, o).trim().split(/[ ,.]+/).pop(); if (/^(and|or|if|with|to|for|about|of|like|than|is|are|was|were|do|does|did)$/.test(p)) return null;
      const w = /^w/.test(b), ok = w ? (/^(you|we|they)$/.test(s) ? 'were' : 'was') : be(s); return ok === b ? null : `${s} ${ok}`;
    }, 'Es I am / I was · he, she, it is / was · you, we, they are / were.'],
    [re(`(i|you|we|they) (${rTHIRD})`), (m, s, v, o, t) => /\b(and|with|to|for|about|of|like|than|my|your)$/.test(t.slice(0, o).trim()) ? null : `${s} ${T2B[v]}`, 'Con I, you, we o they el verbo va sin -s.'],
    [re(`(${rSING}) (${rBASE})`), (m, s, v, o, t) => {
      if (/^(read|cut|put|hurt)$/.test(v) || PAS.test(t)) return null; const p = t.slice(0, o).trim().split(/[ ,.]+/); if (p.slice(-2).some(x => AUX.test(x)) || /^(with|of|for|about|like|love|than|is|are|was|were|,)$/.test(p[p.length - 1])) return null;
      return `${s} ${third(v)}`;
    }, 'Con he, she o it el verbo lleva -s en presente.'],
    [re(`(i|you|we|they|he|she|it|${rSING}) (${rBASE}|${rTHIRD})`), (m, s, v, o, t) => {
      if (!PAS.test(t) || /^(read|cut|put|hurt)$/.test(v)) return null; const p = t.slice(0, o).trim().split(/[ ,.]+/); if (p.slice(-2).some(x => AUX.test(x)) || /\b(now|usually|always|every|today)\b/.test(t)) return null;
      return `${s} ${past(T2B[v] || v)}`;
    }, 'Hablas de algo que ya terminó: el verbo va en pasado.'],
    [re(`(did|do|does|can|could|will|would)( not) ([a-z ]{2,24}?) ?(nothing|nobody|never|no one)`), (m, a, n, x, w) => `${a}${n} ${x.trim()} ${{ nothing: 'anything', nobody: 'anybody', never: 'ever', 'no one': 'anyone' }[w]}`, 'En inglés solo va una negación: I don’t eat anything.'],
    [re(`more (${CMP.split('|(')[0]})`), (m, c) => c, 'Better, bigger o cheaper ya quieren decir “más”: no les pongas more.'],
    [re(`more (${alt(Object.keys(CORTO))})(?= |$|[.,])`), (m, a, o, t) => /^ (friends|cars|books|clothes|people)/.test(t.slice(o + m.length)) ? null : CORTO[a] === 1 ? a + 'er' : CORTO[a], 'Las palabras cortas llevan -er: cheap → cheaper. Good → better, bad → worse.'],
    [re(`(${CMP}) (?:that|then)(?= (?:mine|yours|ours|my|your|his|her|the|a|an|me|you|him|calling|texting|this|that|in|before|\\w+ing))`), (m, c) => `${c} than`, 'Al comparar, “que” se dice than.'],
    [re('there is (many|a lot of (?:\\w+ )?\\w+s|two|three|four|five|six|some (?:parks|stores|restaurants|people|eggs|chairs|books))'), (m, x) => /a lot of (traffic|news|bus)$|ss$/.test(m) || /a lot of \w+ss$/.test(m) ? null : `there are ${x}`, 'Si son varios va there are.'],
    [/^((?:yes|no)[ ,]+)?(?:have|exist|exists|has) (a|an|two|three|many|some|no)\b(?! (?:good|nice|great|happy|seat))/g, (m, y, x) => `${y || ''}there ${/^(a|an|no)$/.test(x) ? 'is' : 'are'} ${x}`, 'Hay = there is (uno) o there are (varios).'],
    [/^((?:yes|no|because|and|but)[ ,]+)?(is|was) (?!it\b|he\b|she\b|there\b|that\b|this\b|my\b|your\b|the\b|everything\b|ok\b)(?=[a-z])/g, (m, y, b, o, t) => /\?/.test(t) ? null : `${y || ''}it ${b} `, 'Falta quién: en inglés siempre va it, he o she antes de is.'],
    [/^((?:yes|no|because|and|but)[ ,]+)?(is|was) (?=(?:my|your|the)\b)/g, (m, y, b, o, t) => !PLATICA || /\?/.test(t) ? null : `${y || ''}it ${b} `, 'Falta quién: en inglés siempre va it, he o she antes de is.'],
    [new RegExp(`\\b(${rNUM.replace('\\d+|', '[2-9]|\\d\\d+|')}|many|some|few) (${NOM})\\b(?! (?:old|room|class|store|station|places?|stands?|shops?|trips?|games?))`, 'g'), (m, n, w) => /^(one|1)$/.test(n) || n === 'some' && /^(class|child|person|day)$/.test(w) ? null : `${n} ${plural(w)}`, 'Si son varios, la palabra va en plural.'],
    [re('(childs|peoples|mans|womans|foots|informations|homeworks|advices|furnitures)'), m => ({ childs: 'children', peoples: 'people', mans: 'men', womans: 'women', foots: 'feet' }[m] || m.slice(0, -1)), 'Esa palabra tiene un plural especial o no lleva -s.'],
    [re('(much) (friends|people|eggs|cars|books|hours|days|tacos|apples|kids|brothers|languages|messages|calls)'), (m, a, w) => `many ${w}`, 'Lo que se cuenta va con many.'],
    [re('(many) (water|money|time|rice|coffee|milk|sugar|traffic|work|bread|cheese|music)'), (m, a, w, o, t) => /how $/.test(t.slice(0, o)) ? `much ${w}` : `a lot of ${w}`, 'Lo que no se cuenta no va con many: much water, a lot of water.'],
    [re('(breads|rices|waters|milks|sugars)'), m => m.slice(0, -1), 'No se cuenta, así que va sin -s.'],
    [re(`(a|an|the|my|his|her|your|have|has|some) (${COSA}) (${COLOR})(?= (?:and|but|with|in|at)|[.,!]|$)`), (m, d, n, c) => `${/^an?$/.test(d) ? an(c).trim() : d} ${c} ${n}`, 'La cualidad va antes de la cosa: a red car.'],
    [/\ba (?=[aeioh])([a-z]+)/g, (m, w, o, t) => an(w) === 'an ' ? `an ${w}` : null, 'Antes de sonido de vocal va an: an apple.'],
    [/\ban ([a-z]+)/g, (m, w) => an(w) === 'a ' ? `a ${w}` : null, 'Antes de consonante va a: a car.'],
    [re('in (monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?'), m => m.replace('in ', 'on '), 'Los días llevan on: on Monday.'],
    [re('on (january|february|march|april|june|july|august|september|october|november|december)(?! \\d)'), m => m.replace('on ', 'in '), 'Los meses llevan in: in June.'],
    [re('(?:at|on) the (morning|afternoon|evening)'), (m, x) => `in the ${x}`, 'In the morning, in the afternoon, in the evening.'],
    [re('(?:in|on) the night'), () => 'at night', 'En la noche = at night.'],
    [re('in the weekend'), () => 'on the weekend', 'El fin de semana = on the weekend.'],
    [re('(?:in|on) (one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\\d{1,2})(?= (?:o\'clock|a\\.?m|p\\.?m|in the))'), (m, h) => `at ${h}`, 'La hora lleva at: at seven.'],
    [re('(listen|listens|listening|listened) (music|the radio|songs|podcasts)'), (m, l, x) => `${l} to ${x}`, 'Escuchar algo = listen to.'],
    [re('married with'), () => 'married to', 'Casado con = married to.'],
    [re('depends? of'), m => m.replace(' of', ' on'), 'Depende de = depends on.'],
    [re('(make|makes|made|do a) (exercise|exercises)'), (m, x, y) => 'exercise', 'Hacer ejercicio = exercise, sin make.'],
    [re('(very|so) much ((?:tacos|pizza|music|coffee|soccer|my \\w+))'), (m, a, x) => `${x} ${a} much`, 'Very much va al final: I like pizza very much.'],
    [re('i like very much'), () => 'i really like', 'Me gusta mucho = I really like.'],
    [re('i have (hungry|cold and hungry)'), () => 'i am hungry', 'Tengo hambre = I’m hungry.'],
    [re('(go|goes|going|went) to (home|downtown)'), (m, g, h) => `${g} ${h}`, 'Home y downtown van sin to: go home.'],
    [re('(go|goes|went|going) to (school|work|bed) to the'), m => m, ''],
    [re('(go|goes|went|going) (the|a) (beach|park|bank|movies|store|market|mall|gym|doctor|party|concert)'), (m, g, a, x) => `${g} to ${a} ${x}`, 'Ir a un lugar = go to.'],
    [re('(go|went|going|goes) (shopping|swimming|hiking|dancing|sightseeing) to'), (m, a, b) => `${a} ${b} in`, 'Go shopping va sin to.'],
    [re('gooder|more good'), () => 'better', 'Mejor = better.']
  ];

  /* ---------- TEXTO ---------- */
  function abre(t) { // minúsculas y sin contracciones
    return String(t).toLowerCase().replace(/[’‘`´ʼ′‛]/g, "'").replace(/[¿¡"“”;:]/g, ' ')
      .replace(/\bcan't\b|\bcan not\b/g, 'cannot').replace(/\bwon't\b|\bwilln't\b/g, 'will not').replace(/\blet's\b/g, 'let us').replace(/\b(do|does|did|is|are|was|were|have|has|had|should|would|could|must)n'?t\b/g, '$1 not')
      .replace(/\b(im|i'm)\b/g, 'i am').replace(/\b(you|we|they|who|what|where|there)'re\b/g, '$1 are').replace(/\b(he|she|it|that|this|what|where|who|when|how|there|here|name|everyone|everybody)'s\b/g, '$1 is')
      .replace(/\b(i|you|he|she|it|we|they|there)'ll\b/g, '$1 will').replace(/\b(i|you|we|they)'ve\b/g, '$1 have').replace(/\b(i|you|he|she|we|they)'d\b/g, '$1 would').replace(/\s+/g, ' ').trim();
  }
  const PROPIO = 'english spanish french italian japanese chinese german portuguese mexican american canadian brazilian mexico canada japan france italy spain brazil chile monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december christmas tv puebla oaxaca monterrey guadalajara veracruz toluca tijuana cancun acapulco queretaro merida chiapas sonora sinaloa jalisco michoacan leon hermosillo morelia durango tabasco campeche hidalgo guerrero coahuila chihuahua zacatecas tlaxcala nayarit colima morelos'.split(' ');
  function cierra(t, orig) { // bonito otra vez: contracciones, mayúsculas y punto
    const caps = {}; (String(orig).match(/[A-ZÀ-Ý][\wÀ-ÿ'’-]*/g) || []).forEach((w, i) => { if (!/^(I|I'm|I’m)$/.test(w)) caps[w.toLowerCase()] = w; });
    const first = (String(orig).trim().match(/^[^\s,.]+/) || [''])[0].toLowerCase(); if (!PROPIO.includes(first) && BASE.concat('yes no my he she it they we you because the a an there at in on for to and but or this that so not never always sometimes usually well is are was were am have has do does did can what how where'.split(' ')).includes(first)) delete caps[first];
    let x = t.replace(/\bcannot\b/g, "can't").replace(/\bwill not\b/g, "won't").replace(/\b(do|does|did|is|are|was|were|should|would|could|have|has|had) not\b/g, "$1n't").replace(/\blet us\b/g, "let's")
      .replace(/\bi am(?= [a-z\d])/g, "i'm").replace(/\b(he|she|it|there|that) is(?= [a-z\d])/g, "$1's").replace(/\b(you|we|they) are(?= [a-z\d])/g, "$1're").replace(/\b(i|you|he|she|it|we|they) will(?= [a-z])/g, "$1'll").replace(/\b(i|you|he|she|we|they) would(?= like| love)/g, "$1'd");
    x = x.replace(/^(yes|no) (?=(i|he|she|it|we|they|you|there)\b)/, '$1, ');
    x = x.replace(/[a-zà-ÿ][\wà-ÿ-]*/g, w => caps[w] || (PROPIO.includes(w) ? (w === 'tv' ? 'TV' : w[0].toUpperCase() + w.slice(1)) : w)).replace(/\bi\b/g, 'I').replace(/\s+([,.!?])/g, '$1').trim();
    x = x.replace(/(^|[.!?]\s+)([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase()); return x && !/[.!?]$/.test(x) ? x + '.' : x;
  }
  // Una pregunta de sí o no se contesta con el mismo ayudante.
  function corta(e, q, out) {
    const Q = (abre(q).match(/[^.!?]+[.!?]*/g) || ['']).pop().trim(), a = /^(?:and |so |ok |,)*(do|does|did|are|is|was|were|can|would|will) (\w+)/.exec(Q); if (!a) return e;
    const wh = a[1];
    return e.replace(/^(yes|no|yeah)([ ,]+)(i|he|she|it|they|we|there) (do|does|did|am|is|are|was|were|can|cannot|would|will|have|has|like|want|need)( not)?(?=$|[.,!])/, (m, y, c, s, v, n) => {
      const neg = !!n || v === 'cannot' || (y === 'no' && !n && v !== 'cannot'), ok = /^(are|is)$/.test(wh) ? (s === 'there' ? wh : be(s)) : /^(was|were)$/.test(wh) ? (s === 'there' ? wh : /^(we|they)$/.test(s) ? 'were' : 'was') : wh === 'do' || wh === 'does' ? (/^(he|she|it)$/.test(s) ? 'does' : 'do') : wh;
      const r = `${y}${c}${s} ${ok === 'can' && neg ? 'cannot' : ok + (neg ? ' not' : '')}`; if (r === m) return m;
      out.push({ mal: m, bien: r, por: v === ok ? 'Si contestas que no, la respuesta corta lleva la negación.' : `Te pregunté con ${wh[0].toUpperCase() + wh.slice(1)}: se contesta con ${ok}.` }); return r;
    });
  }
  let PLATICA = false;
  // Devuelve { bien: oración corregida, e: [{mal, bien, por}], x: texto normalizado }
  function corrige(txt, o = {}) {
    let e = abre(txt); const x0 = e, out = [];
    PLATICA = !!o.q; e = e.replace(/^(no[ ,]+)?(i|he|she|it|we|they) not$/, (m, y, s) => { const r = `${y || ''}${s} ${be(s)} not`; out.push({ mal: m, bien: r, por: 'Falta el ayudante: No, I’m not. / No, I don’t.' }); return r; });
    if (/your name\?/.test(o.q)) e = e.replace(/^((?:hello|hi)[ ,.!]+)?i ([a-zà-ÿ]+)([.!]*)$/, (m, h, w) => { const r = `${h || ''}i am ${w}`; out.push({ mal: m, bien: r, por: 'Falta am: I’m… = Yo soy…' }); return r; });
    // La pregunta dice en qué tiempo toca contestar.
    const tiempo = (r, f, por) => { e = e.replace(r, function (m, y, s, v) { const n = `${y || ''}${s} ${f(s, v)}`; out.push({ mal: m, bien: n, por }); return n; }); }, SI = '^((?:(?:yes|no|sure|well|because)[ ,.]+)*)';
    if (/\b(?:are you|is your \w+) (?:doing|wearing)\b/.test(o.q) && !/you doing this/.test(o.q)) tiempo(new RegExp(`${SI}(i|we|they|he|she)(?: am| is| are)? (?!like|want|need|know|love|have (?:a|to)\\b)(${rBASE})\\b`), (s, v) => `${be(s)} ${ing(v)}`, 'Te pregunté qué haces en este momento: va am, is o are + verbo con -ing.');
    if (/\bdid(?:n't)? you\b/i.test(o.q)) tiempo(new RegExp(`${SI}(i|we|they|he|she) (?!do\\b|know|think|remember|need|read|cut|put|hurt)(${rBASE})\\b`), (s, v) => past(v), 'Te pregunté por algo que ya pasó: el verbo va en pasado.');
    if (/^(?:.*[.!?] )?(?:will you|can you help me\?)/i.test(o.q)) tiempo(new RegExp(`${SI}(i) (?!do\\b|think|need|want|like|have|know)(${rBASE})\\b`), (s, v) => `will ${v}`, 'Para ofrecer o prometer va will: I’ll help you.');
    if (o.q) e = corta(e, o.q, out);
    for (const [r, f, por] of R) { r.lastIndex = 0; e = e.replace(r, function (m) { const n = f.apply(null, arguments); if (n == null || n === m) return m; out.push({ mal: m, bien: n, por }); return n; }); }
    let bien = out.length ? cierra(e, txt) : String(txt).trim(); if (/your name\?/.test(o.q) && out.length) bien = bien.replace(/\b(I'm|name is) ([a-zà-ÿ])/, (m, b, c) => `${b} ${c.toUpperCase()}`);
    return { bien, e: out, x: e, x0 };
  }
  window.Robot = { svg, corrige, abre, cierra };
})();
