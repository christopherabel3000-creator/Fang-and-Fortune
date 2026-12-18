// Brannoc's tutorial. Each step has his words and a check for when it's done.
// Steps with "next" wait for the Continue button instead of a check.

export const STEPS = [
  { next: 'Continue',
    text: "A big, weathered man steps down from the dockmaster's hut, one empty sleeve pinned at the shoulder. \"Name's Brannoc. Welcome to Hearthford. Most folk come here with more hope than sense. Let's see about giving you some sense.\" " +
      "Your screen is split into sections, each with its own heading: Status, Brannoc while he's guiding you, Location, Here, Ways out, Menus and Messages. Jump between them by heading." },
  { check: st => st.location === 'hf_square',
    text: "\"First things first. Walk up to the town square.\" Choose Hearthford Town Square under Ways out." },
  { check: st => (st.pack.canvas && st.pack.tent_poles && st.pack.rope) || st.home.tent,
    text: "\"You'll want a roof before nightfall. Hester Quill at the general store sells canvas, tent poles and rope. Buy one of each.\"" },
  { check: st => st.flags.packOpened,
    text: "\"Good. Now look in your pack, so you know what you're carrying.\" Open Inventory under Menus." },
  { check: st => !!st.home.plot,
    text: "\"Next, land. Elias Penn at the land office has three plots near town. Pick the one that suits you. You can always move later, for a fee.\"" },
  { next: 'Continue',
    text: "\"A word about getting around. Walk where you like. A horse is four times as fast as your own two feet, if you can afford one. Wynn at the stables sells them, and keeps them for a small fee each day. Nobody rents horses out here. " +
      "The coach runs the roads between towns, and boats carry passengers along the river from my docks. When you've got the coin, you can buy your own carriage, canoe or sloop. " +
      "Your horse only goes where you ride it, or when it's pulling your own carriage. The rest of the time it waits in a stable.\"" },
  { check: st => st.home.tent,
    text: "\"Now go to your plot and pitch that tent.\" When you're there, open Crafting under Menus." },
  { check: st => st.home.lockbox && Object.keys(st.home.storage).length > 0,
    text: "\"Set your lockbox down inside the tent and put something in it. Whatever you keep at home stays safe, no matter what happens to you out there.\"" },
  { check: st => st.flags.rested && st.flags.settingsSeen,
    text: "\"Rest a while in your tent. And look over your settings, so the world reads and sounds the way you like it.\" Settings is under Menus." },
  { next: 'Continue',
    text: "\"One more thing. If you want to learn more about hunting, go and see Jory Vance at the trading post in Pinehollow. He'll lend you a bow and take you out for a basic lesson. I can't draw one myself anymore.\" He glances at his empty sleeve. " +
      "\"Pinehollow's north, in the Thornwood. The coach from Hearthford Stables goes straight there for 4 silver. Or walk it: take the Old Mill Road, cross the toll bridge, and keep to the road north. And if fishing suits you better, I teach that myself, down at my docks. Want to know which end of a sword to hold? Ask Garrick Moss at the Antler and Oar. He used to guard caravans, and he'll spar with you.\"" },
  { next: 'Finish',
    text: "\"That's all I've got for you. When you're done for the day, come home before you leave the world. You'll start the next day better rested. " +
      "The Reach is yours now. If you want my advice, walk up to Shepherd's Rise and take a look at the land. And stay clear of Bear Hollow.\" He turns and walks back toward his docks." },
];

// The step where Brannoc tells you about the hunting and fishing lessons. They're open from then on.
export const LESSONS_STEP = STEPS.findIndex(s => s.text.includes('Jory Vance'));

// What people say when you talk to them.
export const LINES = {
  brannoc: ["\"Keep your powder dry and your boots drier.\"", "\"Storms come fast on the water. Watch the sky.\"", "\"Bear Hollow? No. We're not talking about Bear Hollow.\"", "\"Shepherd's Rise has the best view in Greenvale. Go and see it.\"", "\"Want to learn to hunt? Jory Vance, at the trading post in Pinehollow. The coach goes straight there.\""],
  hester: ["\"Canvas, rope, poles. Everything a settler needs, and fair prices.\"", "\"Pay up front. I don't run a tab for newcomers.\""],
  elias: ["\"Every claim in Greenvale goes through this ledger.\"", "\"Plots in other towns go through their own land agents.\""],
  garrick: ["\"Pull up a stool. The hearth's warm and the cider's cold.\"", "\"You hear all sorts by this fire.\"", "\"Watch their shoulders, not their blade. The shoulders can't lie.\""],
  wynn: ["\"A good horse'll carry you four times as fast as walking, and leave the coach behind.\"", "\"One silver every two days keeps a horse fed and stabled.\""],
  sela: ["\"A canoe for the river and lakes. A sloop if you mean to brave the coast.\""],
  tilda: ["\"Millbrook's quiet, and we like it that way.\""],
  jory: ["\"Furs, traps, snowshoes. And claims, if you're mad enough to live out here.\"", "\"I pay better for hides than anyone in the Reach. Bring me good ones.\""],
  mags: ["\"The lakes are calm, mostly. Mostly.\""],
  corin: ["\"Reedmere's small, but the river brings everything to us sooner or later.\""],
  odessa: ["\"Nothing leaves my harbor in a storm. Nothing.\""],
  dunstan: ["\"Out of the way! Ships don't build themselves.\""],
  hilde: ["\"Ironpass runs on iron and stubbornness.\""],
  ulla: ["\"Close the door behind you. The cold gets in fast.\""],
  silk: ["\"Whatever you need, friend. No questions asked, no answers given.\""],
};
