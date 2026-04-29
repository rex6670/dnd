# DnD Project Architecture Design

## Purpose
This document defines a clean architecture for the DnD text RPG and maps the current implementation to a scalable structure.

The game combines:
- DnD-style turn-based character progression
- Pokemon-style random encounters during exploration
- Re:Zero-style time-loop checkpoints on death

---

## Core Gameplay Flow

1. Start game and create hero (name + class).
2. Initialize checkpoint snapshot and world state.
3. Enter the main game loop:
   - Render narration, status, and available choices.
   - Process player action.
   - Run exploration/combat/event systems as needed.
   - Apply rewards, penalties, and progression.
   - Check win/death/quit conditions.
4. On death, trigger time-loop reset to checkpoint with retained memory.
5. Continue until player defeats final boss or gives up.

---

## Game Loop

### High-level loop
```text
while game_running:
  present_scene()
  player_input = get_choice()
  resolve_choice(player_input)
  if result == death:
    apply_time_loop_reset()
  if result == victory or result == give_up:
    exit loop
```

### Turn contract (UI/terminal output)
Each main turn must include:
1. Story narration
2. Player status
3. Numbered choices

This is treated as a required interface contract between the engine and presentation layer.

---

## Systems

## 1) Combat System

### Responsibilities
- Run turn-based battles between `Character` and `Enemy`.
- Handle actions: strike, class ability, guard, potion, observe, run.
- Compute damage with stat + variance model.
- Resolve battle outcomes: win, escape, or death.

### Inputs
- Player combat stats and resources
- Enemy template and stats
- Action selection per turn

### Outputs
- Updated HP/resources
- Reward grants (EXP, gold, items)
- Battle result enum (`won`, `escaped`, `dead`)

### Key rules
- Damage floor is at least 1.
- Class abilities alter battle behavior (mana cost, buffs, burst).
- Escape is probabilistic.

---

## 2) Encounter System

### Responsibilities
- Drive exploration outcomes with weighted/random selection.
- Trigger one of: enemy, event, NPC, treasure.

### Current design
- Exploration has ~30% encounter chance.
- Non-encounter progress grants small EXP/knowledge pacing.

### Encounter types
- **Enemy**: Starts combat.
- **Event**: Hazard/boon modifying HP, gold, or consumables.
- **NPC**: Dialogue-like utility reward (XP/info/item).
- **Treasure**: Gold/item gains.

---

## 3) Time Loop System

### Responsibilities
- Handle death recovery without full game over.
- Restore state to last checkpoint snapshot.
- Preserve player memory of prior loop.
- Slightly alter future outcomes (fate shift).

### Loop rules
- On player death:
  - Save memory summary (`cause`, `context`).
  - Increment loop counter.
  - Restore player/world from checkpoint snapshot.
  - Apply loop mutation factor to future outcomes.

### Design intent
- Preserve player agency and learning.
- Introduce mild divergence after each death to avoid exact repetition.

---

## Data Structures

## Character
Primary player model:
- Identity: `name`, `role`
- Progression: `level`, `xp`, `xp_to_next`
- Combat: `hp`, `max_hp`, `attack`, `defense`, `mana`, `max_mana`
- Economy: `gold`, `potions`
- Loop metadata: `checkpoint`, `loop_memories`, `loops`
- Capability metadata: `skills`

## Enemy
Combat opponent model:
- Identity: `name`
- Combat: `hp`, `max_hp`, `attack`, `defense`
- Rewards: `xp_reward`, `gold_reward`
- Behavior: `ability_name`, `ability_chance`

## CheckpointState
Serializable reset snapshot:
- Location and all player combat/progression/economy fields needed for deterministic rewind.

## Recommended additional models for scaling
- `WorldState` (region flags, NPC flags, discovered points)
- `QuestState` (active/completed/failed objectives)
- `RunState` (seed, elapsed turns, global modifiers)
- `EventOutcome` and `BattleResult` enums

---

## State Management

## Current approach
Single-process runtime state managed in memory:
- `player` mutable object
- `checkpoint` snapshot object
- transient encounter context
- scalar `fate_shift`

## Recommended state boundaries
- **Persistent State**: save/load capable (`player`, `world`, `quests`, checkpoint).
- **Session State**: runtime only (`current_scene`, temporary combat modifiers).
- **Derived State**: computed each frame (`can_fight_boss`, `display_stats`).

## Update model
Use explicit transition functions:
- `apply_player_choice(state, choice) -> state`
- `resolve_encounter(state) -> state`
- `apply_loop_reset(state, cause) -> state`

This makes behavior easier to test and migrate to GUI/web clients.

---

## File Structure

## Current repository
```text
dnd/
  app.js
  game.py
  README.md
```

## Proposed clean structure
```text
dnd/
  README.md
  ARCHITECTURE.md
  game/
    __init__.py
    main.py                # startup + game loop orchestration
    engine/
      loop.py              # main loop + scene dispatch
      transitions.py       # state transitions and reducers
      randomizer.py        # RNG wrappers and seeded randomness
    systems/
      combat.py            # battle turns and action resolution
      encounters.py        # exploration encounter selection
      time_loop.py         # checkpoint rewind + memory
      progression.py       # EXP, leveling, scaling
      economy.py           # shops, rewards, inventory economy
    domain/
      models.py            # Character, Enemy, CheckpointState, WorldState
      enums.py             # BattleResult, EncounterType, SceneId
      constants.py         # tunable rates and balance values
    content/
      enemies.json         # enemy templates
      events.json          # event tables
      npcs.json            # NPC encounter content
      treasures.json       # loot tables
    io/
      terminal_ui.py       # narration/status/choices renderer
      input_parser.py      # command/choice validation
    persistence/
      save_manager.py      # save/load checkpoint and run data
    tests/
      test_combat.py
      test_encounters.py
      test_time_loop.py
      test_progression.py
  web/                     # optional browser client
    index.html
    app.js
    styles.css
```

---

## Future Scalability

## 1) Content scaling
- Move enemies/events/NPC definitions to JSON/YAML content packs.
- Add region-based encounter tables and biome difficulty bands.
- Introduce weighted encounter pools controlled by progression and loop count.

## 2) System scaling
- Add status effects (burn, stun, bleed, shield) as composable modifiers.
- Add AI behavior profiles (aggressive, defensive, scripted boss phases).
- Add quest subsystem and branching narrative flags.

## 3) Technical scaling
- Adopt deterministic RNG seeds for replay/debug.
- Add autosave + checkpoint slots.
- Add unit tests for pure transition functions.
- Add integration tests for full runs (start -> boss).

## 4) Multi-client scaling
- Keep engine pure-Python and presentation-agnostic.
- Reuse same engine for terminal, web, and future GUI.
- Expose engine ticks through a stable API contract.

## 5) Maintainability and balancing
- Centralize tuning constants (`ENCOUNTER_CHANCE`, potion values, XP curves).
- Add telemetry hooks for death causes and loop counts to balance difficulty.
- Keep battle logs structured for analytics and replay.

---

## Implementation Priorities

1. Split `game.py` into `domain`, `systems`, and `engine`.
2. Extract constants and content tables to data files.
3. Add save/load and checkpoint persistence.
4. Add tests for combat, encounters, and loop reset logic.
5. Introduce optional web/GUI adapter on top of stable engine APIs.

---

## Non-Goals (Current Phase)
- Multiplayer networking
- Real-time combat
- Large open-world simulation
- External database dependency

---

## Summary
The architecture should keep gameplay logic in isolated systems (`combat`, `encounters`, `time_loop`) and drive them from a small deterministic game loop. With explicit state transitions and modular files, the project can grow from a single script into a maintainable RPG engine while preserving the current play feel.
