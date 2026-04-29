import random
from dataclasses import dataclass, field


def clamp(value: int, low: int, high: int) -> int:
    return max(low, min(high, value))


@dataclass
class Character:
    name: str
    role: str
    level: int
    xp: int
    xp_to_next: int
    hp: int
    max_hp: int
    attack: int
    defense: int
    gold: int
    potions: int
    mana: int = 0
    max_mana: int = 0
    checkpoint: str = "Ashvale Checkpoint Sigil"
    loop_memories: list[str] = field(default_factory=list)
    skills: list[str] = field(default_factory=lambda: ["Strike", "Guard", "Observe"])
    skill_bonuses: dict[str, int] = field(default_factory=dict)
    loops: int = 0
    inspiration: int = 0
    companions: list[str] = field(default_factory=list)

    def alive(self) -> bool:
        return self.hp > 0

    def heal_full(self) -> None:
        self.hp = self.max_hp
        self.mana = self.max_mana

    def gain_xp(self, amount: int) -> None:
        self.xp += amount
        while self.xp >= self.xp_to_next:
            self.xp -= self.xp_to_next
            self.level_up()

    def level_up(self) -> None:
        self.level += 1
        self.xp_to_next = int(self.xp_to_next * 1.4)
        self.max_hp += random.randint(6, 10)
        self.attack += random.randint(1, 3)
        self.defense += random.randint(1, 2)
        if self.role == "Wizard":
            self.max_mana += 6
            self.mana = self.max_mana
        self.hp = self.max_hp
        print(f"\n*** {self.name} reached level {self.level}! Stats improved. ***")


@dataclass
class Enemy:
    name: str
    hp: int
    max_hp: int
    attack: int
    defense: int
    xp_reward: int
    gold_reward: int
    ability_name: str
    ability_chance: float

    def alive(self) -> bool:
        return self.hp > 0


@dataclass
class CheckpointState:
    location: str
    level: int
    xp: int
    xp_to_next: int
    hp: int
    max_hp: int
    attack: int
    defense: int
    gold: int
    potions: int
    mana: int
    max_mana: int


def choose_class(name: str) -> Character:
    print("\nChoose your class:")
    print("1. Fighter (high health, steady damage)")
    print("2. Rogue   (high crit chance)")
    print("3. Wizard  (spells and mana)")

    while True:
        choice = input("> ").strip()
        if choice == "1":
            return Character(
                name, "Fighter", 1, 0, 30, 40, 40, 8, 4, 15, 2,
                skill_bonuses={"Athletics": 4, "Intimidation": 3, "Insight": 1, "Persuasion": 1}
            )
        if choice == "2":
            return Character(
                name, "Rogue", 1, 0, 30, 32, 32, 10, 3, 15, 2,
                skill_bonuses={"Stealth": 4, "Insight": 3, "Persuasion": 2, "Intimidation": 1}
            )
        if choice == "3":
            return Character(
                name, "Wizard", 1, 0, 30, 28, 28, 7, 2, 15, 2, mana=20, max_mana=20,
                skill_bonuses={"Arcana": 4, "Insight": 3, "Persuasion": 2, "Intimidation": 0}
            )
        print("Please choose 1, 2, or 3.")


def snapshot_checkpoint(player: Character, location: str) -> CheckpointState:
    return CheckpointState(
        location=location,
        level=player.level,
        xp=player.xp,
        xp_to_next=player.xp_to_next,
        hp=player.hp,
        max_hp=player.max_hp,
        attack=player.attack,
        defense=player.defense,
        gold=player.gold,
        potions=player.potions,
        mana=player.mana,
        max_mana=player.max_mana,
    )


def rewind_to_checkpoint(player: Character, checkpoint: CheckpointState, cause: str, fate_shift: int) -> int:
    memory = (
        f"Loop {player.loops + 1}: You died to {cause}. "
        f"You remember enemy patterns and danger signs."
    )
    player.loop_memories.append(memory)
    player.loops += 1
    print("\n--- TIME LOOP TRIGGERED ---")
    print(f"The world rewinds to {checkpoint.location}, but your memory remains.")
    print(f"Memory retained: {memory}")

    player.level = checkpoint.level
    player.xp = checkpoint.xp
    player.xp_to_next = checkpoint.xp_to_next
    player.hp = checkpoint.hp
    player.max_hp = checkpoint.max_hp
    player.attack = checkpoint.attack
    player.defense = checkpoint.defense
    player.gold = checkpoint.gold
    player.potions = checkpoint.potions
    player.mana = checkpoint.mana
    player.max_mana = checkpoint.max_mana

    # Slightly alter future outcomes after each loop.
    return fate_shift + 1


def build_enemy(player_level: int, fate_shift: int, boss: bool = False) -> Enemy:
    if boss:
        lvl = max(5, player_level + fate_shift // 2)
        hp = 90 + lvl * 8 + fate_shift * 3
        return Enemy(
            name="Ancient Dragon",
            hp=hp,
            max_hp=hp,
            attack=12 + lvl,
            defense=5 + lvl // 2,
            xp_reward=130,
            gold_reward=110,
            ability_name="Flame Breath",
            ability_chance=0.35 + min(0.15, fate_shift * 0.02),
        )

    templates = [
        ("Goblin Raider", 24, 7, 2, "Dirty Strike", 0.15),
        ("Skeleton Knight", 32, 8, 3, "Bone Shield", 0.2),
        ("Orc Brute", 38, 10, 3, "Smash", 0.22),
        ("Cult Adept", 30, 9, 2, "Shadow Bolt", 0.25),
    ]

    name, base_hp, base_atk, base_def, ability_name, ability_chance = random.choice(templates)
    lvl = max(1, player_level + random.choice([-1, 0, 1]))
    hp = base_hp + lvl * random.randint(3, 6) + fate_shift
    atk = base_atk + lvl + fate_shift // 2
    defense = base_def + lvl // 2
    xp = 14 + lvl * 8
    gold = 8 + lvl * 5

    return Enemy(name, hp, hp, atk, defense, xp, gold, ability_name, ability_chance)


def calc_damage(atk: int, defense: int, variance: int = 3) -> int:
    raw = atk + random.randint(-variance, variance)
    return max(1, raw - defense)


def weighted_choice(options: list[tuple[str, int]]) -> str:
    labels = [label for label, _ in options]
    weights = [weight for _, weight in options]
    return random.choices(labels, weights=weights, k=1)[0]


def roll_d20() -> int:
    return random.randint(1, 20)


def skill_check(player: Character, skill: str, dc: int) -> bool:
    bonus = player.skill_bonuses.get(skill, 0)
    roll = roll_d20()
    total = roll + bonus
    print(f"Skill Check [{skill}] DC {dc}: rolled {roll} + {bonus} = {total}")
    if total >= dc:
        print("Success.")
        return True
    if player.inspiration > 0:
        print("You may spend Inspiration for a reroll.")
        print("1. Spend Inspiration")
        print("2. Keep failure")
        choice = input("> ").strip()
        if choice == "1":
            player.inspiration -= 1
            reroll = roll_d20()
            total = reroll + bonus
            print(f"Reroll: {reroll} + {bonus} = {total}")
            if total >= dc:
                print("Success on reroll.")
                return True
    print("Failure.")
    return False


def print_player_status(player: Character) -> None:
    mana = f" | Mana: {player.mana}/{player.max_mana}" if player.role == "Wizard" else ""
    memory_text = player.loop_memories[-1] if player.loop_memories else "None yet."
    print("\n2) Player Status")
    print(
        f"{player.name} ({player.role}) | HP: {player.hp}/{player.max_hp}{mana} | "
        f"Level: {player.level} | EXP: {player.xp}/{player.xp_to_next}"
    )
    print(
        f"Gold: {player.gold} | Inventory: Potions x{player.potions} | "
        f"Skills: {', '.join(player.skills)}"
    )
    companion_line = ", ".join(player.companions) if player.companions else "None"
    print(f"Checkpoint: {player.checkpoint} | Loops: {player.loops} | Inspiration: {player.inspiration}")
    print(f"Companions: {companion_line}")
    print(f"Loop Memory: {memory_text}")


def print_story_and_choices(story: str, choices: list[str]) -> None:
    print("\n1) Story Narration")
    print(story)
    print("\n3) Available Choices")
    for i, choice in enumerate(choices, start=1):
        print(f"{i}. {choice}")


def use_class_ability(player: Character, enemy: Enemy) -> bool:
    if player.role == "Fighter":
        print("You use Shield Bash!")
        dmg = calc_damage(player.attack + 4, enemy.defense)
        enemy.hp = clamp(enemy.hp - dmg, 0, enemy.max_hp)
        player.defense += 1
        print(f"Shield Bash deals {dmg} damage. Defense rises by 1 this battle.")
        return True

    if player.role == "Rogue":
        print("You use Backstab!")
        dmg = calc_damage(player.attack + 6, enemy.defense)
        if random.random() < 0.4:
            dmg += 6
            print("Perfect angle! Bonus damage.")
        enemy.hp = clamp(enemy.hp - dmg, 0, enemy.max_hp)
        print(f"Backstab deals {dmg} damage.")
        return True

    if player.role == "Wizard":
        cost = 8
        if player.mana < cost:
            print("Not enough mana.")
            return False
        player.mana -= cost
        print("You cast Arcane Blast!")
        dmg = calc_damage(player.attack + 10, enemy.defense, variance=2)
        enemy.hp = clamp(enemy.hp - dmg, 0, enemy.max_hp)
        print(f"Arcane Blast deals {dmg} damage.")
        return True

    return False


def player_turn(player: Character, enemy: Enemy) -> bool:
    print(f"\nEnemy: {enemy.name} HP {enemy.hp}/{enemy.max_hp}")
    print("1. Strike")
    print("2. Class Ability")
    print("3. Guard (reduce next damage)")
    print("4. Drink Potion (+18 HP)")
    print("5. Observe")
    print("6. Run")
    while True:
        choice = input("> ").strip()
        if choice == "1":
            dmg = calc_damage(player.attack, enemy.defense)
            if player.role == "Rogue" and random.random() < 0.28:
                dmg = int(dmg * 1.8)
                print("Critical strike!")
            enemy.hp = clamp(enemy.hp - dmg, 0, enemy.max_hp)
            print(f"You hit {enemy.name} for {dmg} damage.")
            return True
        if choice == "2":
            return use_class_ability(player, enemy)
        if choice == "3":
            player.defense += 2
            print("You brace for impact. Defense +2 this round.")
            return True
        if choice == "4":
            if player.potions <= 0:
                print("No potions left.")
                continue
            player.potions -= 1
            healed = min(18, player.max_hp - player.hp)
            player.hp += healed
            print(f"You recover {healed} HP.")
            return True
        if choice == "5":
            print(
                f"{enemy.name} looks dangerous. ATK around {enemy.attack}, "
                f"DEF around {enemy.defense}. Ability: {enemy.ability_name}."
            )
            return True
        if choice == "6":
            if random.random() < 0.45:
                print("You escaped!")
                return False
            print("You failed to escape!")
            return True
        print("Choose 1-6.")


def enemy_turn(player: Character, enemy: Enemy, fate_shift: int) -> None:
    if not enemy.alive():
        return
    special_rate = min(0.85, enemy.ability_chance + fate_shift * 0.03)
    special = random.random() < special_rate
    if special:
        bonus = random.randint(2, 6)
        dmg = calc_damage(enemy.attack + bonus, player.defense)
        print(f"{enemy.name} uses {enemy.ability_name}!")
    else:
        dmg = calc_damage(enemy.attack, player.defense)
        print(f"{enemy.name} attacks!")

    # Fate distortion: repeated loops make familiar foes adapt.
    if fate_shift >= 3 and "Goblin" in enemy.name and random.random() < 0.4:
        trap_dmg = random.randint(2, 5)
        dmg += trap_dmg
        print(f"{enemy.name} springs an ambush trap! (+{trap_dmg} damage)")

    player.hp = clamp(player.hp - dmg, 0, player.max_hp)
    print(f"You take {dmg} damage.")


def battle(player: Character, enemy: Enemy, fate_shift: int = 0) -> str:
    base_defense = player.defense
    print(f"\nEncounter! A {enemy.name} appears!")
    if fate_shift >= 3 and "Goblin" in enemy.name:
        print("The goblins move differently this loop. You sense a prepared ambush.")
    while player.alive() and enemy.alive():
        acted = player_turn(player, enemy)
        if not acted:
            player.defense = base_defense
            return "escaped"
        if enemy.alive():
            enemy_turn(player, enemy, fate_shift)
            player.defense = max(base_defense, player.defense - 2)
    player.defense = base_defense
    if player.alive():
        print(f"\nYou defeated {enemy.name}!")
        player.gain_xp(enemy.xp_reward)
        player.gold += enemy.gold_reward
        print(f"Gained {enemy.xp_reward} XP and {enemy.gold_reward} gold.")
        return "won"
    print("\nYou have fallen in battle.")
    return "dead"


def encounter_event(player: Character, fate_shift: int) -> str:
    stable_outcomes = [
        ("A hidden trap snaps shut under your feet.", -10, 0, 0),
        ("A wandering healer patches your wounds.", 10, 0, 0),
        ("You find a silver cache beneath old roots.", 0, 18, 0),
        ("A strange fruit restores your spirit.", 6, 0, 1),
    ]
    shifted_outcomes = [
        ("Rusted wires trigger: a buried trap tears into you.", -14, 0, 0),
        ("A warped shrine restores your body, but drains your purse.", 14, -6, 0),
        ("You find a loop-marked chest with richer coin.", 0, 30, 0),
        ("A memory echo guides you to supplies.", 4, 0, 2),
    ]
    if fate_shift >= 3:
        story, hp_delta, gold_delta, pot_delta = random.choice(shifted_outcomes)
    else:
        story, hp_delta, gold_delta, pot_delta = random.choice(stable_outcomes)

    if fate_shift >= 5 and hp_delta < 0:
        hp_delta -= 2

    player.hp = clamp(player.hp + hp_delta, 0, player.max_hp)
    player.gold = max(0, player.gold + gold_delta)
    player.potions += pot_delta
    print(story)
    if player.hp <= 0:
        return "dead"
    return "ok"


def encounter_npc(player: Character) -> str:
    print("An old scout recognizes the checkpoint mark on your wrist.")
    if random.random() < 0.5:
        player.potions += 1
        print("Scout gift: +1 potion.")
    else:
        player.gain_xp(8)
        print("Scout advice: +8 XP.")
    return "ok"


def encounter_dialogue(player: Character, fate_shift: int) -> str:
    print("\nYou meet a tense bandit captain blocking a ruin gate.")
    print("BG3-style dialogue options:")
    print("1. [Persuasion] Convince them to stand down")
    print("2. [Intimidation] Threaten overwhelming force")
    print("3. [Insight] Read their fear, then negotiate")
    print("4. Attack immediately")
    choice = input("> ").strip()
    dc = 12 + min(4, fate_shift)

    if choice == "1":
        if skill_check(player, "Persuasion", dc):
            print("The captain lowers their blade and offers passage.")
            player.gold += 18
            player.gain_xp(12)
            if random.random() < 0.3:
                player.inspiration += 1
                print("Roleplay reward: +1 Inspiration.")
            return "ok"
    elif choice == "2":
        if skill_check(player, "Intimidation", dc + 1):
            print("They scatter in panic, dropping supplies.")
            player.potions += 1
            player.gain_xp(10)
            return "ok"
    elif choice == "3":
        if skill_check(player, "Insight", dc):
            print("You spot the real leader's hesitation and broker a truce.")
            player.gold += 12
            player.gain_xp(14)
            if not player.companions and random.random() < 0.25:
                player.companions.append("Riven the Scout")
                print("A scout named Riven joins you as a companion.")
            return "ok"

    print("Negotiation collapses into violence.")
    ambush = Enemy(
        "Bandit Ambush Leader",
        34 + fate_shift * 2,
        34 + fate_shift * 2,
        9 + fate_shift // 2,
        3 + fate_shift // 3,
        18 + fate_shift * 2,
        16 + fate_shift * 2,
        "Backline Volley",
        0.22 + min(0.15, fate_shift * 0.02),
    )
    return battle(player, ambush, fate_shift)


def encounter_treasure(player: Character) -> str:
    found_gold = random.randint(10, 24)
    player.gold += found_gold
    if random.random() < 0.4:
        player.potions += 1
        print(f"You uncover an old stash: {found_gold} gold and 1 potion.")
    else:
        print(f"You uncover an old stash: {found_gold} gold.")
    return "ok"


def exploration_phase(player: Character, fate_shift: int) -> str:
    print("\nYou move through the Whispering Wilds.")
    encounter_chance = min(0.55, 0.30 + fate_shift * 0.04)
    if random.random() >= encounter_chance:
        print("No major encounter this stretch. You map safer paths.")
        player.gain_xp(4 + min(4, fate_shift))
        return "ok"

    if fate_shift >= 3:
        encounter_type = weighted_choice(
            [("enemy", 38), ("event", 27), ("npc", 10), ("treasure", 10), ("dialogue", 15)]
        )
    else:
        encounter_type = weighted_choice(
            [("enemy", 25), ("event", 20), ("npc", 20), ("treasure", 20), ("dialogue", 15)]
        )

    if encounter_type == "enemy":
        enemy = build_enemy(player.level, fate_shift)
        return battle(player, enemy, fate_shift)
    if encounter_type == "event":
        return encounter_event(player, fate_shift)
    if encounter_type == "npc":
        return encounter_npc(player)
    if encounter_type == "dialogue":
        return encounter_dialogue(player, fate_shift)
    return encounter_treasure(player)


def manage_inventory(player: Character) -> None:
    print("\nInventory:")
    print(f"- Potion x{player.potions}")
    print(f"- Gold {player.gold}")
    print(f"- Inspiration {player.inspiration}")
    print("1. Use potion")
    print("2. Reflect on loop memory (+small chance inspiration)")
    print("3. Back")
    choice = input("> ").strip()
    if choice == "1":
        if player.potions <= 0:
            print("No potions to use.")
            return
        player.potions -= 1
        healed = min(18, player.max_hp - player.hp)
        player.hp += healed
        print(f"You recover {healed} HP.")
    elif choice == "2":
        if player.loop_memories and random.random() < 0.35:
            player.inspiration += 1
            print("Your past failures sharpen your resolve. +1 Inspiration.")
        else:
            print("You reflect, but gain no new clarity this time.")


def training_fight(player: Character, fate_shift: int) -> str:
    dummy = Enemy("Sparring Warden", 22 + fate_shift, 22 + fate_shift, 6 + fate_shift // 2, 2, 10, 6, "Feint", 0.1)
    return battle(player, dummy, fate_shift)


def intro() -> None:
    print("=" * 56)
    print("   CHRONICLES OF ASH - LOOPBOUND RPG ADVENTURE")
    print("=" * 56)
    print("The Ancient Dragon stirs. Every death rewinds time.")
    print("Retain memory. Change fate. Save the realm.\n")


def main() -> None:
    intro()
    name = input("Enter your hero name: ").strip() or "Adventurer"
    player = choose_class(name)
    checkpoint = snapshot_checkpoint(player, "Ashvale Checkpoint Sigil")
    fate_shift = 0

    while True:
        story = (
            "You stand in Ashvale with the checkpoint sigil humming in your palm. "
            "The wilds beyond town can bring enemies, strange events, travelers, or treasure."
        )
        choices = [
            "Explore the Whispering Wilds (30% encounter chance)",
            "Train at the yard (safe combat, low reward)",
            "Visit Captain Elra (rest: 10 gold, full heal)",
            "Open inventory",
            "Update checkpoint",
            "Challenge the Ancient Dragon (requires level 5)",
            "Give up",
        ]
        print_story_and_choices(story, choices)
        print_player_status(player)

        choice = input("\n> ").strip()
        result = "ok"

        if choice == "1":
            result = exploration_phase(player, fate_shift)
        elif choice == "2":
            result = training_fight(player, fate_shift)
        elif choice == "3":
            if player.gold < 10:
                print("Captain Elra refuses free lodging. You need 10 gold.")
            else:
                player.gold -= 10
                player.heal_full()
                if random.random() < 0.2:
                    player.inspiration += 1
                    print("Your campfire discussion sparks new resolve. +1 Inspiration.")
                print("You rest and recover completely.")
        elif choice == "4":
            manage_inventory(player)
        elif choice == "5":
            checkpoint = snapshot_checkpoint(player, "Ashvale Checkpoint Sigil")
            print("Checkpoint updated. Future loops return here.")
        elif choice == "6":
            if player.level < 5:
                print("You are not strong enough yet. Reach level 5 first.")
            else:
                boss = build_enemy(player.level, fate_shift, boss=True)
                result = battle(player, boss, fate_shift)
                if result == "won":
                    print("\nYou slew the Ancient Dragon. The realm is saved!")
                    return
        elif choice == "7":
            print("\nYou abandon the quest. The dragon's shadow covers the realm.")
            print("Game Over.")
            return
        else:
            print("Choose a valid option.")

        if result == "dead":
            fate_shift = rewind_to_checkpoint(player, checkpoint, "a lethal encounter", fate_shift)


if __name__ == "__main__":
    random.seed()
    main()
