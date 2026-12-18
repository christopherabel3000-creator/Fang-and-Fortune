# Fang and Fortune — Design Document

## How this project is built

Christopher makes the creative decisions; Claude builds what is written down.

1. **This document is the overall vision.** It sets the world, the rules and the order of milestones.
2. **Every milestone gets its own full design before any code.** Each one lives in `design/` as its own file (for example `design/milestone-01-the-world.md`). Claude drafts it in chat, with every creative choice laid out as a question or a clearly marked proposal. Christopher decides each one.
3. **A milestone design is finished only when Christopher approves it.** Its status line reads `Approved`, and nothing in it is still open.
4. **Claude builds exactly what the approved milestone design says.** If something comes up during building that the design doesn't cover and that affects how the game plays, looks, sounds or feels, Claude stops and asks rather than deciding. Purely technical choices that a player would never notice are Claude's to make.
5. **Changes go back into the design.** If Christopher changes his mind later, the milestone design is updated first, then the code.
6. **Every update tells players what's new.** Each milestone, and any other update players will notice, adds an entry to `js/data/news.js`. Returning players see everything added since they last played before they enter the world, and can read it all again from the title screen. Entries are short, and never give away secrets.

## 1. Concept

Fang and Fortune is an open-world, low-fantasy frontier game. You are a newcomer to the Reach, a wild northern territory of forests, rivers, mountains and coast with frontier towns scattered across it. You make your own life there by hunting, fighting, fishing, crafting, farming, or relaxing at your homestead.

There is no main quest. Storylines start when you explore, and regular hunting and fishing contests give the world a rhythm.

The game starts single-player and is designed to grow into one large shared world where many players live, trade, compete and fight together.

**Platforms:** web browser (GitHub Pages), and later an iPhone app. Controlled with menus and buttons, fully playable with VoiceOver and JAWS, with no repetitive spoken instructions.

## 2. Setting

- **Low fantasy.** Almost no magic at first. The fantasy comes from legendary beasts, old ruins left by a forgotten people, rare materials and folk stories. Magic may be added later, so the design leaves room for it.
- **The territory** is one large continent split into regions, each with its own biome, animals, fish, plants and dangers:
  - Settled lowlands: farms, gentle rivers and safe towns
  - Deep forest
  - Lake country
  - Northern tundra and ice
  - Mountain passes
  - Rugged coast
  - Lawless borderlands (see section 10)
- **Towns** each have a market, trainers, an inn, a notice board for jobs and rumors, and their own reputation with you.

## 3. Time and pace

- The clock never stops. A full day and night takes 1 real hour; the season changes every three and a half real days, so a year is 2 real weeks.
- Time of day, weather and season change which animals are out, which fish bite, what grows, and how dangerous travel is.
- Nothing needs fast reflexes. Actions take a few seconds, combat is in rounds every few seconds, and a fish fight waits for each choice with no timer.
- The world keeps going while you are away: herds regrow, crops ripen, prices change, storms pass.

## 4. Character, levels and skills

- **Levels.** Experience comes from everything: hunting, fishing, fighting, crafting, farming, exploring and finishing storylines. Each level makes you stronger and gives practices.
- **Practices** are points spent on whichever skills you choose.
- **Skills:**
  - Hunting and fighting: tracking, stalking, archery, firearms, melee, defense, first aid, field dressing
  - Fishing: angling, netting, ice fishing
  - Survival: foraging, campcraft, navigation, weather sense
  - Social: haggling, persuasion
- **Trades:** leatherworking, smithing, woodworking, tailoring, cooking, herbal alchemy and farming. Learned from trainers in town. The first trade is chosen when crafting arrives in Milestone 6; more unlock at levels 10, 25 and 50.
- **Getting better by doing.** Practices are the main way to improve, and are spent with trainers in towns; using a skill also gives small gains. Trainers also sell extra lessons for coin. By level 100 a character who buys enough lessons can master every skill, and every trade they have unlocked.
- **No classes.** Skills and trades define your character.

## 5. Death

- You lose some experience, and that can cost you a level.
- Practices are granted only the first time you reach a level; re-earning a lost level gives none. Learned skills and trades are kept even below the level that unlocked them.
- Everything you were carrying drops in a pack where you died. Only you can pick it up for 24 real hours; after that anyone can. In the lawless borderlands there is no protection: anyone can loot it immediately.
- Anything stored at home is always safe.

## 6. Logging off

- You cannot log off during a fight. Going home first is encouraged; logging off at home gives a well-rested experience boost next session. Resting at home makes you well rested too, and heals you.
- If you disconnect in the wild, your character simply disappears. If it happens mid-fight, the rest of the fight is simulated and you are told the result when you return.

## 7. Hunting and fighting

- **Tracking:** signs such as prints, droppings, broken branches and calls. Skill decides how much they reveal: species, freshness, direction, size.
- **Stalking:** wind direction, noise and cover decide how close you get.
- **The shot:** timing and placement lead to a clean kill, a wounded animal to trail, or (with dangerous animals) an attack.
- **Field dressing:** skill sets the quality of hide, meat and trophy. Trophies are scored; records earn reputation and contest points.
- **Combat:** turns with no timer, choosing attacks, defense, items or retreat. Dangerous animals, legendary beasts, bandit camps, wanted outlaws. Weapons and armor matter.
- **Legendary beasts:** rare named animals in each region, found through rumors.
- **Companion dog:** helps you track and improves over time.

## 8. Fishing

- Catches depend on spot, bait or lure, time of day, weather and season. Rivers, lakes, coast and ice fishing all play differently.
- **The fight:** manage line tension, letting line out or reeling in while the fish pulls and runs. Too much and the line snaps. Better gear and skill give more room for error.
- **Fish journal:** every species caught and record sizes. Each region has legendary fish.
- Fish can be eaten, cooked, sold, or used for crafting and bait.

## 9. Crafting, economy and markets

- Gather hides, wood, ore, herbs, plant fibers and bone. Learn recipes from trainers, books found exploring, and experimenting.
- Item quality comes from skill plus material quality.
- Make tools, weapons, armor, fishing gear, traps, meals with boosts, medicine and furniture.
- **Markets:** each town prices goods by supply and demand. In multiplayer, prices are shared across players.

## 10. The lawless borderlands (multiplayer)

Players can attack each other here, and nothing carried is safe. Duels are allowed anywhere when both players agree. Reasons to take the risk:

- Rich, barely touched hunting and fishing; the rarest herbs and ore
- Legendary beasts found nowhere else
- Old ruins with lost recipes and storylines
- A black market with no taxes and unique goods
- Outposts players can claim for income and trade
- Bounties on outlaw players
- More experience for everything done there

## 11. Living wildlife

- Overhunting or overfishing an area lowers its returns. Populations recover over a day or two of real time.
- Predators follow prey.
- In multiplayer, populations are shared, which spreads players out and makes good grounds worth fighting over in the borderlands.

## 12. Homestead and relaxing

- **Home:** a claimed plot built up with a cabin, a storage chest (safe on death), a workshop, a smokehouse, a dock and handmade furniture.
- **Garden and farm:** crops, herbs and fiber plants by season. Soil, watering and weather matter; crops grow while you are logged off. Eat, craft with, or sell the harvest locally. Livestock (chickens, goats) later.
- **Cooking:** meals give boosts for hunting, fishing and travel.
- **Inns and taverns:** rest, stories and rumors that lead to storylines and legendary animals, and text chat with other players. Inns and taverns are the only places with player chat. No gambling of any kind (App Store rule).

## 13. Storylines, contests and reputation

- **Storylines found by exploring:** ruins, a dying trapper's map, a missing caravan, strange tracks. Short task chains with real rewards and reputation changes.
- **Regular contests:** weekly fishing derby, seasonal trophy hunt, harvest fair, legendary beast sightings.
- **Rivals:** computer-controlled rival hunters and anglers in single-player, who remain once multiplayer arrives. Multiplayer contests have real leaderboards.
- **Reputation:** every town and faction (trappers' guild, river traders, lawmen, outlaw bands) tracks you, unlocking trainers, prices, jobs and storylines.

## 14. Technical notes (built for multiplayer from day one)

- Plain HTML/JavaScript, hosted on GitHub Pages; iPhone app later using the same process as the other Playbyear apps.
- **Shared world state** (wildlife populations, markets, towns, events, world clock) is stored separately from **player state** (inventory, skills, levels, home).
- **Every player action is a small command** that changes the state. In single-player the commands run locally; in multiplayer the same commands are sent to the shared world.
- **The world is generated from a seed**, so the map can be rebuilt identically anywhere.
- **Catch-up simulation:** no always-on server. When a player arrives in an area, the game calculates what happened there since it was last visited (regrowth, crop growth, price drift, weather). This keeps multiplayer free on Firebase to start.
- **Firebase:** the game gets its own Firebase project, never shared with another game.
- **Accessibility:** proper headings, buttons and live regions for VoiceOver and JAWS; short, non-repetitive announcements.

## 15. Milestones

Each milestone gets its own approved design in `design/` before building starts.

1. **The world:** regions, towns, travel, clock, weather, seasons, menus, saving, home plot
2. **The character:** levels, practices, skills, trainers, death and the dropped pack
3. **Fishing**
4. **Hunting:** tracking, stalking, field dressing, living wildlife
5. **Combat:** beasts, bandits, bounties, weapons and armor
6. **Crafting, trades and markets**
7. **Homestead:** garden, farm, cooking, companion dog
8. **Reputation, storylines, contests and rivals**
9. **Balance and polish, then the iPhone app**
10. **Multiplayer:** accounts, shared world, player trading, inn chat, duels, leaderboards
11. **The lawless borderlands and player fighting**
