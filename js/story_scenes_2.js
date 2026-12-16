/* Semente Tardia - scripted story, Days 10-14 (story_scenes_2.js).
 *
 * Load after story_scenes_1b.js. Uses S.SceneKit (story_scenes_1.js) and the
 * public S.Story API (story.js). Beats are added in day order:
 *   Day 10  briefing; the hay at 08:00 in the barn (warned or soaked); dinner
 *   Day 11  briefing; Dinner 2, the key dinner, with one choice. Dona Cida steps
 *           in when Acvi talked with her that day (cida_talk_d11)
 *   Day 12  briefing; Bruna's confession in the barn at 17:00, with a choice; dinner
 *   Day 13  briefing; Nuvem's barn scene, which plays once Acvi has observed her;
 *           dinner, where the father says the talk is for the morning
 *   Day 14  briefing with the "até sexta" line; dinner with a choice; the first
 *           barn night, where Seu Nonato gives his advice
 *
 * The barn night starts by itself after dinner time on Days 14-16 (story.js).
 *
 * Flags set here: honest_hay, promised_festa, honest_festa, bruna_confided,
 * bruna_listened, bruna_shared, night_pride, honest_night.
 * Flags read here: warned_storm (Day 9), cida_talk_d11 (kitchen talk on Day 11),
 * nuvem_noticed (Observar on Nuvem, set in story.js).
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  if (!S.Story || !S.SceneKit) {
    throw new Error("[Semente] story_scenes_2.js needs story.js and story_scenes_1.js loaded first");
  }

  var Story = S.Story;
  var K = S.SceneKit;
  var N = K.N, L = K.L, P = K.P, flag = K.flag, not = K.not, dinner = K.dinner;
  var beats = [];

  // Conditional lines, same shape as in story_scenes_1b.js.
  function and(a, b) {
    return function () { return a() && b(); };
  }

  function NW(when, text) {
    return { speaker: "", text: text, when: when };
  }

  function LW(when, who, text) {
    return { speaker: who, text: text, when: when };
  }

  // Camera cuts: Acvi fades out, is moved here, and fades back in.
  var BARN_CUT = { map: "celeiro", x: 200, y: 220 };    // open floor in the barn
  var LOFT_CUT = { map: "celeiro", x: 328, y: 60 };     // just below Bruna's spot

  // ---- Day 10: the hay ----

  beats.push(K.briefing(10));

  beats.push({
    id: "d10_hay", day: 10, at: 480, by: 900,
    cut: BARN_CUT, stage: [["pai", "celeiro", "pai_barn"]],
    scene: { lines: [
      N("Cedo, o celeiro ainda tinha cheiro de chuva. A lona estava dobrada no chão, e os fardos formavam uma parede no fundo."),
      NW(flag("warned_storm"), "A palha estava seca e cheirava a campo. Seu pai passou a mão por um fardo, devagar, como quem confere uma coisa valiosa."),
      NW(not(flag("warned_storm")), "A palha do canto estava escura e pesada. A água ainda escorria pelos fardos, e o cheiro de mofo subia até a porta."),
      LW(flag("warned_storm"), "pai", "Você avisou ontem, e a palha tá seca. Eu ouvi."),
      { speaker: "pai", when: flag("warned_storm"), text: "Obrigado.",
        run: function () { Story.effect({ autoestima: 3, aprovacao: 2 }); } },
      NW(flag("warned_storm"), "Ele falou sem olhar pra você, e pareceu pesar a palavra antes de soltar."),
      LW(flag("warned_storm"), "pai", "Não espera que isso vire costume."),
      LW(not(flag("warned_storm")), "pai", "Três fardos. Três fardos de feno, Acvi. Quem vai dar comida pras vacas no inverno?"),
      LW(not(flag("warned_storm")), "pai", "Você viu aquela nuvem ontem. Eu vi você olhando pra ela."),
      { speaker: "pai", when: not(flag("warned_storm")), text: "E ficou calado. Por quê?",
        run: function () { Story.effect({ aprovacao: -3 }); } },
      { when: not(flag("warned_storm")), choices: [
        { text: "Desculpa, pai. Eu juro que tentei.",
          effects: { autoestima: -2 },
          run: function () { Story.addNote("Pedi desculpa pro meu pai pelo feno."); } },
        { text: "Eu vi, pai. Mas não sabia se você ia me ouvir.",
          effects: { autoestima: 2, aprovacao: -2 }, flags: ["honest_hay"],
          run: function () { Story.addNote("Disse ao meu pai que tinha visto a nuvem e não sabia se ele ia me ouvir."); } }
      ] },
      LW(flag("honest_hay"), "pai", "Ouvir eu ouvi. Agora fica na sua, que eu ainda tenho a fazenda inteira pra olhar."),
      LW(and(not(flag("warned_storm")), not(flag("honest_hay"))), "pai", "Desculpa não enche o cocho."),
      N("Ele saiu do celeiro sem olhar pra trás. A lona ficou no chão, dobrada do jeito que alguém tinha deixado.")
    ] }
  });

  beats.push(dinner(10, [
    N("O jantar foi de feijão e torresmo. Seu pai não tocou no torresmo, e Dona Cida empurrou o prato dele pra mais perto sem falar nada."),
    P("Feno de fora custa caro. Amanhã eu vejo quanto.",
      "Amanhã a gente vê o feno. Come.",
      "Hum. A gente dá um jeito no feno. Come."),
    LW(flag("warned_storm"), "rafael", "Eu não sabia que você tinha olho pra tempo, Acvi."),
    LW(flag("honest_hay"), "bruna", "Ele falou a verdade, pai. Isso conta."),
    L("mae", "Come um pouco de torresmo, meu bem. Amanhã é outro dia.")
  ]));

  // ---- Day 11: Dinner 2 ----

  beats.push(K.briefing(11));

  beats.push(dinner(11, [
    N("O arroz de carreteiro estava na travessa, mas ninguém tinha servido ainda. Seu pai olhava pra comida como quem confere uma conta."),
    P("Você levou o dia inteiro pra fazer a metade do que o Tiago faz antes do café.",
      "Mais um dia de tarefa e de conta. Vamos ver no fim da semana.",
      "Hum. Você tá andando. Continua assim."),
    LW(not(flag("warned_storm")), "pai", "Três fardos perdidos. Dinheiro que não volta com desculpa."),
    L("bruna", "Ele trabalhou o dia inteiro, pai. Deixa ele comer."),
    L("pai", "E aí, Acvi? Você acha que dá conta até a festa?"),
    { choices: [
      { text: "Dou conta, pai. Pode deixar comigo.",
        effects: { aprovacao: 2, autoestima: -2 }, flags: ["promised_festa"],
        run: function () { Story.addNote("Prometi ao meu pai que daria conta até a festa."); } },
      { text: "Não sei, pai. Mas eu não vou desistir.",
        effects: { autoestima: 3 }, flags: ["honest_festa"],
        run: function () { Story.addNote("Disse ao meu pai que não sabia se dava conta, mas não ia desistir."); } }
    ] },
    LW(flag("promised_festa"), "pai", "Então prova. Faltam dez dias."),
    LW(flag("honest_festa"), "pai", "Hum. Isso eu prefiro ouvir."),
    LW(flag("cida_talk_d11"), "mae", "Chega, Joaquim."),
    LW(flag("cida_talk_d11"), "mae", "O menino tá cansado. Você também tá, e não é só de lavoura."),
    LW(not(flag("cida_talk_d11")), "mae", "Joaquim, por favor. Come, depois a gente conversa."),
    NW(not(flag("cida_talk_d11")), "Dona Cida empurrou a travessa pro meio da mesa e não falou mais nada."),
    N("Seu pai levantou sem terminar o prato. Na porta, ele parou um segundo perto da sua cadeira, e você achou que ele ia falar. Ele não falou.")
  ]));

  // ---- Day 12: Bruna in the barn ----

  beats.push(K.briefing(12));

  // 17:00, after the day's work. The cut takes Acvi to the barn, where Bruna waits.
  beats.push({
    id: "d12_bruna", day: 12, at: 1020, by: 1120,
    cut: LOFT_CUT, stage: [["bruna", "celeiro", "bruna_loft"]],
    scene: { lines: [
      N("A palha estava quente, e o sol passava pelas frestas do telhado em listras. Bruna estava sentada entre os dois fardos, com uma câmera antiga no colo, de alça de couro gasta."),
      N("Ela guardou a câmera debaixo da camisa quando te viu."),
      L("acvi", "Eu não sabia que você tinha isso."),
      L("bruna", "Ninguém sabe. Nem o Rafael."),
      L("acvi", "Você tira foto?"),
      L("bruna", "Quando dá. Tirei umas do açude no mês passado. A luz da tarde fica bonita sem ninguém pedir."),
      N("Ela ficou olhando a faixa de luz no chão, e a voz foi baixando."),
      { speaker: "bruna", text: "Todo mundo acha que eu sou boa na colheita. E sou. Colho o campo inteiro em quarenta segundos.",
        run: function () { Story.setFlag("bruna_confided"); } },
      L("bruna", "Ser boa nisso não me faz feliz, Acvi. Só me deixa cansada."),
      L("acvi", "Então por que você continua?"),
      L("bruna", "Porque é isso que a família vê. E porque não sei fazer outra coisa que o pai reconheça."),
      { choices: [
        { text: "Perguntar do que ela gosta de verdade.",
          effects: { autoestima: 3 }, flags: ["bruna_listened"],
          run: function () { Story.addNote("A Bruna me contou que gosta de fotografar."); } },
        { text: "Dizer que eu também acho que faço tudo errado.",
          effects: { autoestima: 2 }, flags: ["bruna_shared"] }
      ] },
      LW(flag("bruna_listened"), "bruna", "Fotografar. Pegar um pedaço da tarde e guardar. Ninguém aqui acha que isso serve pra alguma coisa."),
      LW(flag("bruna_listened"), "bruna", "Você não conta pro Rafael, né?"),
      LW(flag("bruna_listened"), "acvi", "Não conto."),
      LW(flag("bruna_shared"), "bruna", "Você também? Achei que só eu sentia isso."),
      LW(flag("bruna_shared"), "bruna", "Então a gente é dois."),
      N("Vocês ficaram ali, quietos, até o vento da tarde bater na porta do celeiro. Bruna guardou a câmera no bolso da camisa e amarrou a bandana de novo."),
      L("bruna", "Vai, Acvi. Antes que o pai veja a gente parado.")
    ] }
  });

  beats.push(dinner(12, [
    N("A Bruna comeu devagar, sem olhar pra ninguém, com a bandana dobrada no colo."),
    LW(flag("bruna_confided"), "mae", "Essa menina tá cansada, Joaquim. Deixa ela comer em paz."),
    L("rafael", "Vocês dois sumiram à tarde, hein?"),
    L("tiago", "Relaxa, Rafael. Ninguém sumiu de nada."),
    P("Bruna, amanhã você vai pro campo cedo.",
      "Bruna, amanhã a roça espera você.",
      "Hum. Bruna, come direito."),
    L("mae", "Come mais, meu bem. Cabeça cheia não trabalha.")
  ]));

  // ---- Day 13: Nuvem ----

  beats.push(K.briefing(13));

  // Plays once Acvi has observed Nuvem at the pen (flag nuvem_noticed, set in story.js).
  // Seu Nonato had seen the feed untouched that morning and said nothing.
  beats.push({
    id: "d13_nuvem", day: 13, at: 360, by: 1080,
    map: "celeiro", need: flag("nuvem_noticed"),
    stage: [["nonato", "celeiro", "nonato_barn"]],
    scene: { lines: [
      N("A Nuvem estava deitada no feno, com as orelhas caídas e o flanco subindo mais rápido do que devia. O cocho estava cheio de ração, do mesmo jeito que estava de manhã."),
      { speaker: "acvi", text: "Ela não comeu nada, seu Nonato. E o peito tá subindo rápido.",
        run: function () { Story.addNote("Notei que a Nuvem não comeu e respira diferente."); } },
      { speaker: "nonato", text: "Eu vi o cocho cheio de manhã e fiquei quieto. Você foi o primeiro a falar.",
        run: function () { Story.effect({ autoestima: 2 }); } },
      L("nonato", "Isso é de quem presta atenção. Agora conta pro seu pai."),
      L("acvi", "Ele vai querer vender ela, seu Nonato."),
      L("nonato", "Quem decide é ele. Mas quem sabe o que ela precisa é você."),
      N("Você passou a mão no focinho dela. A Nuvem mexeu a orelha, devagar, e a respiração ficou um pouco mais calma."),
      L("nonato", "Amanhã cedo, no pátio. Fala com ele antes que ele fale primeiro.")
    ] }
  });

  beats.push(dinner(13, [
    N("Ninguém falou da Nuvem na mesa. Seu pai comeu quieto, com o caderno de contas ao lado do prato."),
    L("pai", "Amanhã cedo, no pátio, a gente fala da Nuvem."),
    L("rafael", "Eu passei lá de manhã, e ela nem levantou a cabeça."),
    LW(flag("nuvem_noticed"), "tiago", "O Acvi ficou com ela no celeiro. Nem sei se ele comeu."),
    LW(not(flag("nuvem_noticed")), "tiago", "Ela tá quieta no celeiro. Ninguém quer olhar pra ela de perto."),
    L("mae", "Come, meu bem. Esse dia foi comprido.")
  ]));

  // ---- Day 14: the first night ----

  // The father's line from the brief, said in his tone. The night starts by
  // itself after dinner (story.js, update).
  beats.push(K.briefing(14, [
    LW(flag("nuvem_noticed"), "pai", "Você viu a Nuvem antes de todo mundo. O Nonato me contou."),
    LW(not(flag("nuvem_noticed")), "pai", "A Nuvem não comeu ontem à noite. Eu vi o cocho cheio."),
    P("Se ela não melhorar até sexta, vende junto com o resto do lote.",
      "Se ela não melhorar até sexta, vende junto com o resto do lote.",
      "Se ela não melhorar até sexta, vende junto com o resto do lote. Mas eu espero que não precise."),
    L("acvi", "Ela ainda tá viva, pai."),
    L("pai", "E eu não tenho dinheiro pra sustentar uma ovelha que não come.")
  ]));

  beats.push(dinner(14, [
    N("O jantar foi cedo, com o feijão ainda quente. Ninguém tinha falado da Nuvem desde a manhã."),
    L("mae", "E a Nuvem, filho? Ela comeu alguma coisa?"),
    N("Você olhou pro prato. A Nuvem tinha ficado na sua cabeça o dia inteiro."),
    { choices: [
      { text: "Eu quero cuidar dela, pai. Deixa comigo.",
        effects: { aprovacao: 2, autoestima: -2 }, flags: ["night_pride"],
        run: function () { Story.addNote("Disse ao meu pai que ia cuidar da Nuvem sozinho."); } },
      { text: "Eu não sei se consigo, pai. Mas quero tentar.",
        effects: { autoestima: 3 }, flags: ["honest_night"],
        run: function () { Story.addNote("Disse ao meu pai que não sabia se ia conseguir, mas ia tentar."); } }
    ] },
    LW(flag("night_pride"), "pai", "Então prova. Hoje à noite eu quero ver o que você faz."),
    LW(flag("honest_night"), "pai", "Hum. Pelo menos não promete o que não sabe fazer."),
    LW(flag("night_pride"), "mae", "Vai com calma, filho. Cuidar de bicho não é corrida."),
    LW(flag("honest_night"), "mae", "Isso, meu bem. Assim a gente aguenta junto."),
    L("mae", "Leva essa caneca pro celeiro. Vai esfriar no caminho, mas é o que tem.")
  ]));

  // The first night, in the barn. Seu Nonato sets the pace before the session.
  beats.push({
    id: "d14_night_barn", day: 14, at: 1140, by: 1380,
    map: "celeiro", need: function () { return Story.stats().night; },
    stage: [["nonato", "celeiro", "nonato_barn"]],
    scene: { lines: [
      N("O celeiro estava escuro, com só a lamparina pendurada na trave. Quando você entrou, a Nuvem se mexeu no feno, e a respiração dela parecia mais curta do que de manhã."),
      L("nonato", "Não corre, menino. Quando ela tá assustada, a pressa piora tudo."),
      L("acvi", "Eu não sei o que fazer, seu Nonato."),
      L("nonato", "Ninguém sabe de primeira. Você senta, respira devagar e deixa ela te achar."),
      L("nonato", "Ela sente o seu ritmo antes de sentir qualquer outra coisa."),
      L("acvi", "E o remédio?"),
      L("nonato", "Remédio é depois. Primeiro ela tem que confiar em você."),
      N("Ele se levantou devagar, apoiado na bengala, e foi encostar na parede do outro lado. De lá, olhou pra Nuvem e depois pra você."),
      L("nonato", "Eu fico por perto. Mas quem cuida é você.")
    ] }
  });

  Story.addBeats(beats);
})(window.Semente);
