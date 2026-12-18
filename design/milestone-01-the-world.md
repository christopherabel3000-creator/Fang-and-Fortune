# Milestone 1: The World

**Status:** Approved by Christopher, Dec 15 2026. Changed Dec 16 2026: longer walks outside towns, character gender, what resting is for, tutorial text in menus, faster, more frequent coaches and boats, and faster horses and carriages.

## 1. What this milestone delivers

A world you can walk around in:
- Character creation and a tutorial
- All seven regions and 10 towns
- Travel on foot, by horse, by carriage and by boat
- The running clock, weather and seasons
- Your home plot, with a tent you craft yourself
- Generated background sounds
- Settings, and automatic saving with three character slots

**Not in this milestone:** levels, skills, hunting, fishing, combat and full crafting. The tutorial uses one simple crafting recipe, the tent.

## 2. The map

- The world is hand-made. Every place is written by Christopher and Claude together (see section 3).
- Each region has 10 to 15 named places (a ford, a ridge, a trapper's camp) linked by trails. You move from place to place, and moving takes game time.
- All seven regions are open, the lawless borderlands included. Fighting between players comes in Milestone 11. Until then the borderlands are simply wilder country.

**Regions and towns:**
- **Greenvale** (settled lowlands): Hearthford (the main town and starting point) and Millbrook
- **The Thornwood** (deep forest): Pinehollow, a trappers' post
- **The Mirrorlakes** (lake country): Loon Landing and Reedmere
- **The White Reach** (northern tundra): Frosthold
- **The Greyspine** (mountain passes): Ironpass, a mining post
- **The Stormcoast** (rugged coast): Gullhaven and Wrackport
- **The Brokenlands** (lawless borderlands): Blackwater, an outlaw outpost

**Waterways:** a river runs from Greenvale through the Mirrorlakes and out to the Stormcoast. Boats can travel between Hearthford, Loon Landing, Reedmere, Gullhaven and Wrackport.

**Discovering places:** your map lists the places you've been and the places you've heard about. Everywhere else is unknown until you find it.

## 3. How the places are written

1. For each region, Claude drafts a list of places, each with a name and a one-line idea. Christopher edits, cuts or adds.
2. Then each place's description is written. For each place, Christopher chooses whether Claude drafts it and he edits, or he writes it and Claude tidies it.
3. Every place has:
   - A name
   - A rich description
   - A brief version (its first one or two sentences, set automatically)
   - A background sound
   - Its trails out and how long each one takes
   - Room for later features: fishing spots, game animals, herbs and storylines
4. All place writing lives in one easy-to-read file in the repo, separate from the code.
5. The writing happens one region at a time, starting with Greenvale. The code is built alongside, so the game is playable as soon as Greenvale is written.

## 4. Making your character

You choose your own name, your gender (male or female), then a background. Each background shows exactly what it gives you before you pick it:

- **Trapper's child:** skinning knife and snare wire. Head start in tracking and field dressing.
- **River fisher:** fishing rod and a tin of bait. Head start in angling.
- **Farmhand:** a hoe and a pouch of seeds. Head start in farming.
- **Caravan guard:** a short sword and a leather jerkin. Head start in melee and defense.
- **Drifter:** 40 extra silver and a walking staff. Head start in haggling and navigation.

The skill head starts are recorded now and take effect when skills arrive in Milestone 2.

**Everyone starts with:** 45 silver, a small lockbox, and basic clothes and food. You buy your tent materials (canvas, poles and rope, 20 silver) at the general store during the tutorial, which leaves you 25 silver.

## 5. The tutorial

You arrive in Hearthford by riverboat. Your guide is the dockmaster, **Brannoc "One-Oar"**: a big, quiet former trapper who lost an arm to a legendary bear in the Thornwood. He's calm and patient, and gives practical survival advice. His bear is a seed for a legendary-beast storyline in a later milestone.

1. **Looking around:** the place description, who and what is here, and how the main screen is laid out. This is explained once and never repeated.
2. **Moving:** walk from the docks to the town square.
3. **The general store:** buy your tent materials for 20 silver.
4. **Your pack:** open your inventory and see your new materials.
5. **The land office:** choose one of three home plots near Hearthford. You can move your home to another town's land office later, for a fee.
6. **Travel options:** Brannoc explains boats, carriages, horses and stables.
7. **Your plot:** walk there, open the crafting menu and craft your tent. This introduces the crafting menu.
8. **Home safety:** put your lockbox in the tent and store something in it. Items kept at home are always safe.
9. **Resting and settings:** rest in your tent, and learn that logging off at home is encouraged. Visit the settings briefly.
10. **The world is yours:** the tutorial ends with a hint about where to go next.

New characters after your first can skip the tutorial. Skipping still means buying and crafting the tent yourself. The tutorial never repeats an instruction you've already followed. Brannoc's current instruction stays on screen everywhere, including inside shops and menus.

## 6. The clock, calendar and weather

- One full day takes 1 real hour, and one season takes three and a half real days. That makes 1 game hour equal to 2 and a half real minutes. (Changed Dec 18 2026. It was half this speed before.)
- The calendar is tied to real time and is the same for everyone, so a single-player world already runs on the same clock a shared world will. It reads like "Dusk, day 3 of Spring, year 1."
- The clock keeps running while the game is closed. When you come back, the game catches up on everything that happened.

**Weather** is set by region and season: clear, cloudy, fog, rain, storm, snow, and blizzard (in the White Reach and Greyspine). It changes every few game hours.

**What weather does in this milestone:**
- Storms and blizzards make travel 50% slower.
- Boats don't sail in a storm.
- You get a warning about 2 game hours (5 real minutes) before a storm arrives.
- Descriptions change with the weather.

## 7. Travel

**On foot:** the base speed. You can go anywhere except across water.

**Horse:** buy only, never rented. Costs 6 gold. Four times the walking speed on trails and roads, which is faster than the coach.

**Carriage:** roads only.
- Rent a seat on the public coach, which runs fixed routes between towns. You pay a fare by distance (2 to 6 silver). The coach is three times as fast as walking, and one leaves every minute and a half of real time.
- Or buy your own carriage with its horses for 15 gold, and drive any road whenever you like, at the same speed as the public coach, with extra storage space.

**Boat:** water only.
- Rent passage on a riverboat or a coastal boat between ports, for a fare (3 to 5 silver). It is three times as fast as walking between the same ports, and one leaves every minute and a half of real time. Your own boat takes the same time between ports.
- Or buy your own: a canoe for rivers and lakes (3 gold) or a sloop that can also go along the coast (20 gold). Owned boats get used for fishing in Milestone 3.

**Your horse** only comes with you when you ride it, or when it pulls a carriage you own. Otherwise it waits in your stable.
- **Stables:** every town has a stable that keeps your horse for a small daily fee. Your home plot starts with a free hitching post, which can be upgraded to your own stable in Milestone 7.

**Travel times:**

| Trip | Game time | Real time |
|---|---|---|
| Around a town, or between a town and its home plot, on foot | 1 to 6 minutes | about 3 to 15 seconds |
| Between two neighboring places outside town on foot | 9 to 54 minutes | about 20 seconds to 2 and a quarter minutes |
| Between neighboring towns on foot | 36 minutes to about 2 game hours | 1 and a half to 5 and a quarter real minutes |
| Coach or boat trip between towns | 12 to 42 minutes | half a minute to 1 and three quarter real minutes, plus a wait of up to 1 and a half |

While you travel:
- You hear the background sounds and get weather updates.
- You can turn back at any point.
- On a coach or boat you can still use your menus.

**Money:** silver and gold, with 100 silver making 1 gold.

## 8. The main screen

Each section has a proper heading, so you can jump between them with your screen reader:
- **Status:** time, season, weather and your money
- **Location:** the place name and its description
- **Here:** people, services and anything on the ground
- **Ways out:** trails, roads and water routes, each with its travel time
- **Menus:** Inventory, Crafting, Map, Character and Settings

Messages, like a storm warning or arriving somewhere, are announced once and kept in a message log you can read back.

## 9. Your home plot

- Your tent is your home, and your lockbox stores items safely.
- Resting in your tent makes you well rested. This gives an experience bonus once experience exists in Milestone 2, and heals you once injuries exist.
- Logging off at home gives the well-rested bonus once experience exists in Milestone 2.
- Building the cabin and everything else comes in Milestone 7.

## 10. Sound

**Generated in code:**
- Wind, rain, storms and snow wind
- River, lake and surf water
- Campfire and hearth crackle
- Interface sounds: moving, opening a menu, crafting complete, and a coin sound

**Background beds for each biome:**
- The quiet of the forest
- Lapping water in lake country
- Open wind on the tundra and in the mountain passes
- Surf on the coast

The weather layer sits on top of the biome bed.

**Real recordings come later:** birds, animals, frogs, ice and similar sounds get added once Christopher can help get files through the browser. A Credits screen is added when the first file that needs one goes in.

Background sound is quiet by default so it never covers a screen reader.

## 11. Settings

- Descriptions: rich or brief
- Background volume
- Effects volume
- Sound on or off

## 12. Saving

- Three character slots.
- The game saves automatically after every action.
- There's no going back to an earlier save, because the world will one day be shared. The only reset is deleting a character.
