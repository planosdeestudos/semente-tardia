/* Semente Tardia - all player-facing pt-BR text, keyed by id.
 * Placeholders look like {name} and are filled by S.Strings.t(id, vars).
 * Lists (ambient lines, thoughts, reflections, credits) are arrays, read with S.Strings.list(id).
 * Speaker ids used by story.js: acvi, pai, mae, rafael, bruna, tiago, nonato, bolota, margarida, nuvem.
 * Narration has no speaker name (speaker "" or "narrador").
 * A missing id renders as [id], so gaps are easy to spot during development.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var T = {
    // ---- Title and app -----------------------------------------------------
    "app.title": "Semente Tardia",
    "app.tagline": "Algumas sementes demoram mais para brotar.",
    "app.controls": "Mover: WASD ou setas · Ação: E ou Espaço · Observar: O · Diário: J · Pausa: Esc · Mudo: M",
    "app.autosave": "O progresso é salvo sozinho ao amanhecer e ao fim de cada dia.",
    "title.lastSave": "Último save: dia {day} de {total}.",
    "title.noSave": "Nenhum jogo salvo ainda.",
    "title.corrupt": "O save estava corrompido e foi ignorado.",
    "title.oldVersion": "O save é de uma versão antiga e não pode ser usado.",

    // ---- Menus -------------------------------------------------------------
    "menu.newGame": "Novo jogo",
    "menu.continue": "Continuar",
    "menu.settings": "Configurações",
    "menu.back": "Voltar",
    "menu.backToTitle": "Voltar ao menu principal",
    "menu.pauseTitle": "Pausa",
    "menu.confirmNew": "Começar um novo jogo apaga o save atual. Quer continuar?",
    "menu.confirmYes": "Sim, começar do zero",
    "menu.confirmNo": "Não, cancelar",

    // ---- Settings ----------------------------------------------------------
    "settings.title": "Configurações",
    "settings.hint": "Setas para escolher. Enter ou Espaço para mudar. Esc para voltar.",
    "settings.volume": "Volume dos efeitos: {pct}%",
    "settings.sound": "Som: {state}",
    "settings.textSpeed": "Velocidade do texto: {value}",
    "settings.shake": "Tremor de tela: {state}",
    "settings.contrast": "Alto contraste: {state}",
    "settings.largeText": "Texto grande: {state}",
    "settings.speed.slow": "lenta",
    "settings.speed.normal": "normal",
    "settings.speed.fast": "rápida",
    "settings.on": "ligado",
    "settings.off": "desligado",

    // ---- HUD ---------------------------------------------------------------
    "hud.day": "Dia {day} de {total}",
    "hud.energy": "Energia",
    "hud.autoestima": "Autoestima",
    "hud.aprovacao": "Aprovação",
    "hud.tasks": "Tarefas do dia",
    "hud.noTasks": "Nada pendente por agora.",
    "hud.pressure": "Pressão",
    "hud.weather.clear": "Céu limpo",
    "hud.weather.cloudy": "Nublado",
    "hud.weather.rain": "Chuva",
    "hud.weather.storm": "Tempestade",

    // ---- Interaction prompts (shown near Acvi) -----------------------------
    "prompt.milk": "[E] Ordenhar Margarida",
    "prompt.feed": "[E] Alimentar as galinhas",
    "prompt.wood": "[E] Cortar lenha",
    "prompt.fence": "[E] Consertar a cerca",
    "prompt.harvest": "[E] Colher",
    "prompt.water": "[E] Regar a horta",
    "prompt.pet": "[E] Fazer carinho no Bolota",
    "prompt.rest": "[E] Descansar sob a mangueira",
    "prompt.kitchen": "[E] Conversar com Dona Cida",
    "prompt.care": "[E] Cuidar da Nuvem",
    "prompt.talk": "[E] Falar com {name}",
    "prompt.door": "[E] Entrar",
    "prompt.exit": "[E] Sair",
    "prompt.bed": "[E] Dormir",
    "prompt.barn": "[E] Ir ao celeiro",
    "prompt.race": "[E] Começar o desafio",
    "prompt.diary": "[J] Diário",
    "prompt.task": "[E] {task}",
    // Shown instead of the key hint when E would not start the action right now.
    "prompt.done": "Já feito hoje",
    "prompt.notToday": "Não é tarefa de hoje",
    "prompt.noEnergy": "Sem energia. Descanse antes.",
    "prompt.later": "Só à noite, no celeiro",
    // The farm (the beds on the campo). Each one is the action E does on a plot.
    "prompt.farm.prepare": "[E] Arar a terra",
    "prompt.farm.plant": "[E] Plantar semente de {seed}",
    "prompt.farm.noSeed": "Sem sementes de {seed}",
    "prompt.farm.water": "[E] Regar a planta",
    "prompt.farm.watered": "Já regada hoje",
    "prompt.farm.noPlants": "Sem plantas para regar",
    "prompt.farm.allWatered": "Horta já regada hoje",
    "prompt.farm.noRipe": "Nada maduro ainda",

    // ---- Tasks -------------------------------------------------------------
    "task.name.ordenha": "Ordenhar Margarida",
    "task.name.lenha": "Cortar lenha",
    "task.name.colheita": "Colher abóbora ou milho",
    "task.name.cerca": "Consertar a cerca",
    "task.name.galinhas": "Alimentar as galinhas e recolher os ovos",
    "task.name.horta": "Regar a horta",
    "task.name.nuvem": "Cuidar da Nuvem",
    "task.choiceTitle": "Como você quer fazer?",
    "task.alone": "Fazer sozinho",
    "task.aloneHint": "Leva o tempo da tarefa e gasta energia, mas conta como o seu trabalho.",
    "task.askHelp": "Pedir ajuda",
    "task.helpHint": "Termina na hora, sem gastar energia. Seu irmão vai notar.",
    "task.cancel": "Deixar para depois",
    "task.started": "Você começou: {task}.",
    "task.done": "Tarefa concluída: {task}.",
    "task.alreadyDone": "Essa tarefa já está feita hoje.",
    "task.noEnergy": "Você está sem energia. Descanse antes de começar.",
    "task.counter": "{n} colhidas hoje",

    // Lines a sibling says when Acvi asks for help.
    "help.rafael.ordenha": "Ordenha é só ter pulso, Acvi. Não é mágica. Pronto, terminei.",
    "help.tiago.lenha": "Eu termino isso. Você descansa um pouco.",
    "help.tiago.cerca": "Relaxa, ninguém tá contando seus pontos. Só o velho.",
    "help.bruna.colheita": "Pronto. Não precisa ficar sem graça, Acvi.",

    // Background comparisons, shown as toasts while Acvi works.
    "compare": [
      "Bruna já terminou o campo dela e foi lavar as mãos.",
      "Rafael voltou do curral com o balde cheio.",
      "Tiago já cortou a lenha do dia inteiro."
    ],

    // ---- Observar (O) ------------------------------------------------------
    "observe.none": "Nada de especial por aqui.",
    "observe.sky.basic": "O céu está limpo, com um vento leve.",
    "observe.sky.advanced": "O vento virou e as nuvens do sul estão baixas e escuras. Chuva forte à tarde.",
    "observe.nuvem.ok": "A Nuvem comeu e se mexe bem.",
    "observe.nuvem.noFood": "A Nuvem não comeu nada hoje cedo.",
    "observe.nuvem.advanced": "Ela respira com o flanco, e as orelhas estão frias. Isso não é cansaço.",
    "observe.margarida": "A Margarida está tranquila, com o leite bem cheio.",
    "observe.galinhas": "As galinhas estão ciscando. Tem ovo no ninho do canto.",
    "observe.horta": "A terra da horta está seca e rachando.",
    "observe.bolota": "O Bolota está com o rabo balançando. Ele gosta de você.",
    "observe.colheita": "Algumas abóboras já estão maduras, com a casca dura e cor forte.",
    "observe.cerca": "Três tábuas da cerca estão soltas, perto do portão.",
    "observe.path": "Um caminho de terra batida corta por baixo da mangueira. Dá para ir mais rápido por ali.",
    "observe.saved": "Anotado no diário.",

    // ---- Ambient lines (walking near someone) ------------------------------
    "amb.cida": [
      "Come um pedaço de bolo de fubá, filho. Cabeça cheia não trabalha.",
      "Seu pai fala assim porque se preocupa, meu bem.",
      "Você não precisa ser igual a ninguém aqui."
    ],
    "amb.pai.sharp": [
      "Hoje são cinco tarefas. Não quero desculpa.",
      "Seus irmãos já terminaram a parte deles.",
      "Você não puxou nada da gente, Acvi."
    ],
    "amb.pai.neutral": [
      "Já deu o almoço das galinhas?",
      "O pasto precisa de conserto. Não esqueça.",
      "Quando terminar, me avise."
    ],
    "amb.pai.warm": [
      "Hum. Não ficou ruim.",
      "A horta tá melhor que ontem. Continue assim.",
      "Hum. Isso aí tá bem feito."
    ],
    "amb.rafael": [
      "Ordenha é só ter pulso, Acvi. Não é mágica.",
      "Ah, vai chorar agora? A vaca nem morde, só chuta.",
      "Chegou cedo hoje. Quer ajuda ou vai teimar de novo?"
    ],
    "amb.bruna": [
      "Você tá melhor que no mês passado, sério.",
      "Vou pro campo. Se precisar, é só falar comigo.",
      "Beba água, Acvi. O sol tá forte hoje."
    ],
    "amb.tiago": [
      "Relaxa, ninguém tá contando seus pontos. Só o velho.",
      "Esse machado é pesado. Segure com as duas mãos.",
      "Essa tábua solta incomoda desde semana passada."
    ],
    "amb.nonato": [
      "O bicho fala, menino. Você só precisa parar de falar por cima dele.",
      "Cansado é diferente de morrendo. A gente cuida.",
      "Olhe o céu antes de sair. Ele avisa antes de todo mundo."
    ],
    "amb.bolota": [
      "Au! Au!",
      "Bolota encosta o focinho na sua mão e fica olhando pra você.",
      "Bolota deita de barriga pra cima e pede carinho."
    ],
    "amb.margarida": [
      "Muuu.",
      "A Margarida abana o rabo e te olha de lado.",
      "A Margarida mastiga devagar, como se nada no mundo tivesse pressa."
    ],
    "amb.nuvem": [
      "Mééé.",
      "A Nuvem baixa a cabeça e fica parada, no canto da baia.",
      "A Nuvem tá quieta demais..."
    ],
    "amb.galinhas": [
      "As galinhas cacarejam sem parar, todas ao mesmo tempo.",
      "Uma galinha bica o seu sapato, desconfiada."
    ],

    // ---- Thought bubbles (low Autoestima) ----------------------------------
    "thought": [
      "Eu sempre estrago tudo.",
      "Por que é tão difícil pra mim?",
      "Os outros nunca erram assim.",
      "Queria acertar uma vez só."
    ],

    // ---- Feedback and toasts -----------------------------------------------
    "fb.perfect": "Perfeito!",
    "fb.good": "Bom!",
    "fb.miss": "Errou...",
    "fb.fell": "A tábua caiu!",
    "fb.right": "Isso!",
    "fb.wrong": "Não era essa...",
    "fb.calm": "Ela se acalmou um pouco.",
    "fb.agitated": "Ela ficou agitada.",
    "fb.dose": "Dose aplicada.",
    "fb.doseMiss": "A dose escorreu.",
    "fb.pet": "Bolota abana o rabo.",
    "fb.ripe": "Colhido!",
    "fb.green": "Ainda verde. Melhor esperar.",
    "fb.over": "Passou do ponto. Rende metade.",

    "float.energy.up": "+{n} energia",
    "float.energy.down": "−{n} energia",
    "float.auto.up": "+{n} Autoestima",
    "float.auto.down": "−{n} Autoestima",
    "float.aprov.up": "+{n} Aprovação",
    "float.aprov.down": "−{n} Aprovação",
    "float.skill": "+1 {skill}",

    "toast.saved": "Jogo salvo.",
    "toast.loaded": "Jogo carregado.",
    "toast.saveFailed": "Não foi possível salvar neste navegador.",
    "toast.muted": "Som desligado.",
    "toast.unmuted": "Som ligado.",
    "toast.reflectSaved": "Reflexão guardada no diário.",
    "toast.petWait": "Bolota já está satisfeito. Volta daqui a pouco.",
    "toast.cidaToday": "Você já conversou com Dona Cida hoje.",
    "toast.bucket": "Os baldes pesam. Ande com calma.",
    "toast.noEnergy": "Sem energia para isso agora.",
    "pressure.on": "Seu pai está olhando.",
    "pressure.off": "Seu pai se afastou.",
    "energy.zero": "Você está sem energia. Descanse sob a mangueira ou durma.",
    "energy.rested": "Você descansou sob a mangueira.",
    "time.dinner": "Hora do jantar.",
    "time.late": "Está ficando tarde.",

    // ---- Tutorial hints (Day 1) --------------------------------------------
    "tut.move": "Use WASD ou as setas para andar.",
    "tut.interact": "Chegue perto de algo e aperte E.",
    "tut.observe": "Aperte O para observar o que está por perto.",
    "tut.diary": "Aperte J para abrir o diário.",
    "tut.energy": "A energia tem limite. Descanse sob a mangueira quando precisar.",
    "tut.help": "Algumas tarefas podem ser feitas com a ajuda de um irmão.",
    "tut.farm": "Na horta, aperte E para arar a terra, plantar e regar. Escolha a semente com 1 e 2.",

    // ---- Dialogue and speaker names ----------------------------------------
    "dialogue.advance": "Enter ou Espaço para continuar",
    "name.acvi": "Acvi",
    "name.pai": "Seu Joaquim",
    "name.joaquim": "Seu Joaquim",
    "name.mae": "Dona Cida",
    "name.cida": "Dona Cida",
    "name.rafael": "Rafael",
    "name.bruna": "Bruna",
    "name.tiago": "Tiago",
    "name.nonato": "Seu Nonato",
    "name.bolota": "Bolota",
    "name.margarida": "Margarida",
    "name.nuvem": "Nuvem",

    // ---- Days, acts and sleep ----------------------------------------------
    "day.card": "Dia {day} de {total}",
    "act.1": "Ato I · Plantio",
    "act.2": "Ato II · Raízes",
    "act.3": "Ato III · Cuidado",
    "act.4": "Ato IV · Colheita",
    "sleep.title": "Fim do dia",
    "sleep.summary": "Tarefas feitas hoje: {done} de {total}.",
    "sleep.bed": "Dormir",
    "sleep.barn": "Ir cuidar da Nuvem no celeiro",
    "sleep.rested": "A energia voltou ao máximo. Amanhã começa cedo.",
    "sleep.late": "Já está tarde. O melhor agora é descansar.",

    // ---- Diary (J) ---------------------------------------------------------
    "diary.title": "Diário",
    "diary.tabNotes": "Anotações",
    "diary.tabReflections": "Reflexões",
    "diary.tabSkills": "Caderno de habilidades",
    "diary.closeHint": "J ou Esc para fechar · setas para trocar de aba",
    "diary.emptyNotes": "Nada anotado ainda. Use O perto de algo para observar.",
    "diary.emptyReflections": "As reflexões do fim do dia aparecem aqui.",
    "diary.reflectQuestion": "Como foi o seu dia? Escolha uma frase para guardar.",
    "diary.skillsNote": "Cada tarefa bem feita melhora uma habilidade. Observar também conta.",
    "diary.skillRow": "{name}: {value} de {max}",
    "diary.stamp": "Dia {day}, {time}",
    "reflect": [
      "Hoje eu me senti pequeno, mas tentei mesmo assim.",
      "Eu não sou meus irmãos. E tudo bem.",
      "Ainda estou aprendendo, e isso é normal.",
      "Queria que meu pai visse o que eu fiz de bom hoje."
    ],
    "skill.ordenha": "Ordenha",
    "skill.lenha": "Lenha",
    "skill.colheita": "Colheita",
    "skill.cerca": "Cerca",
    "skill.cuidado": "Cuidado",
    "skill.observacao": "Observação",

    // ---- Mini-games --------------------------------------------------------
    "milk.title": "Ordenha",
    "milk.hint": "Espaço ou E quando o marcador estiver na faixa verde.",
    "milk.count": "Golpes certos: {n} de {total}",
    "wood.title": "Cortar lenha",
    "wood.hint": "Espaço ou E no ponto certo. São cinco toras.",
    "wood.count": "Toras: {n} de {total}",
    "harvest.title": "Colheita",
    "harvest.hint": "Setas para mover · Espaço para colher. Só o que está maduro.",
    "harvest.time": "Tempo: {s}s",
    "harvest.timeUp": "O tempo acabou.",
    "harvest.result": "Você colheu {good} de {total} plantas no tempo.",
    "harvest.compare": "Bruna colheu o campo inteiro em quarenta segundos.",
    "fence.title": "Consertar a cerca",
    "fence.watch": "Memorize a sequência...",
    "fence.repeat": "Agora repita com as teclas 1 a 4.",
    "fence.count": "Tábuas encaixadas: {n} de {total}",
    "care.title": "Cuidar da Nuvem",
    "care.acalmar": "Acalmar",
    "care.medicar": "Medicar",
    "care.hint1": "Espaço ou E no ritmo do anel. Ande devagar perto dela.",
    "care.hint2": "Espaço ou E quando o marcador entrar na faixa.",
    "care.agitation": "Agitação",
    "care.dose": "Dose {n} de {total}",
    "race.title": "Desafio da água",
    "race.hint": "Leve os dois baldes do poço até o cocho. Cuidado com a lama.",
    "race.go": "Vai!",
    "race.time": "Tempo: {s}s",
    "race.place": "Você chegou em {pos}º lugar, em {s} segundos.",
    "race.best": "Seu melhor tempo até agora.",
    "race.shortcut": "Você se lembrou do caminho de terra debaixo da mangueira.",

    // ---- Festa and endings -------------------------------------------------
    "festa.title": "Festa da Colheita",
    "festa.intro": "No pátio, a família se reúne para a Festa da Colheita.",
    "festa.accept": "Aceitar a terra",
    "festa.study": "Pedir para estudar veterinária na cidade",
    "end.best.title": "Semente Tardia",
    "end.best.text": "Antes do sol nascer, você abriu a porta do celeiro. A Nuvem já estava de pé, mastigando feno, e o Bolota veio correndo com o rabo balançando. O sino antigo do seu avô pendia da trave. Você ainda não sabe fazer tudo, mas sabe cuidar.",
    "end.path.title": "Caminho próprio",
    "end.path.text": "Você pegou o ônibus da manhã com uma mochila nas costas e o diário no bolso. Não sabia o que encontraria na cidade, só sabia que queria aprender a cuidar dos bichos de verdade. Dona Cida caminhou com você até a porteira. No portão, seu pai ergueu o chapéu, em silêncio.",
    "end.open.title": "Ainda brotando",
    "end.open.text": "A tarde caiu devagar sobre a mangueira. Você sentou com o Bolota, sem saber ainda qual caminho seguir. Dona Cida veio e te abraçou sem dizer nada, e você deixou.",
    "end.gentle": "Se o peso de tudo isso ficar grande demais, conversar com alguém de confiança faz diferença.",
    "end.quote": "Você escreveu: “{text}”",
    "end.back": "Voltar ao menu principal",
    "credits.title": "Créditos",
    "credits.lines": [
      "Um jogo sobre crescer no seu próprio tempo.",
      "Feito só com HTML, CSS e JavaScript.",
      "Fazenda Boa Vista · uma temporada de vinte e um dias.",
      "Obrigado por jogar."
    ],

    // ---- Shared ------------------------------------------------------------
    "ui.close": "Fechar",
    "ui.ok": "OK",

    // ---- Farm (farm.js, shown in the campo) ----
    "farm.kind.pumpkin": "Abóbora",
    "farm.kind.corn": "Milho",
    "farm.kindLow.pumpkin": "abóbora",
    "farm.kindLow.corn": "milho",
    "farm.ground.raw": "Terra crua",
    "farm.ground.prepared": "Canteiro arado",
    "farm.ground.stubble": "Restolho",
    "farm.stage.seed": "Semente enterrada",
    "farm.stage.sprout": "Brotinho",
    "farm.stage.growing": "Crescendo",
    "farm.stage.ripe": "Maduro",
    "farm.stage.over": "Passado do ponto",
    "farm.water.yes": "regada hoje",
    "farm.water.no": "seca",
    "farm.obs.raw": "Terra crua, com mato e rachaduras. Precisa ser arada antes de receber semente.",
    "farm.obs.prepared": "Canteiro arado, pronto para a semente.",
    "farm.obs.stubble": "Restolho da última colheita. Precisa ser arado de novo.",
    "farm.obs.seed": "Semente de {kind} enterrada. Ainda não brotou.",
    "farm.obs.sprout": "Brotinho de {kind}, ainda pequeno.",
    "farm.obs.growing": "Planta de {kind} crescendo.",
    "farm.obs.ripe.pumpkin": "A abóbora está madura, pronta para colher.",
    "farm.obs.ripe.corn": "O milho está no ponto, com a espiga cheia.",
    "farm.obs.over.pumpkin": "A abóbora passou do ponto. Ainda rende, mas menos.",
    "farm.obs.over.corn": "O milho passou do ponto. Ainda rende, mas menos.",
    "farm.obs.watered": "Foi regada hoje.",
    "farm.obs.dry": "Está seca, e cresce devagar.",
    "farm.item.pumpkin.one": "{n} abóbora",
    "farm.item.pumpkin.many": "{n} abóboras",
    "farm.item.corn.one": "{n} espiga de milho",
    "farm.item.corn.many": "{n} espigas de milho",
    "farm.hud.seedSlot": "{mark}{key} {name} ×{n}",
    "farm.hud.stock": "Guardado: {items}",
    "farm.hud.none": "nada ainda",
    "farm.hud.ready": "Prontas para colher: {n}",
    "farm.hud.readyNone": "Nada pronto para colher",
    "farm.harvested": "Guardado: {items}.",
    "farm.prepared": "Terra arada. Pronta para a semente.",
    "farm.planted": "Semente de {seed} plantada.",
    "farm.watered": "Planta regada.",
    "farm.wateredBed": "Horta regada: {n} plantas.",
    "farm.noPlants": "Ainda não há plantas para regar.",
    "farm.allWatered": "A horta já foi regada hoje.",
    "farm.noRipe": "Nada maduro ainda. Volte quando a colheita estiver pronta.",
    "farm.noHarvest": "Nenhuma planta madura foi colhida. A tarefa continua aberta.",
    "farm.selected": "Semente selecionada: {seed}.",
    // ---- Map and room names (world_maps*.js) ----
    "map.casa": "Casa da Fazenda",
    "map.celeiro": "Celeiro",
    "map.patio": "Pátio",
    "map.campo": "Campo",
    "map.acude": "Açude e mangueira",
    "map.estrada": "Estrada de terra",
    "room.kitchen": "Cozinha",
    "room.hall": "Corredor",
    "room.bedroom": "Quarto do Acvi",
    "room.stalls": "Baias",
    "room.pen": "Cercado da Nuvem",
    "room.horta": "Horta",
    "room.roca": "Roça",
    "room.mangueira": "Debaixo da mangueira",
    // ---- Minigames ----
    "mg.continue": "Espaço ou E para continuar",
    "mg.time": "Tempo: {s}s",
    "mg.timeout": "O tempo acabou.",
    "mg.misses": "Golpes errados: {n}",
    "mg.perfect": "Golpes perfeitos: {n}",
    "milk.done": "O balde está cheio.",
    "milk.partial": "O tempo acabou antes de encher o balde: {n} de {total} golpes.",
    "wood.done": "Todas as toras estão cortadas.",
    "wood.partial": "O tempo acabou com {n} de {total} toras cortadas.",
    "harvest.greens": "Plantas arrancadas antes da hora: {n}. Elas não rendem nada.",
    // ---- Harvest (minigames_harvest.js) ----
    "harvest.count": "Colhidas: {n} de {total}",
    "harvest.shake": "As maduras balançam.",
    "harvest.overUnits": "Passado: +{n}",
    "harvest.empty": "Nada plantado aqui.",
    "harvest.nothing": "Não há nada maduro nesse canteiro.",
    "harvest.mine": "Você levou {s} segundos para colher o campo.",
    "harvest.compareLate": "Enquanto isso, a Bruna já tinha terminado o campo dela.",
    // ---- Fence and race (minigames_more.js) ----
    "fence.hint": "Memorize as tábuas e repita a sequência com as teclas 1 a 4.",
    "fence.legend": "1 ▲   2 ■   3 ●   4 ◆",
    "fence.done": "A cerca está firme de novo.",
    "fence.partial": "O tempo acabou com {n} de {total} tábuas encaixadas.",
    "fence.wrongs": "Tábuas que caíram: {n}.",
    "race.ready": "Preparar...",
    "race.siblings": "Rafael: {rafael}s · Bruna: {bruna}s · Tiago: {tiago}s",
    "race.gap": "Atalho!",
    "race.late": "O tempo acabou antes de chegar ao cocho.",
    "race.lost": "Você saiu do açude e largou os baldes.",
    // ---- Night care for Nuvem (minigames_care.js) ----
    "care.statusCalm": "Acalmar  ·  Agitação: {n}%",
    "care.statusDose": "Medicar  ·  Dose {n} de {total}",
    "care.statusDemo": "Rafael está tentando sozinho...",
    "care.demoTitle": "Rafael tenta sozinho",
    "care.demoHint": "Repare: Rafael aperta fora do ritmo, e a Nuvem fica assustada.",
    "care.demoLine1": "Rafael apertou sem esperar o ritmo, e ela se assustou.",
    "care.calmLine": "Calma da Nuvem: {pct}%",
    "care.doseLine": "Doses certas: {n} de {total}",
    "care.doseLost": "O tempo acabou e algumas doses ficaram para trás.",
    "care.outcomeGood": "Ela passou a noite mais calma.",
    "care.outcomeRough": "A noite foi difícil, e ela ainda está fraca.",
    "care.slow": "Devagar...",
    // ---- Story (story.js) ----
    "task.notToday": "Seu pai não pediu essa tarefa hoje.",
    "task.name.desafio": "Desafio da água: levar os baldes ao cocho",
    "sleep.early": "Ainda é cedo para dormir.",
    "sleep.dinner": "Espere o jantar.",
    "sleep.wait": "Antes, vá cuidar da Nuvem.",
    "sleep.missed": "Tarefas que ficaram para trás: {n}. Seu pai reparou.",
    "care.later": "A Nuvem precisa de cuidado à noite, no celeiro.",
    "care.missed": "A Nuvem passou a noite sozinha.",
    "race.notToday": "Esse desafio só acontece no sexto dia.",
    "race.done": "O desafio da água já foi feito.",
    "road.closed": "A estrada fica para depois da festa.",
    "observe.sky.calm": "Nada de nuvens escuras no céu. O vento está calmo.",
    "observe.sky.storm": "O céu está fechado e a chuva já começou.",
    "task.askHelpFrom": "Pedir ajuda: {name}",
    // ---- Menus (ui_menus.js) ----
    "menu.confirmTitle": "Voltar ao menu principal? O que aconteceu hoje, desde o amanhecer, ainda não foi salvo e se perde.",
    "menu.confirmBack": "Sim, voltar ao menu",
    "title.startFailed": "Algo deu errado ao começar. Tente de novo.",
    // ---- Boot and settings ----
    "boot.failed": "Não foi possível iniciar o jogo. Abra o console (F12) para ver os detalhes.",
    "settings.lightning": "Relâmpagos: {state}",
    // ---- Touch screens (touch.js) ----
    "touch.observe": "Observar",
    "touch.diary": "Diário",
    "touch.menu": "Menu",
    "touch.action": "Ação",
    "touch.key1": "1 ▲",
    "touch.key2": "2 ■",
    "touch.key3": "3 ●",
    "touch.key4": "4 ◆",
    "touch.rotate": "Dica: gire o celular para a horizontal, para ver melhor.",
    "diary.close": "Fechar",
    "app.controls.touch": "Toque nos botões da tela para andar e agir.",
    "settings.hint.touch": "Toque numa linha para escolher ou mudar. Toque em Voltar para sair.",
    "tut.move.touch": "Use o direcional da tela para andar.",
    "tut.observe.touch": "Toque em Observar para ver o que está por perto.",
    "tut.diary.touch": "Toque em Diário para abrir o diário.",
    "dialogue.advance.touch": "Toque na caixa de texto para continuar",
    "diary.closeHint.touch": "Toque em Fechar para voltar ao jogo.",
    "milk.hint.touch": "Toque em Ação quando o marcador estiver na faixa verde.",
    "wood.hint.touch": "Toque em Ação no ponto certo. São cinco toras.",
    "harvest.hint.touch": "Use o direcional para mover e Ação para colher. Só o que está maduro.",
    "fence.repeat.touch": "Agora repita com os botões 1 a 4.",
    "fence.hint.touch": "Memorize as tábuas e repita a sequência com os botões 1 a 4.",
    "care.hint1.touch": "Toque em Ação no ritmo do anel. Ande devagar perto dela.",
    "care.hint2.touch": "Toque em Ação quando o marcador entrar na faixa.",
    "mg.continue.touch": "Toque para continuar"
  };

  S.Strings = {
    // Text by id, with {placeholders} filled from vars.
    t: function (id, vars) {
      var touch = !!(S.Touch && S.Touch.on());
      // On a touch screen, an "<id>.touch" entry replaces the wording about keys.
      var text = touch && typeof T[id + ".touch"] === "string" ? T[id + ".touch"] : T[id];
      if (typeof text !== "string") return "[" + id + "]";
      // Prompts start with their key in brackets ("[E] Ordenhar"); a touch screen shows no key.
      if (touch && id.indexOf("prompt.") === 0) text = text.replace(/^\[[^\]]*\]\s*/, "");
      if (!vars) return text;
      return text.replace(/\{(\w+)\}/g, function (all, key) {
        return vars[key] !== undefined ? String(vars[key]) : all;
      });
    },

    // Array entries: ambient lines, thoughts, reflections, credits.
    list: function (id) {
      var value = T[id];
      return Array.isArray(value) ? value : [];
    },

    // Speaker display name. Narration has no name.
    name: function (speaker) {
      var text = T["name." + speaker];
      return typeof text === "string" ? text : "";
    },

    // Game clock in minutes since midnight, as "HH:MM".
    clock: function (minutes) {
      var h = Math.floor(minutes / 60);
      var m = minutes % 60;
      return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
    },

    has: function (id) {
      return Object.prototype.hasOwnProperty.call(T, id);
    }
  };
})(window.Semente);
