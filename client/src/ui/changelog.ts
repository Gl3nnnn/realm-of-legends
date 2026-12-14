// The update board: what changed, newest first. Add a new entry at the top when a
// patch ships, and every player sees it once before their next adventure.
// Keep the version string unique - it is what marks an update as read.

import { esc } from "./helpers";

export type UpdateTag = "new" | "improved" | "fixed" | "balance";

export interface UpdateChange {
  tag: UpdateTag;
  text: string;
}

export interface GameUpdate {
  version: string;
  date: string;
  title: string;
  summary: string;
  changes: UpdateChange[];
}

export const GAME_UPDATES: GameUpdate[] = [
  {
    version: "1.50.0",
    date: "December 13, 2026",
    title: "The Whole Game Polish Update",
    summary: "The screens around the game now say what they are doing: the loading screen names its steps and teaches a trick, and the world keeps a quiet note of when your progress last saved.",
    changes: [
      { tag: "new", text: "The loading screen lists its four steps and ticks each one off as it finishes, instead of showing a bare percentage." },
      { tag: "new", text: "A one-line tip appears under the loading bar, drawn from the game's own systems: seeds, dodges, reactions, the training dummy." },
      { tag: "new", text: "While you play, the zone card shows a small glowing dot with the time of your last save, amber while it is writing and red if a save fails." },
      { tag: "improved", text: "The loading screen dissolves into the hero list instead of blinking away, and the list settles into place as it arrives." },
      { tag: "improved", text: "Entering the world from the hero list gets a short dark wash, so a run starts rather than snaps on." },
    ],
  },
  {
    version: "1.49.0",
    date: "December 12, 2026",
    title: "The Panel Polish Update",
    summary: "Every panel now opens, sorts and closes with movement instead of blinking on and off, and the header and close button got a proper finish.",
    changes: [
      { tag: "improved", text: "A panel rises into place with the screen behind it fading in, and its rows follow one after another instead of all appearing at once.", },
      { tag: "improved", text: "Closing a panel now lets it sink away over a short beat before the screen clears, so the world no longer snaps back instantly.", },
      { tag: "improved", text: "Changing a tab, filter or sort inside an open panel fades the new rows in place, so the header stays put and you can see the list changed.", },
      { tag: "improved", text: "The panel header carries a lit hairline and the close button turns a quarter turn when you hover or focus it.", },
      { tag: "improved", text: "Reduce motion and Performance mode skip all of it - panels simply appear and disappear for anyone who asked for calm screens.", },
    ],
  },
  {
    version: "1.48.0",
    date: "December 11, 2026",
    title: "The Living Maps Update",
    summary: "Every arrival now announces itself, portals beam light across the map, and the travel list shows each place in its own colour.",
    changes: [
      { tag: "new", text: "Arriving anywhere lays the name of the place across the view in that ground's own colour, with a short line saying what kind of ground it is, then fades on its own.", },
      { tag: "new", text: "The camera settles out of a slightly wider frame as the fade clears, so a new zone reads as the hero stepping in rather than a hard cut.", },
      { tag: "improved", text: "Portals now throw a soft shaft of light upward, so a door can be seen from across the map instead of only when you stand on it.", },
      { tag: "improved", text: "The travel list is now a set of place cards: a small diamond in the colour of that zone's ground, the name, and whether it is safe, hostile or where you are standing.", },
      { tag: "improved", text: "Reduce Motion keeps the banner and the colours but drops the rise, the settle and the moving light on portals.", },
    ],
  },
  {
    version: "1.47.0",
    date: "December 10, 2026",
    title: "The Class Identity Update",
    summary: "Every character now wears its own colour: on the picker, on your sheets and on the ground under your feet.",
    changes: [
      { tag: "improved", text: "Each of the twenty-five class cards is edged and glowed in that class's own colour, and the big portrait breathes inside its own aura, so picking a hero is a picture, not a list.", },
      { tag: "improved", text: "Your hero now idles and walks with life: a slow breath while standing, a small hop on each step, and a soft ring of class colour pulsing under his feet.", },
      { tag: "improved", text: "The inventory, settings and gear doll show your hero's class colour as a fine ring and rule, so several heroes are told apart at a glance.", },
      { tag: "improved", text: "Reduce motion stops the breath, the hop and the pulse, keeping a still hero and a steady ring.", },
    ],
  },
  {
    version: "1.46.0",
    date: "December 10, 2026",
    title: "The Element Update",
    summary: "Every skill now carries its element on top of its shape: heat lifts embers, cold snaps shards, light falls from above and shadow reaches across the floor.",
    changes: [
      { tag: "improved", text: "Each cast adds an element layer: fire throws embers and a heat haze, ice shatters into hard spikes, arcane turns a ring of diamonds, holy light rains straight down, shadow tendrils curl toward the target, nature sends leaves spiralling and poison bubbles where it lands.", },
      { tag: "improved", text: "Steel hits skip the magic and throw hard sparks along the floor instead, so a warrior's swing never looks like a spell.", },
      { tag: "new", text: "Every skill slot in the bar now shows a thin glowing line in its own element colour, so fire, ice and shadow are told apart before you read the icon.", },
      { tag: "balance", text: "The extra layer is skipped for basics in Reduce motion, cut back in Performance mode, and drawn without glow in High contrast.", },
    ],
  },
  {
    version: "1.45.0",
    date: "December 10, 2026",
    title: "The Last Stand Update",
    summary: "Wounded monsters stop fighting carefully: past three tenths of their health they turn, hit faster, move quicker and glow until one of you is finished.",
    changes: [
      { tag: "new", text: "Enrage: a monster under 30% health turns at once, hitting about a fifth harder and a quarter faster, and moving slightly quicker until it drops." },
      { tag: "new", text: "The turn is announced over its head and its health bar gets a hot orange rim, so the dangerous body is easy to pick out of a crowd." },
      { tag: "balance", text: "Enrage is a one-way door, not a loop: a respawned monster comes back calm, and bosses keep their own phases instead." },
    ],
  },
  {
    version: "1.44.0",
    date: "December 10, 2026",
    title: "The Burst Update",
    summary: "Two arena habits arrive in the wild: bodies dropped in one breath are counted out loud, and dangerous zones now hold packs led by a champion instead of single wanderers.",
    changes: [
      { tag: "new", text: "Kills inside four seconds of each other are tallied as one burst: Double kill, Triple kill and Quadra kill appear over the last body, and the bigger tallies pay bonus gold." },
      { tag: "new", text: "Dangerous zones may hold a pack: one elite champion and two of its kind, so a group fight can be found on purpose rather than one monster at a time." },
      { tag: "balance", text: "A pack is at most one per zone, so the whole map never fills with crowds." },
    ],
  },
  {
    version: "1.43.0",
    date: "December 9, 2026",
    title: "The Measuring Update",
    summary: "A build is only worth changing if you can see it change. The training dummy now reports damage per second and remembers your last run so a new relic can be judged against the old one, and the character sheet traces every point of attack, defence and health back to where it came from.",
    changes: [
      { tag: "new", text: "The dummy measures damage per second over each run, and holds the finished run in memory so the next one can be compared against it." },
      { tag: "new", text: "The character sheet now lists what makes your numbers - class growth, gear and set bonuses, Awakening, relics, the village, your companion, Descent boons and live buffs - with each source tinted by its rarity." },
      { tag: "improved", text: "The dummy's meter reads as a rate first: damage per second, the seconds it took, then hits, total damage and the hardest blow." },
      { tag: "new", text: "The character sheet now splits attack by source - a single bar of the whole plus a percentage and a flat amount for each one - so it is clear whether a relic, your gear or your level is carrying the build." },
    ],
  },
  {
    version: "1.42.0",
    date: "December 8, 2026",
    title: "The Awakened Update",
    summary: "The level cap is no longer the end of the road. Experience past level 50 now opens Awakening ranks, gold buys a colour for the light under your feet, and every travel row tells you how dangerous the place really is.",
    changes: [
      { tag: "new", text: "Awakening - experience earned after level 50 is kept instead of thrown away. Ten ranks, each one a permanent lift to attack, health, defense and gold." },
      { tag: "new", text: "The Dyer's Cart - six floor auras bought with gold in the Journal. Purely a look, kept forever, and each one changes the light at your feet." },
      { tag: "improved", text: "Danger tiers - every fast-travel row now shows the level a zone is built for, coloured green, amber or red against your own level." },
      { tag: "improved", text: "The hero card shows your Awakening rank once you have one, so a finished hero still has a number climbing." },
    ],
  },
  {
    version: "1.41.0",
    date: "December 6, 2026",
    title: "The Hidden Room Update",
    summary: "One wall in every wild zone hides a room. A hard enough blow finds it, the world sends things at you on its own, and a dodge now folds an unfinished swing away.",
    changes: [
      { tag: "new", text: "Secret rooms - one wall in each wild zone hides gold and gear. A crit or a hit over 40 damage near it breaks it open." },
      { tag: "new", text: "Zone events - every few minutes a zone may send a supply cart past you to chase, or spring an ambush of three creatures." },
      { tag: "new", text: "Wish list - on any item in your backpack, wish for one of its affixes. Drops carrying it glow gold with a tall shaft of light." },
      { tag: "improved", text: "Attack cancel - dodging within a moment of a swing folds the rest of the chain away and starts the next combo clean." },
      { tag: "improved", text: "Broken walls are remembered per hero, and the rubble clears in the world the moment the room opens." },
    ],
  },
  {
    version: "1.40.0",
    date: "December 5, 2026",
    title: "The Picture and the Pulse Update",
    summary:
      "Photo mode hides the HUD and saves a clean picture of the world with your hero's name, class, level and zone in the corner. The music now answers the fight too: a boss lifts it, low health lifts it further, and a slow heartbeat joins in when things turn dire.",
    changes: [
      { tag: "new", text: "Photo mode on P: the first press hides the HUD, the second takes the shot and saves it, or opens your phone's share sheet. Escape cancels without taking one." },
      { tag: "new", text: "Every shot is signed: hero name, class and level, plus the zone and your title in the corner of the picture." },
      { tag: "improved", text: "The soundtrack follows the fight. A living boss raises it about a third, and health under half raises it further, so the music warns you before the bar does." },
      { tag: "improved", text: "Once the pressure passes the halfway mark, a low heartbeat and a soft hit join the theme, so a dire fight sounds different from a calm walk." },
      { tag: "improved", text: "The controls sheet now lists photo mode with the other keys." },
    ],
  },
  {
    version: "1.39.1",
    date: "December 5, 2026",
    title: "The Quieter Shape Update",
    summary:
      "The second layer of skill sound - the cut, the shot, the burst - now sits about forty percent lower, so it tells you what a skill is without talking over the element it hits with. A busy fight is calmer to the ear.",
    changes: [
      { tag: "improved", text: "Every shape sound plays at roughly 60% of its old loudness, so the element sound stays in front and the shape reads as a detail under it." },
      { tag: "fixed", text: "The end of a skill's dash, its heavy thump and its wards are all softer now, so several casts in a row no longer add up to a wall of noise." },
      { tag: "improved", text: "The cooldown tick, the reaction shimmer and the sounds of weapon hits are unchanged, so the cues you rely on still cut through." },
    ],
  },
  {
    version: "1.39.0",
    date: "December 4, 2026",
    title: "The Skill Voice Update",
    summary:
      "Every skill now sounds like the thing it does, not just the element it hits with: a dash rushes, a summon wakes, a burst booms, a ward rises. Each skill also carries a real card you can read with a mouse, a keyboard or a thumb.",
    changes: [
      { tag: "new", text: "Skills speak in a second layer of sound: cuts, shots, bursts, wards, summons and blinks each have their own voice under the element." },
      { tag: "new", text: "Hover, focus or hold a skill slot to open its card: name, cost, reach, cooldown and element, in a layout that a phone can read too." },
      { tag: "improved", text: "Keywords in a description glow in their own colour, so a burn, a freeze, a shield and a stun stand out in one look." },
      { tag: "improved", text: "A soft tick plays the moment a skill comes off cooldown, so you no longer need to watch the bar." },
    ],
  },
  {
    version: "1.38.1",
    date: "December 3, 2026",
    title: "The Clear Edges Update",
    summary:
      "The ward around your hero now has an edge you can actually see: its hexagon is drawn in layers, capped at every corner, and sheds bright shards as it holds. The faint outside glow no longer washes the line away.",
    changes: [
      { tag: "improved", text: "Shields draw their rim three times over - a wide soft band, a solid class-coloured edge and a white line on top - so the outline stays sharp even on a full-grown hero." },
      { tag: "new", text: "Each corner of the ward carries a bright cap, and a light sweeps around the hexagon while it holds." },
      { tag: "new", text: "Bright shards peel off the rim and fly outward, so a working ward visibly sheds its edge." },
      { tag: "fixed", text: "The faint circle that used to sit under the shell carried its own blurry rim and blurred the real outline; it is now just a soft inside with no edge of its own." },
      { tag: "improved", text: "Reduce motion keeps a single still dome with a bright edge instead of the sweep and the shards." },
    ],
  },
  {
    version: "1.38.0",
    date: "December 2, 2026",
    title: "The Skill Logic Update",
    summary:
      "Every skill in all 25 classes was read against its own description, and the picture and colour were fixed where they disagreed with the text. Shields now look like shields, roars look like shouts, a thrown charge explodes where it lands, stone rises as rock, and every class casts in its own colours.",
    changes: [
      { tag: "fixed", text: "Shields now bubble and hold: Scrap Shield, Bulwark Pulse, Mana Guard, Aegis Guard, Last Stand, Perfect Parry and Divine Aegis all draw a shell instead of a plain glow." },
      { tag: "new", text: "Guardian Roar, Pack Howl and the other shouts send out rings and pressure spokes, so a roar reads as a shout." },
      { tag: "new", text: "Artificer Blast Charge is now a thrown charge that explodes where it lands, instead of a meteor falling from the sky." },
      { tag: "new", text: "Stone Ring raises blocky slabs of rock in a circle, and Tidal Surge washes outward as an arc of water." },
      { tag: "fixed", text: "Unrelenting Fury, Frenzy and Eagle Eye were drawing a slash or a mark on the ground; they are self-buffs, so they now flare on your hero." },
      { tag: "fixed", text: "Shadow Execution and Flying Kick were drawn as wide sweeps; both are single close-range blows, so they now land as one heavy hit and a leap." },
      { tag: "fixed", text: "Oracle Sunbolt fires a focused bolt, Hunter's Mark draws its glyph on the chosen point, and Searing Glyph lands where you aim." },
      { tag: "improved", text: "Necromancer casts violet with a pale green second colour, the Ranger casts warm tan with a green second colour, and the Oracle casts gold - each now matching its own class colour." },
      { tag: "improved", text: "Stormcaller and Spellblade now lead with the colour their class wears, not their second shade: lightning casts pale blue and the spellblade's magic reads cyan." },
    ],
  },
  {
    version: "1.37.0",
    date: "December 1, 2026",
    title: "The True Shape Update",
    summary:
      "A skill's picture now does what its text says. Fireballs fly as burning balls, ice breaks into frost, judgment falls as a pillar of light, roots burst from the ground, and slams break the earth. Every skill icon got a silhouette of its own too, so no two class kits share the same little glowing orb.",
    changes: [
      { tag: "new", text: "Fireball is a burning ball that flies, lands and leaves a scorch mark, instead of a straight beam." },
      { tag: "new", text: "Ice Shard throws a fan of sharp darts and leaves frost cracks on the ground." },
      { tag: "new", text: "Arcane Blast detonates as rings and diamond spokes of raw magic." },
      { tag: "new", text: "Soul Drain draws a tether from the victim back to you, with motes travelling home." },
      { tag: "new", text: "Entangling Roots and Thorn Burst make spikes burst out of the floor in a ring." },
      { tag: "new", text: "Ground Slam and Dragon Leap crack the earth with a wave, rock chips and lasting cracks." },
      { tag: "new", text: "Judgment and Holy Nova fall as a pillar of light instead of a ring on the floor." },
      { tag: "new", text: "Whirlwind is a full turn of the blade around your hero, and Tempest Spear is one long shaft of lightning." },
      { tag: "improved", text: "Every skill icon now has its own shape: a snowflake for ice, a crescent moon for shadow, fangs for beast form, a dragon head for the dragon skills, and a three-swing combo mark." },
      { tag: "improved", text: "Flame Slash and Frost Blade keep their class blades but are tinted hot and cold, so the two read apart." },
    ],
  },
  {
    version: "1.36.1",
    date: "November 30, 2026",
    title: "The Clean Seed Update",
    summary:
      "A pasted Descent seed that cannot be a run is now refused with a clear message, instead of quietly starting a different run from the one your friend sent.",
    changes: [
      { tag: "fixed", text: "The 'Race a friend' field shows a red line under it when the seed is out of range, and the message toasts too." },
      { tag: "fixed", text: "A seed larger than 4,294,967,295 is refused instead of wrapping around to a different run. The digits your friend copied are the digits that run." },
      { tag: "improved", text: "An empty field still says 'Paste a friend's seed first', so the two mistakes read differently." },
    ],
  },
  {
    version: "1.36.0",
    date: "November 30, 2026",
    title: "The Rival Seed Update",
    summary:
      "The Endless Descent can now be started on a seed you paste in, so a friend's exact run is yours to race. Copy your seed, send it, and they fight the same floors, the same bosses and the same boons.",
    changes: [
      { tag: "new", text: "The Descent panel has a 'Race a friend' field: paste a seed, press Run their seed, and today's own run is swapped for theirs." },
      { tag: "new", text: "The pasted seed overrides the daily one, so both heroes roll the same floors, boons and boss order." },
      { tag: "improved", text: "A pasted seed only needs the digits, so a copied seed with spaces or a stray word still works." },
      { tag: "improved", text: "The field hides while a run is already going, so you cannot switch seeds mid-Descent by accident." },
    ],
  },
  {
    version: "1.35.0",
    date: "November 29, 2026",
    title: "The Momentum Update",
    summary:
      "Elemental reactions no longer stop at one body: a Shatter or Steam Burst carries into everything packed around the target at a smaller share. Killing something also gives back a slice of every cooldown, so a clean chain of fights keeps your skills coming.",
    changes: [
      { tag: "new", text: "A reaction spills into every monster within a short distance of the target, at just over half its strength, printed above each body it hits." },
      { tag: "new", text: "The log says how far the reaction carried: 'Shatter carries into 3 more bodies.'" },
      { tag: "improved", text: "Every kill shaves time off all your skill cooldowns, and a boss kill shaves about three times as much, so a steady chain never leaves you standing with nothing to press." },
      { tag: "balance", text: "Reaction chains never wake a second reaction of their own, so a crowd cannot loop damage forever." },
    ],
  },
  {
    version: "1.34.0",
    date: "November 28, 2026",
    title: "The Guard Update",
    summary:
      "Heavy bodies now hold their ground. Every monster carries a guard under its health bar: small blows chip it, big ones break it, and a broken guard staggers the body for half a second. A blow that shoves a monster into stone deals extra damage and sends dust up.",
    changes: [
      { tag: "new", text: "A thin blue guard bar sits under every monster's health, chipped by your blows and refilled once the fight calms." },
      { tag: "new", text: "Breaking a guard prints STAGGER over the monster and stuns it for half a second — the window a light class needs against a heavy one." },
      { tag: "new", text: "Hitting a monster that stands against a wall deals a bonus slam of damage, printed as WALL +N with dust and a low thud." },
      { tag: "balance", text: "Bosses carry a much larger guard than normal monsters, and elites hold a quarter more than a plain one of their kind." },
    ],
  },
  {
    version: "1.33.0",
    date: "November 27, 2026",
    title: "The Timing Update",
    summary:
      "Three moments that already had numbers behind them now have something to see and hear. A perfect dodge is called out with its own word, colour and chime; an ultimate lands with a frame of colour across the whole screen; and a skill caught mid wind-up finishes the instant you dodge instead of making you wait out the beat.",
    changes: [
      { tag: "new", text: "A perfect dodge prints PERFECT over the hero, flashes blue, sends two rings out and plays a chime that nothing else in the game makes." },
      { tag: "new", text: "Ultimates land with one short frame of colour across the screen, in the skill's own shade." },
      { tag: "improved", text: "A dodge pressed during a skill's wind-up now finishes that cast on the spot, so the beat never costs you the press." },
      { tag: "improved", text: "The perfect dodge reward is unchanged: 12 resource back and six tenths off every cooldown." },
    ],
  },
  {
    version: "1.32.0",
    date: "November 26, 2026",
    title: "The Depth Update",
    summary:
      "The map is no longer a flat sheet of tiles. A colour wash sits under everything, slow cloud shadows slide past at their own pace, and ground mist drifts near the floor, so the world reads as air with a floor inside it rather than a painted board.",
    changes: [
      { tag: "new", text: "Slow cloud shadows drift behind the map at their own speed, so the world has depth as you walk." },
      { tag: "new", text: "A soft band of mist glows near the floor in every zone, its colour taken from the zone itself." },
      { tag: "improved", text: "Every zone carries its own colour wash, so the village, the marsh and the throne each feel like their own place." },
      { tag: "improved", text: "High contrast mode skips the wash, so the tiles stay plain and readable for anyone who needs that." },
    ],
  },
  {
    version: "1.31.0",
    date: "November 18, 2026",
    title: "The Last Moments Update",
    summary:
      "Death now has a body and a boss has a turning point. A monster that falls sinks, fades, rolls over and leaves a puff of colour behind instead of blinking out, and a boss crossing into its second or final phase shakes the screen, flashes red and shouts its own name.",
    changes: [
      { tag: "new", text: "A defeated monster sinks, fades and rolls over where it stood, with a soft burst of colour left behind." },
      { tag: "new", text: "A boss kill is a bigger, slower fall with a wide glow and drifting embers, so the end of a fight reads as one moment." },
      { tag: "new", text: "A boss entering a new phase shakes the screen, flashes the floor red and calls out PHASE TWO or FINAL PHASE over its head." },
      { tag: "improved", text: "Bodies that fall stay visible while they fade, instead of disappearing the instant the health bar empties." },
      { tag: "fixed", text: "With Reduce motion or Performance mode on, a fallen monster is removed cleanly and nothing is left behind on screen." },
    ],
  },
  {
    version: "1.30.0",
    date: "November 18, 2026",
    title: "The Lit World Update",
    summary:
      "Every effect now lights the ground it lands on. A hit drops a pool of colour, a big hit sends a flat wave running across the floor, and the centre of any bright moment gets a white-hot point the eye can land on. Slashes are a real tapered blade now instead of an even line, and the skill bar is carved and bevelled with a rim that warms as a cooldown finishes.",
    changes: [
      { tag: "new", text: "A hit lights the floor it lands on, so the ground looks lit by the skill instead of painted over." },
      { tag: "new", text: "A big hit or a crit sends a flat shockwave running across the ground away from the point of impact." },
      { tag: "new", text: "The centre of every bright hit gets a small white-hot flash, so a busy effect has a point to focus on." },
      { tag: "improved", text: "Slashes are a tapered crescent that is thin where the blade enters and thick where it lands, instead of a line of even thickness." },
      { tag: "improved", text: "Magic circles, heals, wards, lightning and dragon breath all light the floor beneath them." },
      { tag: "improved", text: "A hit monster now kicks in scale for a moment on top of the white flash, so the body reacts as well as the colour." },
      { tag: "improved", text: "A long hit chain widens the hero's heat glow and adds a live rim, so a big combo reads at a glance." },
      { tag: "improved", text: "Skill buttons are bevelled with cut corners and an inner glow, and the rim warms up in the last quarter of a cooldown." },
    ],
  },
  {
    version: "1.29.0",
    date: "November 17, 2026",
    title: "The Read It Update",
    summary:
      "A fight now tells you what is happening. Every element has its own sound, monsters flinch when hit, the basic attack is a three-swing chain, and a reaction shouts its own name. Holding a skill key shows its reach before you cast, and the skill bar kicks back when it fires.",
    changes: [
      { tag: "new", text: "Every element casts with its own voice - fire roars, ice chimes, shadow drops low - instead of one shared note." },
      { tag: "new", text: "A hit shoves a monster's body away from you, harder on a crit, so a blow moves something." },
      { tag: "new", text: "The basic attack is a three-swing chain: a left swing, a right swing, then a wider finisher with sparks." },
      { tag: "new", text: "Holding a skill key draws its range ring and blast area, so reach is seen before the cast." },
      { tag: "improved", text: "Elemental reactions now call out their own name above the monster with a matching burst of colour and sound." },
      { tag: "improved", text: "The hero warms up as the hit chain climbs, from a gold glow at ten hits to hot orange past fifty." },
      { tag: "improved", text: "Projectiles drag their own trail: embers for fire, shards for ice, widening rings for magic, spores for poison." },
      { tag: "improved", text: "A swing that hits nothing still shows a mark in the air and makes a soft sound, so a miss never feels ignored." },
      { tag: "improved", text: "A skill pressed a moment too early waits for its cooldown and fires, instead of being silently dropped. The skill button also kicks when it fires." },
    ],
  },
  {
    version: "1.28.0",
    date: "November 17, 2026",
    title: "The Impact Update",
    summary:
      "Skills now gather, then land. Every cast starts with a glow swelling at your hero, a beat later the hit lands with light, shockwaves, flying debris and a camera punch. Big skills leave a scorch mark on the floor for a moment afterwards, and the cooldown on the bar is now a clock face instead of a bar.",
    changes: [
      { tag: "improved", text: "A cast gathers energy first and lands a beat later, so a skill reads as a wind-up and a release instead of one flash." },
      { tag: "new", text: "Every hit now draws a bloom of light, speed lines and small flying chips shaped by the skill's own colours." },
      { tag: "new", text: "Nova, slam, meteor and ultimate skills send flattened shockwaves running across the floor." },
      { tag: "new", text: "Heavy skills punch the camera in for a moment, and big hits leave a scorch mark that fades out." },
      { tag: "improved", text: "The skill bar is a carved tile now: a breathing rim on ready skills, a dimmed icon while cooling, and a clock-face cooldown sweep." },
    ],
  },
  {
    version: "1.27.0",
    date: "November 16, 2026",
    title: "The Class Colour Update",
    summary:
      "Every class now casts in its own colours. A skill keeps its damage hue - fire still burns orange, ice still reads cold - but slides toward your class colour, and every ring, shard and magic circle takes the class's second shade. Two heroes casting the same fireball no longer look identical. The skill bar wears the same colour: ready buttons take its rim and a thin underline, and the hover glow matches.",
    changes: [
      { tag: "new", text: "Each of the 25 classes has a two-colour palette, so a kit reads as one family on screen." },
      { tag: "improved", text: "Damaging skills blend their damage colour with the class colour, keeping fire, ice, holy and shadow readable." },
      { tag: "improved", text: "Impact rings, shards and magic circles take the class accent instead of one shared gold." },
      { tag: "improved", text: "The skill bar is painted in the class colour: ready rims, an underline and the hover glow." },
    ],
  },
  {
    version: "1.26.0",
    date: "November 15, 2026",
    title: "The Skill Pizzazz Update",
    summary:
      "Skills no longer just happen - they build. A cast gathers energy at your hero first, lands with a burst ring and flying shards, and area skills draw a turning magic circle under them. Ultimates announce themselves with their own sigil, two shock rings and a flash of the skill's colour. Heals and buffs reach upward in a column of light, wards flash as a hexagonal shell, dragon breath breathes a layered cone and chain lightning forks. On the bar, the ultimate button wears a gold rim and a slow shine, and a cooldown shows its seconds in the middle.",
    changes: [
      { tag: "new", text: "Every skill has a wind-up: energy gathers at your hero before the effect fires." },
      { tag: "new", text: "Hits land with a flash, a colour ring, a white ring and a fan of shards, so damage has a shape instead of one flat spark." },
      { tag: "new", text: "Area skills and buffs draw a turning magic circle, tick marks and star included." },
      { tag: "new", text: "Ultimates fire a sigil, two racing shock rings and a short screen flash in their own colour." },
      { tag: "new", text: "Heals and blessings rise in a soft column of light with motes drifting up through it." },
      { tag: "new", text: "Shields show as a hexagonal ward shell, dragon breath as a three-layer cone, and chain lightning forks into branches." },
      { tag: "improved", text: "The ultimate slot on the bar wears a gold rim and a slow shine, so the big button is easy to find." },
      { tag: "improved", text: "A skill on cooldown now shows the seconds ticking in the middle of the button." },
      { tag: "improved", text: "Reduced motion and Performance mode turn the new layers off or thin them, so slower devices stay smooth." },
    ],
  },
  {
    version: "1.25.0",
    date: "November 14, 2026",
    title: "The Living Sky Update",
    summary:
      "The weather tag in the corner now has something behind it: rain falls across the screen, snow drifts, ash floats up from the Hollow Throne and a storm flashes lightning. Night darkens the world in blue and the day brightens it again, and big hits land with a pop instead of a flat number. Stepping away from the tab pauses the world instead of letting it play on without you.",
    changes: [
      { tag: "new", text: "Rain, storm, snow, ash and high wind are drawn over the world, so the weather you read about is the weather you see." },
      { tag: "new", text: "A storm now flashes lightning across the screen every few seconds." },
      { tag: "new", text: "Night puts a blue veil over every zone, and dawn and dusk warm it, so a place looks different at eight in the evening than at noon." },
      { tag: "new", text: "Critical hits and level-ups burst in at a larger size before settling, and two hits on one monster no longer stack into the same line." },
      { tag: "improved", text: "Switching tabs or minimising the window now pauses the game; nothing happens to your hero while you are away." },
      { tag: "improved", text: "Performance mode and reduced motion still thin out or skip every new effect, so the sky costs nothing on a slower device." },
    ],
  },
  {
    version: "1.24.0",
    date: "November 13, 2026",
    title: "The Readable Fight Update",
    summary:
      "Every class skill can now be cast from a gamepad, the health bar over a wounded monster changes colour as it runs out, and rare gear on the ground throws a coloured beam so a good drop is spotted instead of walked over. A talent tier waiting to be picked keeps a button on the HUD until you choose.",
    changes: [
      { tag: "new", text: "Gamepad players can cast all five class skills: Y, RB, RT and both stick clicks, each one rebindable in Settings." },
      { tag: "new", text: "Monster health bars now turn amber below 60 percent and bright red below 25 percent, and an elite's bar gets a gold rim." },
      { tag: "new", text: "Rare, epic and legendary drops stand in a coloured shaft of light, taller the better the item." },
      { tag: "new", text: "An unspent talent tier shows a purple button on the HUD; click it to open Talents and pick one." },
      { tag: "improved", text: "Dropped loot glows in its own rarity colour instead of the same gold for everything." },
    ],
  },
  {
    version: "1.23.0",
    date: "November 13, 2026",
    title: "The Clearer Choices Update",
    summary:
      "The counter now tells you whether a piece of gear is an upgrade before you buy it, a carried egg can be hatched from the companion page instead of a hidden village key press, and the training dummy's meter can be wiped with one click. Gamepad players can close any panel with B or toggle Settings with Start, and the journal points at the Gauntlet and the Blood Moon.",
    changes: [
      { tag: "new", text: "Shop gear now shows an Upgrade, Downgrade or Sidegrade line against what you already wear, with the first few stat changes in plain numbers." },
      { tag: "new", text: "The companion page hatches a carried egg itself, so the first companion no longer depends on an undocumented village key press." },
      { tag: "new", text: "Click the training dummy's meter to wipe it and start a fresh comparison." },
      { tag: "improved", text: "The gamepad's B button closes the open panel or confirmation, and Start toggles Settings instead of only opening it." },
      { tag: "improved", text: "Gamepad and touch potion buttons now fall back to the best matching potion when their assigned slot is empty, just like the keyboard." },
      { tag: "improved", text: "The journal navigation now links to the Gauntlet and the Blood Moon." },
      { tag: "improved", text: "V, C and U open the village, companion and update board from the keyboard, and the controls sheet lists them." },
    ],
  },
  {
    version: "1.22.0",
    date: "November 12, 2026",
    title: "The Comfort Update",
    summary:
      "Aim assist, phone vibration and a lighter performance mode were already saved in the preferences file, but no switch reached them. They do now: aim assist gently takes the nearest monster in front when your hands are off the aim, phones buzz on a landed hit, and performance mode trims the particles, glows and blurred panels that cost the most on an older device.",
    changes: [
      { tag: "new", text: "Settings now has a switch for Aim assist, which snaps to the nearest monster in front when no stick, touch or pointer is steering your aim." },
      { tag: "new", text: "Phone vibration is now a real setting and phones buzz on hits, crits and boss kills where the browser allows it." },
      { tag: "new", text: "Performance mode now has a switch and is wired to the world: fewer particle sparks, shorter projectile trails, less ambience, no glow flashes and no heavy backdrop blur." },
      { tag: "improved", text: "The three settings sit with Touch controls in Settings, so the options for a phone are together instead of hidden in the save file." },
    ],
  },
  {
    version: "1.21.0",
    date: "November 12, 2026",
    title: "The Small Screen Update",
    summary:
      "The phone HUD was still laid out like the desktop one: the row of panel buttons ran off the right edge, so Settings could not be reached, and the combat log and quest tracker sat under the touch controls. The top row now wraps, the bottom bar keeps the abilities clear of the movement stick and action buttons, and every icon button says what it opens to a screen reader.",
    changes: [
      { tag: "fixed", text: "On phones, the panel buttons now wrap onto a second row, so Settings and every other sheet stay on screen." },
      { tag: "fixed", text: "The combat log sits above the movement stick instead of underneath it, so the last few lines stay readable while you walk." },
      { tag: "fixed", text: "The ability bar now sits in the free space between the movement stick and the attack buttons, so no ability is covered by Dodge or Attack." },
      { tag: "improved", text: "Touch potion buttons show how many are left, and the duplicate quickbar is hidden on phones to make room." },
      { tag: "improved", text: "The quest tracker moves above the aim stick and shows a compact next-step card on phones." },
      { tag: "improved", text: "The top-left vitals and top-right buttons no longer crowd each other on the narrowest phones." },
      { tag: "improved", text: "Each HUD icon button now has a descriptive name for screen readers instead of a single letter." },
    ],
  },
  {
    version: "1.20.0",
    date: "November 9, 2026",
    title: "The Last Shelves Update",
    summary:
      "Three pages were still the last plain ones in the game. The village vault was two loose columns with an unfinished button, the controls sheet was one undivided list of fifteen rows, and the memorial wall was a paragraph with a short list of names. All three now open on the same strip and cards as the backpack: vault and pack each in their own card with a fill meter and a click to move a piece, the controls sorted into Moving, Fighting, Using things, Getting around and Screens, and the wall showing how many heroes have fallen and how deep the best of them got.",
    changes: [
      { tag: "improved", text: "The vault opens on a strip showing your class, level, gold, how many squares are free in the pack and whether the vault can still grow, with Tidy vault and Deposit materials beside your purse." },
      { tag: "improved", text: "Vault and pack are two cards with their own titles and counts, and a fill meter on the vault, so how close it is to full is a glance instead of a sum." },
      { tag: "new", text: "The vault's next size is its own card, and when your purse is short it says exactly how much more gold you need." },
      { tag: "improved", text: "The controls sheet is sorted into five groups - Moving, Fighting, Using things, Getting around and Screens - each with a heading and a plain note, instead of fifteen rows in one run." },
      { tag: "improved", text: "Every control row is bordered and lights up on hover, so your eye can follow one line across its three columns." },
      { tag: "improved", text: "The gamepad note sits in its own card at the end instead of trailing the list." },
      { tag: "improved", text: "The memorial wall opens on a strip with how many hardcore heroes have fallen, the deepest level reached and the newest-first order, with the names kept in a proper card." },
      { tag: "fixed", text: "The controls sheet never mentioned the gamepad until the last line; the strip now counts keyboard, mouse and gamepad together." },
    ],
  },
  {
    version: "1.19.0",
    date: "November 9, 2026",
    title: "The Notice Board Update",
    summary:
      "The update board has grown to sixteen patches and was still one long scroll of fully opened cards, so reading back to an old patch meant scrolling past every note in between. It now opens on a strip that says what the newest patch is and how much you have not read, then groups the history by month, and every patch folds into a one-line row you can open when you want the details. Inside each card the notes are sorted into New, Improved, Fixed and Balance instead of arriving in one mixed list.",
    changes: [
      { tag: "new", text: "The board opens on a strip showing the newest patch, its version and date, then chips for how many patches there are, how many you have not read, and how many notes sit in the newest one." },
      { tag: "new", text: "Patches are grouped by month with a gold heading and a count, so November and October read as two chapters instead of one run." },
      { tag: "improved", text: "Every patch is now a folded row: version chip, title, date and note count together, with a chevron that turns as it opens." },
      { tag: "improved", text: "The newest patch and anything you have not read yet open themselves; patches you have already read stay folded." },
      { tag: "improved", text: "Notes are sorted into New, Improved, Fixed and Balance groups, each with its own colour and a plain count, so a fix is no longer buried between two new features." },
      { tag: "improved", text: "The Latest tag sits on the newest row beside its title instead of replacing the summary line." },
    ],
  },
  {
    version: "1.18.0",
    date: "November 9, 2026",
    title: "The Open Ledger Update",
    summary:
      "The quest log was the longest screen in the game and the least sorted: quests, bounties, the ring, the season, the story, the bestiary and the lore all ran down one column with nothing between them. It now opens on a hero strip that answers the question you came for - how much work is waiting - and puts that work into four named groups: Work, Trials, Your hero and Records. Every button is where it was; only the order and the headings are new.",
    changes: [
      { tag: "new", text: "The journal opens on a strip showing your class, level, zone and title, then chips for quests tracked, quests ready to hand in, bounties ready and deed points." },
      { tag: "new", text: "The page is split into four groups - Work, Trials, Your hero and Records - each with a gold heading and a plain note about what is inside." },
      { tag: "improved", text: "Quests that are ready to hand in come first, then the one you pinned, then open work, then the repeats you have already cleared." },
      { tag: "improved", text: "Every quest card now carries a thin progress bar under its objectives, so you can see how far along it is without reading each line." },
      { tag: "improved", text: "When no quest is tracked, the empty state sits inside the same card as the tracked list, so the page keeps its shape." },
      { tag: "improved", text: "The tip about collect objectives no longer trails off the end of the page; it sits in its own small panel." },
    ],
  },
  {
    version: "1.17.0",
    date: "November 9, 2026",
    title: "The Field Bag Update",
    summary:
      "The backpack was still the one screen that read like a grid of squares with no plan. It now opens on the same hero strip the shop counters use - your class, level, gold, squares used and gems held - and puts the bag, the gear you wear and the piece you selected into three cards, each with a gold title and a plain note about what is inside. Nothing moved on the buttons themselves; every filter, sort and tool is still where the click handler expects it.",
    changes: [
      { tag: "new", text: "The screen opens on a hero strip showing your class, level, zone, gold, how many squares you have used and how many gems you hold.", },
      { tag: "improved", text: "Bag, equipment and the selected piece now sit in three separate cards, so the screen reads in the same order as the shop counters.", },
      { tag: "improved", text: "Tidy, Wear best and the junk filter moved up into the hero strip, next to your purse instead of below the grid.", },
      { tag: "improved", text: "The bag card says how many squares are showing out of how many you carry, so a filter that hides things is never a mystery.", },
      { tag: "improved", text: "The selected piece card names what you are looking at - worn or in the bag, and its rarity - before the item detail.", },
      { tag: "fixed", text: "The worn-piece line under each gear card was written all in lower case; type and rarity now read properly.", },
    ],
  },
  {
    version: "1.16.0",
    date: "November 9, 2026",
    title: "The Clear Glass Update",
    summary:
      "The Settings sheet stopped being one long column of switches. It now opens as four cards, one for Screen, one for Comfort and access, one for Input and language, and one row of sheets worth opening once - each line a plain sentence about what the control does, with a real switch instead of a bare checkbox. Camera zoom also takes effect the moment you pick it, instead of waiting for the next zone.",
    changes: [
      { tag: "improved", text: "Settings is grouped into four cards, so Screen and Comfort are no longer mixed into the same pile." },
      { tag: "improved", text: "Every line now says what it does in one plain sentence, under a bold name, instead of a short label." },
      { tag: "improved", text: "On and off settings use a proper sliding switch, so an enabled setting is visible at a glance." },
      { tag: "improved", text: "The three help pages - Controls sheet, Update board and Show the tutorial - sit together at the end, in one row." },
      { tag: "fixed", text: "Camera zoom now changes the view immediately; before, it only took effect after walking into another zone." },
    ],
  },
  {
    version: "1.15.0",
    date: "November 9, 2026",
    title: "The Counter Update",
    summary:
      "Borin's Forge, Mira's Goods, Elara's Remedies and Gideon's table now look like four counters in one village instead of four unrelated screens. Each one opens on the person serving you, their line, your purse and your free squares; stock is grouped on named shelves with rarity tags and the exact reason a line is locked; selling from the pack shows what each square is worth; and Borin's bench puts the gear you wear beside the recipes you could forge, with the ore and coin you are short of turning red.",
    changes: [
      { tag: "new", text: "Every shop opens on a counter header showing the merchant, their greeting, your level, your gold and how many backpack squares are free." },
      { tag: "improved", text: "Stock is sorted onto named shelves: Supplies, Gear, Gems and Companion kit, with gear listed by name instead of in an arbitrary order." },
      { tag: "improved", text: "Each line of stock carries a rarity tag, a level tag, a stack-size tag and a coloured rarity flag, so a blue piece reads as blue before you read the name." },
      { tag: "improved", text: "A line you cannot buy now says why in plain words on the button itself, and the price turns red when your purse is short." },
      { tag: "improved", text: "The village trust discount is shown as a perk on the counter instead of a loose line of green text." },
      { tag: "improved", text: "Selling shows the gold each square pays in its corner, with the bulk buttons moved up into the card header." },
      { tag: "improved", text: "Borin's bench splits into what you wear and what you could make: each piece shows its temper rank as pips and the next cost as chips that turn green when you can pay and red when you cannot." },
      { tag: "improved", text: "Each recipe shows a chip per material with have against need, and the price, so you can see the one thing you are missing at a glance." },
      { tag: "improved", text: "Gideon's table is three crates rather than three rows: one price, the crate, a Roll button, and a line that says exactly how much more gold you need when you cannot pay." },
      { tag: "improved", text: "The gamble odds are written out in a proper note instead of squeezed into a stat tile." },
      { tag: "fixed", text: "The unused price import behind Gideon's old panel was removed, so the counter code is clean." },
    ],
  },
  {
    version: "1.14.0",
    date: "November 9, 2026",
    title: "The Town Ledger Update",
    summary:
      "Seven screens that were built one patch at a time finally speak the same language. The Journal has a grouped bar with badges for work that is waiting, the talent tree reads as a proper ladder, the village and the runeword book show progress you can see at a glance, your companion has a stage ladder and real gear slots, every villager opens on a portrait with their hearts showing, and Settings leads with your hero instead of a wall of sliders.",
    changes: [
      { tag: "improved", text: "The Journal bar is sorted into Work, Trials, Your hero and Records instead of sixteen links in a row, and a gold badge counts the quests ready to hand in and the bounties waiting to be collected." },
      { tag: "improved", text: "Every quest is now a card with a title row, its objectives, then a footer showing what it pays and what you can do about it. Quests ready to turn in are marked with a gold edge, not just a line of text." },
      { tag: "improved", text: "Talents read as a ladder down the page: a summary strip at the top, the class passive in its own card, then one tier per rung with a filled dot once a choice is taken and a clear tag on each option." },
      { tag: "new", text: "Rebuild Eldoria opens with a progress bar and a row of effect chips for the attack, health, defence, experience, gold and shop discount the village is giving you right now." },
      { tag: "improved", text: "Each building card shows its stages as a rail with the count beside it, then Now against Next, and the price turns red on the part you are short of." },
      { tag: "new", text: "Your companion has a stage ladder across the top with the current stage lit and the levels to the next one counted out, so the slide from Hatchling to Elder is something you can watch." },
      { tag: "improved", text: "Collar and charm are real gear slots that say what is worn, and every runeword shows how close its three gems are with a bar and a ready count." },
      { tag: "improved", text: "Every villager opens on a portrait strip with their name in their own colour and their hearts underneath, a proper quoted line, and their quests and training sorted into cards." },
      { tag: "improved", text: "Training shows each class ability with its icon and an Unlocked tag, so a level-up is visible instead of a line of small text." },
      { tag: "improved", text: "Settings starts with a strip showing your hero, class, level, zone, difficulty, Torment tier and gold, and every row is a bordered card with a proper label." },
      { tag: "fixed", text: "The separator and icon characters in these panels were double-encoded and showed as broken boxes and stray letters. They are clean now, on every screen." },
    ],
  },
  {
    version: "1.13.0",
    date: "November 8, 2026",
    title: "The Field Kit Update",
    summary:
      "The backpack stopped being a plain box. It is now a character sheet: the bag on the left, your five worn pieces as cards beside it with their totals underneath, filter chips that tell you how many of each thing you hold, a rarity stripe on every slot, and a green or red mark on gear that beats or loses to what you wear.",
    changes: [
      { tag: "improved", text: "Backpack and equipment share one screen with the same look. Each worn piece is a card showing its icon, slot, name, rarity and how many sockets are filled, and the bag sits right beside it." },
      { tag: "new", text: "Gear totals at the foot of the equipment panel add up Attack, Defence, Health and Crit across all five slots, so the sheet answers the question you actually ask." },
      { tag: "improved", text: "Every slot shows a rarity stripe along its bottom edge, so the good drops stand out without reading names." },
      { tag: "new", text: "A green up arrow marks gear that beats what you wear and a red down arrow marks gear that loses, right on the slot - judged before you click." },
      { tag: "improved", text: "Filter chips count what is in the bag, and a filter with nothing in it fades out instead of inviting a click. Helm, boots and trinket filters were added too." },
      { tag: "improved", text: "A fill meter runs under the backpack header and turns amber at 20 squares, red when full, so a full bag is noticed before a drop is lost." },
      { tag: "improved", text: "The item card wears its rarity on a coloured edge, and the compare strip shows gains and losses in one tidy box." },
    ],
  },
  {
    version: "1.12.0",
    date: "November 8, 2026",
    title: "The Red Sky Update",
    summary:
      "Four things a fight and a run were missing: enemies that warn you before a heavy blow, a card that tells you what a run actually earned, chests that sometimes bite, and a red sky that thickens packs and fattens purses. Gold also has somewhere to go now, because Gideon sells rolls.",
    changes: [
      { tag: "new", text: "Attack tells: slimes, wolves, skeletons and the rest wind up a named heavy attack with a shape on the ground first. Step out of the shape and the blow misses entirely, and the game counts every one you dodge." },
      { tag: "new", text: "Run recap card: leaving the Ring, the Descent or the Gauntlet now shows a card with the depth reached, the clock, the kills, what it paid, the medal and the boons taken. It stays in the Journal after a reload." },
      { tag: "new", text: "The Blood Moon: every so often a red haze gathers, then the sky turns for two and a half minutes. Packs are thicker, everything hits 15% harder and pays half again as much gold, with more experience and more drops." },
      { tag: "new", text: "Mimics: some chests out in the world are not chests. Open one and a Chest Mimic wakes up and bites. Killing it leaves the loot the chest would have held, and then some." },
      { tag: "new", text: "Gideon the Gambler: a new face at the village market who sells no goods at all. Pay 260 gold for a weapon, a piece of armour or a trinket, and the dice decide the rarity." },
      { tag: "improved", text: "Old saves upgrade themselves to version 21, with the Blood Moon clock, the recap card and the new counters all starting clean." },
    ],
  },
  {
    version: "1.11.0",
    date: "November 7, 2026",
    title: "The Sharpened Edge Update",
    summary:
      "The small things that made every session a little more work than play. Junk gear now turns into ore the moment it drops, three gems of a kind become one better stone, every run gets a clock and a medal for beating your own best, and the villagers have a standing you can see, raise with gifts and be rewarded for at three hearts.",
    changes: [
      { tag: "new", text: "Junk filter: commons and uncommons your class cannot use become ore the second they drop, so the bag stops filling with gear you were going to sell anyway. Toggle it in the backpack." },
      { tag: "new", text: "Gem ladder: three rough gems fuse into one cut one, three cut into one flawless. Flawless stones give three times the bonus of a rough one." },
      { tag: "new", text: "Timed medals: the Hollow Ring, the Descent and the Gauntlet now run a clock. Clear a depth quickly for gold, silver or bronze, and a faster run replaces a slower one." },
      { tag: "new", text: "Village hearts: every villager carries five hearts, raised by giving them the thing they actually want. At three hearts each one hands over a keepsake trinket that only pays once." },
      { tag: "improved", text: "Leaving the Ring, the Descent or the Gauntlet now records the time. Dying in the Ring records it too, so even a bad run can earn a medal." },
      { tag: "improved", text: "Old saves upgrade themselves to version 20, with an empty medal board and no keepsakes claimed." },
    ],
  },
  {
    version: "1.10.0",
    date: "November 7, 2026",
    title: "The Rebuilt Village Update",
    summary:
      "Gold finally has somewhere to go. Seven village buildings can be rebuilt five times each, and every stage helps every hero on this device. Companions now wear a collar and a charm and learn a skill, three gems in one piece of gear spell a runeword, a hardcore hero can be forged who dies for good, and one button draws your hero as a picture you can post.",
    changes: [
      { tag: "new", text: "Rebuild Eldoria: the forge, the chapel, the gatehouse, the marketplace, the stable, the archive and the workshop, five stages each, paid in gold and materials and kept forever." },
      { tag: "new", text: "Village bonuses that help every hero on this account: more attack, health, defense, experience, gold, cheaper shops and stronger potions." },
      { tag: "new", text: "Companion gear: a collar and a charm, sold by Mira and found in the world, each making the companion hit harder and lending the hero a little more." },
      { tag: "new", text: "Companion skills: Guard, Venom Fang, Chilling Bite, Ember Fang, Hunter's Mark and Frenzy. One is taught at a time and every bite carries it." },
      { tag: "new", text: "Runewords: seven three-gem combinations, from Emberheart to Starforge, that wake a power no single gem gives. Set them into any gear with three sockets." },
      { tag: "new", text: "Hardcore heroes: tick the box when you forge one and a single death ends them for good. Their name goes on a memorial wall you can open from the character screen." },
      { tag: "new", text: "Share card: one button draws your hero, class, title, level and best runs as a PNG picture to post anywhere." },
      { tag: "improved", text: "Sell all materials now leaves gems and companion gear alone, so a press of the broom cannot throw away a runeword." },
      { tag: "improved", text: "Old saves upgrade themselves to version 19, with the village unbuilt and the companion slots empty." },
    ],
  },
  {
    version: "1.9.0",
    date: "November 6, 2026",
    title: "The Shared Vault Update",
    summary:
      "The vault now belongs to you, not to one hero: store something with one character and the next character finds it waiting. Gems are in the world too, and any piece of gear has sockets to hold them. A Torment dial raises the whole realm for better pay, companions grow through four stages, and every achievement now pays gold, experience and a gem you can collect.",
    changes: [
      { tag: "new", text: "One shared vault: every hero on this device sees the same squares and the same gear. Best vault size and all stored items carry across." },
      { tag: "new", text: "Gems: eight stones with different bonuses, bought from Mira or dropped by bosses and given as achievement rewards." },
      { tag: "new", text: "Sockets: common gear holds one gem, legendary holds five, and gear upgraded to +3 opens one more. A set gem keeps working while the item is worn." },
      { tag: "new", text: "Torment, ten tiers from +25% to 7.2x monster toughness, paying up to 4.2x gold and experience. Tiers open with level and the top ones need the Hollow King beaten." },
      { tag: "new", text: "Companions grow through four stages: Hatchling, Youngling, Companion and Elder, each hitting harder and lending the hero a small bonus." },
      { tag: "new", text: "Achievement rewards you collect: gold, experience and a gem for every achievement, once each, with a Collect all button." },
      { tag: "improved", text: "The item card now names the gems set into a piece of gear, and worn gear can be re-gemmed or emptied at any time." },
      { tag: "improved", text: "Old saves upgrade themselves to version 18, with no gem, Torment or claim data missing." },
    ],
  },
  {
    version: "1.8.0",
    date: "November 6, 2026",
    title: "The Reckoning Update",
    summary:
      "Shards finally buy something that lasts. Seven relics stay with you forever, a risk dial pays triple for the brave, and every story boss now stands together in one gauntlet. The roads also keep a few surprises: a purse imp that runs for its life, buried chests with a coin to follow, and a training dummy that tells you exactly how hard you hit.",
    changes: [
      { tag: "new", text: "Relics: seven permanent upgrades bought with shards. They never reset, so a bad run still leaves you stronger." },
      { tag: "new", text: "The risk dial: four levels of handicap, from a plain run to the Long Dark, paying up to triple shards." },
      { tag: "new", text: "The Gauntlet: all four story bosses back to back with no waves between. Finishing it pays 3,000 gold and 50 shards." },
      { tag: "new", text: "Descent boons that change the fight, not just a number: life steal, healing on kills, spiked hide, and a finisher for wounded foes." },
      { tag: "new", text: "A purse imp that bolts when it is hit. Catch it before the timer runs out and its fat purse is yours." },
      { tag: "new", text: "Buried treasure hunts: a coin and a plain-words direction lead you to a chest that was not there before." },
      { tag: "new", text: "The training dummy in the village now measures your hits, with records for the hardest blow and the longest combo." },
      { tag: "new", text: "The Turning Week: a weekly mood over every zone and a daily chest that rewards a streak." },
      { tag: "improved", text: "Fights feel heavier: a brief freeze on big hits, slow motion on a boss kill, and rumble on a gamepad." },
      { tag: "improved", text: "Sell all junk gear in one press, so a full bag no longer means a trip to three different merchants." },
      { tag: "improved", text: "New settings for aim assist, phone vibration, and a lighter performance mode for older devices." },
      { tag: "improved", text: "Old saves upgrade themselves to version 17, so nobody is left behind by the shard shop." },
    ],
  },
  {
    version: "1.7.0",
    date: "November 5, 2026",
    title: "The Vault Update",
    summary:
      "Mira has opened the back room. Store the gear and materials you cannot carry, expand the vault with gold, and keep your backpack for the fight ahead.",
    changes: [
      { tag: "new", text: "Mira's Vault: a 24-square storehouse that grows to 60 squares with three gold upgrades." },
      { tag: "new", text: "Deposit materials in one click, tidy the vault, and take anything back into your backpack." },
      { tag: "improved", text: "Vault space and contents travel with your save, so nothing is lost between sessions." },
      { tag: "improved", text: "Old saves gain an empty first-tier vault automatically." },
    ],
  },
  {
    version: "1.6.0",
    date: "November 3, 2026",
    title: "The Grudge Update",
    summary:
      "Fights now build momentum, every creature has one element it cannot stand, and the thing that beats you remembers your name. The Hollow Ring and the free Journey track give you a reason to come back.",
    changes: [
      { tag: "new", text: "Hit chains: land hits without taking one and the momentum carries you, with a bonus at every milestone." },
      { tag: "new", text: "Weaknesses: every creature is soft against one element. The bestiary and the boss card print which." },
      { tag: "new", text: "The Hollow Ring: an endless wave arena behind the village gate. Free to enter, deeper is better paid." },
      { tag: "new", text: "The Journey: a free, permanent track filled by finishing deeds. It never expires and never resets." },
      { tag: "new", text: "A rival: fall in a fight and that monster remembers you, growing stronger until the grudge is settled." },
      { tag: "new", text: "Saved gear sets: store what you are wearing and swap back to it in one press." },
      { tag: "improved", text: "The journal gains Journey, Deeds, Ring, Rival and Sets pages, and the HUD shows your chain and ring run." },
      { tag: "improved", text: "Old saves upgrade themselves, so no hero is left behind by this update." },
    ],
  },
  {
    version: "1.5.0",
    date: "November 3, 2026",
    title: "The Chronicler's Update",
    summary:
      "Your hero now keeps a record of everything they do. Skills remember every cast, the journal remembers every fall, and the character sheet finally shows the numbers behind the fight.",
    changes: [
      { tag: "new", text: "Ability Mastery: every skill grows cheaper and comes back faster the more you use it." },
      { tag: "new", text: "Elemental Reactions: hit a frozen creature with fire, or a burning one with ice, and discover the rest." },
      { tag: "new", text: "A hero diary and character sheet that record your deeds and lay out every fighting stat." },
      { tag: "new", text: "Pin a quest to the tracker so the compass always points at what matters most." },
      { tag: "improved", text: "The journal now gathers quests, bounties, bestiary, mastery, diary, and travel in one place." },
      { tag: "fixed", text: "Quest boss directions now name the right zone, and new heroes start at full health." },
    ],
  },
  {
    version: "1.4.0",
    date: "November 3, 2026",
    title: "Signs of the World",
    summary:
      "Eldoria feels alive now: weather rolls across the zones, bounty boards post fresh work, and the shrine offers a small blessing for the road ahead.",
    changes: [
      { tag: "new", text: "Weather that changes every few minutes and colours the mood of each zone." },
      { tag: "new", text: "Bounty boards with rotating jobs, growing purses, and a streak for hunters who never fall." },
      { tag: "new", text: "Shrine blessings at the healer: one cheap buff each day, lasting ten minutes of play." },
      { tag: "new", text: "Recall home with H, unless a boss is still standing in your way." },
      { tag: "improved", text: "Accessibility settings for UI scale, text size, colour blindness, contrast, motion, and screen shake." },
      { tag: "balance", text: "Fast travel is free and instant, but only to places your hero has already stood in." },
    ],
  },
  {
    version: "1.3.0",
    date: "October 31, 2026",
    title: "The Hunters' Ledger",
    summary:
      "A clearer road for every hero. The HUD shows what to do next, the bestiary fills itself in as you meet new creatures, and achievements and pets give the long hunt more to chase.",
    changes: [
      { tag: "new", text: "Achievements, wearable titles, and a hero record that counts what you have done." },
      { tag: "new", text: "A bestiary that reveals a creature the first time it notices you." },
      { tag: "new", text: "Companion pets that hatch, level up, and fight beside you." },
      { tag: "improved", text: "A HUD that points out the next step, nearby warnings, and the boss ahead." },
      { tag: "improved", text: "The opening story can be skipped, and the class preview shows the stats you really start with." },
      { tag: "fixed", text: "Projectiles no longer strike the same target twice, and companions can no longer walk through walls." },
    ],
  },
];

export const LATEST_UPDATE = GAME_UPDATES[0]!;

const SEEN_STORAGE_KEY = "realm.updates.seen.v1";

const TAG_LABELS: Record<UpdateTag, string> = {
  new: "New",
  improved: "Improved",
  fixed: "Fixed",
  balance: "Balance",
};

function readSeenVersion(): string {
  try {
    return localStorage.getItem(SEEN_STORAGE_KEY) ?? "";
  } catch {
    // Without storage, assume the board was already read so it never blocks the game.
    return LATEST_UPDATE.version;
  }
}

/** How many updates have arrived since the player last read the board. */
export function unreadUpdateCount(): number {
  const seen = readSeenVersion();
  const index = GAME_UPDATES.findIndex((update) => update.version === seen);
  return index < 0 ? GAME_UPDATES.length : index;
}

export function hasUnreadUpdates(): boolean {
  return unreadUpdateCount() > 0;
}

/** Marks every update, including the latest one, as read. */
export function markUpdatesSeen(): void {
  try {
    localStorage.setItem(SEEN_STORAGE_KEY, LATEST_UPDATE.version);
  } catch {
    return;
  }
}

const TAG_ORDER: UpdateTag[] = ["new", "improved", "fixed", "balance"];

/** "November 9, 2026" -> "November 2026", so the board can group its patches by month. */
function monthKey(date: string): string {
  const parts = date.trim().split(/\s+/);
  const month = parts[0] ?? date;
  const year = parts.length > 1 ? parts[parts.length - 1] : "";
  return year ? `${month} ${year}` : month;
}

/** One block per kind of note, so a patch reads as New / Improved / Fixed / Balance. */
function changeGroupsHtml(update: GameUpdate): string {
  return TAG_ORDER.map((tag) => {
    const rows = update.changes.filter((change) => change.tag === tag);
    if (rows.length === 0) return "";
    const notes = rows
      .map(
        (row) =>
          `<li class="update-change"><span class="update-mark" aria-hidden="true"></span><span>${esc(row.text)}</span></li>`,
      )
      .join("");
    return `<div class="update-group tag-${tag}">
          <div class="update-group-head">
            <span class="update-group-label">${esc(TAG_LABELS[tag])}</span>
            <span class="update-group-count">${rows.length} ${rows.length === 1 ? "note" : "notes"}</span>
          </div>
          <ul class="update-changes">${notes}</ul>
        </div>`;
  }).join("");
}

export function updateBoardHtml(): string {
  const unread = unreadUpdateCount();
  const latest = LATEST_UPDATE;
  const totalNotes = GAME_UPDATES.reduce((sum, update) => sum + update.changes.length, 0);

  const strip = `<div class="update-sum">
      <div class="update-sum-main">
        <span class="update-kicker">Latest patch</span>
        <strong class="update-sum-title">${esc(latest.title)}</strong>
        <span class="update-sum-meta">v${esc(latest.version)} &middot; ${esc(latest.date)}</span>
      </div>
      <div class="update-sum-chips">
        <span class="update-chip"><span class="update-chip-value">${GAME_UPDATES.length}</span><span class="update-chip-label">patches</span></span>
        <span class="update-chip${unread > 0 ? " is-new" : ""}"><span class="update-chip-value">${unread}</span><span class="update-chip-label">unread</span></span>
        <span class="update-chip"><span class="update-chip-value">${latest.changes.length}</span><span class="update-chip-label">notes here</span></span>
        <span class="update-chip"><span class="update-chip-value">${totalNotes}</span><span class="update-chip-label">notes all told</span></span>
      </div>
    </div>`;

  // The history runs down one column by version; month headings turn it into chapters.
  const months = new Map<string, GameUpdate[]>();
  for (const update of GAME_UPDATES) {
    const key = monthKey(update.date);
    const bucket = months.get(key);
    if (bucket) bucket.push(update);
    else months.set(key, [update]);
  }

  // At most three patches open at once: the newest, plus the ones you have not read yet.
  // A fresh browser reports every patch as unread, and sixteen open cards is not a tidy board.
  const openCount = unread > 0 ? Math.min(unread, 3) : 1;
  let position = 0;
  const sections: string[] = [];
  for (const [month, updates] of months) {
    const cards = updates
      .map((update) => {
        const isLatest = position === 0;
        const isOpen = position < openCount;
        position += 1;
        const count = update.changes.length;
        return `<details class="update-card${isLatest ? " latest" : ""}"${isOpen ? " open" : ""}>
        <summary>
          <span class="update-version-chip">v${esc(update.version)}</span>
          <span class="update-card-title">
            <strong>${esc(update.title)}</strong>
            <span class="small muted">${esc(update.date)} &middot; ${count} ${count === 1 ? "note" : "notes"}</span>
          </span>
          ${isLatest ? `<span class="update-latest-tag">Latest</span>` : ""}
          <span class="update-chevron" aria-hidden="true">&rsaquo;</span>
        </summary>
        <div class="update-card-body">
          <p class="update-summary">${esc(update.summary)}</p>
          <div class="update-groups">${changeGroupsHtml(update)}</div>
        </div>
      </details>`;
      })
      .join("");
    sections.push(`<section class="update-month">
        <div class="update-month-head">
          <span class="update-month-title">${esc(month)}</span>
          <span class="update-month-note">${updates.length} ${updates.length === 1 ? "patch" : "patches"}</span>
        </div>
        ${cards}
      </section>`);
  }

  return `${strip}${sections.join("")}`;
}
