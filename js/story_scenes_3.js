/* Semente Tardia - scripted story, Days 15-16 (story_scenes_3.js, part 1 of 3).
 *
 * Load after story_scenes_2.js. Days 17-19 are in story_scenes_3b.js, and
 * Day 20 and the festa are in story_scenes_3c.js.
 *
 *   Day 15  briefing; dusk at the pond, where Seu Joaquim admits his fear
 *           (pai_talk_done on an honest answer); dinner; Rafael's rushed attempt
 *           in the pen (careRafael, scripted, no score), right after dinner
 *   Day 16  briefing ("Hoje é sexta"); dinner, where Rafael admits his attempt made
 *           things worse; Seu Nonato in the barn, right after dinner
 *
 * Both barn scenes start at 19:00, right after dinner. story.js starts the barn
 * night after the beats of that hour, so Acvi is already in the barn when it begins.
 *
 * Flags set here: pai_talk_done, rafael_tried.
 * Adds S.SceneKit.taskLine and S.SceneKit.morning for the later files.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  if (!S.Story || !S.SceneKit) {
    throw new Error("[Semente] story_scenes_3.js needs story.js and story_scenes_1.js loaded first");
  }

  var Story = S.Story;
  var K = S.SceneKit;
  var N = K.N, L = K.L, flag = K.flag, not = K.not, dinner = K.dinner;
  var YARD = K.YARD, YARD_CUT = K.YARD_CUT;
  var WORDS = ["nenhuma", "uma", "duas", "três", "quatro", "cinco", "seis", "sete", "oito"];
  var beats = [];

  // ---- Helpers ----

  function NW(when, text) {
    return { speaker: "", text: text, when: when };
  }

  function LW(when, who, text) {
    return { speaker: who, text: text, when: when };
  }

  // Seu Joaquim's task count, in his tone. Same wording as the earlier briefings.
  function taskLine(when) {
    return {
      speaker: "pai",
      when: when,
      text: function () {
        var k = WORDS[Story.tasks().length] || "";
        var t = Story.tone();
        if (t === "sharp") return "Hoje são " + k + " tarefas. Não quero desculpa.";
        if (t === "warm") return "Hum. Ontem não ficou ruim. Hoje são " + k + " tarefas.";
        return "Hoje são " + k + " tarefas. Confere a lista.";
      }
    };
  }

  // The 06:00 briefing in the yard: an opening, the father's line, the task count, a closing.
  function morning(day, intro, opener, outro) {
    return {
      id: "brief_d" + day, day: day, at: 360, by: 600,
      cut: YARD_CUT, stage: YARD,
      scene: { lines: [N(intro), L("pai", opener), taskLine(), N(outro)] }
    };
  }

  K.taskLine = taskLine;
  K.morning = morning;

  // The short scene after Rafael's attempt. Plays once the minigame is closed.
  function afterRafaelAttempt() {
    S.Dialogue.play({ lines: [
      N("Rafael saiu do cercado com a camisa colada no corpo e as mãos tremendo. Não olhou pra você."),
      L("rafael", "Ela ficou pior. Eu não entendo."),
      L("acvi", "Você foi rápido demais. Ela sentiu a pressa antes de qualquer coisa."),
      L("rafael", "Pressa? Eu tava só tentando, Acvi."),
      N("Ele largou o balde no chão de terra e saiu pela porta do celeiro, batendo com mais força do que precisava.")
    ] }, {});
  }

  // ---- Day 15 ----

  beats.push(morning(15,
    "No pátio, o céu estava limpo e o ar já cheirava a poeira. Seu pai não levantou os olhos do caderno quando você chegou.",
    "A Nuvem continua fraca. Hoje à noite você cuida dela no celeiro.",
    "Rafael já estava no curral, com a camisa vermelha e o chapéu de palha."
  ));

  // Dusk at the pond. Honest answers set pai_talk_done, which the best ending needs.
  beats.push({
    id: "d15_pond", day: 15, at: 1080, by: 1125,
    cut: { map: "acude", anchor: "acvi_pond" },
    stage: [["pai", "acude", "pai_pond"]],
    scene: { lines: [
      N("O sol já estava baixo, e a água do açude tinha a cor de cobre. Você estava sentado na beira da lama seca, com o caderno no colo, sem escrever nada."),
      N("Seu pai veio pelo caminho de terra, sem chapéu. Parou a uns passos de você e ficou olhando a água."),
      L("pai", "O Tiago me disse que você tá aqui desde o almoço."),
      L("acvi", "Eu só tava olhando o açude, pai."),
      L("pai", "Hum."),
      N("Ele sentou numa pedra baixa do outro lado do caminho e passou a mão na nuca, como quem não sabe onde pôr as mãos."),
      L("pai", "Meu pai nunca me disse que eu tava bom. Nem uma vez."),
      L("pai", "Trabalhei do nascer ao sol, igual você. Achei que era assim que se fazia homem."),
      L("pai", "Achei que, se eu não elogiasse, o menino ia se esforçar mais."),
      N("Um sapo pulou da beira pra dentro da água. As ondas chegaram até a sua bota e voltaram devagar."),
      L("pai", "Eu tenho medo, Acvi. A conta fecha no vermelho todo ano. Se a terra cair nas mãos de quem não tá pronto, eu não sei o que vai ser dessa família."),
      { choices: [
        { text: "Eu também tenho medo, pai. Medo de não dar conta da terra.",
          effects: { autoestima: 4, aprovacao: 3 }, flags: ["pai_talk_done"],
          run: function () { Story.addNote("Contei ao meu pai que também tenho medo de não dar conta."); } },
        { text: "Eu sinto falta de ouvir que sou bom, pai. Desde pequeno.",
          effects: { autoestima: 3, aprovacao: 2 }, flags: ["pai_talk_done"],
          run: function () { Story.addNote("Disse ao meu pai que sinto falta de ouvir que sou bom."); } },
        { text: "Tá tudo bem, pai. Eu volto pro trabalho.",
          effects: { aprovacao: -2 } }
      ] },
      LW(flag("pai_talk_done"), "pai", "Hum. Então a gente tem medo do mesmo jeito."),
      NW(flag("pai_talk_done"), "Ele ficou um tempo olhando a água. Depois levantou devagar, bateu a poeira da calça e foi embora pelo caminho de terra, mais devagar do que tinha vindo."),
      LW(not(flag("pai_talk_done")), "pai", "Hum. Então tá."),
      NW(not(flag("pai_talk_done")), "Ele levantou sem olhar pra trás e foi embora pelo caminho de terra.")
    ] }
  });

  beats.push(dinner(15, [
    N("O jantar foi cedo e calado. Seu pai comia devagar, com a colher ao lado da faca, do jeito que fazia quando não queria conversa."),
    L("tiago", "A Nuvem melhorou, Acvi? Você passou o dia olhando pra ela."),
    L("acvi", "Ela não comeu nada, Tiago."),
    L("mae", "Come, meu bem. Você não come direito desde ontem."),
    LW(flag("pai_talk_done"), "pai", "Faz do seu jeito com ela, Acvi. Não é corrida."),
    LW(not(flag("pai_talk_done")), "pai", "Faz direito com ela. Não quero desculpa amanhã."),
    N("Bruna olhou pra você do outro lado da mesa e fez um gesto pequeno com a cabeça, como quem diz que vai dar certo.")
  ]));

  // Right after dinner, before the barn night starts. Rafael tries once, and it goes badly.
  beats.push({
    id: "d15_rafael", day: 15, at: 1140, by: 1200,
    cut: { map: "celeiro", x: 296, y: 180 },
    stage: [["rafael", "celeiro", "rafael_pen"]],
    scene: { lines: [
      N("Rafael já estava dentro do cercado, com a camisa vermelha colada no corpo e um balde vazio na mão. A Nuvem estava de pé no canto, com as orelhas coladas na cabeça."),
      L("rafael", "Deixa comigo, Acvi. Eu também sei fazer isso."),
      L("acvi", "Rafael, espera... ela tá assustada."),
      L("rafael", "Ela só precisa de um pouco de pulso."),
      N("Ele se abaixou perto dela e estendeu a mão. Os movimentos vinham rápidos demais, como se ele quisesse terminar logo."),
      { speaker: "", text: "A Nuvem recuou até bater na parede da baia e balia baixinho. Rafael olhou pra você, sem entender o que tinha feito.",
        run: function () { Story.setFlag("rafael_tried"); } }
    ] },
    minigame: { kind: "careRafael", params: { day: 15 } },
    after: afterRafaelAttempt
  });

  // ---- Day 16 ----

  beats.push(morning(16,
    "A manhã estava cinza, e o celeiro ainda cheirava a feno molhado. Seu pai parou no meio do pátio, olhando pra porta do celeiro por tempo demais.",
    "Hoje é sexta, Acvi. Se ela não melhorar, vende junto com o lote.",
    "Tiago seguiu pro campo com o machado no ombro, sem dizer nada."
  ));

  beats.push(dinner(16, [
    N("O jantar foi curto. Ninguém tinha vontade de comer. Pela janela da cozinha dava pra ver a luz da lamparina no fundo do celeiro."),
    L("rafael", "Eu tentei ontem, pai. Piorei tudo com ela."),
    L("pai", "Hoje ela decide."),
    L("bruna", "Vai devagar, Acvi. Ela sente a pressa antes de qualquer coisa."),
    LW(flag("pai_talk_done"), "mae", "Você consegue, meu bem. Vai com calma."),
    L("mae", "Leva o cobertor, filho. A noite tá fria.")
  ]));

  // Seu Nonato in the barn, right after dinner and before the crisis night starts.
  beats.push({
    id: "d16_barn", day: 16, at: 1140, by: 1200,
    cut: { map: "celeiro", x: 160, y: 188 },
    stage: [["nonato", "celeiro", "nonato_barn"]],
    scene: { lines: [
      N("O celeiro tinha cheiro de feno molhado e de lamparina. A Nuvem estava deitada de lado, e cada respiração dela fazia o flanco tremer."),
      L("nonato", "Hoje a noite é dela. Você só precisa estar junto."),
      L("acvi", "Eu tenho medo de errar de novo, seu Nonato."),
      L("nonato", "Medo não erra, menino. Quem erra é a pressa."),
      N("Seu Nonato se encostou na parede, com a bengala entre os joelhos, e ficou calado, esperando você começar.")
    ] }
  });

  Story.addBeats(beats);
})(window.Semente);
