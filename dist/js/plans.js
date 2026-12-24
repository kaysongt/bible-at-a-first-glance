'use strict';
// Reading plans. `art` is the plan's painting, from places.js. Titles and descriptions are [English, Spanish, Portuguese, French].
// A devotional item is a reading number (1–365) from the edition the reader chose. A Bible item is {b, c} or {b, c, v: [from, to]}.
(() => {
  App.BOOKS = 'GEN50 EXO40 LEV27 NUM36 DEU34 JOS24 JDG21 RUT4 1SA31 2SA24 1KI22 2KI25 1CH29 2CH36 EZR10 NEH13 EST10 JOB42 PSA150 PRO31 ECC12 SNG8 ISA66 JER52 LAM5 EZK48 DAN12 HOS14 JOL3 AMO9 OBA1 JON4 MIC7 NAM3 HAB3 ZEP3 HAG2 ZEC14 MAL4 MAT28 MRK16 LUK24 JHN21 ACT28 ROM16 1CO16 2CO13 GAL6 EPH6 PHP4 COL4 1TH5 2TH3 1TI6 2TI4 TIT3 PHM1 HEB13 JAS5 1PE5 2PE3 1JN5 2JN1 3JN1 JUD1 REV22'
    .split(' ').map(s => ({code: s.slice(0, 3), chapters: +s.slice(3)}));
  const chapters = codes => App.BOOKS.filter(b => codes.includes(b.code)).flatMap(b => Array.from({length: b.chapters}, (_, i) => ({b: b.code, c: i + 1})));
  const all = App.BOOKS.map(b => b.code), nt = all.slice(39), ot = all.slice(0, 39);
  const spread = (list, days) => Array.from({length: days}, (_, d) => list.slice(Math.round(d * list.length / days), Math.round((d + 1) * list.length / days)));
  const run = (from, to) => Array.from({length: to - from + 1}, (_, i) => [from + i]);
  const pick = (...list) => list.map(n => [n]);
  const poetry = ['PSA', 'PRO'];
  const old = spread(chapters(ot.filter(c => !poetry.includes(c))), 365), second = spread(chapters([...nt, ...poetry]), 365);

  const plan = (id, group, art, days, title, blurb) => ({id, group, art, days, title, blurb, kind: typeof days[0][0] === 'number' ? 'dev' : 'bible'});
  App.PLANS = [
    plan('peace', 'short', 'pastures', pick(11, 14, 26, 107, 171, 323, 345),
      ['Peace for anxious days', 'Paz para días de ansiedad', 'Paz para dias ansiosos', 'La paix pour les jours d’angoisse'],
      ['Seven readings on rest, trust and a quieter pace.', 'Siete lecturas sobre el descanso, la confianza y un ritmo más tranquilo.', 'Sete leituras sobre descanso, confiança e um ritmo mais calmo.', 'Sept lectures sur le repos, la confiance et un rythme plus paisible.']),
    plan('identity', 'short', 'vineyard', pick(2, 3, 8, 37, 75, 123, 227),
      ['Who you are in Christ', 'Quién eres en Cristo', 'Quem és em Cristo', 'Qui tu es en Christ'],
      ['Accepted, adopted and known before you achieve anything.', 'Aceptado, adoptado y conocido antes de lograr nada.', 'Aceite, adotado e conhecido antes de alcançares alguma coisa.', 'Accepté, adopté et connu avant d’avoir rien accompli.']),
    plan('forgiveness', 'short', 'emmaus', pick(62, 194, 42, 46, 56, 208, 351),
      ['Learning to forgive', 'Aprender a perdonar', 'Aprender a perdoar', 'Apprendre à pardonner'],
      ['Receive forgiveness first, then practise giving it.', 'Primero recibe el perdón, luego practica darlo.', 'Primeiro recebe o perdão, depois pratica dá-lo.', 'Reçois d’abord le pardon, puis exerce-toi à le donner.']),
    plan('prayer', 'short', 'gethsemane', pick(344, 346, 102, 278, 279, 293, 103),
      ['Seven days of prayer', 'Siete días de oración', 'Sete dias de oração', 'Sept jours de prière'],
      ['Honest words, steady habits and help when you have no words.', 'Palabras sinceras, hábitos firmes y ayuda cuando no tienes palabras.', 'Palavras sinceras, hábitos firmes e ajuda quando faltam as palavras.', 'Des mots sincères, des habitudes solides et de l’aide quand les mots manquent.']),
    plan('fruit', 'short', 'barley', run(105, 111),
      ['Fruit of the Spirit', 'El fruto del Espíritu', 'O fruto do Espírito', 'Le fruit de l’Esprit'],
      ['Love, joy, peace, patience, kindness, faithfulness and self-control.', 'Amor, gozo, paz, paciencia, bondad, fidelidad y dominio propio.', 'Amor, alegria, paz, paciência, bondade, fidelidade e domínio próprio.', 'Amour, joie, paix, patience, bonté, fidélité et maîtrise de soi.']),

    plan('transformation', 'theme', 'damascus', run(1, 31),
      ['Transformation', 'Transformación', 'Transformação', 'Transformation'],
      ['Change that starts with where you are looking.', 'Un cambio que empieza por dónde pones la mirada.', 'Uma mudança que começa por onde pões o olhar.', 'Un changement qui commence par ce que tu regardes.']),
    plan('love', 'theme', 'well', run(32, 59),
      ['Love', 'Amor', 'Amor', 'Amour'],
      ['Loved first, then learning to love people well.', 'Primero amados, luego aprendiendo a amar bien.', 'Primeiro amados, depois a aprender a amar bem.', 'Aimés d’abord, puis apprenant à bien aimer.']),
    plan('redemption', 'theme', 'tomb', run(60, 90),
      ['Redemption', 'Redención', 'Redenção', 'Rédemption'],
      ['What the cross has done, one truth at a time.', 'Lo que la cruz ha hecho, una verdad a la vez.', 'O que a cruz fez, uma verdade de cada vez.', 'Ce que la croix a accompli, une vérité à la fois.']),
    plan('spirit', 'theme', 'jordan', run(91, 120),
      ['The Holy Spirit', 'El Espíritu Santo', 'O Espírito Santo', 'Le Saint-Esprit'],
      ['Helper, teacher and daily companion.', 'Ayudador, maestro y compañero de cada día.', 'Ajudador, mestre e companheiro de cada dia.', 'Celui qui aide, enseigne et accompagne chaque jour.']),
    plan('purpose', 'theme', 'sower', run(121, 151),
      ['Purpose', 'Propósito', 'Propósito', 'Vocation'],
      ['Created for good works, starting where you are.', 'Creados para buenas obras, empezando donde estás.', 'Criados para boas obras, a começar onde estás.', 'Créés pour de bonnes œuvres, là où tu es.']),
    plan('wisdom', 'theme', 'lebanon', run(152, 181),
      ['Wisdom', 'Sabiduría', 'Sabedoria', 'Sagesse'],
      ['Words, money, time and decisions, handled wisely.', 'Palabras, dinero, tiempo y decisiones con sabiduría.', 'Palavras, dinheiro, tempo e decisões com sabedoria.', 'Paroles, argent, temps et décisions, avec sagesse.']),
    plan('blessing', 'theme', 'beersheba', run(182, 212),
      ['Blessing', 'Bendición', 'Bênção', 'Bénédiction'],
      ['What you have been given, and who it is for.', 'Lo que has recibido y para quién es.', 'O que recebeste e para quem é.', 'Ce que tu as reçu, et pour qui.']),
    plan('revelation', 'theme', 'patmos', run(213, 243),
      ['Revelation', 'Revelación', 'Revelação', 'Révélation'],
      ['Seeing Jesus clearly through Scripture.', 'Ver a Jesús con claridad en las Escrituras.', 'Ver Jesus com clareza nas Escrituras.', 'Voir Jésus clairement à travers l’Écriture.']),
    plan('mission', 'theme', 'joppa', run(244, 273),
      ['Mission', 'Misión', 'Missão', 'Mission'],
      ['Sharing good news in ordinary places.', 'Compartir la buena noticia en lugares cotidianos.', 'Partilhar a boa notícia em lugares comuns.', 'Partager la bonne nouvelle dans les lieux ordinaires.']),
    plan('power', 'theme', 'carmel', run(274, 304),
      ['Power', 'Poder', 'Poder', 'Puissance'],
      ['Strength for service, tested with care.', 'Fuerza para servir, examinada con cuidado.', 'Força para servir, provada com cuidado.', 'La force de servir, éprouvée avec soin.']),
    plan('thanksgiving', 'theme', 'hermon', run(305, 334),
      ['Thanksgiving', 'Gratitud', 'Gratidão', 'Reconnaissance'],
      ['Thirty days of noticing what God has done.', 'Treinta días para notar lo que Dios ha hecho.', 'Trinta dias a reparar no que Deus fez.', 'Trente jours pour remarquer ce que Dieu a fait.']),
    plan('fellowship', 'theme', 'galilee', run(335, 365),
      ['Fellowship', 'Comunión', 'Comunhão', 'Communion'],
      ['Closer to Jesus, and closer to each other.', 'Más cerca de Jesús y más cerca unos de otros.', 'Mais perto de Jesus e mais perto uns dos outros.', 'Plus près de Jésus, et plus près les uns des autres.']),
    plan('upgrade', 'theme', 'nebo', run(1, 365),
      ['The whole year, from day one', 'El año completo, desde el día uno', 'O ano inteiro, desde o primeiro dia', 'L’année entière, dès le premier jour'],
      ['All 365 readings in order, starting whenever you start.', 'Las 365 lecturas en orden, a partir de cuando empieces.', 'As 365 leituras por ordem, a partir de quando começares.', 'Les 365 lectures dans l’ordre, à partir du jour où tu commences.']),

    plan('sermon', 'bible', 'lilies', [[5, 1, 16], [5, 17, 32], [5, 33, 48], [6, 1, 18], [6, 19, 34], [7, 1, 12], [7, 13, 29]].map(([c, a, z]) => [{b: 'MAT', c, v: [a, z]}]),
      ['The Sermon on the Mount', 'El Sermón del Monte', 'O Sermão do Monte', 'Le sermon sur la montagne'],
      ['Matthew 5 to 7 in one unhurried week.', 'Mateo 5 a 7 en una semana sin prisa.', 'Mateus 5 a 7 numa semana sem pressa.', 'Matthieu 5 à 7 en une semaine, sans se presser.']),
    plan('john', 'bible', 'beginning', spread(chapters(['JHN']), 21),
      ['The Gospel of John', 'El Evangelio de Juan', 'O Evangelho de João', 'L’Évangile de Jean'],
      ['One chapter a day. A good place to begin.', 'Un capítulo al día. Un buen lugar para empezar.', 'Um capítulo por dia. Um bom lugar para começar.', 'Un chapitre par jour. Un bon point de départ.']),
    plan('proverbs', 'bible', 'jerusalem', spread(chapters(['PRO']), 31),
      ['Proverbs in a month', 'Proverbios en un mes', 'Provérbios num mês', 'Les Proverbes en un mois'],
      ['One chapter a day of practical wisdom.', 'Un capítulo al día de sabiduría práctica.', 'Um capítulo por dia de sabedoria prática.', 'Un chapitre par jour de sagesse pratique.']),
    plan('psalms', 'bible', 'engedi', spread(chapters(['PSA']), 60),
      ['Psalms in 60 days', 'Salmos en 60 días', 'Salmos em 60 dias', 'Les Psaumes en 60 jours'],
      ['Two or three psalms a day, for every kind of day.', 'Dos o tres salmos al día, para toda clase de días.', 'Dois ou três salmos por dia, para todo o tipo de dias.', 'Deux ou trois psaumes par jour, pour tous les jours.']),
    plan('newtestament', 'bible', 'bethlehem', spread(chapters(nt), 90),
      ['New Testament in 90 days', 'Nuevo Testamento en 90 días', 'Novo Testamento em 90 dias', 'Nouveau Testament en 90 jours'],
      ['Two or three chapters a day, Matthew to Revelation.', 'Dos o tres capítulos al día, de Mateo a Apocalipsis.', 'Dois ou três capítulos por dia, de Mateus ao Apocalipse.', 'Deux ou trois chapitres par jour, de Matthieu à l’Apocalypse.']),
    plan('bibleyear', 'bible', 'sinai', old.map((a, d) => [...a, ...second[d]]),
      ['The Bible in a year', 'La Biblia en un año', 'A Bíblia num ano', 'La Bible en un an'],
      ['The Old Testament alongside the New Testament, Psalms and Proverbs.', 'El Antiguo Testamento junto al Nuevo, los Salmos y Proverbios.', 'O Antigo Testamento a par do Novo, dos Salmos e Provérbios.', 'L’Ancien Testament avec le Nouveau, les Psaumes et les Proverbes.'])
  ];
  App.plan = id => App.PLANS.find(p => p.id === id);
})();
