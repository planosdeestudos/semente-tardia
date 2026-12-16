/* Semente Tardia - scripted story, Days 6-9 and the kitchen talk with Dona Cida
 * (story_scenes_1b.js). Load after story_scenes_1.js, which provides S.SceneKit.
 *
 * Adds:
 *   Day 6     briefing (the race); dinner after it, with praise only for a second place
 *   Day 7     briefing; Dinner 1, the first real choice (the brief's three options)
 *   Day 8     briefing; Seu Nonato's sky lesson at 13:00; short dinner
 *   Day 9     briefing; lunch with the storm warning (only if the sky was observed);
 *             the storm at 14:00 in the barn; short dinner
 *   cidaTalk  the kitchen talk, played by talkCida() in story.js
 *
 * Flags set here (read by later files):
 *   pretended_dinner, honest_dinner, left_table   Day 7 choice
 *   nonato_lesson                                 Day 8: unlocks the deeper readings
 *   storm_seen                                    Day 9: sky observed before noon
 *   warned_storm, silent_storm                    Day 9 lunch choice (needs storm_seen)
 *   hay_saved, hay_soaked                         Day 9 storm (can be skipped: branch on warned_storm)
 *   cida_honest                                   kitchen talk, honest answer
 *   cida_talk_d<N>                                kitchen talk on Day N (Day 11 reads cida_talk_d11)
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  if (!S.Story || !S.SceneKit) {
    throw new Error("[Semente] story_scenes_1b.js needs story.js and story_scenes_1.js loaded first");
  }

  var Story = S.Story;
  var K = S.SceneKit;
  var N = K.N, L = K.L, P = K.P, flag = K.flag, not = K.not;
  var dinner = K.dinner, SEATS = K.SEATS, YARD = K.YARD;
  var YARD_CUT = K.YARD_CUT, HOUSE_CUT = K.HOUSE_CUT;
  var WORDS = ["nenhuma", "uma", "duas", "três", "quatro", "cinco", "seis", "sete", "oito"];
  var beats = [];

  // ---- Conditions and conditional lines ----

  // Both conditions must hold.
  function and(a, b) {
    return function () { return a() && b(); };
  }

  function NW(when, text) {
    return { speaker: "", text: text, when: when };
  }

  function LW(when, who, text) {
    return { speaker: who, text: text, when: when };
  }

  // Seu Joaquim's line, chosen by his tone (set by Aprovação), with a condition.
  function PW(when, sharp, neutral, warm) {
    var line = P(sharp, neutral, warm);
    line.when = when;
    return line;
  }

  // ---- Morning briefings ----

  // Seu Joaquim's task count, in his tone.
  function taskLine() {
    return {
      speaker: "pai",
      text: function () {
        var k = WORDS[Story.tasks().length] || "";
        var t = Story.tone();
        if (t === "sharp") return "Hoje são " + k + " tarefas. Não quero desculpa.";
        if (t === "warm") return "Hum. Ontem não ficou ruim. Hoje são " + k + " tarefas.";
        return "Hoje são " + k + " tarefas. Confere a lista.";
      }
    };
  }

  // A briefing with its own opening, optional extra lines, and closing narration.
  function brief(day, intro, mid, outro) {
    var lines = [N(intro), L("pai", "Pessoal, vamos começar.")]
      .concat(mid || [], [taskLine(), N(outro)]);
    return {
      id: "brief_d" + day, day: day, at: 360, by: 600,
      cut: YARD_CUT, stage: YARD, scene: { lines: lines }
    };
  }

  // ---- Day 6: the race ----

  beats.push(brief(6,
    "O pátio tinha dois baldes de metal encostados na parede do celeiro. Ninguém tinha mexido neles ainda.",
    [L("pai", "Hoje tem desafio da água. Dois baldes, do poço até o cocho. Quero ver quem chega primeiro.")],
    "Bruna já saía pro campo, sem olhar pra ninguém."
  ));

  // Praise only follows a second place. Otherwise the father notices the absence.
  beats.push(dinner(6, [
    N("O jantar foi cedo. Na mesa, ninguém falava de outra coisa além do desafio da água."),
    LW(flag("race_good"), "rafael", "Segundo, Acvi? Atrás só de mim, então."),
    LW(flag("race_good"), "pai", "Hum. Ficou melhor."),
    LW(flag("race_good"), "mae", "Chegou perto, Joaquim. Você viu."),
    LW(flag("race_good"), "tiago", "Relaxa, ninguém tá contando seus pontos. Só o velho."),
    LW(and(flag("race_done"), not(flag("race_good"))), "pai", "Ainda atrás dos seus irmãos. Mas amanhã tem mais."),
    LW(and(flag("race_done"), not(flag("race_good"))), "bruna", "Você tá melhor que no mês passado, sério."),
    LW(not(flag("race_done")), "pai", "Você não foi ao desafio?"),
    NW(not(flag("race_done")), "Você abaixou os olhos. Não tinha ido ao açude. Ninguém falou mais no assunto."),
    LW(not(flag("race_done")), "pai", "Então amanhã não fica de fora. Tem trabalho pra todo mundo."),
    L("mae", "Vai descansar, meu bem. Amanhã é outro dia.")
  ]));

  // ---- Day 7: Dinner 1, the first real choice ----

  beats.push(brief(7,
    "Amanheceu com o céu limpo e o orvalho molhando a grama. Dona Cida já estava no fogão, e o cheiro de café chegava até o pátio.",
    [],
    "Rafael já ia pro curral com o balde no ombro."
  ));

  var d7 = dinner(7, [
    N("O feijão estava na panela de ferro, e o cheiro de lenha ainda pairava na cozinha. Ninguém tinha começado a comer."),
    L("rafael", "Ordenha é só ter pulso, Acvi. Não é mágica."),
    L("pai", "Você levou quatro horas pra ordenhar uma vaca. Seus irmãos fazem em uma."),
    N("A mesa ficou em silêncio. Bruna olhou pro prato. Dona Cida parou de servir o arroz."),
    { choices: [
      { text: "Sorrir e dizer: 'Vou me esforçar mais, pai.'",
        effects: { aprovacao: 3, autoestima: -5 }, flags: ["pretended_dinner"],
        run: function () { Story.addNote("Sorri pro meu pai e disse que ia me esforçar."); } },
      { text: "Dizer: 'Eu tento, mas é difícil pra mim. Preciso de mais tempo.'",
        effects: { autoestima: 8, aprovacao: -4 }, flags: ["honest_dinner"],
        run: function () { Story.addNote("Disse ao meu pai que é difícil pra mim."); } },
      { text: "Ficar em silêncio e sair da mesa.",
        effects: { autoestima: -5 }, flags: ["left_table"],
        run: function () { Story.addNote("Saí da mesa sem falar nada."); } }
    ] },
    LW(flag("pretended_dinner"), "pai", "Então faz."),
    NW(flag("pretended_dinner"), "Você sorriu, mas o sorriso ficou pesado no rosto. Seu pai já tinha voltado ao prato."),
    PW(flag("honest_dinner"),
      "Você não puxou nada da gente, Acvi.",
      "Difícil é pra todo mundo. Seu avô não perguntava se era difícil.",
      "Hum. Falou sem rodeio. Isso eu respeito."),
    NW(flag("honest_dinner"), "Dona Cida apertou sua mão por baixo da mesa, sem olhar pra ninguém."),
    LW(flag("honest_dinner"), "tiago", "Ele tá tentando, pai."),
    LW(flag("left_table"), "pai", "Vai. Vai pensar no que eu disse."),
    NW(flag("left_table"), "Você empurrou a cadeira e saiu. O garfo bateu no prato atrás de você, e ninguém chamou seu nome."),
    LW(flag("left_table"), "mae", "Come um pedaço de bolo antes de sair, filho."),
    LW(not(flag("left_table")), "mae", "Come um pedaço de bolo, filho. Amanhã a gente recomeça.")
  ]);
  d7.id = "d7_dinner_1";
  beats.push(d7);

  // ---- Day 8: Seu Nonato's sky lesson ----

  beats.push(brief(8,
    "Seu Nonato estava encostado no portão do pasto, com a bengala no quadril, olhando o céu como quem lê um jornal.",
    [],
    "Rafael já saía pro curral, e o Tiago pegava o machado da lenha."
  ));

  // Seu Nonato teaches the sky and the animals. Sets nonato_lesson, which unlocks
  // the deeper readings for Observar.
  beats.push({
    id: "d8_lesson", day: 8, at: 780, by: 1020,
    cut: { map: "campo", x: 376, y: 252 },
    stage: [["nonato", "campo", "nonato_lesson"]],
    scene: { lines: [
      N("Seu Nonato estava sentado num tronco perto da cerca, com a bengala apoiada no joelho. Não levantou quando você chegou. Só apontou o queixo pro céu."),
      { speaker: "nonato", text: "Senta aí, menino. Olha o céu comigo um pouquinho.",
        run: function () {
          Story.setFlag("nonato_lesson");
          Story.addNote("Seu Nonato me ensinou a olhar o céu e os bichos.");
        } },
      L("acvi", "Eu não entendo muito de céu, seu Nonato."),
      L("nonato", "Ninguém entende de primeira. A gente aprende olhando."),
      L("nonato", "Vento que vira pro sul, nuvem baixa e escura por trás do morro... isso é chuva que vem à tarde."),
      L("nonato", "Antes da chuva, a andorinha baixa. O galo fica quieto, e o gado procura sombra mais cedo."),
      L("acvi", "E como eu sei se é só vento ou se é chuva de verdade?"),
      L("nonato", "Olha o bicho. Ele sabe antes do homem."),
      L("nonato", "Se o bicho come pouco ou respira pelo flanco, não é o tempo que mudou. É ele que precisa de você."),
      L("nonato", "O bicho fala, menino. Você só precisa parar de falar por cima dele."),
      L("nonato", "Você repara nas coisas. Isso ninguém ensina direito."),
      N("Ele tirou um pedaço de capim da boca e ficou um tempo olhando o morro, calado. Você entendeu que a aula tinha acabado."),
      L("nonato", "Descansa um pouco hoje. Cansado é diferente de morrendo. A gente cuida.")
    ] }
  });

  beats.push(dinner(8, [
    N("Seu pai mastigava devagar, com os olhos no prato."),
    { speaker: "pai", text: "O Nonato te deu conversa hoje?" },
    N("Você confirmou com a cabeça."),
    { speaker: "rafael", text: "Deixa o Acvi, pai. Ele tá aprendendo a olhar pro céu." },
    P("O Nonato sabe de chuva. De conta, não sabe nada.",
      "O Nonato sabe de chuva. Conta é outra história.",
      "O Nonato entende de chuva. E de bicho, pelo jeito."),
    { speaker: "mae", text: "Olhar pro céu também é trabalho, meu bem." }
  ]));

  // ---- Day 9: the storm ----

  beats.push(brief(9,
    "O céu estava limpo ao amanhecer, mas ao sul uma faixa de nuvem cinza começava a aparecer por cima do morro. Seu pai olhou pra ela e ficou calado um tempo.",
    [],
    "Bruna já ia pro campo, com o chapéu na mão e os olhos no céu do sul."
  ));

  // Lunch: the warning is offered only if Acvi saw the sky this morning (storm_seen).
  // The beat is skipped after 13:00, so a player still busy at noon loses the offer.
  beats.push({
    id: "d9_lunch", day: 9, at: 720, by: 780,
    cut: HOUSE_CUT, stage: SEATS,
    scene: { lines: [
      N("A cozinha estava abafada, com o fogão aceso desde cedo. Seu pai almoçava com o chapéu no encosto da cadeira, olhando pela janela."),
      L("mae", "Come bem, meu bem. O dia ainda vai longo."),
      NW(flag("storm_seen"), "Você lembrou da faixa de nuvem que tinha visto de manhã, baixa e escura por cima do morro."),
      { choices: [
        { text: "Avisar: 'Pai, o vento virou e as nuvens do sul estão baixas. Acho que vem chuva à tarde.'",
          effects: { autoestima: 4, aprovacao: 2 }, flags: ["warned_storm"], skill: "observacao",
          run: function () { Story.addNote("Avisei meu pai que a chuva vinha à tarde."); } },
        { text: "Ficar quieto e continuar comendo.",
          effects: { autoestima: -2 }, flags: ["silent_storm"],
          run: function () { Story.addNote("Vi a nuvem escura e não falei nada."); } }
      ], when: flag("storm_seen") },
      NW(not(flag("storm_seen")), "Você almoçou sem reparar no céu. Lá fora, a luz ainda parecia de dia comum."),
      LW(flag("warned_storm"), "pai", "Hum. Vou olhar isso depois do almoço."),
      LW(flag("warned_storm"), "mae", "Você tá atento, filho. Gosto de ver isso."),
      NW(flag("silent_storm"), "Você olhou o prato e comeu devagar. A faixa escura continuava lá no morro, e ninguém falou dela."),
      N("Quando o prato ficou vazio, seu pai levantou sem dizer nada e foi até o pátio olhar o céu de perto.")
    ] }
  });

  // The storm, in the barn at 14:00. The hay outcome depends on the warning.
  // Skipped after 17:00, when the storm is over.
  beats.push({
    id: "d9_storm", day: 9, at: 840, by: 1020,
    cut: { map: "celeiro", x: 200, y: 220 },
    stage: [
      ["pai", "celeiro", "pai_barn"],
      ["rafael", "celeiro", "rafael_barn"],
      ["bruna", "celeiro", "bruna_loft"]
    ],
    scene: { lines: [
      { speaker: "", text: "O trovão veio antes da chuva, longo e seco, como uma carroça de pedra rolando lá em cima.",
        run: function () { S.Audio.play("thunder"); } },
      N("Em um minuto, a água batia no telhado do celeiro com tanta força que você mal ouvia a própria voz. A palha estava empilhada no fundo, longe da porta."),
      { speaker: "pai", when: flag("warned_storm"), text: "Você avisou. Ainda bem. Segura a outra ponta da lona!",
        run: function () {
          Story.setFlag("hay_saved");
          Story.addNote("A palha ficou seca porque eu avisei.");
        } },
      NW(flag("warned_storm"), "Seu pai já tinha a lona nas mãos. Não olhou pra você. Só apontou pro canto onde a palha estava mais alta."),
      { speaker: "pai", when: not(flag("warned_storm")), text: "Ninguém viu isso vindo? Pega a lona! Não fica parado!",
        run: function () { Story.setFlag("hay_soaked"); } },
      NW(not(flag("warned_storm")), "A chuva pegou a palha sem cobertura. Quando vocês puxaram a lona, o chão de terra já estava encharcado e a água escorria pelos fardos."),
      LW(flag("silent_storm"), "nonato", "Você viu o céu, menino. Eu vi você olhando pra ele e ficando quieto."),
      LW(flag("warned_storm"), "bruna", "Pelo menos a gente chegou a tempo."),
      NW(flag("warned_storm"), "Quando a chuva passou, a palha estava seca e cheirava a feno. Seu pai ficou um tempo olhando pro teto, sem dizer nada."),
      NW(not(flag("warned_storm")), "Quando a chuva passou, a palha tinha a cor da terra molhada. Ninguém falou nada no caminho de volta.")
    ] }
  });

  beats.push(dinner(9, [
    N("O jantar foi curto. Lá fora, a chuva ainda escorria pelas calhas e pingava no tanque de lavar roupa."),
    LW(flag("warned_storm"), "tiago", "Foi o Acvi que viu a nuvem primeiro, pai."),
    PW(flag("warned_storm"),
      "Hum. Ele viu. Podia ter falado antes.",
      "Hum. Ele viu.",
      "Hum. Ele viu. Bom."),
    LW(not(flag("warned_storm")), "rafael", "Ninguém viu aquilo vindo, né? Eu tava olhando pro lado errado."),
    L("tiago", "Eu cheguei da lenha quando a chuva começou."),
    L("mae", "Deixa, Joaquim. A palha ainda tá lá, a gente dá um jeito."),
    L("mae", "Come mais um pouco, filho. Foi um dia comprido.")
  ]));

  // ---- The kitchen talk with Dona Cida (played by talkCida in story.js, once a day) ----

  // The branch is kept in a local variable. A flag would carry over to the next talk.
  var talk = { honest: false };

  Story.setScene("cidaTalk", { lines: [
    { speaker: "mae", text: "Senta aqui, meu bem. Deixa eu ver essa cara.",
      run: function () {
        talk.honest = false;
        Story.setFlag("cida_talk_d" + Story.stats().day);     // Day 11 reads this
      } },
    N("Ela empurrou uma caneca de café com leite na sua direção e ficou te olhando, do jeito que olhava pra massa de pão que ainda não tinha crescido."),
    { speaker: "mae", text: "Tá cansado, né?" },
    { choices: [
      { text: "Tô sim, mãe. Eu tento, mas nada sai do jeito que o pai quer.",
        effects: { autoestima: 2 }, flags: ["cida_honest"],
        run: function () { talk.honest = true; } },
      { text: "Tô bem, mãe. Só queria sentar um pouco.",
        run: function () { talk.honest = false; } }
    ] },
    { speaker: "mae", when: function () { return talk.honest; }, text: "Eu sei, filho. Eu sei." },
    { speaker: "mae", when: function () { return talk.honest; }, text: "Você não precisa ser igual a ninguém aqui." },
    { speaker: "mae", when: function () { return !talk.honest; }, text: "Seu pai fala assim porque se preocupa, meu bem." },
    NW(function () { return talk.honest; }, "Ela segurou sua mão por cima da mesa, e você deixou."),
    { speaker: "mae", text: "Vai, toma o café antes que esfrie." }
  ] });

  Story.addBeats(beats);
})(window.Semente);
