/* Semente Tardia - scripted story, Days 17-19 (story_scenes_3b.js).
 *
 * Load after story_scenes_3.js, which provides S.SceneKit.morning and taskLine.
 * Day 20 and the festa are in story_scenes_3c.js.
 *
 *   Day 17  The morning after the barn night. The outcome depends on Nuvem.
 *           Saved: the father is pleased. Lost: he is unusually soft, and the
 *           task count is left out so his tone is not undercut.
 *           Dinner 3: Dona Cida takes Acvi's side when he was honest on Day 7.
 *   Day 18  The festa is tomorrow. 16:00: the family hangs the bunting, and the
 *           father says "Hum. Ficou reto." 18:00: Bolota under the mango tree.
 *   Day 19  Rafael admits he struggled as a beginner too (once). Dinner: Bruna
 *           plans to bring her camera to the festa.
 *
 * Flags read: nuvem_saved, nuvem_lost, honest_dinner, pai_talk_done,
 *   night_pride and honest_night (Day 14 choices).
 * Flags set: dinner3_honest, dinner3_quiet, rafael_admitted.
 * No strings.js keys are needed: the text is written in the scene.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  if (!S.Story || !S.SceneKit || !S.SceneKit.morning || !S.SceneKit.taskLine) {
    throw new Error("[Semente] story_scenes_3b.js needs story_scenes_3.js loaded first");
  }

  var Story = S.Story;
  var K = S.SceneKit;
  var N = K.N, L = K.L, P = K.P, flag = K.flag, not = K.not;
  var dinner = K.dinner, YARD = K.YARD, YARD_CUT = K.YARD_CUT;
  var beats = [];

  // ---- Helpers ----

  // Both conditions must hold.
  function and(a, b) {
    return function () { return a() && b(); };
  }

  // Narration and speech that only show when the condition holds.
  function NW(when, text) {
    return { speaker: "", text: text, when: when };
  }

  function LW(when, who, text) {
    return { speaker: who, text: text, when: when };
  }

  // ---- Day 17: the morning after the barn night ----

  beats.push({
    id: "brief_d17", day: 17, at: 360, by: 600,
    cut: YARD_CUT, stage: YARD,
    scene: { lines: [
      N("O pátio estava molhado de orvalho. Seu pai esperava perto do portão, com o chapéu na mão. Ele não gritou pra começar o dia, como fazia sempre."),

      // Nuvem survived the night.
      LW(flag("nuvem_saved"), "pai", "A Nuvem comeu de manhã cedo. Eu fui ver com os meus olhos."),
      { speaker: "pai", when: flag("nuvem_saved"), text: "Hum. Não ficou ruim.",
        run: function () { Story.effect({ aprovacao: 2 }); } },
      K.taskLine(flag("nuvem_saved")),

      // Nuvem was lost. No task count here, so the father's softness stays intact.
      NW(flag("nuvem_lost"), "Você ficou no pátio, olhando pro celeiro, sem coragem de entrar. Seu pai demorou pra falar, e quando falou a voz saiu mais baixa do que você já tinha ouvido."),
      LW(flag("nuvem_lost"), "pai", "A Nuvem não aguentou a noite, Acvi."),
      LW(flag("nuvem_lost"), "acvi", "Eu juro que tentei, pai."),
      LW(flag("nuvem_lost"), "pai", "Eu sei que você tentou."),
      LW(flag("nuvem_lost"), "pai", "Você fez o que dava pra fazer."),
      LW(flag("nuvem_lost"), "pai", "Hoje a gente faz o de sempre. Com calma."),

      // Both branches: the pond talk from Day 15.
      LW(flag("pai_talk_done"), "pai", "E o que eu falei no açude, fica entre a gente."),

      N("Bruna e Tiago já estavam saindo pro campo. Rafael passou por você sem olhar, a caminho do curral.")
    ] }
  });

  // ---- Dinner 3 ----

  beats.push(dinner(17, [
    N("O jantar foi de caldo de mandioca, quente e com pouco sal. A colher batia no prato mais alto do que devia."),
    LW(flag("nuvem_saved"), "tiago", "Ela comeu, Acvi! Eu passei no celeiro e o cocho tava quase vazio."),
    NW(flag("nuvem_lost"), "Ninguém tocou no nome da Nuvem. Ninguém quis ser o primeiro a falar."),
    LW(flag("nuvem_saved"), "pai", "Ela tá de pé. Isso já é alguma coisa."),
    N("Seu pai comia devagar, sem levantar os olhos do prato."),
    { choices: [
      { text: "Eu fiz o que consegui, pai.",
        effects: { autoestima: 4 }, flags: ["dinner3_honest"],
        run: function () { Story.addNote("Disse ao meu pai que fiz o que consegui pela Nuvem."); } },
      { text: "Não quero falar disso agora.",
        effects: { autoestima: -1 }, flags: ["dinner3_quiet"] }
    ] },
    LW(flag("dinner3_honest"), "pai", "Hum."),
    LW(flag("dinner3_quiet"), "pai", "Então come."),
    LW(and(flag("nuvem_saved"), flag("night_pride")), "pai", "Você falou que ia cuidar dela sozinho. E cuidou."),
    LW(and(flag("nuvem_saved"), flag("honest_night")), "pai", "Você falou que ia tentar. Tentou mesmo."),
    LW(flag("honest_dinner"), "mae", "Ele fez o que pôde, Joaquim. Ficou a noite inteira no celeiro, sozinho com ela. Eu vi a cara dele quando chegou."),
    LW(flag("honest_dinner"), "mae", "Chega por hoje. Ele já fez mais do que muita gente faria."),
    LW(not(flag("honest_dinner")), "mae", "Joaquim, chega por hoje. Todo mundo tá cansado."),
    LW(not(flag("honest_dinner")), "mae", "Come, meu bem. Come um pouco de pão."),
    N("Depois do jantar, você ficou um tempo na pia, lavando a caneca. Dona Cida passou por trás de você e apertou seu ombro, sem dizer nada."),
    L("mae", "Dorme cedo hoje, filho. Você merece descansar.")
  ]));

  // ---- Day 18: the festa is tomorrow ----

  beats.push(K.morning(18,
    "A madrugada tinha sido fria, e o pátio já estava cheio de movimento. Seu pai andava de um lado pro outro, olhando o céu.",
    "Amanhã é a festa. Quero a casa arrumada e a horta limpa antes do almoço.",
    "Bruna passou com uma cesta de milho, rindo de alguma coisa com o Tiago."
  ));

  // 16:00: the family hangs the bunting between the house and the barn.
  beats.push({
    id: "d18_prep", day: 18, at: 960, by: 1080,
    cut: { map: "patio", anchor: "festa_acvi" },
    stage: [
      ["mae", "patio", "festa_mae"],
      ["tiago", "patio", "festa_tiago"],
      ["rafael", "patio", "festa_rafael"],
      ["bruna", "patio", "festa_bruna"],
      ["pai", "patio", "festa_pai"]
    ],
    scene: { lines: [
      N("A tarde estava quente, e o pátio já tinha as mesas de madeira encostadas na parede do celeiro. Dona Cida amarrava bandeirinhas numa corda esticada entre a casa e o celeiro."),
      L("mae", "Acvi, vem me ajudar, meu bem. Segura essa ponta enquanto eu dou o nó."),
      N("Você segurou a corda. Tiago passava com um banco no ombro, e Rafael arrastava uma mesa pesada, reclamando baixinho."),
      L("tiago", "Essa mesa pesa mais que um bezerro, Rafael."),
      L("rafael", "Cala a boca e segura do outro lado."),
      L("bruna", "Você tá com cara de quem trabalhou o dia inteiro, Acvi."),
      L("acvi", "Trabalhei mesmo."),
      L("bruna", "Dá pra ver. Mas as bandeirinhas tão ficando retas. Isso conta."),
      N("Seu pai parou perto da corda e olhou a fileira de bandeirinhas de cima a baixo. Demorou mais do que devia pra falar."),
      { speaker: "pai", text: "Hum. Ficou reto.",
        run: function () {
          Story.effect({ aprovacao: 2, autoestima: 1 });
          Story.addNote("Meu pai disse que as bandeirinhas ficaram retas.");
        } },
      L("mae", "Viu, Joaquim? O menino tem mão boa."),
      N("Você ficou um tempo ali, com a corda ainda na mão, sentindo o sol nas costas. Não lembrava a última vez que alguém tinha reparado em alguma coisa que você fez.")
    ] }
  });

  // 18:00: time with Bolota under the mango tree, as the light goes.
  beats.push({
    id: "d18_bolota", day: 18, at: 1080, by: 1125,
    cut: { map: "acude", anchor: "acvi_sit" },
    scene: { lines: [
      N("O sol estava baixo, e a água do açude tinha virado cor de laranja. Bolota estava deitado na beira da lama seca, com o rabo batendo devagar no chão."),
      N("Você sentou debaixo da mangueira. Ele se levantou, veio trotando e encostou a cabeça no seu joelho, com as orelhas caídas."),
      { speaker: "bolota", text: "Au." },
      N("Você passou a mão no pelo dele, do pescoço até o rabo, bem devagar. Ficou ali até a luz sumir atrás do morro, e pela primeira vez na semana não pensou em tarefa nenhuma."),
      { speaker: "", text: "Bolota suspirou e fechou os olhos.",
        run: function () {
          Story.effect({ autoestima: 3 });
          Story.addNote("Fiquei com o Bolota debaixo da mangueira até o sol sumir.");
        } }
    ] }
  });

  beats.push(dinner(18, [
    N("A cozinha cheirava a carne de porco assada e a bolo de milho. Ninguém estava sentado direito, porque metade da família ainda pensava na festa."),
    L("rafael", "Vai ter comida boa amanhã, pelo menos."),
    L("tiago", "Eu quero o doce da mãe. Discurso eu não quero."),
    P("Amanhã ninguém se atrasa.", "Amanhã a gente vê como fica.", "Hum. Amanhã vai ser um bom dia."),
    L("mae", "Come, meu bem. Amanhã você precisa estar de pé cedo.")
  ]));

  // ---- Day 19: the last working day before the festa ----

  beats.push(K.morning(19,
    "O céu estava limpo e azul, sem nenhuma nuvem. Seu pai olhou pra cima e balançou a cabeça devagar, como quem aprova o tempo.",
    "Amanhã é a festa. Hoje ainda é trabalho.",
    "Dona Cida já tinha levado o café pra mesa de fora, e o cheiro de pão subia até a cerca."
  ));

  // 14:00: Rafael, in the vegetable garden, admits he was a beginner too. Said once.
  beats.push({
    id: "d19_rafael", day: 19, at: 840, by: 1020,
    cut: { map: "campo", x: 232, y: 124 },
    stage: [["rafael", "campo", "rafael_horta"]],
    scene: { lines: [
      N("Rafael estava de cócoras perto da horta, arrancando mato da fileira de cenoura. Tinha tirado a camisa vermelha e ficado só de regata, suado do sol. Quando você chegou, não levantou o olhar."),
      L("rafael", "Vai ficar parado aí ou vai pegar a enxada?"),
      L("acvi", "Você nunca fala nada de bom sobre mim."),
      L("rafael", "Porque você fica com cara de quem pede desculpa antes de errar."),
      N("Ele parou de arrancar o mato e ficou olhando a terra, com as mãos sujas penduradas nos joelhos."),
      { speaker: "rafael", text: "Eu também errei muito quando comecei. Só ninguém viu.",
        run: function () {
          Story.effect({ autoestima: 3 });
          Story.setFlag("rafael_admitted");
          Story.addNote("O Rafael disse que também errou muito quando começou.");
        } },
      L("rafael", "Derrubei um balde de leite inteiro no chão do celeiro, com o pai do lado. Ele não falou nada. Só pegou outro balde e mandou eu terminar."),
      L("acvi", "Você nunca me contou isso."),
      L("rafael", "Eu não conto nada, Acvi. Você já reparou?"),
      N("Ele deu um sorriso curto, do tipo que some antes de chegar aos olhos, e voltou pro mato."),
      L("rafael", "Vai pegar a enxada. Essa cenoura não se arranca sozinha.")
    ] }
  });

  beats.push(dinner(19, [
    N("O jantar foi simples: sopa de feijão e pão quente. Todo mundo estava cansado, mas ninguém queria ser o primeiro a ir dormir."),
    L("bruna", "Eu vou levar a câmera amanhã. Ninguém vai se importar, né?"),
    L("tiago", "Leva, Bruna. Tira foto do velho dançando."),
    L("mae", "Tiago, respeita seu pai."),
    L("rafael", "Ele não dança, Tiago. Ele mexe o pé."),
    N("Seu pai riu. Foi curto, quase sem som, mas você viu."),
    P("Amanhã eu quero todo mundo de pé às seis.", "Amanhã todo mundo acorda cedo. Vai dormir.", "Hum. Amanhã vai ser bom."),
    L("mae", "Vai dormir cedo, filho. Amanhã é o seu dia também.")
  ]));

  Story.addBeats(beats);
})(window.Semente);
