import random
from dataclasses import dataclass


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


def choose_class(name: str) -> Character:
    print("\nChoose your class:")
    print("1. Fighter (high health, steady damage)")
    print("2. Rogue   (high crit chance)")
    print("3. Wizard  (spells and mana)")

    while True:
        choice = input("> ").strip()
        if choice == "1":
            return Character(name, "Fighter", 1, 0, 30, 40, 40, 8, 4, 15, 2)
        if choice == "2":
            return Character(name, "Rogue", 1, 0, 30, 32, 32, 10, 3, 15, 2)
        if choice == "3":
            return Character(name, "Wizard", 1, 0, 30, 28, 28, 7, 2, 15, 2, mana=20, max_mana=20)
        print("Please choose 1, 2, or 3.")


def build_enemy(player_level: int, boss: bool = False) -> Enemy:
    if boss:
        lvl = max(5, player_level)
        hp = 90 + lvl * 8
        return Enemy(
            name="Ancient Dragon",
            hp=hp,
            max_hp=hp,
            attack=12 + lvl,
            defense=5 + lvl // 2,
            xp_reward=120,
            gold_reward=90,
            ability_name="Flame Breath",
            ability_chance=0.35,
        )

    templates = [
        ("Goblin Raider", 24, 7, 2, "Dirty Strike", 0.15),
        ("Skeleton Knight", 32, 8, 3, "Bone Shield", 0.2),
        ("Orc Brute", 38, 10, 3, "Smash", 0.22),
        ("Cult Adept", 30, 9, 2, "Shadow Bolt", 0.25),
    ]

    name, base_hp, base_atk, base_def, ability_name, ability_chance = random.choice(templates)
    lvl = max(1, player_level + random.choice([-1, 0, 1]))
    hp = base_hp + lvl * random.randint(3, 6)
    atk = base_atk + lvl
    defense = base_def + lvl // 2
    xp = 14 + lvl * 8
    gold = 8 + lvl * 5

    return Enemy(name, hp, hp, atk, defense, xp, gold, ability_name, ability_chance)


def calc_damage(atk: int, defense: int, variance: int = 3) -> int:
    raw = atk + random.randint(-variance, variance)
    return max(1, raw - defense)


def print_status(player: Character, enemy: Enemy) -> None:
    mana_line = f" | Mana: {player.mana}/{player.max_mana}" if player.role == "Wizard" else ""
    print(f"\n{player.name} - HP: {player.hp}/{player.max_hp}{mana_line} | Potions: {player.potions} | Gold: {player.gold}")
    print(f"{enemy.name} - HP: {enemy.hp}/{enemy.max_hp}")


def player_turn(player: Character, enemy: Enemy) -> bool:
    print("\nYour turn:")
    print("1. Attack")
    print("2. Class Ability")
    print("3. Drink Potion (+18 HP)")
    print("4. Run")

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
            if player.potions <= 0:
                print("No potions left.")
                continue
            player.potions -= 1
            healed = min(18, player.max_hp - player.hp)
            player.hp += healed
            print(f"You drink a potion and recover {healed} HP.")
            return True

        if choice == "4":
            if random.random() < 0.45:
                print("You escaped!")
                return False
            print("You failed to escape!")
            return True

        print("Choose 1-4.")


def use_class_ability(player: Character, enemy: Enemy) -> bool:
    if player.role == "Fighter":
        print("You use Shield Bash!")
        dmg = calc_damage(player.attack + 4, enemy.defense)
        enemy.hp = clamp(enemy.hp - dmg, 0, enemy.max_hp)
        player.defense += 1
        print(f"Shield Bash deals {dmg} damage. Your defense rises by 1 this fight.")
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


def enemy_turn(player: Character, enemy: Enemy) -> None:
    if not enemy.alive():
        return

    special = random.random() < enemy.ability_chance
    if special:
        bonus = random.randint(2, 6)
        dmg = calc_damage(enemy.attack + bonus, player.defense)
        print(f"{enemy.name} uses {enemy.ability_name}!")
    else:
        dmg = calc_damage(enemy.attack, player.defense)
        print(f"{enemy.name} attacks!")

    player.hp = clamp(player.hp - dmg, 0, player.max_hp)
    print(f"You take {dmg} damage.")


def resolve_victory(player: Character, enemy: Enemy) -> None:
    print(f"\nYou defeated {enemy.name}!")
    player.gain_xp(enemy.xp_reward)
    player.gold += enemy.gold_reward
    print(f"Gained {enemy.xp_reward} XP and {enemy.gold_reward} gold.")


def town_menu(player: Character) -> None:
    while True:
        print("\n-- Town --")
        print("1. Rest at inn (10 gold, full heal)")
        print("2. Buy potion (12 gold)")
        print("3. Continue adventure")
        print("4. View character")

        choice = input("> ").strip()

        if choice == "1":
            if player.gold < 10:
                print("Not enough gold.")
                continue
            player.gold -= 10
            player.heal_full()
            print("You feel refreshed.")
            continue

        if choice == "2":
            if player.gold < 12:
                print("Not enough gold.")
                continue
            player.gold -= 12
            player.potions += 1
            print("Potion added to inventory.")
            continue

        if choice == "3":
            return

        if choice == "4":
            mana = f", Mana {player.mana}/{player.max_mana}" if player.role == "Wizard" else ""
            print(
                f"{player.name} | {player.role} Lv{player.level} | HP {player.hp}/{player.max_hp}{mana} | "
                f"ATK {player.attack} DEF {player.defense} | XP {player.xp}/{player.xp_to_next} | "
                f"Gold {player.gold} Potions {player.potions}"
            )
            continue

        print("Choose 1-4.")


def battle(player: Character, enemy: Enemy) -> bool:
    base_defense = player.defense
    print(f"\nA {enemy.name} appears!")

    while player.alive() and enemy.alive():
        print_status(player, enemy)

        acted = player_turn(player, enemy)
        if not acted:
            player.defense = base_defense
            return True

        if enemy.alive():
            enemy_turn(player, enemy)

    player.defense = base_defense

    if player.alive():
        resolve_victory(player, enemy)
        return True

    print("\nYou have fallen in battle.")
    return False


def intro() -> None:
    print("=" * 46)
    print("      REALMS OF ASH - A D&D STYLE ADVENTURE")
    print("=" * 46)
    print("The kingdom is threatened by an Ancient Dragon.")
    print("Grow stronger, survive the wilds, and save the realm.\n")


def main() -> None:
    intro()
    name = input("Enter your hero name: ").strip() or "Adventurer"
    player = choose_class(name)

    encounters = 0

    while player.alive():
        town_menu(player)

        if player.level >= 5:
            print("\nA messenger arrives: the Dragon has awoken.")
            print("1. Hunt the Ancient Dragon")
            print("2. Keep training")
            boss_choice = input("> ").strip()
            if boss_choice == "1":
                boss = build_enemy(player.level, boss=True)
                won = battle(player, boss)
                if won and player.alive():
                    print("\nYou slew the Ancient Dragon. The realm is saved!")
                    return
                break

        enemy = build_enemy(player.level)
        survived = battle(player, enemy)
        if not survived:
            break

        encounters += 1
        if encounters % 3 == 0:
            player.potions += 1
            print("\nA traveler thanks you and gives you a free potion.")

    print("\nGame Over.")


if __name__ == "__main__":
    random.seed()
    main()
