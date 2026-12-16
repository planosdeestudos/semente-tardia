/* Semente Tardia - scripted story, Days 20-21 and the endings (story_scenes_3c.js).
 *
 * Load after story_scenes_3b.js. This is the last scene file.
 *   Day 20  briefing; the quiet final dinner ("Amanhã eu decido."), with a choice
 *   Day 21  briefing; the Festa da Colheita at 15:00 in the yard. The family presents
 *           the harvest, Acvi presents his garden and flock, Seu Nonato speaks, the
 *           father offers the land, and Acvi chooses. Studying is offered at 60+ Autoestima.
 *   After the festa, Story.previewEnding() decides the ending. Only the best ending
 *   plays a closing barn scene (the cowbell). Then Story.finish() shows the ending
 *   card, whose text comes from the end.* strings in strings.js.
 *
 * Flags set: dinner20_honest, dinner20_quiet, festa_accept, festa_study.
 * Needs the story.js edits that export previewEnding and debugClock.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  if (!S.Story || !S.SceneKit || !S.SceneKit.morning || !S.Story.previewEnding) {
    throw new Error("[Semente] story_scenes_3c.js needs story_scenes_3b.js and the story.js edits");
  }

  var C = S.Config;
  var Story = S.Story;
  var K = S.SceneKit;
  var N = K.N, L = K.L, P = K.P, flag = K.flag, dinner = K.dinner;
  var YARD = K.YARD, YARD_CUT = K.YARD_CUT;
  var beats = [];

  var FESTA_CUT = { map: "patio", anchor: "festa_acvi" };
  var FESTA = [
    ["pai", "patio", "festa_pai"], ["mae", "patio", "festa_mae"],
    ["nonato", "patio", "festa_nonato"], ["rafael", "patio", "festa_rafael"],
    ["bruna", "patio", "festa_bruna"], ["tiago", "patio", "festa_tiago"]
  ];
  var BARN_CUT = { map: "celeiro", x: 200, y: 200 };    // open floor in the barn
  var BELL_STAGE = [["pai", "celeiro", "pai_barn"]];

  // Lines that show only when their condition holds.
  function NW(when, text) { return { speaker: "", text: text, when: when }; }
  function LW(when, who, text) { return { speaker: who, text: text, when: when }; }
  function PW(when, sharp, neutral, warm) {
    var line = P(sharp, neutral, warm);
    line.when = when;
    return line;
  }

  // Studying in the city is offered only at 60+ Autoestima (the brief).
  function canStudy() {
    return Story.stats().autoestima >= C.AUTO_STUDY;
  }

  function festaDone() {
    return Story.has("festa_accept") || Story.has("festa_study");
  }

  // True once the festa is over and the current stats and flags give this ending.
  function endingIs(id) {
    return festaDone() && Story.previewEnding() === id;
  }

  // ---- Day 20: the quiet last dinner ----

  beats.push(K.morning(20,
    "O pátio amanheceu com as mesas arrastadas pro lado da varanda. Dona Cida passou a noite na cozinha, e o cheiro de bolo ainda estava no ar.",
    "Hoje cada um termina o que começou. O resto fica pra amanhã.",
    "Bruna saiu pro campo com a câmera guardada debaixo da camisa."
  ));

  beats.push(dinner(20, [
    N("O jantar foi quase em silêncio. Seu pai comia devagar, com o caderno de contas fechado do lado do prato."),
    L("bruna", "Amanhã é a festa, pai."),
    L("rafael", "Ele sabe, Bruna."),
    L("mae", "Come, Joaquim. A comida não tem culpa."),
    L("pai", "Amanhã eu decido."),
    N("Ninguém insistiu. Tiago fingiu que estava muito interessado no feijão."),
    { choices: [
      { text: "Pai, quero que você decida sabendo quem eu sou, e não só pelo que eu não consegui fazer.",
        effects: { autoestima: 3 }, flags: ["dinner20_honest"],
        run: function () { Story.addNote("Pedi ao meu pai que decidisse sabendo quem eu sou."); } },
      { text: "Tá bom, pai.", flags: ["dinner20_quiet"] }
    ] },
    LW(flag("dinner20_honest"), "pai", "Hum. Então eu vou pensar em mais coisas que a lista."),
    LW(flag("dinner20_quiet"), "pai", "Hum."),
    LW(flag("dinner20_quiet"), "mae", "Ele não tá bravo com você, filho. Ele tá com medo."),
    L("mae", "Vai dormir cedo, meu bem. Amanhã é a festa.")
  ]));

  // ---- Day 21: the Festa da Colheita ----

  beats.push({
    id: "brief_d21", day: 21, at: 360, by: 600,
    cut: YARD_CUT, stage: YARD,
    scene: { lines: [
      N("Cedo, o pátio já estava cheio de movimento. As mesas estavam arrumadas e as cadeiras de palha empilhadas na varanda."),
      N("Dona Cida passou com uma travessa de bolo de fubá, ainda quente, e não parou pra conversar."),
      P("Hoje eu quero ver o que você fez. Sem desculpa.",
        "Hoje a gente vê o que cada um fez.",
        "Hoje eu quero ver o que vocês fizeram. Todos."),
      N("Bruna apareceu de bandana nova, com a câmera pendurada no pescoço por uma alça de couro gasta.")
    ] }
  });

  beats.push({
    id: "d21_festa", day: 21, at: 900, by: 1200,
    cut: FESTA_CUT, stage: FESTA,
    scene: { lines: [
      { speaker: "", key: "festa.intro", run: function () { S.UI.toast(S.Strings.t("festa.title")); } },
      N("As bandeirinhas balançavam na corda, retas. Na mesa comprida, o milho e as abóboras formavam um morro amarelo e verde. Ao lado, a lenha do Tiago subia até a altura do peito."),
      N("Seu pai subiu num banco de madeira, com o caderno de contas aberto na mão. Todo mundo ficou quieto."),
      L("pai", "Cada um fala do que fez."),
      L("rafael", "O leite do ano inteiro. Sem contar a vez que a Margarida me deu um coice."),
      L("tiago", "Lenha pro inverno todo. E a cerca tá firme, pai. Apertei todas as tábuas."),
      L("bruna", "O campo de abóbora e de milho. Colhido inteiro, sem sobra."),
      L("mae", "E o bolo de fubá, que ninguém lembra de elogiar."),
      N("A mesa inteira aplaudiu. Dona Cida riu sem graça e empurrou a travessa pra mais perto de você."),
      L("pai", "E você, Acvi?"),
      N("Você sentiu todo mundo olhando. Pensou na horta do canto do pasto, que no primeiro dia era só mato e terra seca."),
      L("acvi", "A horta do canto do pasto. Tem cenoura, couve e feijão. Eu regava todo dia, mesmo quando esquecia de tudo."),
      L("acvi", "E as galinhas novas. Elas botam ovo todo dia, às vezes no lugar errado."),
      LW(flag("nuvem_saved"), "acvi", "E a Nuvem. Ela tá de pé, pai. Comendo de novo."),
      NW(flag("nuvem_saved"), "Do celeiro veio um balido baixinho, como se ela tivesse ouvido o próprio nome."),
      LW(flag("nuvem_lost"), "acvi", "E a Nuvem... ela não tá aqui. Eu queria que ela tivesse visto isso."),
      { speaker: "nonato", text: "Esse menino tem olho de criador." },
      N("Seu pai olhou pro velho por um tempo longo, e depois pra você, sem dizer nada."),
      P("Olho não enche a conta, Nonato.",
        "Hum. O Nonato não elogia à toa.",
        "Hum. Ele tem razão. Eu também vi."),
      LW(flag("pai_talk_done"), "pai", "Você sabe do medo que eu tenho. Eu falei no açude."),
      L("pai", "Então escute, Acvi. A fazenda é sua, se você quiser ficar com ela."),
      N("Dona Cida levou a mão à boca. Tiago parou de mastigar. Bruna largou a câmera na mesa, devagar, como se fosse frágil."),
      { choices: [
        { key: "festa.accept", effects: { aprovacao: 3, autoestima: 1 }, flags: ["festa_accept"],
          run: function () { Story.addNote("Aceitei a terra do meu pai."); } },
        { key: "festa.study", visible: canStudy, effects: { autoestima: 2, aprovacao: -3 }, flags: ["festa_study"],
          run: function () { Story.addNote("Pedi ao meu pai pra estudar veterinária na cidade."); } }
      ] },
      PW(flag("festa_accept"), "Então aceita. Depois não tem volta.", "Então é sua. Cuide bem dela.", "Hum. Eu sabia. Eu só queria ouvir de você."),
      LW(flag("festa_accept"), "mae", "Ai, meu bem."),
      NW(flag("festa_accept"), "Dona Cida te abraçou antes que você dissesse qualquer coisa. Tinha cheiro de fubá e de fumaça de lenha."),
      LW(flag("festa_accept"), "rafael", "A Margarida ainda não sabe que agora você é o dono."),
      LW(flag("festa_accept"), "bruna", "Você não se mexe, que eu vou tirar uma foto."),
      NW(flag("festa_accept"), "Bruna ergueu a câmera e apertou o botão. O clique saiu baixinho, no meio do barulho da festa."),
      PW(flag("festa_study"), "Então vá. Eu não vou ficar esperando.", "Hum. Então é isso. Eu não vou te segurar.", "Hum. Isso eu não esperava. Mas acho que você sabe o que tá fazendo."),
      NW(flag("festa_study"), "Seu pai olhou pro caderno de contas, ainda aberto na mão, como se a conta tivesse mudado de lugar."),
      LW(flag("festa_study"), "mae", "Joaquim..."),
      NW(flag("festa_study"), "Dona Cida segurou a mão dele por cima da mesa. Ele deixou."),
      LW(flag("festa_study"), "nonato", "Estudar também é cuidar, menino. Cuide bem."),
      LW(flag("festa_study"), "bruna", "Veterinária. Ninguém aqui esperava isso, e eu acho ótimo."),
      N("A festa seguiu até o sol sumir atrás do morro.")
    ] },
    after: function () {
      // Only the best ending plays one more scene. The others go straight to the ending card.
      if (!endingIs("best")) Story.finish();
    }
  });

  // ---- The best ending's closing scene: the cowbell, in the barn ----

  beats.push({
    id: "d21_bell", day: 21,
    need: function () { return endingIs("best"); },
    cut: BARN_CUT, stage: BELL_STAGE,
    scene: { lines: [
      N("Mais tarde, o pátio ficou vazio, com as mesas ainda de pé e as bandeirinhas caídas. Você foi até o celeiro."),
      N("A lamparina já estava acesa. A Nuvem estava de pé no cercado, mastigando feno com calma, e o Bolota se deitou na palha, perto da porta."),
      L("pai", "Acvi."),
      N("Seu pai estava encostado na trave, perto do feno, com alguma coisa enrolada num pano velho nas mãos. Ele desenrolou devagar."),
      N("Era um sino de vaca, de metal escuro, com a correia de couro gasta de tanto uso."),
      L("pai", "Era do meu pai."),
      L("pai", "Toca quando o bicho precisar de você."),
      { speaker: "", text: "Você pegou o sino com as duas mãos. Era mais pesado do que parecia.",
        run: function () { S.Audio.play("bell"); } },
      L("acvi", "Obrigado, pai."),
      L("pai", "Hum. Você fez bem."),
      L("pai", "Não agradece. Cuide dela."),
      N("Você pendurou o sino na trave, perto do cercado. Ele ficou parado, sem fazer barulho, esperando alguém precisar dele.")
    ] },
    after: function () { Story.finish(); }
  });

  Story.addBeats(beats);
})(window.Semente);
