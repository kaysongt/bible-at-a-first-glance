'use strict';
// The pictures: places in the Bible, painted. Each has a name, one line of its story and the passage it comes from,
// in [English, Spanish, Portuguese, French]. Files are in media/places: {id}.webp, {id}-s.webp (small) and {id}-m.webp,
// which holds four grey maps the moving picture uses: depth, sky, water and plants.
(() => {
  // id, colour angle for the page, where to look (0 left, 1 right), light [x, y, kind], passage, tones [sky, ground], names, lines
  const rows = [
    ['beginning', 70, 0.46, [0.46, 0.595, 'sun'], ['GEN', 1, 3], ['#111419', '#10100f'],
      ['The first light', 'La primera luz', 'A primeira luz', 'La première lumière'],
      ['God said, “Let there be light,” and there was light.', 'Dios dijo: «Sea la luz», y fue la luz.', 'Deus disse: «Haja luz», e houve luz.', 'Dieu dit : « Que la lumière soit », et la lumière fut.']],
    ['galilee', 55, 0.5, [0.655, 0.245, 'sun'], ['MAT', 4, 18], ['#bebbbb', '#332b1f'],
      ['The Sea of Galilee', 'El mar de Galilea', 'O mar da Galileia', 'La mer de Galilée'],
      ['Jesus called four fishermen from this shore.', 'Jesús llamó a cuatro pescadores en esta orilla.', 'Jesus chamou quatro pescadores nesta margem.', 'Jésus a appelé quatre pêcheurs sur ce rivage.']],
    ['engedi', 195, 0.36, [0.6, 0.02, 'sun'], ['1SA', 24, 1], ['#a19285', '#484441'],
      ['Ein Gedi', 'En Gadi', 'En-Gedi', 'Ein Guédi'],
      ['David hid in the caves here and spared Saul’s life.', 'David se escondió en estas cuevas y perdonó la vida a Saúl.', 'David escondeu-se nestas grutas e poupou a vida a Saul.', 'David s’est caché dans ces grottes et a épargné Saül.']],
    ['gethsemane', 115, 0.5, [0.625, 0.225, 'moon'], ['MAT', 26, 36], ['#606160', '#4e3f31'],
      ['Gethsemane', 'Getsemaní', 'Getsémani', 'Gethsémané'],
      ['Jesus prayed among the olive trees the night before the cross.', 'Jesús oró entre los olivos la noche antes de la cruz.', 'Jesus orou entre as oliveiras na noite antes da cruz.', 'Jésus a prié sous les oliviers la nuit avant la croix.']],
    ['jordan', 140, 0.5, [0.25, 0.1, 'sun'], ['MAT', 3, 13], ['#bdbaaa', '#423d31'],
      ['The river Jordan', 'El río Jordán', 'O rio Jordão', 'Le Jourdain'],
      ['John baptized Jesus in this river.', 'Juan bautizó a Jesús en este río.', 'João batizou Jesus neste rio.', 'Jean a baptisé Jésus dans ce fleuve.']],
    ['hermon', 245, 0.62, [0.4, 0.02, 'sun'], ['PSA', 133, 3], ['#a8bac6', '#4b3c23'],
      ['Mount Hermon', 'El monte Hermón', 'O monte Hermon', 'Le mont Hermon'],
      ['Its snow feeds the Jordan. A psalm remembers its dew.', 'Su nieve alimenta el Jordán. Un salmo recuerda su rocío.', 'A sua neve alimenta o Jordão. Um salmo lembra o seu orvalho.', 'Sa neige nourrit le Jourdain. Un psaume chante sa rosée.']],
    ['lebanon', 165, 0.36, [0.45, 0.1, 'sun'], ['1KI', 5, 6], ['#bab8af', '#453b2d'],
      ['The cedars of Lebanon', 'Los cedros del Líbano', 'Os cedros do Líbano', 'Les cèdres du Liban'],
      ['Solomon built the temple with cedar from these mountains.', 'Salomón construyó el templo con cedro de estos montes.', 'Salomão construiu o templo com cedro destes montes.', 'Salomon a bâti le temple avec le cèdre de ces montagnes.']],
    ['sinai', 28, 0.47, [0.42, 0.16, 'fire'], ['EXO', 19, 20], ['#7e6960', '#4a372f'],
      ['Mount Sinai', 'El monte Sinaí', 'O monte Sinai', 'Le mont Sinaï'],
      ['God met Moses on the mountain and gave the commandments.', 'Dios habló con Moisés en el monte y dio los mandamientos.', 'Deus falou com Moisés no monte e deu os mandamentos.', 'Dieu a parlé à Moïse sur la montagne et donné les commandements.']],
    ['redsea', 205, 0.58, [0.7, 0.33, 'sun'], ['EXO', 14, 21], ['#b9b4ab', '#4c3e30'],
      ['The Red Sea', 'El mar Rojo', 'O mar Vermelho', 'La mer Rouge'],
      ['The sea opened and Israel walked through on dry ground.', 'El mar se abrió e Israel cruzó por tierra seca.', 'O mar abriu-se e Israel passou em terra seca.', 'La mer s’est ouverte et Israël est passé à pied sec.']],
    ['barley', 80, 0.55, [0.95, 0.12, 'sun'], ['RUT', 2, 3], ['#cdbba3', '#61462b'],
      ['The barley fields of Bethlehem', 'Los campos de cebada de Belén', 'Os campos de cevada de Belém', 'Les champs d’orge de Bethléem'],
      ['Ruth gathered grain here and met Boaz.', 'Rut recogió espigas aquí y conoció a Booz.', 'Rute apanhou espigas aqui e conheceu Boaz.', 'Ruth a glané ici et rencontré Booz.']],
    ['vineyard', 310, 0.34, [0.6, 0.02, 'sun'], ['JHN', 15, 5], ['#cdcabe', '#695038'],
      ['A vineyard in Judea', 'Una viña en Judea', 'Uma vinha na Judeia', 'Une vigne en Judée'],
      ['Jesus said he is the vine and we are the branches.', 'Jesús dijo que él es la vid y nosotros las ramas.', 'Jesus disse que ele é a videira e nós os ramos.', 'Jésus a dit qu’il est la vigne et nous les sarments.']],
    ['deadsea', 190, 0.45, [0.5, 0.1, 'sun'], ['EZK', 47, 8], ['#ccd0c8', '#8d7d5d'],
      ['The Dead Sea', 'El mar Muerto', 'O mar Morto', 'La mer Morte'],
      ['Ezekiel saw a river that would make this water fresh.', 'Ezequiel vio un río que sanaría estas aguas.', 'Ezequiel viu um rio que sararia estas águas.', 'Ézéchiel a vu un fleuve qui rendrait cette eau saine.']],
    ['wilderness', 65, 0.36, [0.15, 0.1, 'sun'], ['MAT', 4, 1], ['#d8d3c0', '#5f5347'],
      ['The Judean wilderness', 'El desierto de Judea', 'O deserto da Judeia', 'Le désert de Judée'],
      ['Jesus fasted forty days in this desert.', 'Jesús ayunó cuarenta días en este desierto.', 'Jesus jejuou quarenta dias neste deserto.', 'Jésus a jeûné quarante jours dans ce désert.']],
    ['jerusalem', 78, 0.66, [0.25, 0.1, 'sun'], ['LUK', 19, 41], ['#cbc2ae', '#5a452e'],
      ['Jerusalem from the Mount of Olives', 'Jerusalén desde el monte de los Olivos', 'Jerusalém vista do monte das Oliveiras', 'Jérusalem depuis le mont des Oliviers'],
      ['Jesus saw the city from this hill and wept for it.', 'Jesús vio la ciudad desde este monte y lloró por ella.', 'Jesus viu a cidade deste monte e chorou por ela.', 'Jésus a vu la ville depuis cette colline et pleuré sur elle.']],
    ['well', 130, 0.42, [0.75, 0.05, 'sun'], ['JHN', 4, 6], ['#9e9f8d', '#7c6349'],
      ['Jacob’s well', 'El pozo de Jacob', 'O poço de Jacó', 'Le puits de Jacob'],
      ['Jesus asked a woman for a drink and offered her living water.', 'Jesús pidió de beber a una mujer y le ofreció agua viva.', 'Jesus pediu de beber a uma mulher e ofereceu-lhe água viva.', 'Jésus a demandé à boire à une femme et lui a offert l’eau vive.']],
    ['emmaus', 25, 0.34, [0.2, 0.22, 'sun'], ['LUK', 24, 13], ['#aa9d96', '#6a5645'],
      ['The road to Emmaus', 'El camino a Emaús', 'O caminho de Emaús', 'Le chemin d’Emmaüs'],
      ['Two friends walked with Jesus and did not know him yet.', 'Dos amigos caminaron con Jesús sin reconocerlo todavía.', 'Dois amigos caminharam com Jesus sem o reconhecerem ainda.', 'Deux amis ont marché avec Jésus sans encore le reconnaître.']],
    ['carmel', 88, 0.55, [0.78, 0.17, 'sun'], ['1KI', 18, 44], ['#c2ac8a', '#593e27'],
      ['Mount Carmel', 'El monte Carmelo', 'O monte Carmelo', 'Le mont Carmel'],
      ['After years without rain, Elijah’s servant saw one small cloud.', 'Tras años sin lluvia, el criado de Elías vio una nube pequeña.', 'Após anos sem chuva, o servo de Elias viu uma pequena nuvem.', 'Après des années sans pluie, le serviteur d’Élie a vu un petit nuage.']],
    ['ararat', 235, 0.5, [0.47, 0.1, 'sun'], ['GEN', 8, 4], ['#8e9494', '#453a2b'],
      ['The mountains of Ararat', 'Los montes de Ararat', 'Os montes de Ararat', 'Les montagnes d’Ararat'],
      ['The ark came to rest here as the water went down.', 'El arca se posó aquí cuando bajaron las aguas.', 'A arca pousou aqui quando as águas baixaram.', 'L’arche s’est posée ici quand les eaux ont baissé.']],
    ['babylon', 45, 0.32, [0.55, 0.25, 'sun'], ['PSA', 137, 1], ['#8f7458', '#4a3521'],
      ['The rivers of Babylon', 'Los ríos de Babilonia', 'Os rios da Babilónia', 'Les fleuves de Babylone'],
      ['Exiles hung their harps on the willows and wept for Zion.', 'Los desterrados colgaron sus arpas en los sauces y lloraron por Sion.', 'Os exilados penduraram as harpas nos salgueiros e choraram por Sião.', 'Les exilés ont pendu leurs harpes aux saules et pleuré Sion.']],
    ['nile', 128, 0.46, [0.5, 0.12, 'sun'], ['EXO', 2, 3], ['#d6cebd', '#4d402e'],
      ['The Nile', 'El Nilo', 'O Nilo', 'Le Nil'],
      ['A mother hid her baby, Moses, among the reeds.', 'Una madre escondió a su bebé, Moisés, entre los juncos.', 'Uma mãe escondeu o seu bebé, Moisés, entre os juncos.', 'Une mère a caché son bébé, Moïse, parmi les roseaux.']],
    ['patmos', 250, 0.5, [0.62, 0.3, 'sun'], ['REV', 1, 9], ['#adb4b5', '#523e28'],
      ['The island of Patmos', 'La isla de Patmos', 'A ilha de Patmos', 'L’île de Patmos'],
      ['John was exiled here and wrote down what he saw.', 'Juan estuvo desterrado aquí y escribió lo que vio.', 'João esteve exilado aqui e escreveu o que viu.', 'Jean a été exilé ici et a écrit ce qu’il a vu.']],
    ['damascus', 72, 0.62, [0.66, 0.25, 'sun'], ['ACT', 9, 3], ['#b5afa2', '#624a2f'],
      ['The road to Damascus', 'El camino a Damasco', 'O caminho de Damasco', 'Le chemin de Damas'],
      ['A light from heaven stopped Saul on this road.', 'Una luz del cielo detuvo a Saulo en este camino.', 'Uma luz do céu deteve Saulo neste caminho.', 'Une lumière du ciel a arrêté Saul sur ce chemin.']],
    ['lilies', 22, 0.4, [0.4, 0.03, 'sun'], ['MAT', 6, 28], ['#bdcace', '#4b411e'],
      ['A hillside above Galilee', 'Una ladera sobre Galilea', 'Uma encosta sobre a Galileia', 'Une colline au-dessus de la Galilée'],
      ['“Look how the flowers grow,” Jesus said to anxious people.', '«Miren cómo crecen las flores», dijo Jesús a gente preocupada.', '«Olhai como crescem as flores», disse Jesus a gente ansiosa.', '« Regardez pousser les fleurs », a dit Jésus à des gens inquiets.']],
    ['jericho', 50, 0.34, [0.4, 0.05, 'sun'], ['JOS', 6, 20], ['#d1b496', '#4f3720'],
      ['Jericho', 'Jericó', 'Jericó', 'Jéricho'],
      ['Israel marched around the city and its walls fell.', 'Israel marchó alrededor de la ciudad y cayeron sus muros.', 'Israel marchou à volta da cidade e os muros caíram.', 'Israël a fait le tour de la ville et ses murs sont tombés.']],
    ['pastures', 135, 0.36, [0.3, 0.15, 'sun'], ['PSA', 23, 2], ['#c6c2b7', '#4b401e'],
      ['Green pastures', 'Verdes pastos', 'Verdes pastos', 'De verts pâturages'],
      ['David kept sheep, and he called the Lord his shepherd.', 'David cuidó ovejas y llamó al Señor su pastor.', 'David guardou ovelhas e chamou ao Senhor o seu pastor.', 'David gardait les brebis, et il appelait le Seigneur son berger.']],
    ['nebo', 300, 0.62, [0.71, 0.215, 'sun'], ['DEU', 34, 1], ['#c4b08e', '#413224'],
      ['Mount Nebo', 'El monte Nebo', 'O monte Nebo', 'Le mont Nebo'],
      ['Moses saw the whole promised land from here.', 'Moisés vio desde aquí toda la tierra prometida.', 'Moisés viu daqui toda a terra prometida.', 'Moïse a vu d’ici toute la terre promise.']],
    ['beersheba', 58, 0.72, [0.35, 0.15, 'sun'], ['GEN', 21, 33], ['#a9a5a0', '#735942'],
      ['Beersheba', 'Beerseba', 'Berseba', 'Beer-Shéva'],
      ['Abraham planted a tamarisk tree here and called on the Lord.', 'Abraham plantó aquí un tamarisco e invocó al Señor.', 'Abraão plantou aqui uma tamargueira e invocou o Senhor.', 'Abraham a planté ici un tamaris et invoqué le Seigneur.']],
    ['joppa', 200, 0.58, [0.2, 0.1, 'sun'], ['JON', 1, 3], ['#bcbeb8', '#414237'],
      ['The harbor of Joppa', 'El puerto de Jope', 'O porto de Jope', 'Le port de Joppé'],
      ['Jonah ran from God and boarded a ship here.', 'Jonás huyó de Dios y subió a un barco aquí.', 'Jonas fugiu de Deus e embarcou aqui.', 'Jonas a fui Dieu et embarqué ici.']],
    ['storm', 215, 0.42, [0.6, 0.13, 'moon'], ['MRK', 4, 39], ['#393f40', '#1e1d15'],
      ['Galilee after the storm', 'Galilea después de la tormenta', 'A Galileia depois da tempestade', 'La Galilée après la tempête'],
      ['Jesus told the wind to be still, and it was.', 'Jesús mandó callar al viento, y calló.', 'Jesus mandou calar o vento, e ele calou-se.', 'Jésus a dit au vent de se taire, et il s’est tu.']],
    ['elah', 140, 0.62, [0.6, 0.12, 'sun'], ['1SA', 17, 40], ['#c4cdce', '#64594a'],
      ['The valley of Elah', 'El valle de Ela', 'O vale de Elá', 'La vallée d’Éla'],
      ['David chose five smooth stones from this brook.', 'David eligió cinco piedras lisas de este arroyo.', 'David escolheu cinco pedras lisas deste ribeiro.', 'David a choisi cinq pierres lisses dans ce ruisseau.']],
    ['sower', 35, 0.38, [0.3, 0.15, 'sun'], ['MAT', 13, 3], ['#c1bdb1', '#60412a'],
      ['The sower’s field', 'El campo del sembrador', 'O campo do semeador', 'Le champ du semeur'],
      ['Some seed fell on the path and some on good soil.', 'Parte de la semilla cayó en el camino y parte en buena tierra.', 'Parte da semente caiu no caminho e parte em boa terra.', 'Une partie du grain est tombée sur le chemin, une autre dans la bonne terre.']],
    ['tomb', 105, 0.34, [0.8, 0.25, 'sun'], ['JHN', 20, 1], ['#a0927c', '#3f3525'],
      ['The garden tomb', 'El sepulcro del huerto', 'O sepulcro no jardim', 'Le tombeau du jardin'],
      ['Mary Magdalene came early and found the stone rolled away.', 'María Magdalena llegó temprano y halló la piedra quitada.', 'Maria Madalena chegou cedo e viu a pedra removida.', 'Marie de Magdala est venue tôt et a trouvé la pierre roulée.']],
    ['bethlehem', 245, 0.36, [0.3, 0.735, 'fire'], ['LUK', 2, 8], ['#142633', '#1e1d19'],
      ['The hills of Bethlehem', 'Las colinas de Belén', 'As colinas de Belém', 'Les collines de Bethléem'],
      ['Shepherds kept watch in these hills the night Jesus was born.', 'Unos pastores velaban en estas colinas la noche en que nació Jesús.', 'Pastores vigiavam nestas colinas na noite em que Jesus nasceu.', 'Des bergers veillaient sur ces collines la nuit où Jésus est né.']],
    ['k-garden', 150, 0.66, [0.62, 0.1, 'sun'], ['GEN', 1, 31], ['#e4d3ac', '#1d3a39'],
      ['The garden of Eden', 'El jardín del Edén', 'O jardim do Éden', 'Le jardin d’Éden'],
      ['God looked at everything he made. It was very good.', 'Dios miró todo lo que hizo. Era muy bueno.', 'Deus olhou para tudo o que fez. Era muito bom.', 'Dieu a regardé tout ce qu’il avait fait. C’était très bon.']],
    ['k-ark', 150, 0.45, [0.5, 0.03, 'sun'], ['GEN', 8, 18], ['#d0ccb9', '#415d36'],
      ['Noah’s ark', 'El arca de Noé', 'A arca de Noé', 'L’arche de Noé'],
      ['God kept Noah and the animals safe.', 'Dios cuidó a Noé y a los animales.', 'Deus guardou Noé e os animais.', 'Dieu a gardé Noé et les animaux.']],
    ['k-stars', 260, 0.42, [0.43, 0.62, 'fire'], ['GEN', 15, 5], ['#132333', '#313f3e'],
      ['Abraham’s stars', 'Las estrellas de Abraham', 'As estrelas de Abraão', 'Les étoiles d’Abraham'],
      ['God said, “Count the stars, if you can.”', 'Dios dijo: «Cuenta las estrellas, si puedes».', 'Deus disse: «Conta as estrelas, se puderes.»', 'Dieu a dit : « Compte les étoiles, si tu peux. »']],
    ['k-coat', 45, 0.55, [0.5, 0.05, 'sun'], ['GEN', 37, 3], ['#e3d29d', '#83592b'],
      ['Joseph’s coat', 'La túnica de José', 'A túnica de José', 'La tunique de Joseph'],
      ['Joseph’s father made him a very special coat.', 'El padre de José le hizo una túnica muy especial.', 'O pai de José fez-lhe uma túnica muito especial.', 'Le père de Joseph lui a fait une tunique très spéciale.']],
    ['k-lions', 65, 0.5, [0.56, 0.06, 'moon'], ['DAN', 6, 22], ['#545f54', '#525647'],
      ['The lions’ den', 'El foso de los leones', 'A cova dos leões', 'La fosse aux lions'],
      ['God shut the lions’ mouths. Daniel was safe.', 'Dios cerró la boca de los leones. Daniel estaba a salvo.', 'Deus fechou a boca dos leões. Daniel ficou a salvo.', 'Dieu a fermé la gueule des lions. Daniel était sauf.']],
    ['k-whale', 215, 0.6, [0.55, 0.02, 'sun'], ['JON', 2, 1], ['#a1b39f', '#213d45'],
      ['Jonah’s great fish', 'El gran pez de Jonás', 'O grande peixe de Jonas', 'Le grand poisson de Jonas'],
      ['Jonah prayed inside the fish, and God heard him.', 'Jonás oró dentro del pez, y Dios lo oyó.', 'Jonas orou dentro do peixe, e Deus ouviu-o.', 'Jonas a prié dans le poisson, et Dieu l’a entendu.']],
    ['k-lamb', 95, 0.3, [0.75, 0.3, 'sun'], ['LUK', 15, 4], ['#efd388', '#434c30'],
      ['The lost lamb', 'El cordero perdido', 'O cordeiro perdido', 'L’agneau perdu'],
      ['The shepherd looks until he finds it.', 'El pastor lo busca hasta encontrarlo.', 'O pastor procura até o encontrar.', 'Le berger cherche jusqu’à ce qu’il le trouve.']],
    ['k-boat', 45, 0.32, [0.17, 0.22, 'sun'], ['MRK', 4, 39], ['#868e7d', '#1a3137'],
      ['The storm that stopped', 'La tormenta que paró', 'A tempestade que parou', 'La tempête qui s’est arrêtée'],
      ['Jesus spoke, and the wind was quiet.', 'Jesús habló, y el viento se calmó.', 'Jesus falou, e o vento acalmou.', 'Jésus a parlé, et le vent s’est calmé.']],
    ['k-loaves', 70, 0.5, [0.6, 0.1, 'sun'], ['JHN', 6, 9], ['#ead3a8', '#6d6739'],
      ['Five loaves and two fish', 'Cinco panes y dos peces', 'Cinco pães e dois peixes', 'Cinq pains et deux poissons'],
      ['A boy shared his lunch, and everyone ate.', 'Un niño compartió su comida, y todos comieron.', 'Um menino partilhou o almoço, e todos comeram.', 'Un garçon a partagé son repas, et tout le monde a mangé.']],
    ['k-mustard', 112, 0.5, [0.25, 0.1, 'sun'], ['MRK', 4, 31], ['#d3d6bb', '#5c5229'],
      ['The mustard seed', 'La semilla de mostaza', 'A semente de mostarda', 'La graine de moutarde'],
      ['A tiny seed grows until birds can rest in its shade.', 'Una semilla diminuta crece hasta dar sombra a los pájaros.', 'Uma semente minúscula cresce até dar sombra aos pássaros.', 'Une toute petite graine grandit et abrite les oiseaux.']],
    ['k-donkey', 78, 0.42, [0.5, 0.03, 'sun'], ['MAT', 21, 7], ['#8ebfcc', '#5c5237'],
      ['The road into Jerusalem', 'El camino a Jerusalén', 'O caminho para Jerusalém', 'La route de Jérusalem'],
      ['Jesus rode a donkey, and people waved branches.', 'Jesús montó un burrito, y la gente agitaba ramas.', 'Jesus montou um burrinho, e o povo agitava ramos.', 'Jésus est monté sur un âne, et les gens agitaient des branches.']],
    ['k-stable', 245, 0.55, [0.635, 0.215, 'moon'], ['LUK', 2, 7], ['#26424b', '#29434a'],
      ['The stable in Bethlehem', 'El establo de Belén', 'O estábulo de Belém', 'L’étable de Bethléem'],
      ['Mary laid baby Jesus in a manger.', 'María acostó al niño Jesús en un pesebre.', 'Maria deitou o menino Jesus numa manjedoura.', 'Marie a couché l’enfant Jésus dans une mangeoire.']]
  ];
  App.PLACES = rows.map(([id, hue, focus, light, ref, tones, name, line]) => ({id, hue, focus, light, ref, tones, name, line, kids: id.startsWith('k-')}));
  const byId = Object.fromEntries(App.PLACES.map(p => [p.id, p]));
  App.place = id => byId[id] || byId.galilee;
  const sets = {kids: App.PLACES.filter(p => p.kids), all: App.PLACES.filter(p => !p.kids)};
  App.placeSet = aud => aud === 'kids' ? sets.kids : sets.all;
  // Every reading keeps one place all year. The new year opens on the first light, and Christmas is in Bethlehem.
  App.placeFor = (index, aud) => {
    const kids = aud === 'kids';
    if (index === 0) return App.place(kids ? 'k-garden' : 'beginning');
    if (index === 357 || index === 358) return App.place(kids ? 'k-stable' : 'bethlehem');
    const set = App.placeSet(aud), n = set.length - 1; // the last one is kept for Christmas
    return set[kids ? index * 5 % n : (index * 7 + ({teens: 13, preteens: 27}[aud] || 0)) % n];
  };
  const books = {};
  for (const pair of ('GEN beginning EXO sinai LEV sinai NUM wilderness DEU nebo JOS jericho JDG elah RUT barley 1SA elah 2SA jerusalem 1KI lebanon 2KI carmel 1CH jerusalem 2CH jerusalem ' +
    'EZR jerusalem NEH jerusalem EST babylon JOB storm PSA pastures PRO lebanon ECC sower SNG vineyard ISA hermon JER babylon LAM babylon EZK deadsea DAN babylon HOS vineyard JOL barley ' +
    'AMO beersheba OBA wilderness JON joppa MIC bethlehem NAM carmel HAB sower ZEP jerusalem HAG lebanon ZEC jerusalem MAL hermon MAT lilies MRK galilee LUK bethlehem JHN well ACT damascus ' +
    'ROM damascus 1CO joppa 2CO joppa GAL vineyard EPH patmos PHP emmaus COL emmaus 1TH nebo 2TH nebo 1TI sower 2TI sower TIT patmos PHM emmaus HEB sinai JAS barley 1PE galilee 2PE galilee ' +
    '1JN tomb 2JN tomb 3JN tomb JUD lebanon REV patmos').match(/\S+ \S+/g)) { const [book, id] = pair.split(' '); books[book] = id; }
  App.placeOfBook = code => App.place(books[code]);
  // Places met so far: every finished daily reading shows one.
  App.placesSeen = () => {
    const seen = new Set();
    for (const [key] of App.store.list('dev:')) { const [aud, , index] = key.split(':'); seen.add(App.placeFor(+index, aud).id); }
    return seen;
  };
})();
