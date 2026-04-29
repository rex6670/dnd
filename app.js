const el = {
  heroName: document.getElementById("heroName"),
  heroStats: document.getElementById("heroStats"),
  enemyPanel: document.getElementById("enemyPanel"),
  heroPanel: document.querySelector(".hero"),
  enemyName: document.getElementById("enemyName"),
  enemyStats: document.getElementById("enemyStats"),
  sceneTitle: document.getElementById("sceneTitle"),
  sceneContent: document.getElementById("sceneContent"),
  scenePanel: document.querySelector(".scene"),
  actionsPanel: document.querySelector(".actions"),
  dicePanel: document.querySelector(".dice"),
  actionButtons: document.getElementById("actionButtons"),
  diceSummary: document.getElementById("diceSummary"),
  diceBreakdown: document.getElementById("diceBreakdown"),
  journalLore: document.getElementById("journalLore"),
  journalClues: document.getElementById("journalClues"),
  journalRelations: document.getElementById("journalRelations"),
  journalRoutes: document.getElementById("journalRoutes"),
  journalLoop: document.getElementById("journalLoop"),
  log: document.getElementById("log"),
};

const game = {
  phase: "intro",
  player: null,
  enemy: null,
  encounters: 0,
  bossFight: false,
  lastDice: null,
  loopCount: 0,
  lastRoute: "outer",
  enemyIntent: "Aggressive",
  battleModifier: null,
  storyContent: null,
};

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function randint(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function weightedChoice(weightedItems) {
  const total = weightedItems.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = Math.random() * total;
  for (const [value, weight] of weightedItems) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return weightedItems[weightedItems.length - 1][0];
}

function logLine(text, cssClass = "") {
  const li = document.createElement("li");
  li.textContent = text;
  if (cssClass) li.classList.add(cssClass);
  el.log.prepend(li);
  while (el.log.children.length > 45) {
    el.log.removeChild(el.log.lastChild);
  }
}

function playAnim(node, className) {
  if (!node) return;
  node.classList.remove(className);
  void node.offsetWidth;
  node.classList.add(className);
  setTimeout(() => node.classList.remove(className), 520);
}

function playScreenImpact(className) {
  const target = document.body;
  target.classList.remove(className);
  void target.offsetWidth;
  target.classList.add(className);
  setTimeout(() => target.classList.remove(className), 460);
}

function createPlayer(name, role) {
  if (role === "Fighter") {
    return {
      name,
      role,
      level: 1,
      xp: 0,
      xpToNext: 30,
      hp: 40,
      maxHp: 40,
      attack: 8,
      defense: 4,
      tempDefense: 0,
      gold: 15,
      potions: 2,
      mana: 0,
      maxMana: 0,
      stance: "Balanced",
      companion: null,
      companionSkillUsed: false,
      focus: 0,
      lore: [],
      clues: [],
      relationships: { elra: 0, mael: 0, riven: 0, varik: 0 },
      unlockedRoutes: ["outer_trail", "deep_wilds"],
      dragonPrep: 0,
    };
  }

  if (role === "Rogue") {
    return {
      name,
      role,
      level: 1,
      xp: 0,
      xpToNext: 30,
      hp: 32,
      maxHp: 32,
      attack: 10,
      defense: 3,
      tempDefense: 0,
      gold: 15,
      potions: 2,
      mana: 0,
      maxMana: 0,
      stance: "Balanced",
      companion: null,
      companionSkillUsed: false,
      focus: 0,
      lore: [],
      clues: [],
      relationships: { elra: 0, mael: 0, riven: 0, varik: 0 },
      unlockedRoutes: ["outer_trail", "deep_wilds"],
      dragonPrep: 0,
    };
  }

  return {
    name,
    role: "Wizard",
    level: 1,
    xp: 0,
    xpToNext: 30,
    hp: 28,
    maxHp: 28,
    attack: 7,
    defense: 2,
    tempDefense: 0,
    gold: 15,
    potions: 2,
    mana: 20,
    maxMana: 20,
    stance: "Balanced",
    companion: null,
    companionSkillUsed: false,
    focus: 0,
    lore: [],
    clues: [],
    relationships: { elra: 0, mael: 0, riven: 0, varik: 0 },
    unlockedRoutes: ["outer_trail", "deep_wilds"],
    dragonPrep: 0,
  };
}

async function loadStoryContent() {
  if (game.storyContent) return game.storyContent;
  try {
    const res = await fetch("story-content.json");
    if (!res.ok) throw new Error("story-content unavailable");
    game.storyContent = await res.json();
    return game.storyContent;
  } catch (_err) {
    game.storyContent = {
      encounter_purpose_templates: [
        { purpose: "reveal_lore" },
        { purpose: "give_clue" },
        { purpose: "change_npc_relationship" },
        { purpose: "unlock_new_route" },
        { purpose: "prepare_for_dragon" },
        { purpose: "show_loop_consequence" },
      ],
    };
    return game.storyContent;
  }
}

function getProgressScore(playerLevel, encounters, routeType) {
  const encounterProgress = Math.floor(encounters / 3);
  const routePressure = routeType === "deep" ? 1 : 0;
  return playerLevel + encounterProgress + routePressure;
}

function buildEnemy(playerLevel, boss = false, encounters = 0, routeType = "outer") {
  const progressScore = getProgressScore(playerLevel, encounters, routeType);
  if (boss) {
    const lvl = Math.max(5, playerLevel);
    const hp = 84 + lvl * 7 + Math.floor(progressScore * 1.5);
    return {
      name: "Ancient Dragon",
      hp,
      maxHp: hp,
      attack: 11 + lvl + Math.floor(progressScore / 5),
      defense: 5 + Math.floor(lvl / 2),
      xpReward: 120 + progressScore * 3,
      goldReward: 90 + progressScore * 2,
      abilityName: "Flame Breath",
      abilityChance: Math.min(0.5, 0.32 + progressScore * 0.01),
      enraged: false,
    };
  }

  const templates = [
    ["Goblin Raider", 24, 7, 2, "Dirty Strike", 0.15],
    ["Skeleton Knight", 32, 8, 3, "Bone Shield", 0.2],
    ["Orc Brute", 38, 10, 3, "Smash", 0.22],
    ["Cult Adept", 30, 9, 2, "Shadow Bolt", 0.25],
  ];

  const [name, baseHp, baseAtk, baseDef, abilityName, abilityChance] = pick(templates);
  const earlyRelief = playerLevel <= 2 ? -1 : 0;
  const progressionBoost = Math.floor(progressScore / 4);
  const lvl = Math.max(1, playerLevel + pick([-1, 0, 1]) + progressionBoost + earlyRelief);
  const hp = Math.max(14, baseHp + lvl * randint(3, 6) + progressionBoost * 4 + earlyRelief * 3);
  const attack = Math.max(4, baseAtk + lvl + progressionBoost + earlyRelief);
  const defense = Math.max(1, baseDef + Math.floor(lvl / 2) + Math.floor(progressionBoost / 2));
  const scaledAbilityChance = clamp(abilityChance + progressionBoost * 0.02, 0.12, 0.45);
  const xpReward = Math.max(10, 14 + lvl * 8 + progressionBoost * 4);
  const goldReward = Math.max(8, 8 + lvl * 5 + progressionBoost * 3);

  return {
    name,
    hp,
    maxHp: hp,
    attack,
    defense,
    xpReward,
    goldReward,
    abilityName,
    abilityChance: scaledAbilityChance,
    enraged: false,
  };
}

function calcDamage(atk, defense, variance = 3) {
  const raw = atk + randint(-variance, variance);
  return Math.max(1, raw - defense);
}

function rollActionCheck(player, actionName, baseDc) {
  const dc = Math.max(6, baseDc);
  const roll = randint(1, 20);
  const roleBonusMap = {
    Fighter: { Attack: 3, Ability: 4, Potion: 1, Run: 1 },
    Rogue: { Attack: 2, Ability: 4, Potion: 1, Run: 4 },
    Wizard: { Attack: 1, Ability: 4, Potion: 2, Run: 1 },
  };
  const roleBonuses = roleBonusMap[player.role] || {};
  let bonus = roleBonuses[actionName] ?? 0;
  let stanceTag = "";
  if (game.phase === "battle") {
    const countersIntent =
      (game.enemyIntent === "Aggressive" && player.stance === "Cautious") ||
      (game.enemyIntent === "Guarded" && player.stance === "Aggressive") ||
      (game.enemyIntent === "Tricky" && player.stance === "Guarded");
    if (countersIntent) {
      bonus += 2;
      stanceTag = " + stance";
    }
  }
  const total = roll + bonus;
  const autoSuccess = roll === 20;
  const autoFail = roll === 1;
  const success = autoSuccess ? true : autoFail ? false : total >= dc;
  game.lastDice = { actionName, roll, bonus, dc, total, success, autoSuccess, autoFail };
  renderDicePanel();
  if (autoSuccess) {
    playAnim(el.dicePanel, "anim-crit");
    playScreenImpact("screen-crit");
  } else if (autoFail) {
    playAnim(el.dicePanel, "anim-fail");
    playScreenImpact("screen-fail");
  } else {
    playAnim(el.dicePanel, success ? "anim-success" : "anim-fail");
  }
  const critTag = autoSuccess ? " [NAT 20]" : autoFail ? " [NAT 1]" : "";
  logLine(
    `[Dice] ${actionName}: d20(${roll}) + ${bonus}${stanceTag} vs DC ${dc} -> ${success ? "SUCCESS" : "FAIL"}${critTag}`
  );
  return success;
}

function getActionDc(actionName, enemy) {
  const encounterRamp = Math.floor(game.encounters / 4);
  const earlyRelief = game.player && game.player.level <= 2 ? 1 : 0;
  const mod = game.battleModifier;
  if (actionName === "Attack") {
    return Math.max(7, 8 + Math.floor(enemy.defense / 2) + encounterRamp - earlyRelief);
  }
  if (actionName === "Ability") {
    const shift = mod && mod.id === "arcane_mist" ? -2 : 0;
    return Math.max(7, 9 + Math.floor(enemy.defense / 2) + encounterRamp - earlyRelief + shift);
  }
  if (actionName === "Run") {
    const base = game.bossFight ? 16 : 11;
    const shift = mod && mod.id === "crumbling_ground" ? -2 : 0;
    return Math.max(7, base + Math.floor(encounterRamp / 2) - earlyRelief + shift);
  }
  if (actionName === "Potion") {
    const shift = mod && mod.id === "crumbling_ground" ? 2 : 0;
    return Math.max(6, 7 + Math.floor(encounterRamp / 3) + shift);
  }
  return 10;
}

function renderDicePanel() {
  if (!el.diceSummary || !el.diceBreakdown) return;
  if (!game.lastDice) {
    el.diceSummary.textContent = "No roll yet.";
    el.diceSummary.classList.remove("dice-success", "dice-fail");
    el.diceBreakdown.textContent = "Choose an action to roll.";
    return;
  }
  const d = game.lastDice;
  const crit = d.autoSuccess ? " (NAT 20)" : d.autoFail ? " (NAT 1)" : "";
  el.diceSummary.textContent = `${d.actionName}: ${d.success ? "SUCCESS" : "FAIL"}${crit}`;
  el.diceSummary.classList.toggle("dice-success", d.success);
  el.diceSummary.classList.toggle("dice-fail", !d.success);
  el.diceBreakdown.textContent = `d20(${d.roll}) + ${d.bonus} = ${d.total} vs DC ${d.dc}`;
}

function renderJournal() {
  if (!game.player) {
    if (el.journalLore) el.journalLore.textContent = "Lore: none yet.";
    if (el.journalClues) el.journalClues.textContent = "Clues: none yet.";
    if (el.journalRelations) el.journalRelations.textContent = "Relationships: unchanged.";
    if (el.journalRoutes) el.journalRoutes.textContent = "Routes: outer trail, deep wilds.";
    if (el.journalLoop) el.journalLoop.textContent = "Loop Notes: no echoes yet.";
    return;
  }

  const p = game.player;
  const lastLore = p.lore.length > 0 ? p.lore[p.lore.length - 1] : "none yet.";
  const clueText = p.clues.length > 0 ? p.clues.join(", ").replaceAll("_", " ") : "none yet.";
  const relationText = `Elra ${p.relationships.elra >= 0 ? "+" : ""}${p.relationships.elra}, ` +
    `Mael ${p.relationships.mael >= 0 ? "+" : ""}${p.relationships.mael}, ` +
    `Riven ${p.relationships.riven >= 0 ? "+" : ""}${p.relationships.riven}, ` +
    `Varik ${p.relationships.varik >= 0 ? "+" : ""}${p.relationships.varik}`;
  const routesText = p.unlockedRoutes.map((r) => r.replaceAll("_", " ")).join(", ");
  const loopText = game.loopCount > 0
    ? `Loop echoes active (${game.loopCount}). Prior choices now alter encounters.`
    : "no echoes yet.";

  if (el.journalLore) el.journalLore.textContent = `Lore: ${lastLore}`;
  if (el.journalClues) el.journalClues.textContent = `Clues: ${clueText}`;
  if (el.journalRelations) el.journalRelations.textContent = `Relationships: ${relationText}`;
  if (el.journalRoutes) el.journalRoutes.textContent = `Routes: ${routesText}`;
  if (el.journalLoop) el.journalLoop.textContent = `Loop Notes: ${loopText}`;
}

function gainXp(player, amount) {
  player.xp += amount;
  while (player.xp >= player.xpToNext) {
    player.xp -= player.xpToNext;
    player.level += 1;
    player.xpToNext = Math.floor(player.xpToNext * 1.4);
    player.maxHp += randint(6, 10);
    player.attack += randint(1, 3);
    player.defense += randint(1, 2);
    if (player.role === "Wizard") {
      player.maxMana += 6;
      player.mana = player.maxMana;
    }
    player.hp = player.maxHp;
    logLine(`${player.name} reached level ${player.level}. Stats improved.`, "good");
    if (!player.companion && player.level >= 2) {
      player.companion = "Riven";
      logLine("Riven the Scout joins your party. Companion skill unlocked.", "good");
    }
  }
}

function updateHud() {
  if (!game.player) {
    el.heroName.textContent = "-";
    el.heroStats.textContent = "Create a hero to begin.";
  } else {
    const p = game.player;
    const manaText = p.role === "Wizard" ? ` | Mana ${p.mana}/${p.maxMana}` : "";
    const companionText = p.companion ? ` | Companion ${p.companion}` : "";
    el.heroName.textContent = `${p.name} the ${p.role} (Lv ${p.level})`;
    el.heroStats.textContent = `HP ${p.hp}/${p.maxHp}${manaText} | ATK ${p.attack} DEF ${p.defense} | XP ${p.xp}/${p.xpToNext} | Gold ${p.gold} | Potions ${p.potions} | Focus ${p.focus} | Clues ${p.clues.length} | Prep ${p.dragonPrep} | Loops ${game.loopCount} | Stance ${p.stance}${companionText}`;
  }

  if (!game.enemy || game.phase !== "battle") {
    el.enemyName.textContent = "None";
    el.enemyStats.textContent = "No active encounter.";
  } else {
    el.enemyName.textContent = game.enemy.name;
    el.enemyStats.textContent = `HP ${game.enemy.hp}/${game.enemy.maxHp} | ATK ${game.enemy.attack} DEF ${game.enemy.defense} | Intent ${game.enemyIntent}`;
  }
  renderDicePanel();
  renderJournal();
}

function setScene(title, html) {
  el.sceneTitle.textContent = title;
  el.sceneContent.innerHTML = html;
}

function setActions(actions) {
  el.actionButtons.innerHTML = "";
  actions.forEach((action) => {
    const btn = document.createElement("button");
    btn.textContent = action.label;
    if (action.kind) btn.classList.add(action.kind);
    btn.disabled = Boolean(action.disabled);
    btn.addEventListener("click", action.onClick);
    el.actionButtons.appendChild(btn);
  });
}

function buildBattleActions() {
  const enemy = game.enemy;
  const attackDc = getActionDc("Attack", enemy);
  const abilityDc = getActionDc("Ability", enemy);
  const runDc = getActionDc("Run", enemy);
  const potionDc = getActionDc("Potion", enemy);
  const actions = [
    { label: `Attack (DC ${attackDc})`, onClick: () => doPlayerAttack() },
    { label: `Class Ability (DC ${abilityDc})`, onClick: () => doClassAbility() },
    { label: `Drink Potion (DC ${potionDc})`, onClick: () => drinkPotion() },
    { label: `Run (DC ${runDc})`, kind: "secondary", onClick: () => attemptRun() },
    {
      label: game.player.focus >= 3 ? "Finisher (Focus 3)" : `Finisher (${game.player.focus}/3)`,
      kind: "danger",
      disabled: game.player.focus < 3,
      onClick: () => useFinisher(),
    },
    { label: "Stance: Aggressive", onClick: () => setStance("Aggressive") },
    { label: "Stance: Guarded", onClick: () => setStance("Guarded") },
    { label: "Stance: Cautious", onClick: () => setStance("Cautious") },
  ];
  if (game.player.companion) {
    actions.push({
      label: game.player.companionSkillUsed ? "Companion Skill (used)" : "Companion Skill: Mark Target",
      kind: "secondary",
      disabled: game.player.companionSkillUsed,
      onClick: () => useCompanionSkill(),
    });
  }
  return actions;
}

function setStance(stance) {
  game.player.stance = stance;
  logLine(`You shift stance to ${stance}.`);
  refresh();
}

function useCompanionSkill() {
  if (game.player.companionSkillUsed || !game.enemy) return;
  game.player.companionSkillUsed = true;
  const markDamage = randint(7, 12);
  game.enemy.hp = clamp(game.enemy.hp - markDamage, 0, game.enemy.maxHp);
  logLine(`${game.player.companion} marks the target for ${markDamage} damage.`, "good");
  if (game.enemy.hp <= 0) {
    resolveVictory();
    return;
  }
  enemyTurn();
  checkBattleState();
}

function useFinisher() {
  if (!game.enemy || game.player.focus < 3) return;
  game.player.focus -= 3;
  playAnim(el.enemyPanel, "anim-attack");
  playScreenImpact("screen-attack");
  const damage = randint(16, 26) + Math.floor(game.player.attack / 2);
  game.enemy.hp = clamp(game.enemy.hp - damage, 0, game.enemy.maxHp);
  logLine(`You unleash a Finisher for ${damage} damage!`, "good");
  if (game.enemy.hp <= 0) {
    resolveVictory();
    return;
  }
  enemyTurn();
  checkBattleState();
}

function rollEnemyIntent() {
  return pick(["Aggressive", "Guarded", "Tricky"]);
}

function getNatBonusDamage() {
  return game.lastDice && game.lastDice.autoSuccess ? randint(6, 10) : 0;
}

function applyNatFailPenalty(actionName) {
  if (!(game.lastDice && game.lastDice.autoFail)) return;
  if (actionName === "Attack" || actionName === "Ability") {
    const recoil = randint(1, 4);
    game.player.hp = clamp(game.player.hp - recoil, 0, game.player.maxHp);
    logLine(`Critical failure. You take ${recoil} recoil damage.`, "bad");
  }
}

function applyBattleModifierOutgoing(damage) {
  if (game.battleModifier && game.battleModifier.id === "blood_moon") {
    return damage + 2;
  }
  return damage;
}

function applyBattleModifierIncoming(damage) {
  if (game.battleModifier && game.battleModifier.id === "blood_moon") {
    return damage + 2;
  }
  return damage;
}

function applySuccessMomentum() {
  game.player.focus = Math.min(5, game.player.focus + 1);
  if (game.lastDice && game.lastDice.autoSuccess) {
    game.player.focus = Math.min(5, game.player.focus + 1);
  }
}

function applyFailMomentum() {
  game.player.focus = Math.max(0, game.player.focus - 1);
}

function rollBattleModifier() {
  return pick([
    { id: "blood_moon", name: "Blood Moon", text: "Both sides deal +2 damage." },
    { id: "arcane_mist", name: "Arcane Mist", text: "Ability checks are easier (DC -2)." },
    { id: "crumbling_ground", name: "Crumbling Ground", text: "Run easier (DC -2), potion harder (DC +2)." },
    { id: "sacred_breeze", name: "Sacred Breeze", text: "Potions heal +5 extra HP." },
  ]);
}

function buildEncounterFlavor(enemy, boss) {
  if (boss) {
    return {
      title: "Final Hunt",
      intro: "The Ancient Dragon descends from the ash clouds and the earth shakes.",
      twist: "Ash storms reduce visibility. Mistimed actions are punished.",
    };
  }
  const scenarios = [
    {
      title: "Wild Encounter: Broken Bridge",
      intro: `A ${enemy.name} waits on a collapsing rope bridge.`,
      twist: "Each failed action feels riskier as footing slips.",
    },
    {
      title: "Wild Encounter: Grave Fog",
      intro: `A ${enemy.name} emerges from cold graveyard mist.`,
      twist: "Shadowed terrain rewards precise timing and punishes panic.",
    },
    {
      title: "Wild Encounter: Ruined Gate",
      intro: `A ${enemy.name} blocks an ancient gate etched with runes.`,
      twist: "You sense traps nearby. Clean execution matters.",
    },
    {
      title: "Wild Encounter: Ravine Ambush",
      intro: `A ${enemy.name} drops from the cliffs above your path.`,
      twist: "The enemy has positional advantage until you stabilize.",
    },
  ];
  return pick(scenarios);
}

function getCurrentActId(player) {
  if (player.level >= 5) return "act_3";
  if (player.level >= 3) return "act_2";
  return "act_1";
}

function getPurposeWeightsForAct(actId) {
  if (actId === "act_1") {
    return [
      ["reveal_lore", 28],
      ["give_clue", 28],
      ["change_npc_relationship", 14],
      ["unlock_new_route", 12],
      ["prepare_for_dragon", 10],
      ["show_loop_consequence", 8],
    ];
  }
  if (actId === "act_2") {
    return [
      ["reveal_lore", 15],
      ["give_clue", 20],
      ["change_npc_relationship", 25],
      ["unlock_new_route", 22],
      ["prepare_for_dragon", 10],
      ["show_loop_consequence", 8],
    ];
  }
  return [
    ["reveal_lore", 10],
    ["give_clue", 16],
    ["change_npc_relationship", 14],
    ["unlock_new_route", 10],
    ["prepare_for_dragon", 30],
    ["show_loop_consequence", 20],
  ];
}

function resolvePurposeEncounter(purpose, routeType) {
  const p = game.player;
  const deepBonus = routeType === "deep" ? 1 : 0;

  if (purpose === "reveal_lore") {
    const loreLine = pick([
      "You uncover a mural: the dragon once guarded Ashvale, not conquered it.",
      "A broken obelisk names the Chronoseal and warns of recursive death.",
      "Temple shards imply the loop began when the seal was split into living hosts.",
    ]);
    if (!p.lore.includes(loreLine)) p.lore.push(loreLine);
    gainXp(p, 6 + deepBonus * 2);
    showExplorationResult("Lore Discovery", loreLine);
    return;
  }

  if (purpose === "give_clue") {
    const clue = pick([
      "seal_tunnel_map",
      "cult_watchword",
      "dragon_true_name_fragment",
      "ritual_anchor_location",
    ]);
    if (!p.clues.includes(clue)) p.clues.push(clue);
    gainXp(p, 8 + deepBonus * 2);
    showExplorationResult("Clue Found", `You secure a clue: ${clue.replaceAll("_", " ")}.`);
    return;
  }

  if (purpose === "change_npc_relationship") {
    const npc = pick(["elra", "mael", "riven", "varik"]);
    const shift = Math.random() < 0.65 ? 1 : -1;
    p.relationships[npc] += shift;
    if (Math.random() < 0.35) {
      startEncounter(false);
      return;
    }
    showExplorationResult(
      "Relationship Shift",
      `${npc.toUpperCase()} relationship ${shift > 0 ? "improved" : "worsened"} (${shift > 0 ? "+" : ""}${shift}).`
    );
    return;
  }

  if (purpose === "unlock_new_route") {
    const routes = ["sunken_archive", "obsidian_pass", "ashen_spine"];
    const locked = routes.filter((r) => !p.unlockedRoutes.includes(r));
    if (locked.length > 0) {
      const route = pick(locked);
      p.unlockedRoutes.push(route);
      showExplorationResult("Route Unlocked", `You discovered ${route.replaceAll("_", " ")}.`);
    } else {
      gainXp(p, 10);
      showExplorationResult("Route Mastery", "No new route remained locked. You gain route mastery XP.");
    }
    return;
  }

  if (purpose === "prepare_for_dragon") {
    p.dragonPrep += 1;
    if (Math.random() < 0.55) {
      showExplorationResult("Dragon Preparation", "You train anti-flame maneuvers. Dragon prep increased by 1.");
    } else {
      startEncounter(false);
    }
    return;
  }

  // show_loop_consequence
  if (game.loopCount <= 0) {
    gainXp(p, 4);
    showExplorationResult("Faint Echo", "You sense an unreal memory but cannot place it yet.");
    return;
  }
  const consequence = pick([
    "A villager recognizes your warning from a prior life and opens a hidden cache.",
    "A patrol lies dead where you ignored them in an earlier loop.",
    "A cultist anticipates your route, proving the loop has leaked to your enemies.",
  ]);
  p.gold += 8 + game.loopCount * 2;
  gainXp(p, 6 + game.loopCount);
  showExplorationResult("Loop Consequence", consequence);
}

function showIntro() {
  game.phase = "intro";
  game.player = null;
  game.enemy = null;
  game.encounters = 0;
  game.bossFight = false;
  game.lastDice = null;
  game.enemyIntent = "Aggressive";
  game.battleModifier = null;

  setScene(
    "Prepare Your Hero",
    `
      <span class="tag">The kingdom trembles beneath dragonfire.</span>
      <p>Choose a class and begin your campaign. Reach level 5 to challenge the Ancient Dragon.</p>
      <label for="heroInput">Hero Name</label>
      <input id="heroInput" class="name-input" maxlength="24" placeholder="Adventurer" />
    `
  );

  setActions([
    { label: "Start Fighter", onClick: () => startGame("Fighter") },
    { label: "Start Rogue", onClick: () => startGame("Rogue") },
    { label: "Start Wizard", onClick: () => startGame("Wizard") },
  ]);

  updateHud();
  logLine("A new saga begins.");
  loadStoryContent();
}

function startGame(role) {
  const input = document.getElementById("heroInput");
  const name = (input?.value || "").trim() || "Adventurer";
  game.player = createPlayer(name, role);
  logLine(`${name} enters the realm as a ${role}.`, "good");
  showTown();
}

function showTown() {
  game.phase = "town";
  game.enemy = null;
  game.lastRoute = "outer";

  const levelReady = game.player.level >= 5;
  const rumors = [
    "Rumors spread of monsters in the frontier.",
    "Merchants whisper of a cursed road where parties vanish.",
    "A hunter reports organized raiders scouting the old ruins.",
    "Locals claim the wilds change after each moonrise.",
  ];
  setScene(
    "Town of Emberfall",
    `
      <span class="tag">Safe Zone</span>
      <p>Rest, gather supplies, and decide when to leave for the wilds.</p>
      <p>${levelReady ? "A messenger warns: the Dragon has awoken." : pick(rumors)}</p>
    `
  );

  const actions = [
    {
      label: "Rest at Inn (10g)",
      onClick: () => {
        if (game.player.gold < 10) {
          logLine("Not enough gold for the inn.", "bad");
          return;
        }
        game.player.gold -= 10;
        game.player.hp = game.player.maxHp;
        game.player.mana = game.player.maxMana;
        logLine("You rest and recover fully.", "good");
        refresh();
      },
    },
    {
      label: "Buy Potion (12g)",
      onClick: () => {
        if (game.player.gold < 12) {
          logLine("Not enough gold for a potion.", "bad");
          return;
        }
        game.player.gold -= 12;
        game.player.potions += 1;
        logLine("Potion added to your inventory.", "good");
        refresh();
      },
    },
    { label: "Venture Forth", kind: "secondary", onClick: () => showExploration() },
  ];

  if (levelReady) {
    actions.push({ label: "Hunt Ancient Dragon", kind: "danger", onClick: () => startEncounter(true) });
  }

  setActions(actions);
  updateHud();
}

function showExploration() {
  game.phase = "explore";
  setScene(
    "Whispering Wilds",
    `
      <span class="tag">Exploration</span>
      <p>You leave Emberfall and step into shifting mist and broken trails.</p>
      <p>Choose your approach. Safer routes have fewer encounters, deeper routes are riskier but richer.</p>
    `
  );
  setActions([
    { label: "Scout Outer Trail (95% encounter)", onClick: () => resolveExploration(0.95, "outer") },
    { label: "Push Deeper (95% encounter)", kind: "secondary", onClick: () => resolveExploration(0.95, "deep") },
    { label: "Return to Town", onClick: () => showTown() },
  ]);
  updateHud();
}

function showExplorationResult(title, text) {
  setScene(
    title,
    `
      <span class="tag">Wilds Outcome</span>
      <p>${text}</p>
    `
  );
  setActions([
    { label: "Keep Exploring", onClick: () => showExploration() },
    { label: "Return to Town", onClick: () => showTown() },
  ]);
  updateHud();
}

function resolveExploration(encounterChance, routeType) {
  game.lastRoute = routeType;
  const routeFlavor =
    routeType === "deep"
      ? "You venture into older ruins where the air tastes like ash."
      : "You keep to narrow hunter trails near Emberfall.";
  logLine(routeFlavor);

  if (Math.random() > encounterChance) {
    const xpGain = routeType === "deep" ? randint(6, 10) : randint(3, 6);
    gainXp(game.player, xpGain);
    showExplorationResult(
      "Calm Before the Storm",
      `No major threat appears. You map the terrain and gain ${xpGain} XP.`
    );
    return;
  }
  const actId = getCurrentActId(game.player);
  const purpose = weightedChoice(getPurposeWeightsForAct(actId));
  logLine(`[Purpose] ${purpose.replaceAll("_", " ")}`);
  resolvePurposeEncounter(purpose, routeType);
}

function startEncounter(boss) {
  game.phase = "battle";
  game.bossFight = boss;
  game.enemy = buildEnemy(game.player.level, boss, game.encounters, game.lastRoute);
  game.player.tempDefense = 0;
  game.player.companionSkillUsed = false;
  game.lastDice = null;
  game.enemyIntent = rollEnemyIntent();
  game.battleModifier = rollBattleModifier();

  const flavor = buildEncounterFlavor(game.enemy, boss);

  setScene(
    flavor.title,
    `
      <span class="tag">Battle</span>
      <p>${flavor.intro}</p>
      <p>${flavor.twist}</p>
      <p>Battlefield: <strong>${game.battleModifier.name}</strong> - ${game.battleModifier.text}</p>
      <p>Enemy Intent: <strong>${game.enemyIntent}</strong> (counter with the right stance for +2 roll bonus)</p>
      <p>Choose an action option. Each one rolls a d20 check against its DC.</p>
    `
  );

  setActions(buildBattleActions());

  logLine(`${game.enemy.name} appears!`, "bad");
  updateHud();
}

function doPlayerAttack() {
  const p = game.player;
  const e = game.enemy;
  const attackDc = getActionDc("Attack", e);
  playAnim(el.enemyPanel, "anim-attack");
  playScreenImpact("screen-attack");
  if (!rollActionCheck(p, "Attack", attackDc)) {
    applyFailMomentum();
    applyNatFailPenalty("Attack");
    logLine("Your attack misses its window.", "bad");
    afterPlayerAction(true);
    return;
  }
  let damage = calcDamage(p.attack, e.defense) + getNatBonusDamage();
  damage = applyBattleModifierOutgoing(damage);
  applySuccessMomentum();

  if (p.role === "Rogue" && Math.random() < 0.28) {
    damage = Math.floor(damage * 1.8);
    logLine("Critical strike.", "good");
  }

  e.hp = clamp(e.hp - damage, 0, e.maxHp);
  logLine(`You hit ${e.name} for ${damage} damage.`);
  afterPlayerAction(true);
}

function doClassAbility() {
  const p = game.player;
  const e = game.enemy;
  const abilityDc = getActionDc("Ability", e);
  playAnim(el.actionsPanel, "anim-cast");
  playScreenImpact("screen-cast");
  if (!rollActionCheck(p, "Ability", abilityDc)) {
    applyFailMomentum();
    applyNatFailPenalty("Ability");
    logLine("You fail to execute the ability cleanly.", "bad");
    afterPlayerAction(true);
    return;
  }

  if (p.role === "Fighter") {
    const damage = applyBattleModifierOutgoing(calcDamage(p.attack + 4, e.defense) + getNatBonusDamage());
    e.hp = clamp(e.hp - damage, 0, e.maxHp);
    applySuccessMomentum();
    p.tempDefense += 1;
    logLine(`Shield Bash deals ${damage}. Defense rises by 1 this fight.`, "good");
    afterPlayerAction(true);
    return;
  }

  if (p.role === "Rogue") {
    let damage = applyBattleModifierOutgoing(calcDamage(p.attack + 6, e.defense) + getNatBonusDamage());
    if (Math.random() < 0.4) {
      damage += 6;
      logLine("Perfect angle. Bonus damage.", "good");
    }
    e.hp = clamp(e.hp - damage, 0, e.maxHp);
    applySuccessMomentum();
    logLine(`Backstab deals ${damage} damage.`, "good");
    afterPlayerAction(true);
    return;
  }

  const cost = 8;
  if (p.mana < cost) {
    logLine("Not enough mana for Arcane Blast.", "bad");
    refresh();
    return;
  }
  p.mana -= cost;
  const damage = applyBattleModifierOutgoing(calcDamage(p.attack + 10, e.defense, 2) + getNatBonusDamage());
  e.hp = clamp(e.hp - damage, 0, e.maxHp);
  applySuccessMomentum();
  logLine(`Arcane Blast deals ${damage} damage.`, "good");
  afterPlayerAction(true);
}

function drinkPotion() {
  const p = game.player;
  if (p.potions <= 0) {
    logLine("No potions left.", "bad");
    refresh();
    return;
  }

  if (!rollActionCheck(p, "Potion", getActionDc("Potion", game.enemy || { defense: 0 }))) {
    applyFailMomentum();
    applyNatFailPenalty("Potion");
    logLine("You fumble and drop the potion. It shatters.", "bad");
    p.potions = Math.max(0, p.potions - 1);
    afterPlayerAction(true);
    return;
  }

  p.potions -= 1;
  playAnim(el.heroPanel, "anim-heal");
  playScreenImpact("screen-heal");
  const potionBonus = game.battleModifier && game.battleModifier.id === "sacred_breeze" ? 5 : 0;
  const healed = Math.min(18 + potionBonus, p.maxHp - p.hp);
  p.hp += healed;
  applySuccessMomentum();
  logLine(`You recover ${healed} HP from a potion.`, "good");
  afterPlayerAction(true);
}

function attemptRun() {
  const runDc = getActionDc("Run", game.enemy || { defense: 0 });
  playAnim(el.scenePanel, "anim-run");
  playScreenImpact("screen-run");
  if (rollActionCheck(game.player, "Run", runDc)) {
    applySuccessMomentum();
    logLine("You escaped the encounter.");
    game.player.tempDefense = 0;
    showTown();
    return;
  }

  logLine("You failed to escape.", "bad");
  applyFailMomentum();
  enemyTurn();
  checkBattleState();
}

function enemyTurn() {
  const p = game.player;
  const e = game.enemy;
  if (!e || e.hp <= 0) return;

  const defense = p.defense + p.tempDefense;
  let damage;
  if (Math.random() < e.abilityChance) {
    damage = calcDamage(e.attack + randint(2, 6), defense);
    logLine(`${e.name} uses ${e.abilityName}.`, "bad");
  } else {
    damage = calcDamage(e.attack, defense);
    logLine(`${e.name} attacks.`);
  }

  if (!e.enraged && e.hp <= Math.floor(e.maxHp / 2)) {
    e.enraged = true;
    e.attack += 2;
    e.abilityChance = Math.min(0.8, e.abilityChance + 0.12);
    logLine(`${e.name} enters an enraged phase!`, "bad");
  }

  const finalDamage = applyBattleModifierIncoming(damage);
  p.hp = clamp(p.hp - finalDamage, 0, p.maxHp);
  playAnim(el.heroPanel, "anim-hit");
  playScreenImpact("screen-hit");
  game.enemyIntent = rollEnemyIntent();
  logLine(`You take ${finalDamage} damage.`, "bad");
  logLine(`Enemy shifts intent to ${game.enemyIntent}.`);
}

function afterPlayerAction(enemyActs) {
  if (game.enemy.hp <= 0) {
    resolveVictory();
    return;
  }

  if (enemyActs) {
    enemyTurn();
  }

  checkBattleState();
}

function resolveVictory() {
  const p = game.player;
  const e = game.enemy;

  logLine(`You defeated ${e.name}.`, "good");
  gainXp(p, e.xpReward);
  p.gold += e.goldReward;
  p.tempDefense = 0;
  p.focus = Math.min(5, p.focus + 1);
  logLine(`Rewards: ${e.xpReward} XP and ${e.goldReward} gold.`, "good");

  if (game.bossFight) {
    game.phase = "victory";
    setScene(
      "Victory",
      `
        <span class="tag">Realm Saved</span>
        <p>You slew the Ancient Dragon. Songs will remember your name.</p>
      `
    );
    setActions([{ label: "Play Again", onClick: () => showIntro() }]);
    game.enemy = null;
    updateHud();
    return;
  }

  game.encounters += 1;
  if (game.encounters % 3 === 0) {
    p.potions += 1;
    logLine("A traveler thanks you and gives you a potion.", "good");
  }
  showExplorationResult("Skirmish Won", "The path opens after the battle. You can press onward or return to Emberfall.");
}

function checkBattleState() {
  if (game.player.hp <= 0) {
    game.loopCount += 1;
    game.phase = "gameOver";
    game.enemy = null;
    game.player.tempDefense = 0;
    setScene(
      "Game Over",
      `
        <span class="tag">Fallen Hero</span>
        <p>You have fallen in battle. The realm waits for another champion.</p>
      `
    );
    setActions([{ label: "Try Again", onClick: () => showIntro() }]);
    logLine("You have fallen in battle.", "bad");
    updateHud();
    return;
  }

  refresh();
}

function refresh() {
  updateHud();
  if (game.phase === "battle" && game.enemy) {
    setActions(buildBattleActions());
  }
}

showIntro();
