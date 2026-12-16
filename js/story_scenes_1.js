/* Semente Tardia - scripted story, Days 1-5 (story_scenes_1.js, part 1 of 2).
 *
 * Exports the scene helpers as S.SceneKit for story_scenes_1b.js, then adds the
 * beats for Days 1-5: breakfast, the yard briefings, Rafael's jab, Tiago's plank,
 * Bruna under the mango tree, and the dinners.
 *
 * Beat fields (read by story.js): id, day, at, by, map, need, cut, stage, scene,
 * meal, after. Scene lines: { speaker, text (string or function), when, run }
 * and { choices: [{ text, effects, flags, skill, run }] }. Speaker "" is narration.
 *
 * Flags set here: garden_mine, flock_mine (Day 1), bruna_kind_d5 (Day 5).
 * Load order: ..., story.js, story_scenes_1.js, story_scenes_1b.js,
 * story_scenes_2.js, story_scenes_3.js, ui.js, save.js, main.js
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var Story = S.Story;
  var WORDS = ["nenhuma", "uma", "duas", "três", "quatro", "cinco", "seis", "sete", "oito"];

  // Stage positions and camera cuts, shared by the scene files.
  var SEATS = [
    ["pai", "casa", "seat_pai"], ["mae", "casa", "seat_mae"],
    ["rafael", "casa", "seat_rafael"], ["bruna", "casa", "seat_bruna"],
    ["tiago", "casa", "seat_tiago"]
  ];
  var YARD = [["pai", "patio", "pai_yard"]];
  var YARD_CUT = { map: "patio", anchor: "festa_acvi" };
  var HOUSE_CUT = { map: "casa", anchor: "seat_acvi" };

  // ---- Line helpers ----

  function N(text) { return { speaker: "", text: text }; }
  function L(who, text) { return { speaker: who, text: text }; }

  // Seu Joaquim's line, picked by his tone (set by Aprovação).
  function P(sharp, neutral, warm) {
    return {
      speaker: "pai",
      text: function () {
        var t = Story.tone();
        return t === "sharp" ? sharp : t === "warm" ? warm : neutral;
      }
    };
  }

  function flag(name) {
    return function () { return Story.has(name); };
  }

  function not(test) {
    return function () { return !test(); };
  }

  // The father's line with today's task count. Tone follows Aprovação.
  function briefingLine() {
    var k = WORDS[Story.tasks().length] || "";
    var t = Story.tone();
    if (t === "sharp") return "Hoje são " + k + " tarefas. Não quero desculpa.";
    if (t === "warm") return "Hum. Ontem não ficou ruim. Hoje são " + k + " tarefas.";
    return "Hoje são " + k + " tarefas. Confere a lista.";
  }

  // ---- Beat builders ----

  // The 06:00 briefing in the yard. mid: extra lines for special days.
  function briefing(day, mid) {
    var lines = [
      N("No pátio, o sol mal tinha saído. Seu pai estava de chapéu de palha, com o caderno de contas debaixo do braço."),
      L("pai", "Pessoal, vamos começar.")
    ].concat(mid || [], [
      { speaker: "pai", text: briefingLine },
      N("Seus irmãos já estavam saindo pro campo.")
    ]);
    return {
      id: "brief_d" + day, day: day, at: 360, by: 600,
      cut: YARD_CUT, stage: YARD, scene: { lines: lines }
    };
  }

  // The 19:00 dinner. Every day has one, because sleeping early needs it.
  function dinner(day, lines) {
    return {
      id: "d" + day + "_dinner", day: day, at: 1140, by: 1230,
      cut: HOUSE_CUT, stage: SEATS, meal: "dinner", scene: { lines: lines }
    };
  }

  S.SceneKit = {
    N: N, L: L, P: P, flag: flag, not: not,
    briefing: briefing, dinner: dinner,
    SEATS: SEATS, YARD: YARD, YARD_CUT: YARD_CUT, HOUSE_CUT: HOUSE_CUT
  };

  var beats = [];

  // ---- Day 1: breakfast, the yard briefing, dinner ----

  beats.push({
    id: "d1_breakfast", day: 1, at: 360,
    cut: HOUSE_CUT, stage: [["mae", "casa", "seat_mae"]],
    scene: { lines: [
      N("A cozinha ainda estava escura. O café passado enchia a casa, e o fogão de lenha já estava quente."),
      L("mae", "Come um pedaço de bolo de fubá, filho. Cabeça cheia não trabalha."),
      L("acvi", "Ele sempre fala como se eu estivesse atrasando tudo."),
      L("mae", "Seu pai fala assim porque se preocupa, meu bem."),
      L("mae", "Hoje você começa com a Margarida. Vai devagar com ela de manhã, ela é sensível."),
      N("Lá fora, a voz do seu pai já chamava o pessoal pro pátio.")
    ] }
  });

  beats.push({
    id: "d1_briefing", day: 1, at: 360, by: 600,
    cut: YARD_CUT, stage: YARD,
    scene: { lines: [
      N("No pátio, o sol mal tinha saído. Seu pai estava de chapéu de palha, com o caderno de contas debaixo do braço."),
      L("pai", "Pessoal. A Festa da Colheita é daqui a três semanas. É o dia em que eu vejo o trabalho de cada um."),
      L("pai", "Você, Acvi. As galinhas novas são suas agora."),
      { speaker: "pai",
        text: "E o canto do pasto, lá atrás, perto da cerca. Se der conta, o canto do pasto vira sua terra.",
        run: function () { Story.setFlag("garden_mine"); Story.setFlag("flock_mine"); } },
      L("acvi", "Eu vou tentar, pai."),
      { speaker: "pai", text: briefingLine },
      N("Seus irmãos já saíam pro campo, rindo de alguma coisa que você não entendeu.")
    ] }
  });

  beats.push(dinner(1, [
    N("A conversa do jantar girou em torno da colheita. Você comeu quieto, pensando na vaca."),
    L("tiago", "E aí, Acvi? A Margarida te deu leite ou te deu coice?"),
    L("mae", "Deixa o menino, Tiago. Amanhã ele vai melhor."),
    P("Amanhã quero a horta regada cedo.", "Primeiro dia nunca é fácil. Amanhã a gente vê.", "Hum. Primeiro dia e não foi ruim.")
  ]));

  // ---- Days 2-3 ----

  beats.push(briefing(2));
  beats.push(dinner(2, [
    N("O frango com quiabo estava ótimo, mas ninguém falava muito."),
    L("bruna", "A abóbora da beira do campo já tá madura, pai."),
    P("Ótimo. Amanhã o milho não espera.", "Bom. Amanhã tem milho pra colher.", "Hum. Boa notícia."),
    L("mae", "Come mais, filho. Você nem encheu o prato.")
  ]));

  beats.push(briefing(3));
  beats.push(dinner(3, [
    N("Chovia fino lá fora, e a lamparina iluminava a mesa."),
    L("tiago", "A lenha tá no fim, pai."),
    P("Então amanhã a lenha é a primeira coisa.", "Amanhã a gente corta lenha, cedo.", "Hum. A gente dá um jeito."),
    L("rafael", "Lembra do potro que nasceu fraco, pai? Hoje ele é o melhor da fazenda."),
    L("mae", "Depois do jantar tem bolo, meu bem.")
  ]));

  // ---- Day 4: the fence day ----

  beats.push(briefing(4, [L("pai", "Hoje tem cerca. Três tábuas soltas perto do portão.")]));

  // In the barn after milking: Rafael's first jab.
  beats.push({
    id: "d4_jab", day: 4, at: 420, by: 1080,
    map: "celeiro", need: function () { return Story.taskDone("ordenha"); },
    stage: [["rafael", "celeiro", "rafael_barn"]],
    scene: { lines: [
      L("rafael", "Ah, vai chorar agora? A vaca nem morde, só chuta."),
      L("acvi", "Eu não tô chorando."),
      L("rafael", "Tá sim. Só não tá fazendo barulho."),
      { speaker: "", text: "Rafael já tinha esquecido. Voltou a rir com o Tiago, lá fora, de alguma coisa que você não ouviu.",
        run: function () { Story.effect({ autoestima: -2 }); } }
    ] }
  });

  // At the fence after the repair: Tiago had tightened one plank.
  beats.push({
    id: "d4_tiago", day: 4, at: 600, by: 1080,
    map: "campo", need: function () { return Story.taskDone("cerca"); },
    stage: [["tiago", "campo", "tiago_cerca"]],
    scene: { lines: [
      N("Tiago estava encostado na cerca, mascando um capim. Quando você passou, ele apontou com o queixo pra uma tábua de baixo."),
      L("tiago", "Essa tábua tava frouxa. Eu apertei."),
      L("acvi", "Você não precisava ter feito isso."),
      L("tiago", "Relaxa. Não conta pro velho."),
      { speaker: "", text: "Ele voltou a mascar o capim e sumiu atrás do galpão antes que você pudesse agradecer.",
        run: function () { Story.effect({ autoestima: 2 }); } }
    ] }
  });

  beats.push(dinner(4, [
    N("Ninguém tocou no assunto da cerca. Tiago passou o sal sem olhar pra você."),
    L("mae", "Dorme cedo hoje, filho. Você tá com cara de quem não dormiu direito."),
    P("Amanhã não quero atraso.", "Amanhã continua. Descansa.", "Hum. Vai descansar, então.")
  ]));

  // ---- Day 5: Bruna under the mango tree ----

  beats.push(briefing(5));

  // Mid-afternoon at the Açude: Bruna sits beside Acvi under the mango tree.
  beats.push({
    id: "d5_bruna", day: 5, at: 900, by: 1200,
    cut: { map: "acude", anchor: "acvi_sit" },
    stage: [["bruna", "acude", "bolota_sit"]],
    scene: { lines: [
      { speaker: "", text: "Bruna apareceu por trás da mangueira, com a bandana suada e um caneco de água na mão. Sentou ao seu lado sem pedir licença.",
        run: function () { Story.setFlag("bruna_kind_d5"); } },
      L("bruna", "Toma. Você tá com cara de quem esqueceu de beber."),
      L("acvi", "Obrigado."),
      L("bruna", "A Margarida ficou mais calma com você hoje. Eu reparei."),
      L("acvi", "Ela não tava nervosa?"),
      L("bruna", "Tava. Mas com você ela fica quieta. Comigo ela tenta chutar a canela."),
      L("bruna", "Não conta pro Rafael. Ele ia se achar."),
      { speaker: "", text: "Vocês ficaram ali um tempo, em silêncio, ouvindo a água do açude. Não precisou dizer mais nada.",
        run: function () { Story.effect({ autoestima: 2 }); } }
    ] }
  });

  beats.push(dinner(5, [
    N("Bruna comeu em silêncio, com as mãos marcadas do sol."),
    L("mae", "Amanhã é o desafio da água, né, Joaquim?"),
    P("Amanhã é dia de provar o que sabe fazer.", "Amanhã tem desafio. Vamos ver quem chega primeiro.", "Hum. Vai ser interessante.")
  ]));

  Story.addBeats(beats);
})(window.Semente);
