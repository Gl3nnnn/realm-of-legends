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
    version: "1.215.0",
    date: "2026-10-28",
    title: "The forge stops sending you to the wrong zone",
    summary:
      "The craft bench printed \"Parts sold in Frostfell Ruins\" or \"Parts sold in Ashen Marsh\" for eleven of its seventeen recipes, but every part of those is sold at Mira's counter in the village and drops nowhere. The line was reading a field that means where the key material is found, not where you buy it, so anyone with coin in hand walked the marsh looking for goods two steps from the gate. The bench now works the answer out from the real tables and names the counter that stocks the parts.",
    changes: [
      { tag: "fixed", text: "Recipes whose parts are sold now name the counter that sells them instead of pointing at a zone where nothing drops them." },
      { tag: "fixed", text: "Warden's Plate named \"Frozen Throne\", a zone that does not exist; it now names the Hollow Throne." },
      { tag: "improved", text: "A recipe that really does get a part from the wild still names that zone, so the hint is never vague where a zone is the truth." },
      { tag: "improved", text: "The journal's item search uses the same hint, so both places answer \"where do I get this\" the same way." },
    ],
  },
  {
    version: "1.214.0",
    date: "2026-10-28",
    title: "A keepsake can no longer be bought from Gideon",
    summary:
      "Keepsakes are what a villager hands over at three hearts, and the items themselves say they are \"a memory, not stock\". They are ordinary trinkets, so Gideon's dice counted them as fair game: a single roll could deal out someone's keepsake without ever earning their trust, and could do it for coin. The dice now skip them, for every class and every kind of roll. Earning one still works exactly as before.",
    changes: [
      { tag: "fixed", text: "Gideon's gamble no longer hands out keepsakes - a keepsake is the villager's gift at three hearts, and the only way to hold one is to earn it from them." },
      { tag: "improved", text: "One shared rule now marks every keepsake, so any future loot, craft or dice roll skips them without needing its own exception." },
    ],
  },
  {
    version: "1.213.0",
    date: "2026-10-28",
    title: "The Naturalist can finally be earned",
    summary:
      "The realm holds 19 species and the Naturalist achievement asked you to meet 20, so its progress bar could never fill. It now counts every species the realm actually holds, and reads that number from the creature table instead of being written down.",
    changes: [
      { tag: "fixed", text: "Naturalist now reads \"Meet every species in the realm\" and targets the real count, so meeting them all earns it." },
      { tag: "improved", text: "The species and reaction goals now take their targets from the real data tables, so adding a creature can never strand a goal above the ceiling again." },
      { tag: "improved", text: "A test compares every achievement's fixed target against the tables it counts, so an unreachable goal fails the build instead of shipping." },
    ],
  },
  {
    version: "1.212.0",
    date: "2026-10-28",
    title: "The village's two deeds can finally be finished",
    summary:
      "Eldoria Village is a safe zone: its only creature is the training dummy, which has 100,000 health and never comes back, and it holds a single chest that opens once. Two Journey deeds asked for ten village kills and three village chests, so neither could ever be earned by anyone.",
    changes: [
      { tag: "fixed", text: "Keep the Road Clear now asks you to clear 3 waves in the Hollow Ring, which sits behind the village gate." },
      { tag: "fixed", text: "Nothing Left Locked now asks you to open the one chest beside the village road, instead of three chests the village never had." },
      { tag: "improved", text: "A test now walks every deed against the real zone data, so a deed can never again ask for more than its zone supplies." },
    ],
  },
  {
    version: "1.211.0",
    date: "2026-10-28",
    title: "Frenzy makes a companion quick, as its card says",
    summary:
      "The level-20 companion skill promised it would bite almost twice as often, and only ever added damage: the pace field was read from worn gear alone, so teaching Frenzy changed nothing about how often your companion bit.",
    changes: [
      { tag: "fixed", text: "Frenzy now shortens the real bite timer, so a companion taught it bites about 1.8 times to every single bite before." },
      { tag: "fixed", text: "A taught skill can carry a pace, the same way a collar or charm does, so any future skill that promises speed actually gets it." },
      { tag: "improved", text: "Skills that promise no speed leave the pace untouched, and the bite timer still stops at a 0.6s floor and a 3s ceiling." },
    ],
  },
  {
    version: "1.210.0",
    date: "2026-10-28",
    title: "A collared companion bites faster",
    summary:
      "Companion gear advertised a tempo bonus and the fight never read it, so a Warden's Collar promising +18% made no difference to how often your companion bit.",
    changes: [
      { tag: "fixed", text: "Worn collar and charm tempo now shortens the real time between bites, instead of being added up and then ignored." },
      { tag: "improved", text: "The companion panel names the pace outright - bites every 1.6s - and both the word and the number count your worn gear." },
      { tag: "improved", text: "The pace is kept between 0.6s and 3s, so a broken save cannot turn the companion into a machine gun or a statue." },
    ],
  },
  {
    version: "1.209.0",
    date: "2026-10-28",
    title: "Buy everything back actually buys everything back",
    summary:
      "The undo button read its quantity from the wrong sale and stopped at the first one your purse could not cover, so a cheap herb stayed sitting in the shop while your gold drained away one ore at a time.",
    changes: [
      { tag: "fixed", text: "Buy everything back now restores whole stacks instead of pulling them home one piece at a time." },
      { tag: "fixed", text: "A sale you cannot afford no longer blocks the rest: everything within reach comes back, and the rest stays on the list." },
      { tag: "fixed", text: "The message names how many items came home and how many sales are still open, instead of counting sales as if they were items." },
    ],
  },
  {
    version: "1.208.0",
    date: "2026-10-28",
    title: "The buff bar shows what is actually on you",
    summary:
      "The buff bar had room for six chips and filled them from the front of the list. A shrine blessing lasts ten minutes, so four blessings left a skill's seconds-long buff with nowhere to appear - it was running, and nothing on screen said so.",
    changes: [
      { tag: "fixed", text: "The bar now fills with the buffs that matter first: what is about to run out comes before a ten-minute blessing." },
      { tag: "fixed", text: "Anything that still does not fit is counted in a quiet '+N more' chip, instead of vanishing." },
      { tag: "improved", text: "Two buffs ticking down together keep the order they were cast in, so the bar stops shuffling mid-fight." },
    ],
  },
  {
    version: "1.207.0",
    date: "2026-10-28",
    title: "A locked stack stays locked",
    summary:
      "Locking a bag slot promised the item would stay put, but two buttons ignored it: selling every spare material, and fusing gems.",
    changes: [
      { tag: "fixed", text: "Sell all materials now steps over locked stacks and says how many it kept." },
      { tag: "fixed", text: "Fusing gems only spends unlocked stones, and names the locked ones it left alone." },
      { tag: "improved", text: "The bag's worth line already told you what was locked. Now the buttons believe it too." },
    ],
  },
  {
    version: "1.206.0",
    date: "2026-10-28",
    title: "A run is timed by the floors you cleared",
    summary:
      "The Ring and the Descent put the first wave on the floor the moment a run begins, and the wave counter names that wave. Medals and the run recap were timed against that counter, so a hero who stepped in and straight back out was credited with clearing a floor they never fought: four seconds of standing still earned a gold medal at depth 1, with nothing killed.",
    changes: [
      { tag: "fixed", text: "A run now counts only the waves it cleared, so a run with no kills records no medal and no recap card." },
      { tag: "improved", text: "The medal preview on the medal board shows no tier until a floor is actually cleared." },
      { tag: "fixed", text: "A real record can no longer be overwritten by a run that never fought." },
    ],
  },
  {
    version: "1.205.0",
    date: "2026-10-28",
    title: "A faster run is finally called a record",
    summary:
      "Every run writes its clock onto the medal board, and a new fastest time is meant to get its own line in the log. It never did. The medal was written to the save before the recap looked that same slot up as 'the previous best', so each run was compared against itself and always looked like a tie. A first clear and a faster second clear both went unannounced.",
    changes: [
      { tag: "fixed", text: "A first clear and any faster later clear now log 'Fastest clear of the Ring at depth N' with the real clock." },
      { tag: "fixed", text: "A slower run still leaves the record alone, and the fastest time is still stored exactly as before." },
      { tag: "fixed", text: "The Ring, the Descent and the gauntlet all share the one rule, so a record in any of them is announced." },
    ],
  },
  {
    version: "1.204.0",
    date: "2026-10-28",
    title: "Elites announce their heavy attack again",
    summary:
      "An elite is the meanest creature in a zone, so it was the worst one to leave silent. The attack branch skipped the wind-up whenever a creature was an elite, on the belief that each affix brought its own swing. None of them does: volatile bursts on death, venomous poisons an ordinary hit, swift and armored only change speed and guard.",
    changes: [
      { tag: "fixed", text: "An elite now winds up before its heavy attack, so the shape can be dodged like any other creature's." },
      { tag: "fixed", text: "The wind-up is announced in the log, naming the creature and the attack, so the meanest body in a pack is no longer the only silent one." },
    ],
  },
  {
    version: "1.203.0",
    date: "2026-10-28",
    title: "Rewards say the experience you really earn",
    summary:
      "The line under a claim now quotes the experience your bar really gained. Every payment already went through the village Archive and a Blood Moon, so a level-5 Archive meant a quest paying 180 points told you it paid 150.",
    changes: [
      { tag: "fixed", text: "An achievement reward line now names the experience that actually lands, not the base figure." },
      { tag: "fixed", text: "A quest turn-in line now does the same, so the number you read matches the bar that moves." },
      { tag: "improved", text: "With no village bonus the plain figure still shows, so nothing looks inflated." },
    ],
  },
  {
    version: "1.202.0",
    date: "2026-10-28",
    title: "The run card counts every shard",
    summary:
      "A gauntlet or Descent run card now reports the shards your purse really gained. Before this a full gauntlet clear filled the purse with 146 shards and its own card said 50, because only the last payout was ever written down.",
    changes: [
      { tag: "fixed", text: "Every gauntlet round's shards now land on the run card, not just the finishing trophy." },
      { tag: "fixed", text: "The finishing trophy's 50 shards and its 3000 gold are paid while the run still counts, so they reach the card too." },
      { tag: "fixed", text: "Round and wave logs now name the shards that actually landed, so a nearly full purse cannot promise more than it pays." },
      { tag: "improved", text: "Shards have one shared purse rule, the way gold already did, so no payout can miss the cap or the run tally." },
    ],
  },
  {
    version: "1.201.0",
    date: "2026-11-19",
    title: "The shard trade now costs what it says",
    summary:
      "The Descent's trade button promised twenty gold a shard and the purse counted the Workshop on top, so the price you read was never the price you were paid - and a near-full purse used up shards it could not pay for.",
    changes: [
      { tag: "fixed", text: "The trade button quotes the gold your village and your own luck really add, so the number on the button matches the purse afterwards." },
      { tag: "fixed", text: "A purse near its limit now trades only the shards it can pay for and keeps the rest, instead of taking them all for a clipped payout." },
    ],
  },
  {
    version: "1.200.0",
    date: "2026-12-17",
    title: "Reward rows quote the experience they pay",
    summary:
      "The Archive makes every reward worth more experience, and a Blood Moon adds more on top - but the Work board, the quest rows, the daily card and the reward-choice buttons all printed the base figure, so a hero with a built Archive was promised less than the claim credited. Every one of them now reads the same rule that pays the experience, and so do the daily and bounty logs.",
    changes: [
      { tag: "fixed", text: "Work board, quest rows, daily card and reward choices now print the experience a claim really credits." },
      { tag: "fixed", text: "The daily and bounty log lines report the experience the purse actually gained, not the base reward." },
      { tag: "improved", text: "A level-5 Archive raises a 150 XP job to 180 XP, and the board now says so before you accept it." },
    ],
  },
  {
    version: "1.199.0",
    date: "2026-12-17",
    title: "Reward rows quote the gold they pay",
    summary:
      "The Work board, the quest list and the daily card printed a reward's base gold while the game paid the boosted figure, so a rebuilt Workshop made every row understate what a job was worth. All three now read the same rule that pays the gold, and a finished bounty whose payment would overflow the purse says so instead of offering a Collect button that refuses.",
    changes: [
      { tag: "fixed", text: "Work board and quest rows now print the gold a turn-in really credits, Workshop bonus included." },
      { tag: "fixed", text: "The daily card quotes the gold the claim actually hands over." },
      { tag: "improved", text: "A finished bounty shows Purse full instead of a Collect button that would refuse the payment." },
    ],
  },
  {
    version: "1.198.0",
    date: "2026-11-24",
    title: "Each deed shows the gold it really pays",
    summary:
      "The Deeds board promised Journey points and gold on every row but only ever printed the points, so there was no way to see what a deed was worth before finishing it. Every row now quotes its real payment, with the Workshop and the rest of the village already counted.",
    changes: [
      { tag: "fixed", text: "Every deed row now prints the gold it pays beside its Journey points." },
      { tag: "improved", text: "The figure is the gold the deed will actually hand over, not the plain base value, so a rebuilt Workshop shows up on the board." },
    ],
  },
  {
    version: "1.197.0",
    date: "2026-11-24",
    title: "Buying a sale back costs what the sale paid",
    summary:
      "Buying a stack back used a rounded price per unit, so a sale and its undo could leave you a coin or two better or worse off than you started.",
    changes: [
      { tag: "fixed", text: "Buy-back now charges exactly the gold that sale paid - seven shards sold for 9 gold cost 9 gold to get back, not 7." },
      { tag: "fixed", text: "The row's price, the 'sold for' line and the gold taken all read the same figure, so no round trip can quietly mint or burn gold." },
      { tag: "improved", text: "Buy everything back now settles every sale in one pass instead of stopping partway and restarting." }
    ]
  },
  {
    version: "1.196.0",
    date: "2026-11-23",
    title: "A share is written as a share",
    summary:
      "Mira's Copper Scale grants 30% more gold on every sale, and its stat line read \"Gold from sales +30\" - thirty what? Both percent stats now carry their sign of scale, on the item card and in the comparison block.",
    changes: [
      { tag: "fixed", text: "The gold-from-sales bonus reads +30% instead of a flat +30, so it no longer looks like thirty gold." },
      { tag: "fixed", text: "The compared-with panel puts the % on both shares, so a lost 5% crit no longer reads as flat damage." },
      { tag: "fixed", text: "Flat stats keep their plain numbers, and one shared rule formats every stat so no screen can drift from another." },
    ],
  },
  {
    version: "1.195.0",
    date: "2026-11-22",
    title: "The price on the card is the price you are paid",
    summary:
      "Selling quoted the plain sale value while the till paid it through the village and Blood Moon bonuses, so a rebuilt Workshop left every card understating the gold. Card, bag total and till now read one rule.",
    changes: [
      { tag: "fixed", text: "A sale now pays exactly what its card promised. At a level-5 Workshop a ruby read 72 gold and paid 93; it now reads and pays the same number." },
      { tag: "fixed", text: "The bag's worth line, the sell-from-the-pack squares and the bulk sale buttons all read the same rule, so no screen can quote a different price." },
      { tag: "fixed", text: "Gold already worked out by the purge bonuses is credited once, not twice, through one shared way into the purse." },
    ],
  },

  {
    version: "1.194.0",
    date: "2026-11-19",
    title: "One quest, counted once",
    summary:
      "The Forest Keeper's Gift used to be tallied twice - once when you handed it in, once when you picked your gift. One piece of work now counts once, and the gift still pays in full.",
    changes: [
      { tag: "fixed", text: "A choice quest counts at the pick, the moment it is really finished; handing it in no longer counts it as well." },
      { tag: "fixed", text: "The doubled tally could finish the village quest deed early and pay its gold before you had done the work. That no longer happens." },
      { tag: "new", text: "Every other quest is unchanged: it still counts the moment you turn it in." },
    ],
  },

  {
    version: "1.193.0",
    date: "2026-11-01",
    title: "The death card tells the truth about what killed you",
    summary:
      "Falling used to show a tip that argued with itself and a biggest hit measured from the last blow, not the worst one. Both now say what they mean.",
    changes: [
      { tag: "fixed", text: "A poison death now says poison finished you, even when your bag was empty and the last blow was a big one. Those two lines used to overwrite it." },
      { tag: "fixed", text: "Biggest hit now reports the hardest blow of the life, not whichever landed last. Falling to a 9-point tick no longer hides the 44 that set it up." },
    ],
  },
  {
    version: "1.192.0",
    date: "2026-11-01",
    title: "Blood Vow means no potions, from the bag too",
    summary: "The Descent's risk dial pays double or triple shards on the promise that potions are refused for the whole run. Two of the three ways of drinking honoured it, and clicking a potion in the bag did not - so the handicap that pays the most cost nothing. The bag path is closed now, and it says why.",
    changes: [
      { tag: "fixed", text: "Drinking a potion straight from the bag is refused under Blood Vow and The Long Dark, the same as the quick-drink and the automatic sip." },
      { tag: "fixed", text: "A refused sip now says which pact forbids it instead of quietly working anyway." },
      { tag: "improved", text: "Potions still work normally on an open run and outside the Descent, so only a risk you chose to take is affected." },
    ],
  },
  {
    version: "1.191.0",
    date: "2026-10-31",
    title: "Mira's scale finally pays for itself",
    summary: "Mira's Copper Scale promised +30 gold on every sale and then handed out +2 move speed instead - there was no sell bonus anywhere in the game. The promise is real now: the scale gives 30% more gold on every sale, and the item card, the bag's worth, the bulk sell and the till all read the same rule, so the price you are shown is the price you are paid.",
    changes: [
      { tag: "fixed", text: "Mira's Copper Scale now does what its description says: 30% more gold on every sale." },
      { tag: "fixed", text: "The keepsake no longer quietly hands out move speed it never mentioned." },
      { tag: "fixed", text: "The item card, the bag total, selling one item and selling every spare material all agree on the price." },
    ],
  },
  {
    version: "1.190.0",
    date: "2026-10-31",
    title: "The bounty board now quotes the purse it pays",
    summary: "Every finished bounty turned in without dying grows the next purse by 10%, up to half again. The board printed the base reward while Collect quietly paid the boosted one, so the number you hunted for was never the number you were handed. The row and the claim now read one shared rule.",
    changes: [
      { tag: "fixed", text: "A bounty row now shows the gold and experience Collect actually pays, streak bonus included." },
      { tag: "new", text: "A running bounty streak shows as a small gold chip beside the purse, so the bonus is visible before you claim." },
      { tag: "fixed", text: "The streak bonus is capped at half again in one place, so the screen and the purse can never disagree." },
    ],
  },
  {
    version: "1.189.0",
    date: "2026-10-31",
    title: "The shop shelf finally charges the price it prints",
    summary: "The village discount was applied two different ways: the shelf knocked the discount off one potion and then multiplied it by the stack, while the till knocked it off the whole bill. Buying a stack of potions at a discount charged less gold than the row said, so the number you saw was never the number you paid. Both sides now use one shared rule.",
    changes: [
      { tag: "fixed", text: "A shop row now quotes exactly the gold the buy button takes, for stacks and singles alike." },
      { tag: "fixed", text: "The crossed-out original price on a discounted row is now the real plain price, so the saving shown is the saving you get." },
      { tag: "improved", text: "One shared pricing rule now serves the shelf and the till, so they cannot drift apart again." },
      { tag: "fixed", text: "A broken or missing discount can no longer blank the price out; it falls back to the plain price." },
    ],
  },
  {
    version: "1.188.0",
    date: "2026-10-30",
    title: "The potion card now says how much a rebuilt chapel actually heals",
    summary: "Each chapel level makes every potion brewed in the village 10% stronger, so a rebuilt village heals far more per sip than the bottle's own number. The card in your bag quoted the plain number anyway, so it understated every potion you owned. It now quotes the real sip.",
    changes: [
      { tag: "fixed", text: "A potion card now promises the health it truly restores, with a note saying how much of that comes from the chapel." },
      { tag: "fixed", text: "The card no longer prints two different numbers for the same sip, one in the written description and one in the stat line." },
      { tag: "fixed", text: "Without a chapel the card reads exactly as before, so nothing changed for a hero who has not rebuilt the village." },
    ],
  },
  {
    version: "1.187.0",
    date: "2026-10-30",
    title: "Kill deeds finally count your kills",
    summary: "The Journey board asks you to slay 25 monsters in the forest, defeat the Bone Warden and so on. Those counters only moved for some kills, so a player could clear a whole zone and watch them sit at zero. Every death now pays the deed it should.",
    changes: [
      { tag: "fixed", text: "A monster you kill now advances the deed for that zone, whether your swing, a burn tick, a trap or a chain finished it." },
      { tag: "fixed", text: "Boss deeds are credited on the first defeat, and a repeat defeat no longer counts twice." },
      { tag: "fixed", text: "The rival settles properly when it falls, so its grudge never outlives the fight that ended it." },
    ],
  },
  {
    version: "1.186.0",
    date: "2026-10-30",
    title: "Winning the whole gauntlet finally counts as a run",
    summary: "Leaving the gauntlet early wrote a recap card and a medal, but clearing every name did not. The best result in the mode left no record at all, and the kill counter added up kills from outside the run too.",
    changes: [
      { tag: "fixed", text: "Clearing every round of the gauntlet now writes its recap card and its medal, and says so in the log." },
      { tag: "fixed", text: "Only kills made inside a run count towards that run's recap, so a wolf killed on the road no longer inflates it." },
      { tag: "fixed", text: "The trophy's 50 shards are now reported on the card beside the gold, instead of going unmentioned." },
    ],
  },
  {
    version: "1.185.0",
    date: "2026-10-29",
    title: "The shrine now tells you how long your blessing lasts",
    summary: "The blessing timer inside the game added up every buff on the hero, so a skill's few seconds read as blessing time. Nothing on screen used it, so a bought blessing was also invisible: you had no way to see how long it had left.",
    changes: [
      { tag: "fixed", text: "The blessing timer now counts only blessings you bought, not a skill's short buff." },
      { tag: "new", text: "Visit Elara's shrine and it tells you exactly how much of a bought blessing is left, to the second." }
    ]
  },
  {
    version: "1.184.0",
    date: "2026-10-29",
    title: "The hover card's health no longer freezes",
    summary: "The card you get for resting the pointer on a creature only rewrote its text when its cache key changed, and health was left out of that key. The card kept reading a full health bar for the whole fight.",
    changes: [
      { tag: "fixed", text: "Health on the hover card now counts down with the fight, instead of staying at the number it had when your pointer first landed." },
      { tag: "fixed", text: "A barely-alive body shows 1 HP rather than 0, and negative health can no longer print." },
      { tag: "improved", text: "The card still only rewrites when something actually changed, and it is only re-measured when a line appears, so the fix costs no frames." }
    ]
  },
  {
    version: "1.183.0",
    date: "2026-10-29",
    title: "A stun now stops your skills, not just your feet",
    summary: "A boss stun held movement and dodge but never blocked casting, so a stunned hero could keep swinging and firing every skill. A stun you can ignore is not a stun.",
    changes: [
      { tag: "balance", text: "While stunned the basic attack and every skill are refused. Potions still drink, so a stunned hero always has one answer." },
      { tag: "improved", text: "The refusal is said once per stun: Stunned - you cannot act for a moment. It used to be silent." },
    ],
  },
  {
    version: "1.182.0",
    date: "2026-10-29",
    title: "A stood-down tab can no longer overwrite your evening on the way out",
    summary: "Closing a tab wrote the hero straight to storage without asking who held it. A tab that had already been told another tab owns this hero still wrote its stale copy on close - the one save a player never sees happen.",
    changes: [
      { tag: "fixed", text: "Closing the window now asks the same question the autosave asks. If another tab holds the hero, nothing is written, so that evening's play survives." },
      { tag: "fixed", text: "The save line says why: Not saved, this hero is open in another tab, instead of a refusal the player can never see." },
      { tag: "fixed", text: "An abandoned tab still does not block the hero: a claim that went quiet is taken over and written as before." },
    ],
  },
  {
    version: "1.181.0",
    date: "2026-10-29",
    title: "The skill book now quotes the price you actually pay",
    summary: "The codex and the search box printed each skill's book cost and cooldown. Mastery and talents make both cheaper, so a practiced skill was being quoted at a price the game never charged.",
    changes: [
      { tag: "fixed", text: "Every skill row now reads the hero's real figures, so a skill at mastery rank 5 shows its reduced cost and quicker cooldown instead of the printed ones." },
      { tag: "fixed", text: "Skills belonging to another class no longer read as free: they quote their own cost and cooldown rather than zero." },
      { tag: "fixed", text: "Cooldowns are shown to one decimal place, matching the character sheet and the skill cards." },
    ],
  },
  {
    version: "1.180.0",
    date: "2026-10-29",
    title: "A hero can no longer be stranded by a bad zone name",
    summary: "A save naming a place that does not exist used to stop the game dead with a raw error. It now puts the hero back in the village and says so.",
    changes: [
      { tag: "fixed", text: "A save carrying an unknown zone id no longer throws when the world loads: the hero wakes in Eldoria Village, standing on the village spawn rather than a stale position." },
      { tag: "fixed", text: "The log names the place that could not be found, so an edited or out-of-date file explains itself instead of looking like a crash." },
      { tag: "improved", text: "A long-play check now walks every class through every zone and fails the build if health, gold, resource, statuses or cooldowns ever leave their range." },
    ],
  },
  {
    version: "1.179.0",
    date: "2026-10-29",
    title: "Elemental chains finally hit properly",
    summary: "A reaction that carried into the crowd was dealing a single point of damage, and anything it finished stayed standing.",
    changes: [
      { tag: "fixed", text: "A chained reaction now carries a real share of the blow that woke it, so a steam burst beside a burning body actually hurts the crowd." },
      { tag: "fixed", text: "A creature finished by that carry now dies the way any other kill does: it falls, it pays, and it is cleared away." },
      { tag: "improved", text: "Heavier blows carry further, so a big hit beside a crowd is worth setting up." },
    ],
  },
  {
    version: "1.178.0",
    date: "January 12, 2027",
    title: "A mark finally hurts the right target",
    summary:
      "Marking a creature made it hit you 20% harder while your own blows ignored the mark's strength entirely, and the companion's chilling bite wrote its slow as a fraction the game read as a third of one percent.",
    changes: [
      { tag: "fixed", text: "A marked creature no longer hits you harder. The mark now does what it says: every blow you land on it does more damage.", },
      { tag: "fixed", text: "Hunter's Mark paints for 25% and a companion's mark for 20%, and each now pays what it promises instead of a flat fifth for everyone.", },
      { tag: "fixed", text: "The companion's Chilling Bite actually slows now. It was written as 0.35 instead of 35, which read as a 0.35% slow and did nothing." , },
      { tag: "balance", text: "Hunter's Mark is now worth 25% instead of 20%, so the skill's own card matches what a marked target really takes.", },
      { tag: "improved", text: "The glossary now explains that a stronger mark is worth more than a weak one, instead of claiming every mark is a flat fifth.", },
    ],
  },
  {
    version: "1.177.0",
    date: "January 12, 2027",
    title: "The map reads the danger you actually face",
    summary:
      "Every place in the world was labelled from the level printed on its creatures, so turning up the difficulty or a Torment tier left the map, the travel list and the arrival banner all calling deadly ground fair.",
    changes: [
      { tag: "fixed", text: "The map, the travel list and the arrival banner now read the difficulty you are playing on, so Nightmare and the Torment tiers raise the danger they show.", },
      { tag: "fixed", text: "A place that reads hard because of the rules now says why in words: the difficulty rules make them 68% deadlier than that." },
      { tag: "fixed", text: "The travel list and the map no longer disagree about a zone's level: both read the same band now, and the journal's figure sits in the middle of it." },
    ],
  },
  {
    version: "1.176.0",
    date: "January 11, 2027",
    title: "The wish list reaches the loot roll",
    summary:
      "Wishing for an affix was a note to yourself: a drop carrying it glowed gold on the floor, but the roll that made the drop never read the list, so the wish changed nothing about what turned up.",
    changes: [
      { tag: "fixed", text: "A wished affix now lands on the gear you roll, whether it drops from a kill, comes from a chest, comes out of Gideon's gamble or is made at Borin's forge.", },
      { tag: "fixed", text: "The wish never repeats an affix on one piece and never adds an affix to a common, so the piece keeps the size the rarity promises." },
      { tag: "improved", text: "The wish list line now says what it does: new gear is rolled with one of your wanted affixes and it still glows gold on the floor." },
    ],
  },
  {
    version: "1.175.0",
    date: "January 11, 2027",
    title: "Armor covers poison and burn",
    summary:
      "The defensive skills promise less incoming damage and raise Defense for it, but Defense only ever shaped a blow: a poisoned or burning hero took the full tick through plate, a parry or Scaled Armor alike.",
    changes: [
      { tag: "fixed", text: "A poison or burn tick now passes through the same Defense formula a blow does, so one armor figure means one thing everywhere." },
      { tag: "fixed", text: "The shield is charged the armored tick instead of the raw one, so it lasts as long against venom as the numbers promise." },
      { tag: "improved", text: "Defensive skills are worth their cooldown in the marsh and the frost ruins, where the ticking damage does its real work." },
    ],
  },
  {
    version: "1.174.0",
    date: "January 11, 2027",
    title: "The next level now tells the truth",
    summary:
      "The pause screen promised the next level by comparing a bare level-and-gear reading against the stats you actually fight with, so a spent talent could hide the whole line.",
    changes: [
      {
        tag: "fixed",
        text: "Next level: now quotes what one level really brings - +24 health, +2.2 attack - even after talents, relics, Awakening ranks, the rebuilt village or a companion have lifted your real numbers.",
      },
      {
        tag: "fixed",
        text: "No more 'Every skill is already yours' on a hero who still has levels to climb: the promise only disappears when there is genuinely nothing left to gain.",
      },
      {
        tag: "improved",
        text: "The whole stat block and the next-level line now read the hero the same way, so the two can never drift apart again.",
      },
    ],
  },
  {
    version: "1.173.0",
    date: "January 10, 2027",
    title: "The rival card says what its record is worth",
    summary: "The line under the rival named its running total as if that were the price of a single win, so a rival with five wins over you read as five times stronger than it fought.",
    changes: [
      { tag: "fixed", text: "A rival holding five wins read \"60% tougher and 40% harder for every win it holds\". Sixty percent is the whole record; each win is worth 12% and 8%." },
      { tag: "improved", text: "The card now gives both numbers: the total it fights with today, and what one more win adds to it." },
      { tag: "fixed", text: "The Unbroken deed's test passed or failed by luck: a volatile elite bursts on death and wounds the hero, so one of ten kills was not always clean." },
    ],
  },
  {
    version: "1.172.0",
    date: "January 9, 2027",
    title: "Item cards name the monster that really drops it",
    summary: "The Found from list matched on the place alone, so when two creatures in one zone dropped the same item the first name won and the second one's chance was written over it.",
    changes: [
      { tag: "fixed", text: "A gemstone card claimed the Mire Wisp dropped it 100% of the time. The wisp rolls 8%; the certain drop belongs to the Miremother standing beside it." },
      { tag: "fixed", text: "Six cards quoted another creature's chance: frost wraith bone shards, ice revenant gemstones, venom spider potions and more." },
      { tag: "improved", text: "Every source row is now checked against the monster tables, so a card cannot name a creature that never drops the item." },
    ],
  },
  {
    version: "1.171.0",
    date: "January 8, 2027",
    title: "The pause screen shows the hero you actually built",
    summary: "The numbers on the pause menu were worked out from level and gear alone, so every talent, Awakening rank, relic, rebuilt-village bonus and companion was missing from them.",
    changes: [
      { tag: "fixed", text: "Attack, defence and health on the pause screen now read the hero's real stats, the same numbers the character sheet shows." },
      { tag: "fixed", text: "An Awakened hero at the cap saw a smaller attack on that screen than they fight with - and an Awakening rank did not move any of the three numbers at all." },
      { tag: "fixed", text: "Relics, the rebuilt village, temporary buffs and a grown companion now count on the pause screen too, so the two screens can no longer disagree." },
    ],
  },
  {
    version: "1.170.0",
    date: "January 7, 2027",
    title: "The class codex tells the truth about crit",
    summary: "Every class in the codex claimed a 0% critical hit chance. It now shows the real number each class fights with.",
    changes: [
      { tag: "fixed", text: "The codex rounded a crit chance of 5% to a whole number and printed 0%. Classes and Skills now reads Duelist 13%, Assassin 20%, Warrior 5%." },
      { tag: "fixed", text: "The crit figure on every class card is now worked out the same way the character sheet works it out, so the two can never disagree again." },
    ],
  },
  {
    version: "1.169.0",
    date: "January 6, 2027",
    title: "Poison and burn respect your armor",
    summary: "The talent that promises you take less damage now covers every tick as well as every blow.",
    changes: [
      { tag: "fixed", text: "A poison or burn tick now goes through the same damage reduction a blow does, instead of skipping straight past it." },
      { tag: "fixed", text: "The shield now pays only the reduced tick, so it holds out longer against a burning hero." }
    ]
  },
  {
    version: "1.168.0",
    date: "January 6, 2027",
    title: "Every creature announces its heavy blow",
    summary:
      "The marsh and the ruins were added after the attack tells were written, so every ordinary creature there swung with no wind-up at all. Dodging quietly stopped working for the back half of the game. It works everywhere now.",
    changes: [
      { tag: "fixed", text: "Bog Lurkers, Venom Spiders, Spirit Wolves and Ice Revenants now wind up a named heavy attack like every other fighting family, instead of hitting silently." },
      { tag: "fixed", text: "Summoned allies wind up too. A Risen Skeleton or an Arcane Familiar is the fastest thing on the field, so an unannounced heavy hit from one was the hardest blow in the game to answer." },
      { tag: "improved", text: "Six new tells arrived with it: Drowning Grasp, Venom Lunge, Phase Pounce, Grave Cold Sweep, Rattling Swing and Arcane Dart." },
      { tag: "balance", text: "Bosses keep their own phase tells and were left alone, so their fights read the way they always have." },
    ],
  },

  {
    version: "1.167.0",
    date: "January 6, 2027",
    title: "A champion that fights like one, and one hero at a time",
    summary:
      "A pack champion wore the name of an elite on an ordinary body, and a tab left in the background could still overwrite the evening another tab had been playing. Both are closed.",
    changes: [
      { tag: "fixed", text: "Pack champions now spawn as real elites. The 60% more health and the extra guard their affix promises are on the creature from the moment it appears, instead of being painted on after its body was already sized as an ordinary one." },
      { tag: "fixed", text: "A tab whose heartbeat went quiet in the background no longer writes over a hero another tab has since taken. It stops saving and says so, rather than losing the other evening without a word." },
      { tag: "new", text: "Take it back, on the hero list: a hero held by an older tab you are no longer watching can be freed with one press. The older tab notices and stands its saving down instead of fighting over the save." },
      { tag: "improved", text: "Coming back to a tab that had stood down takes the hero again on its own once the other tab has let it go, so the game picks up saving again without a reload." },
    ],
  },

  {
    version: "1.165.0",
    date: "January 4, 2027",
    title: "The grudge has teeth",
    summary:
      "The rival was described as growing stronger, but its wins only ever changed the words on its page. Now every win makes it genuinely tougher and hits harder.",
    changes: [
      { tag: "fixed", text: "A rival's wins now raise the real monster: 12% more health and 8% more damage per win, capped so it stays a boss-sized fight." },
      { tag: "improved", text: "The journal's rival page says exactly what the grudge is worth, so you know whether to settle it or leave it." },
      { tag: "balance", text: "The grudge only touches the one species that holds it, and the training dummy is never scaled." },
    ],
  },
  {
    version: "1.164.0",
    date: "January 4, 2027",
    title: "Two numbers the Records page got wrong",
    summary:
      "The dummy's best blow was shown but never remembered, and bounty gold was remembered but never shown. Both read true now.",
    changes: [
      { tag: "fixed", text: "The dummy record is kept between visits and across a reload, instead of resetting the moment you walk away." },
      { tag: "new", text: "Records now has a Bounty gold row, with a line saying where it comes from while it still reads zero." },
    ],
  },

  {
    version: "1.163.0",
    date: "January 4, 2027",
    title: "A clean fight finally counts",
    summary:
      "The Unbroken deed asked for ten flawless fights, and the game never counted a single one.",
    changes: [
      {
        tag: "fixed",
        text:
          "A fight won without a scratch is now counted, so Unbroken can actually be earned. The Records page started reporting it too.",
      },
      {
        tag: "fixed",
        text:
          "One wound no longer ruins the rest of the run: the count clears when the next body falls, exactly like the kill streak does.",
      },
    ],
  },
  {
    version: "1.159.0",
    date: "January 4, 2027",
    title: "Fallen bodies stop leaving a ghost behind",
    summary: "A kill the death animation could not match left its sprite and five bookkeeping entries in memory for the rest of the zone visit. Anything the simulation has let go of is now freed once its fall is over.",
    changes: [
      { tag: "fixed", text: "The fall animation finds the body it belongs to by comparing positions, so a creature struck while flinching a few pixels off its real spot was never matched. Its picture stayed in the scene, invisible or frozen mid-fall, until you changed zone." },
      { tag: "fixed", text: "Each body carries five graphics - the sprite, its shadow, its glow, an outline and a status marker - plus a flinch note and a boss-phase note. Those were only ever freed by a full scene restart, so one missed kill kept the whole set alive." },
      { tag: "improved", text: "A body is freed once the simulation has let go of it and its fall has finished. A creature still waiting to respawn keeps every part it needs, because it comes back to the same identity." },
      { tag: "new", text: "The rule lives in its own small file with tests that fail if it ever starts freeing something the simulation still holds." },
    ],
  },
  {
    version: "1.158.0",
    date: "January 4, 2027",
    title: "Impacts stop rebuilding the same hiss",
    summary: "Every hit used to build a new audio buffer of random noise; one buffer per length is now reused, so a busy fight stops allocating and filling the same bytes over and over.",
    changes: [
      { tag: "improved", text: "Each impact, critical hit and elemental cast plays a short burst of noise. That burst was rebuilt from scratch on every play - a fresh audio buffer, filled with random samples one at a time - and a fight against a pack fires dozens of them a second." },
      { tag: "improved", text: "One buffer per length is built the first time it is needed and then reused. Noise sounds the same the second time, so nothing is lost by keeping it." },
      { tag: "fixed", text: "Lengths are rounded to a hundredth of a second, so 60 and 60.4 milliseconds share a buffer instead of quietly splitting the cache in two." },
      { tag: "new", text: "Client sources can carry their own tests now, so the small pure helpers the game leans on are checked directly rather than only through the game running." },
    ],
  },
  {
    version: "1.157.0",
    date: "January 4, 2027",
    title: "A guided shot looks its target up, not the whole field",
    summary: "Shots that follow a creature now share one lookup instead of sweeping every monster on every frame.",
    changes: [
      { tag: "improved", text: "A shot aimed at a creature bends toward wherever that creature now stands, and asked the field where it was on every frame it was in the air. Answering that by scanning every monster made a busy zone pay a full sweep for each shot, each frame." },
      { tag: "improved", text: "The field is now indexed once per frame, so every guided shot in the air reads one lookup instead of searching the whole list." },
      { tag: "fixed", text: "A shot whose creature has left the field stops bending toward the empty ground where it fell. It flies on straight and expires quietly." },
    ],
  },

  {
    version: "1.156.0",
    date: "January 4, 2027",
    title: "One fire, one frozen creature, one honest number",
    summary: "A second element now takes over a burn that is already ticking.",
    changes: [
      { tag: "fixed", text: "A creature carries one burn, not two, so a second flame used to refresh the first without changing what it ticked as. An ice hit followed by a fire hit kept ticking as ice, and the flame never got the weakness it had earned." },
      { tag: "fixed", text: "The stronger tick now brings its element with it, and a weaker one cannot steal the marker back." },
      { tag: "fixed", text: "A lingering burn now ticks as the hit that carried it. Passive dots name no element of their own, so they fell back to a plain physical cut: a flame would scald once and then burn as though it were a sword." },
      { tag: "improved", text: "The rule lives in one place now. It had been written three times, and only one copy knew about elements." },
    ],
  },

  {
    version: "1.155.0",
    date: "January 11, 2027",
    title: "A new cycle starts with a clean floor",
    summary: "Beginning New Game+ cleared the bosses, quests and chests but not the gear lying on the ground or the blessings in your blood, so the realm you just restarted was still holding the last cycle's loot.",
    changes: [
      { tag: "fixed", text: "Loot left on the floor of any zone was saved with the hero. Starting a new cycle emptied the ground in front of you but left every saved zone's floor untouched, so walking back into the forest handed a freshly restarted hero gear from the run before." },
      { tag: "fixed", text: "A bought shrine blessing lasts ten minutes and is saved, so one could still be running after the realm was restarted. A new cycle now begins with none." },
      { tag: "improved", text: "Both clear immediately and stay clear through a reload, so the first step of a new cycle is always an empty floor." },
    ],
  },

  {
    version: "1.154.0",
    date: "January 11, 2027",
    title: "The tab playing your hero keeps it",
    summary: "The guard against two tabs on one hero had two holes of its own: a playing tab lost its hero to the next tab the moment it saved, and reloading could lock you out of the hero you were just playing.",
    changes: [
      { tag: "fixed", text: "Playing a hero autosaves, and a save is stamped newer than the claim that guards it. The guard treated that as proof the session had walked away, so a second tab could take a hero that was still being played. Only a quiet heartbeat is checked against the save now." },
      { tag: "fixed", text: "The tab identity was minted fresh on every page load, so reloading made the browser look like a second tab and refuse the hero you had open a moment ago. It now lives in per-tab storage that survives a reload without being shared with other tabs." },
      { tag: "improved", text: "A hero abandoned by a closed browser still frees itself: the claim goes quiet, no save follows it, and the next tab takes it after a short wait." },
    ],
  },
  {
    version: "1.153.0",
    date: "January 4, 2027",
    title: "One hero, one tab",
    summary: "Two tabs playing the same hero used to overwrite each other with no warning. Now the second tab is told the hero is open, and the roster marks it before you click.",
    changes: [
      { tag: "fixed", text: "A save is written whole, so whichever tab autosaved last won and the other tab's evening was gone silently. Opening a hero now takes it for that tab and keeps saying so while it plays." },
      { tag: "new", text: "The roster marks a hero held in another tab and disables its Play button, so you find out before the click instead of after twenty minutes." },
      { tag: "improved", text: "Closing a tab hands the hero straight back, and a claim left behind by a browser closed mid-fight goes quiet on its own." },
    ],
  },
  {
    version: "1.152.0",
    date: "January 4, 2027",
    title: "Tapping the small map opens the big one again",
    summary: "The minimap has its click handler back, the map panel is covered by a browser test, and the map's place rows are now proven, not just compiled.",
    changes: [
      { tag: "fixed", text: "Tapping the corner minimap did nothing at all: the whole HUD sits behind a layer that ignores the pointer, and only buttons were let through. The minimap is now click-through like the rest of the controls." },
      { tag: "new", text: "The minimap is a real button for keyboard and screen-reader players too: Tab reaches it, and Enter or Space opens the full map." },
      { tag: "improved", text: "A browser test now opens the map for real and checks all six places, the band of each, and that the marsh reads Lv 10-15 with a plain reason a level-1 hero can act on." },
    ],
  },
  {
    version: "1.151.0",
    date: "January 4, 2027",
    title: "The map tells you how strong each place is",
    summary: "Every place now shows the level of the creatures that live there, and a zone above you says so before you walk in.",
    changes: [
      { tag: "new", text: "Every place on the map now shows the level band of the creatures that live there - Lv 10-15 for the marsh, Lv 22-28 for the throne." },
      { tag: "new", text: "A zone far above you is marked in amber or red with a plain reason, so a door can be read before you walk through it instead of after." },
      { tag: "improved", text: "Crossing into ground above your level now says so on the arrival banner: ABOVE YOUR LEVEL, or ABOVE YOU - TURN BACK for the deepest zones." },
      { tag: "improved", text: "The bands are read from the creatures a zone actually places, so adding a monster moves the band with it - nothing is typed by hand." },
    ],
  },
{
  version: "1.150.0",
  date: "January 3, 2027",
  title: "Quest markers stop rescanning every quest on every frame",
  summary:
    "A marker above a villager can only change when your level or one of its jobs does. The game now checks that cheap fact first, instead of walking every quest an NPC offers, sixty times a second, for every villager in the zone.",
  changes: [
    { tag: "improved", text: "The quest scan now runs only when the level or a job's progress actually moves, so a quiet frame costs one short string instead of a full sweep of the quest list." },
    { tag: "improved", text: "A villager's exclamation mark and question mark still appear and hop exactly as before - the check in front of the scan simply answers \"nothing changed\" when nothing did." },
    { tag: "fixed", text: "Five new tests pin the rule down: the signal holds still on a quiet frame, and it moves when you level up, take a job on, make progress, or hand one in." },
  ],
},
{
  version: "1.149.0",
  date: "January 3, 2027",
  title: "The compass stops searching the whole world every frame",
  summary: "Working out where the compass should point meant walking every zone, every NPC placement, every monster spawn and every gather node, and then running a breadth-first search across the map to find the first door on the route. The HUD did that on each update, before it even checked whether the answer had changed. The world lookups are now built once, the route between two zones is remembered, and the chosen target is only worked out again when the zone or a quest progress actually moves.",
  changes: [
    { tag: "fixed", text: "The compass re-searched every zone and every gather node on every HUD update, before checking whether it needed to." },
    { tag: "improved", text: "Zone, NPC, monster and gather-node lookups are built once and reused, so every screen that asks gets the answer instantly." },
    { tag: "improved", text: "The walk from one zone to another is remembered, so pointing at a distant quest no longer runs a map search each frame." },
    { tag: "improved", text: "The compass target is only recalculated when the zone, a quest progress or a gather cooldown changes." },
  ],
},
  {
    version: "1.148.0",
    date: "January 3, 2027",
    title: "The bounty board stops rebuilding twenty times a second",
    summary: "Rolling the bounty board walks every monster in the game and every zone to find a hunting ground, and the HUD asked for the board on its own update - about twenty times a second, and twice per update after the late-bounty change. The board is now kept until one of its real inputs changes: the clock reaching the next block, the hero's level, or any job's counter.",
    changes: [
      { tag: "fixed", text: "The HUD rebuilt the whole bounty board twice on every update, walking every monster and zone each time." },
      { tag: "improved", text: "The board is remembered until the block, the level or a job's progress actually changes." },
      { tag: "improved", text: "Carried bounties now come from the same single place as posted ones, so the screen, the ready count and the kill hook can never disagree." },
    ],
  },
  {
    version: "1.147.0",
    date: "January 2, 2027",
    title: "A finished bounty waits for you",
    summary: "Bounties are reposted every ten minutes of play, and the board only ever showed the current block. So a job you finished with the clock running out simply vanished at the rollover: the kills counted, the purse was written on the board, and then both were gone. A bounty now records its own terms the moment it counts a kill, so a finished one stays on the board with its reward and can be collected whenever you next open the journal - even after a reload.",
    changes: [
      { tag: "fixed", text: "A finished bounty disappeared at the ten-minute rollover before it could be collected, taking its gold and XP with it." },
      { tag: "fixed", text: "The tidy-up that keeps the save small pruned finished bounties along with expired ones, so a reload could not recover them either." },
      { tag: "improved", text: "Each bounty writes down its monster, purse and zone when it starts, so it stays payable after the board moves on." },
      { tag: "improved", text: "Unfinished jobs and already-paid bounties still clear with their block, so the board does not pile up." },
    ],
  },
  {
    version: "1.146.0",
    date: "January 1, 2027",
    title: "The HUD now says what your swing hits with",
    summary: "Creatures resist the element they are made of, and a weapon made of something lends its element to your basic attack. None of that was visible: an element existed only as a colour on a skill icon, and the swing slot kept showing the class's own element even after you equipped a flame blade. The HUD now names the element your swing carries, says whether it came from the weapon or the class, and the swing slot wears the live element too.",
    changes: [
      { tag: "new", text: "A chip under your hero's name names the element your basic attack carries, in that element's colour." },
      { tag: "fixed", text: "The basic-attack slot showed the class element even when the equipped weapon changed it, so it disagreed with the damage actually dealt." },
      { tag: "improved", text: "Its tooltip names the weapon or the class behind the element, so it is clear why a swap changed your damage." },
      { tag: "improved", text: "The element name map now lives in one place instead of being copied into the journal." },
    ],
  },
  {
    version: "1.145.0",
    date: "January 1, 2027",
    title: "A drop you cannot take now says why",
    summary: "Standing on loot with a full backpack was completely silent: the drop sat at your feet and nothing explained it, which reads exactly like a drop that will not pick up. It now says the bag is full once, and the fade warning stops telling you to walk over a drop you are already standing on.",
    changes: [
      { tag: "fixed", text: "A drop under a full bag says the bag is full, once, instead of failing silently." },
      { tag: "improved", text: "The fade warning for a blocked drop asks you to free a square rather than to walk over it." },
      { tag: "fixed", text: "The line clears itself as soon as the drop is finally collected, so it is said again only if you fill up afresh." },
    ],
  },
  {
    version: "1.144.0",
    date: "January 1, 2027",
    title: "A villager at full trust refuses your gift",
    summary: "Handing a gift to a villager who already trusts you completely ate the gift anyway: their standing stayed at the maximum, the thanks still played, and the item was gone. A gift at full standing is now refused politely, and your gemstone (or herb, or iron ore) stays in the bag.",
    changes: [
      { tag: "fixed", text: "Gifts are refused at the maximum relationship instead of being consumed for no gain." },
    ],
  },
  {
    version: "1.143.0",
    date: "January 1, 2027",
    title: "The ring cannot be restarted from inside itself",
    summary: "Stepping into the Hollow Ring while a run was already live reset the wave counters to zero - but the wave you were fighting stayed on the floor, so its kills would have paid out against the fresh run. The ring now refuses a second entry until the current run is left properly, the same guard the Descent and the gauntlet already had. The gem list also stops offering stones you cannot fuse yet.",
    changes: [
      { tag: "fixed", text: "Entering the ring during a live run no longer restarts it or corrupts the wave count." },
      { tag: "fixed", text: "The gem fusion list now waits until you hold three of a kind, not two." },
    ],
  },
  {
    version: "1.142.0",
    date: "January 1, 2027",
    title: "You cannot soften a boss from the Settings page either",
    summary: "Difficulty and Torment re-scale every monster at once - a boss's health drops on the spot and its next blow lands softer. Opening Settings beside a boss paused the fight, so the boss could be dropped to Story, fought at a sliver of health, then raised again for the full reward. Both switches now hold while a boss is near or a Ring run is live, the same hold recall and fast travel already had.",
    changes: [
      { tag: "fixed", text: "Difficulty can no longer be lowered beside a live boss to soften its health and damage." },
      { tag: "fixed", text: "Torment changes hold during a boss fight and inside a Ring run; both work again once clear." },
    ],
  },
  {
    version: "1.141.0",
    date: "January 1, 2027",
    title: "Torment now follows you into every zone",
    summary: "Raising the Torment tier only toughened the monsters where you stood. Zones you had already visited kept their gentler scaling, so the dial could be dodged by walking somewhere seen. Changing Torment now re-scales every monster, here and in every cached zone, and a zone you return to is re-scaled to today's rules on the way in.",
    changes: [
      { tag: "fixed", text: "Torment re-scales monsters in all zones, not just the one you are standing in." },
      { tag: "fixed", text: "A zone revisited after Torment, difficulty or the weekly turn moved now meets present-day scaling." },
    ],
  },
  {
    version: "1.140.0",
    date: "January 1, 2027",
    title: "A missed day ends your daily streak on the card too",
    summary: "The daily card kept showing your old streak count after a day went by unclaimed, right beside a button offering the day-1 reward. The count now shows the streak that is actually alive: claimed yesterday and it carries on, missed a day and it reads 'no streak yet' until you claim again.",
    changes: [
      { tag: "fixed", text: "A broken daily streak no longer displays its old count next to a day-1 reward." },
      { tag: "fixed", text: "A live streak (claimed yesterday, or already collected today) still shows its true length." },
    ],
  },
  {
    version: "1.139.0",
    date: "January 1, 2027",
    title: "An egg gives you nothing until it hatches",
    summary: "The companion's strength was added to your stats whether the egg had hatched or not. In a save from before companion experience was checked at hatching, a lifetime of kills could leave an unhatched egg at a high companion level — and its stage bonus, worn gear and species gift quietly worked for a companion that was still just an egg. The egg now lends nothing until it hatches, hatching starts its growth from zero, and the character sheet no longer credits a companion that is not beside you.",
    changes: [
      { tag: "fixed", text: "An unhatched egg no longer adds attack, health, defence or speed to its hero." },
      { tag: "fixed", text: "Hatching starts the companion at level 1, whatever experience was gathered while it was still an egg." },
    ],
  },
  {
    version: "1.138.0",
    date: "January 1, 2027",
    title: "Your companion starts small, like it should",
    summary: "Kills were feeding experience to a companion that did not exist yet. A hero who spent the whole game carrying an unhatched egg and hatched it late would meet a grown, high-stage companion they never raised. Companion experience now only lands after hatching, and stops at the level-20 cap.",
    changes: [
      { tag: "fixed", text: "Kills made before your egg hatches no longer grow the companion." },
      { tag: "fixed", text: "Companion experience stops at the cap instead of counting without end." },
    ],
  },
  {
    version: "1.137.0",
    date: "January 1, 2027",
    title: "The Awakening bar measures the whole climb now",
    summary: "At level 50 the XP bar divided your overflow by what was still missing instead of by the full cost of the next Awakening rank. Halfway to rank 1 it already read 100% and '10,000 / 10,000 XP', and the closer you got, the smaller the target number shrank. The bar now divides by the rank's full cost in both the HUD and the pause screen, so halfway reads halfway and the finish line stays put.",
    changes: [
      { tag: "fixed", text: "Halfway to an Awakening rank now shows about 50%, not a full bar." },
      { tag: "fixed", text: "The XP text at the cap shows your overflow against the rank's full cost, and that number no longer shrinks as you earn." },
    ],
  },
  {
    version: "1.136.0",
    date: "January 1, 2027",
    title: "The XP bar flashes when you gain XP",
    summary: "Every kill paid its XP into an announcement the screen never read: gold landing got its coin ting, but XP just crept the bar up in silence, so a gain was easy to miss entirely. The XP bar now brightens briefly whenever XP lands - throttled like the coin sound, so a pack going down does not flicker it non-stop - and the flash respects reduced-motion settings.",
    changes: [
      { tag: "improved", text: "Gaining XP now flashes the XP bar, so you can feel every kill's reward land." },
      { tag: "improved", text: "Rapid gains flash at most about seven times a second, and never at all when reduced motion is on." },
    ],
  },
  {
    version: "1.135.0",
    date: "January 1, 2027",
    title: "Deed and arena gold now pays through the purse, honestly",
    summary: "Finishing a deed and clearing an arena wave paid their gold by hand, around the one payout path every shop, chest and claim already used. At a full purse the cap quietly kept the gold, the log still promised the whole amount, the lifetime gold counter counted money that never landed, and the arena's run recap never saw the wave gold at all. Both now pay through the same path as the Descent's waves: what lands is what the log says, what is counted is what landed, and a full purse says so plainly. Journey stop gold now counts toward the lifetime total too.",
    changes: [
      { tag: "fixed", text: "A deed finished at a full purse still finishes, but the log now says no gold landed instead of promising gold the purse refused." },
      { tag: "fixed", text: "Arena wave gold now lands in the purse, the lifetime counter and the run recap - and the wave log quotes the amount that actually arrived." },
      { tag: "fixed", text: "Gold earned from Journey stops now counts toward your lifetime gold total." },
    ],
  },
  {
    version: "1.134.0",
    date: "January 1, 2027",
    title: "Resisted poison now counts, even when only the tick is cut",
    summary: "A creature that shrugs off poison takes sixty percent of every poison tick - but the tick was never counted as a shrugged-off blow. The Records counter for wasted hits and its one teaching line only fired for the swing itself, so a kill earned entirely by resisted poison left both at zero. Applying a resisted burn or poison now counts it the same way, once per application and never twice for the same hit.",
    changes: [
      { tag: "fixed", text: "A burn or poison a creature shrugs off now counts on the Records page, and the first one still teaches the rule." },
      { tag: "fixed", text: "One application is tallied once, even when both the blow and its tick are shrugged off." },
    ],
  },
  {
    version: "1.133.0",
    date: "January 1, 2027",
    title: "The junk filter now stays off when you turn it off",
    summary: "The junk filter turns low gear into ore the moment it drops - handy, until you switch it off to keep your commons. That choice lived only in memory: reload the page, or pick the hero again, and it silently switched itself back on, converting the very drops you asked to keep. The toggle is now kept on the hero's save, so off stays off across reloads. Old saves without the setting simply start with it on, as before.",
    changes: [
      { tag: "fixed", text: "Turning the junk filter off now survives reloading the game and re-picking the hero." },
      { tag: "fixed", text: "New heroes and older saves start with the filter on, exactly as they did before." },
    ],
  },
  {
    version: "1.132.0",
    date: "January 1, 2027",
    title: "A bought blessing now lasts the ten minutes you paid for",
    summary: "Elara's shrine blessings last ten minutes of play - but every buff was wiped the moment you changed zones, and being a buff they were never saved either. So a blessing bought in the village vanished at the village gate, and closing the tab took the rest with it. Bought blessings are now marked as long ones: they travel with you between zones, save with your hero, and expire normally when their time runs out. A skill's few seconds still end with the fight, as they should.",
    changes: [
      { tag: "fixed", text: "A shrine blessing now survives leaving the village, travelling between zones and reloading the game, for its full ten minutes." },
      { tag: "fixed", text: "Short skill buffs still clear when you change zones - only bought blessings are kept." },
    ],
  },
  {
    version: "1.131.0",
    date: "January 1, 2027",
    title: "Gear on the floor survives closing the game",
    summary: "Rare gear stopped fading so it would wait for you - but only while the game stayed open. The floor itself was never written into your save, so closing the tab or reloading quietly emptied every zone, legendary included. Drops now save with your hero in every zone, come back exactly where you left them, and keepsakes from older saves still load as an empty floor. A saved drop naming an item that no longer exists is dropped on the way in rather than haunting the ground.",
    changes: [
      { tag: "fixed", text: "Everything lying on the ground now saves with your hero, zone by zone, and is waiting when you come back - including after a trip to the village." },
      { tag: "fixed", text: "A saved drop naming an item that does not exist is ignored on load instead of appearing as a ghost drop." },
    ],
  },
  {
    version: "1.130.0",
    date: "January 1, 2027",
    title: "A saved set cannot hide a piece in the wrong slot",
    summary: "Save checking confirmed that your worn gear sits in the right slots, but it never asked the same of a saved gear set. A set with boots tucked into the weapon place could pass checking, and wearing it could announce the set while the boots went on as boots and your weapon stayed put. Saved sets now have to name the right slot for every piece, and wearing one checks that too before anything changes.",
    changes: [
      { tag: "fixed", text: "A save whose saved set puts a piece in the wrong slot is now refused when it loads, instead of passing quietly." },
      { tag: "fixed", text: "Wearing a saved set with a piece in the wrong slot now refuses as a whole and tells you which slot it belongs in - nothing changes." },
    ],
  },
  {
    version: "1.129.0",
    date: "January 1, 2027",
    title: "A saved set wears the piece that was saved",
    summary: "Wearing a saved loadout checked only the piece's name, never its level and never which copy it was. A second sword with the same name but weaker rolls would be worn while the game announced your saved set - and a piece you were not high enough level for failed to equip, yet the set still claimed success and swapped your quick slots. A saved set now looks for the exact piece (same rolled copy, same gems and temper) and checks every piece's level before changing anything: if the whole set cannot be worn, nothing is worn and you are told why.",
    changes: [
      { tag: "fixed", text: "Loadouts now match the exact saved piece by its roll, not just its name, so a different copy with the same name is never quietly worn." },
      { tag: "fixed", text: "A set containing a piece above your level now refuses as a whole - nothing changes and your quick slots stay put - instead of half-wearing and announcing success." },
    ],
  },
  {
    version: "1.128.0",
    date: "January 1, 2027",
    title: "A portal can no longer skip a boss fight either",
    summary: "Recall and fast travel both refuse while a boss holds you - something will not let you leave - but walking onto a portal tile beside a boss still took you straight out of the zone, skipping the fight for free. Portal travel now shares the same hold: near a live boss the portal refuses with the same line, and works again once you have lured the boss off and it has returned to its ground.",
    changes: [
      { tag: "fixed", text: "Standing on a portal beside a live boss now refuses to travel, just like recall and fast travel. Deal with the boss first, then step through." },
    ],
  },
  {
    version: "1.127.0",
    date: "January 1, 2027",
    title: "A run stays whole until you leave it properly",
    summary: "The Hollow Ring, the Descent and the gauntlet all play out in the zone you are standing in. Leaving that zone - fast travel, recall, or a portal on foot - swapped the run's monsters out but kept its mode switched on, so the run neither played nor ended: its counters went stale, and only an accidental return brought the torn remains back. Every way out now refuses while a run is live, with the same line on the recall chip: finish or leave the run first. Death already ended runs properly, and now leaving does too.",
    changes: [
      { tag: "fixed", text: "Fast travel, recall and portals now refuse during an arena, Descent or gauntlet run instead of orphaning it. Leave the run first, then travel." },
      { tag: "fixed", text: "New Game+ refuses while a run is live, for the same reason." },
    ],
  },
  {
    version: "1.126.0",
    date: "January 1, 2027",
    title: "Fast travel can no longer skip a boss fight",
    summary: "Recall has always refused during a boss fight - something will not let you leave - but fast travel never got the same hold. Opening the map beside a boss and picking a visited zone walked straight out of the arena, skipping the fight for free. Fast travel now shares recall's boss hold: near a live boss it refuses with the same line, and works again the moment you are clear of it.",
    changes: [
      { tag: "fixed", text: "Fast travel from the map or a gold door now refuses while a boss is close, just like recall. Deal with the boss first, then travel." },
    ],
  },
  {
    version: "1.125.0",
    date: "January 1, 2027",
    title: "The last one-time purses close themselves too",
    summary: "Two more one-time gold payouts were still spent cheap at a near-full purse. Breaking open a secret wall paid its cache of up to 120 gold once, clipped to whatever room was left, while the wall itself was gone for good - now the wall stays shut, with a line in the log, until some gold is spent. And a kind word to a villager paid its five gold once per person: at a full purse the thanks was marked spent and paid nothing, so the next kind word earned nothing either. The trust still rises, but the five gold now waits for a later kind word. The multi-kill bonus line also now reports gold actually gained instead of promising the full amount at a full purse.",
    changes: [
      { tag: "fixed", text: "A secret wall at a near-full purse stays shut instead of breaking open once and clipping its gold cache. Spend some gold, then crack it again." },
      { tag: "fixed", text: "A kind word at a full purse keeps its five-gold thanks for the next one, instead of marking it spent for nothing." },
      { tag: "fixed", text: "The multi-kill bonus line now says how much gold actually landed, and says nothing when the purse is full." },
    ],
  },
  {
    version: "1.124.0",
    date: "January 1, 2027",
    title: "A nearly full purse no longer clips a reward you claim once",
    summary: "Selling was guarded against a purse that would clip the payment, but claiming a reward was not: with one coin of room left, claiming a finished bounty, the daily reward, an achievement prize, a Journey stop, a quest turn-in or a reward pick still spent the one-time claim and paid whatever small clipped amount fit - and an achievement claim even reported the full gold when less had landed. A chest was the same, opening once for a clipped purse. Every one of these now refuses while the payment would overflow, with a line in the log saying nothing was claimed, and pays in full once some gold is spent.",
    changes: [
      { tag: "fixed", text: "Bounties, the daily reward, achievement prizes, Journey stops, quest turn-ins and reward picks now refuse at a near-full purse instead of being spent for a clipped payment. The finished reward simply waits." },
      { tag: "fixed", text: "A chest at a near-full purse stays shut and unopened, with a line in the log, instead of opening once and losing the overflow." },
      { tag: "fixed", text: "Achievement claims now report the gold that actually landed, not the amount on the prize list." },
    ],
  },
  {
    version: "1.123.0",
    date: "January 1, 2027",
    title: "A nearly full purse no longer clips your sale price",
    summary: "The gold limit guard only refused sales when the purse was completely full. One coin below the limit, a sale still went through - the item left your bag and the payment was cut down to whatever room was left, so a legendary could go for a handful of gold. The same clip waited in the sell-all buttons, which cleared your bag before paying.",
    changes: [
      { tag: "fixed", text: "Selling an item by hand now refuses when the payment would overflow your purse, and says nothing was sold." },
      { tag: "fixed", text: "Sell all materials and sell all junk now check the purse before emptying your bag, so a near-full purse keeps every piece instead of paying a clipped price." },
    ],
  },
  {
    version: "1.122.0",
    date: "January 1, 2027",
    title: "A full purse no longer eats your shards or your stock",
    summary: "Gold stops at 9,999,999, and two trades did not know that: cashing out Descent shards emptied the shard pouch even when the purse paid almost nothing for them, and selling every material or junk piece at a full purse destroyed the lot for zero gold. Selling one item by hand already refused - the bulk buttons and the shard trade just never got the same guard.",
    changes: [
      { tag: "fixed", text: "Selling all materials or all junk gear now refuses while your gold is at its limit, with a line in the log saying nothing was sold." },
      { tag: "fixed", text: "Trading shards for gold now spends only the shards the gold actually bought. Near the limit the rest stay in your pouch, and the log says how many were traded and how many remain." },
    ],
  },
  {
    version: "1.121.0",
    date: "January 1, 2027",
    title: "Items found counts what you actually picked up",
    summary: "The Items found record was counted before anyone checked whether the item fit - so standing on loot with a full bag, or a prize that had to wait on the floor, inflated the record and its deed every single frame.",
    changes: [
      { tag: "fixed", text: "Only items that actually land in your bag are counted now. A full bag means the number stays put, and a half-fit counts just the half that arrived." },
      { tag: "fixed", text: "The gamble table now checks its prize exists before taking your gold, instead of after." },
    ],
  },
  {
    version: "1.120.0",
    date: "January 1, 2027",
    title: "A full bag no longer eats a one-time prize",
    summary: "An achievement prize, a daily reward, the collar your companion swapped off, and auto-salvaged ore could all be destroyed by a full bag while the game recorded the claim as paid - the Journey fix covered one door, and four more stood open behind it.",
    changes: [
      { tag: "fixed", text: "A daily or achievement prize that does not fit now drops at your feet with a line in the log, instead of vanishing while the claim is marked collected." },
      { tag: "fixed", text: "Taking a gem out of a worn item now refuses while your bag is full - the gem stays in its socket instead of being destroyed. Free a square and the same tap works." },
      { tag: "fixed", text: "Junk auto-salvage only converts a drop when the ore actually fits, so a full bag leaves the drop on the floor rather than destroying what it would have become." },
    ],
  },
  {
    version: "1.119.0",
    date: "January 1, 2027",
    title: "A full bag no longer eats your Journey reward",
    summary: "Claiming a Journey stop with a full bag quietly destroyed its potion reward while still marking the stop claimed and paying the gold - the one reward in the game that did not survive a full pack.",
    changes: [
      { tag: "fixed", text: "A Journey reward that does not fit in your bag now drops at your feet, with a line in the log saying so, instead of vanishing with the claim." },
      { tag: "improved", text: "The claim now reads what the bag actually took, so no future reward can be lost the same silent way." },
    ],
  },
  {
    version: "1.118.0",
    date: "January 1, 2027",
    title: "Poison breaks your streak now",
    summary: "A ticking poison or burn quietly ate your health while your combo chain and your clean kill streak carried on as if nothing had touched you - and if the burn finished you, the death card blamed Venom.",
    changes: [
      { tag: "fixed", text: "A poison or burn tick that reaches your health now breaks the combo and ends the clean streak, exactly like a blow does. Ticks your shield soaks up still count as a clean fight." },
      { tag: "fixed", text: "Ticking damage is written into the death ledger under its own name - Poison or Burn - so the death card teaches the right lesson." },
      { tag: "improved", text: "Fractional ticks are held until they add up to a whole point, so the ledger gets one honest line for a poison instead of a row of zeroes." },
    ],
  },
  {
    version: "1.117.0",
    date: "January 1, 2027",
    title: "The shield holds against poison too",
    summary: "A shield soaked every blow in front of you - except the poison or burn already ticking on your skin, which subtracted health straight past it. The shield now stands in front of those ticks too, exactly as the Words page says it should.",
    changes: [
      { tag: "fixed", text: "Poison and burn ticks now pay into your shield first and only reach your health once the shield is spent, like any other damage." },
      { tag: "improved", text: "The status ticking that runs every frame for every creature no longer builds throwaway lists to count and clear itself." },
    ],
  },
  {
    version: "1.116.0",
    date: "January 1, 2027",
    title: "A targeted shot finds its mark",
    summary: "Ricochet Shot and Eagle's Volley chose a creature for you, then flew to where it had been standing a moment ago. If it stepped aside mid-flight the shot whiffed, and the game told you it had missed.",
    changes: [
      { tag: "fixed", text: "A shot that picked a target now bends toward where that creature is, arcing after a strafing foe instead of sailing past the empty spot it left." },
      { tag: "improved", text: "The bend is capped and the shot still only flies as far as its range, so a target that keeps running or ducks behind a wall can still outlast it." },
      { tag: "improved", text: "Each hop of Ricochet Shot now chases the next creature it picked, instead of aiming at where that creature stood when the previous one died." },
      { tag: "fixed", text: "Shots you aim yourself - basic attacks, Fireball, Multi-Shot - are untouched. Leading a moving target is still your skill, and they still fly exactly where you pointed." },
    ],
  },
  {
    version: "1.115.0",
    date: "January 1, 2027",
    title: "Repeats fold into a count",
    summary: "The combat log used to redraw all thirty lines every time one appeared. Now one line is added, and the same line again becomes a counter.",
    changes: [
      { tag: "improved", text: "A fight no longer fills the log with ten identical lines: the same message twice in a row folds into one row with a count beside it, like 'You take 12 damage. x5'." },
      { tag: "improved", text: "The log adds one line instead of rebuilding all of them, so it no longer throws away text you were selecting while reading." },
      { tag: "fixed", text: "The log keeps its thirty-line limit by removing the oldest row, instead of regenerating the whole panel every time a monster lands a hit." },
    ],
  },
  {
    version: "1.114.0",
    date: "January 1, 2027",
    title: "A shrugged blow says so",
    summary: "Creatures resist their own element, but a resisted hit looked exactly like a weak one. The number was small and nothing on screen said why, so the bestiary's warning was the only way to learn it.",
    changes: [
      { tag: "improved", text: "A blow a creature shrugs off now reads in grey with how much it cut: -24 cut 40%. A weakness still reads in green with its mark, so the two can never be confused." },
      { tag: "improved", text: "The number is measured by the fight itself, not guessed by the screen - it is the same fraction the armour and the hide took out of your swing." },
      { tag: "improved", text: "Monster bodies are now swept off the field within half a second of a kill that does not respawn, and the battle loop builds one index per frame instead of three, clearing tens of thousands of throwaway objects a minute." },
      { tag: "fixed", text: "A burning or poisoned creature no longer ticks as the wrong element: a burn on a frozen thing used to tick as fire, so it could be resisted by something the spell never was." },
    ],
  },
  {
    version: "1.113.0",
    date: "December 31, 2026",
    title: "What your weapon is made of",
    summary: "Creatures resist their own element, but only a skill ever carried one. The weapon in your hand swung plain no matter what it was called.",
    changes: [
      { tag: "new", text: "A weapon made of something now lends its element to your basic attack: Ember burns, Shadow Fangs bite with shadow, Dawnblade strikes holy, Yew draws nature, Runeblade carries arcane, Bone Staff chills and Blood Axe leaves poison. Twenty-three weapons have an element of their own." },
      { tag: "improved", text: "A plain weapon keeps your class's own element. Iron, steel and the starting gear are deliberately left untyped, so upgrading your weapon never quietly strips an elemental hero of their damage type." },
      { tag: "improved", text: "An item card now says Strikes with Fire in the same colour that element's damage numbers use, so you can see at a glance whether a weapon suits the creature you are about to fight." },
      { tag: "fixed", text: "Proven by a new test: seven magical weapons each carry their own element into the swing, and a plain weapon leaves the class's element untouched." },
    ],
  },
  {
    version: "1.113.1",
    date: "December 31, 2026",
    title: "The floor keeps the good stuff",
    summary: "A ceiling on the floor was added so a long session could not pile up drops for ever - but it took them in the order they landed, so a common herb could push a legendary off the ground.",
    changes: [
      { tag: "fixed", text: "A drop that would have faded on its own now goes first when the floor is full. Rare, epic and legendary gear, and anything on your wish list, is never retired to make room for something ordinary." },
      { tag: "fixed", text: "Only when the whole floor is gear that never fades does the oldest of those go instead, because the ceiling still has to hold. That is the one case where a rare can still go, and it takes forty permanent drops at once." },
      { tag: "fixed", text: "A save written before the ceiling existed is trimmed the same way on load - commons first - instead of losing whatever happened to be oldest in the file." },
      { tag: "fixed", text: "Two update entries shared the same version number, and the version is what marks an update as read. The second would never have shown to anyone who had already read the first." },
      { tag: "fixed", text: "The browser tests clicked the first-steps box without waiting for it, which fails outright on a run where the box has not appeared yet. Every one of the eight places now waits first, which is what made the combat test flaky." },
      { tag: "improved", text: "Proven by two new tests: the floor holds at its limit and keeps the newest drops, and a legendary survives being surrounded by forty commons." },
    ],
  },
  {
    version: "1.112.0",
    date: "December 31, 2026",
    title: "Loading tips that know the game",
    summary: "The line of advice under the loading bar was written before the last few months of work, so it taught none of it.",
    changes: [
      { tag: "improved", text: "Four new tips now cover systems added since: a creature shrugs off its own element, a shop sells back what you sold for five minutes, the Work board lists jobs you have not found, and Find anything searches gear, creatures, skills and jobs in one box." },
      { tag: "fixed", text: "Every tip was checked against the code that runs it. All eight old ones are true, including the range preview on a held key, the dummy reading out damage per second, and monsters that take extra harm when shoved into stone." },
    ],
  },
  {
    version: "1.111.5",
    date: "December 31, 2026",
    title: "A ceiling on the floor",
    summary: "Gear worth chasing no longer fades - which meant a long session kept piling drops on the floor, in memory and in the save file.",
    changes: [
      { tag: "fixed", text: "A zone's floor now holds at most 40 drops. Once it is full the oldest is retired, so a busy afternoon cannot leave a hundred glow beams lying about and slow the game down." },
      { tag: "improved", text: "Every way a drop can appear goes through the same ceiling: monster kills, chests that overflow a full bag, quest rewards and the reward behind a secret wall." },
      { tag: "improved", text: "A save written before the ceiling existed is trimmed as it loads, so an old file with a crowded floor opens clean." },
      { tag: "improved", text: "The journal's new pages are now guarded by a real browser test: the codex, the find box and the Words page are opened and typed into, not just assumed to work." },
    ],
  },
  {
    version: "1.111.0",
    date: "December 31, 2026",
    title: "Rare loot you can actually pick up",
    summary: "A fault in the last loot change left rare, epic and legendary drops lying on the floor forever.",
    changes: [
      { tag: "fixed", text: "Rare gear no longer vanishes on a timer nobody saw - but the timer was skipped along with the pickup itself, so a legendary could lie on the ground and never be collected. Only the clock is paused now; walking over it takes it as normal." },
      { tag: "improved", text: "Nothing else about drops changed: commons still fade with a ten second warning, and gear worth chasing still waits for you." },
    ],
  },
  {
    version: "1.110.0",
    date: "December 31, 2026",
    title: "Find anything",
    summary: "One search box across every creature, item, skill, place and untaken job in the game.",
    changes: [
      { tag: "new", text: "Find anything, a page at the top of the journal: type a name and it answers where that thing is - a creature and the zone it walks, an item and its shop or its dropper, a skill and the class that owns it, a place, or a job you have not taken." },
      { tag: "new", text: "Each result points somewhere real, so a search for Bog Iron says Sold at Borin's Forge instead of leaving you to guess." },
      { tag: "improved", text: "Results are grouped and capped at eight per kind, so a broad word like frost lists a few of each rather than a wall of rows." },
      { tag: "fixed", text: "Until now the only searches were one at a time - a separate box for the backpack, the vault, the bestiary, the classes and the settings. Nothing could answer where a thing lives." },
    ],
  },
  {
    version: "1.109.0",
    date: "December 31, 2026",
    title: "The words update",
    summary: "Skill descriptions glow their keywords in colour. A new Words page in the journal says what each one actually does.",
    changes: [
      { tag: "new", text: "Words, a page in the journal: burn, poison, wound, chill, stun, mark, shield, heal, summon and move, each with a plain sentence and its own colour." },
      { tag: "improved", text: "Every keyword keeps the exact colour it has inside a skill description, so the page and the tooltip read the same." },
      { tag: "fixed", text: "Some skills promise a lingering wound, and the game was already doing it - now the page says what a wound costs." },
    ],
  },
  {
    version: "1.108.0",
    date: "December 31, 2026",
    title: "The work board",
    summary: "Every job in the realm is now listed, including the twelve nobody ever told you about.",
    changes: [
      { tag: "new", text: "A Work board in the journal lists every quest you have not taken yet, with its giver, the zone they stand in, and what the job asks for." },
      { tag: "new", text: "Jobs still behind a level or another quest are listed too, with the exact reason they are waiting, so the next goal is never a secret." },
      { tag: "improved", text: "Quests you can take show Talk to ... and light up gold, so you know who to walk to and where." },
      { tag: "fixed", text: "Twelve side quests sat on NPCs in the marsh, the ruins and the frozen throne, and nothing in the game ever mentioned them. They are all on the board now." },
    ],
  },
  {
    version: "1.107.0",
    date: "December 30, 2026",
    title: "The Twenty Breeds",
    summary: "Your companion's species now decides how it fights - its element, its bite and what it leaves on whatever it bites.",
    changes: [
      {
        tag: "new",
        text: "Every companion species has a real trait now. All twenty bite with the element they are born of - Ember and Ash with fire, Frost and Sapphire with ice, Shade and Dusk with shadow, Sprout and Moss with poison - instead of every one of them swinging plain steel.",
      },
      {
        tag: "new",
        text: "Six species leave a mark: Tide, Frost and Sapphire chill what they bite so it walks slower, Sprout and Moss poison it, Ash sets a small burn, and Dusk marks it so your next blow lands heavier.",
      },
      {
        tag: "improved",
        text: "They no longer all bite at the same speed or for the same damage. Gust, Mist and Spark are quick and light, Ruby and Ember are heavy and slow, and Bolt and Sapphire sit in between.",
      },
      {
        tag: "new",
        text: "Ten species lend their hero something as they grow - Pebble, Moss and Sand add defence, Glow and Amber add health, Gust and Mist add movement speed and Sprout, Blossom and Coral add a little health. It scales with the pet bonuses you already had.",
      },
      {
        tag: "improved",
        text: "The companion page now names the species inside a coloured card, with its element, its pace and what it leaves behind, so you can tell what your egg became without guessing from the sprite.",
      },
    ],
  },
  {
    version: "1.106.0",
    date: "December 29, 2026",
    title: "The Resistance Update",
    summary: "Creatures now shrug off the element they are made of, so eight damage types finally play like eight instead of one right answer and seven copies.",
    changes: [
      {
        tag: "balance",
        text: "Every fighting creature now resists one element: a frost revenant takes a fireball at 55%, a bog lurker barely notices poison, and the Hollow King shrugs off shadow. Before this, only the correct weakness mattered and all the other elements were identical.",
      },
      {
        tag: "improved",
        text: "The bestiary reads both halves of the answer now: Weak to fire (+22%) in gold, Shrugs off poison (-30%) in blue, each with a plain line saying why.",
      },
      {
        tag: "improved",
        text: "A boss card names both when a great enemy notices you, so a fight with two written answers is planned before the first swing instead of after the fifth death.",
      },
      {
        tag: "new",
        text: "A Shrugged off record on the Records page counts the hits you wasted on an element a creature is made of, and the first one explains itself in the log.",
      },
    ],
  },
  {
    version: "1.105.0",
    date: "December 28, 2026",
    title: "The Buy Back Update",
    summary: "Selling a legendary by mistake is no longer forever - the village will sell it back for five minutes.",
    changes: [
      {
        tag: "new",
        text: "Buy back card in every shop: the last eight sales, each with a five-minute clock and its rolled stats kept exactly as they were.",
      },
      {
        tag: "new",
        text: "Buy everything back button, for when a bulk sell took more than you meant it to.",
      },
      {
        tag: "fixed",
        text: "A misclicked rare or legendary can now be undone, instead of costing the item for good.",
      },
    ],
  },
  {
    version: "1.104.0",
    date: "December 27, 2026",
    title: "The Purse Imp Chase Update",
    summary: "The imp that runs off with your gold finally shows the clock, and a cart that gets away stops haunting the zone.",
    changes: [
      {
        tag: "new",
        text: "A fleeing purse imp now wears a live countdown over its head - ESCAPING 2.4s - turning red and pulsing in the last second, so the three-second chase is something you can actually see instead of guess at.",
      },
      {
        tag: "fixed",
        text: "An imp from a supply-cart event was never cleared after it escaped, so it stayed in the zone as an invisible body until you left. It is swept up now, the same way a thief already was.",
      },
      {
        tag: "improved",
        text: "The countdown sits where the status marks already go, so a poisoned or stunned imp still shows its timer rather than trading one marker for the other.",
      },
    ],
  },
  {
    version: "1.103.0",
    date: "December 27, 2026",
    title: "The Hidden Maths Update",
    summary: "Your talents were changing every fight and the character sheet never said a word about it. It does now.",
    changes: [
      {
        tag: "new",
        text: "The character sheet has a new block, What your talents do in a fight, listing every talent effect the hero is carrying: damage taken, life steal, health on a kill, execute bonus, extra crit damage, the shield from a perfect dodge and the cooldown cut.",
      },
      {
        tag: "improved",
        text: "Each effect shows its own plain sentence, so a number like -4% means less of every blow that lands rather than leaving you to work it out from the talent description.",
      },
      {
        tag: "improved",
        text: "A hero with no talents spent sees an honest line saying so and pointing at the next point, instead of an empty gap that looks like a bug.",
      },
    ],
  },
  {
    version: "1.102.0",
    date: "December 27, 2026",
    title: "The Straight Answer Update",
    summary: "Two crafting lines pointed you at the wrong place to find materials. They now say where the parts are really sold.",
    changes: [
      {
        tag: "fixed",
        text: "A forge recipe on an item card said its materials were gathered in a zone. It now reads as a recipe with the exact quantities, plus the shop that actually sells those parts by name.",
      },
      {
        tag: "fixed",
        text: "The forge bench said recipes were Gathered in a zone when the parts are bought, so a player would walk the zone looking for ore that is on a counter in the village.",
      },
      {
        tag: "improved",
        text: "Every one of the 144 items was checked for a real source - a monster drop, a gather node, a quest, a chest, a shop or a forge recipe - and all of them can genuinely be obtained.",
      },
    ],
  },
  {
    version: "1.101.0",
    date: "December 27, 2026",
    title: "The Page That Keeps Standing Update",
    summary: "The journal joins about twenty sections into one page. If any single one of them broke, the whole page went blank. Each part now stands on its own.",
    changes: [
      {
        tag: "fixed",
        text: "One failing part of the journal no longer empties the entire page. The rest of it still loads, and the broken part shows a short note in its place with its own sidebar link still working.",
      },
      {
        tag: "fixed",
        text: "If a whole panel cannot be built at all, it now says so plainly, tells you your hero and gold are safe, and gives you a Close button instead of leaving a blank screen.",
      },
      {
        tag: "improved",
        text: "A fault in a page is logged once with its own name, so a bug report says which part failed rather than only that something did.",
      },
    ],
  },
  {
    version: "1.100.0",
    date: "December 27, 2026",
    title: "The Whole Toolkit Update",
    summary: "Twenty-five classes and their skills were only ever visible if you played them. The journal now holds every one of them, searchable.",
    changes: [
      {
        tag: "new",
        text: "The journal has a Classes and Skills page: all 25 classes with their role, weapon, difficulty, base health, attack and defense, and every skill each one owns with its cost, cooldown, reach, how it aims and what it does.",
      },
      {
        tag: "new",
        text: "Search the page for any class or skill by name, like heal, fire or totem, and only the classes that own one stay open, with the matching skills highlighted.",
      },
      {
        tag: "improved",
        text: "Your own class is marked in the list and open by the time you arrive, so you can read your full kit without hunting for it.",
      },
    ],
  },
  {
    version: "1.99.0",
    date: "December 27, 2026",
    title: "The No Longer Frozen Update",
    summary: "A single broken moment in a fight used to stop the whole game dead with no message. The rest of the fight no longer goes down with it, and if it truly cannot continue you are told so.",
    changes: [
      {
        tag: "fixed",
        text: "The game engine stops calling the frame update the moment it throws once. That left the run frozen on a still picture, with moving health bars over a world that had stopped, and nothing anywhere saying what went wrong. Frames are contained now, so a fault no longer takes the whole run with it.",
      },
      {
        tag: "new",
        text: "If five frames in a row fail, the run is genuinely stuck: you now get a plain screen that says so, a Reload button, and the same Save my heroes to a file button the startup screen uses.",
      },
      {
        tag: "improved",
        text: "A repeated fault is logged once per distinct message instead of every frame, so the console stays readable when you are trying to report one.",
      },
      {
        tag: "improved",
        text: "Settings were audited switch by switch to check each one actually changes something. All twenty do, including effect strength, colour-blind palettes, text size and screen shake.",
      },
    ],
  },
  {
    version: "1.98.0",
    date: "December 27, 2026",
    title: "The Loot Stays Put Update",
    summary: "Rare gear no longer vanishes off the floor while you are still fighting the pack that dropped it, and anything that does fade says so first.",
    changes: [
      {
        tag: "fixed",
        text: "Rare, epic and legendary drops used to evaporate 90 seconds after the kill, rolled stats and all, with nothing on screen saying a clock was running. Those now stay on the floor until you walk over them. Losing a legendary to a timer you were never shown is not a challenge, it is a deletion.",
      },
      {
        tag: "new",
        text: "Anything still on a timer warns you ten seconds before it goes, once per drop, in the log: the item's name and a nudge to walk over it.",
      },
      {
        tag: "improved",
        text: "A fading drop now dims and shrinks as the clock runs down, so the warning is something you can see out of the corner of your eye instead of only read. Permanent drops keep full brightness.",
      },
      {
        tag: "balance",
        text: "A drop you wished for is permanent too. The wish list was already burning gold on the floor, and that light no longer goes out on its own.",
      },
    ],
  },
  {
    version: "1.97.0",
    date: "December 27, 2026",
    title: "The Plain Directions Update",
    summary: "An item card now tells you when a shop sells it or a forge makes it, instead of claiming nothing drops it.",
    changes: [
      {
        tag: "fixed",
        text: "Found from was wrong for anything you cannot loot. A potion, a starter weapon or a crafted blade used to say not dropped by anything that walks these lands, which read as though the item was impossible to get. An item card now also names the shop that sells it, and what the forge wants for it.",
      },
      {
        tag: "new",
        text: "A crafted piece now shows its recipe on the card: the exact materials and how many, plus the zone to gather them in, so a rare result reads as a shopping list instead of a mystery.",
      },
      {
        tag: "improved",
        text: "The three kinds of source are told apart by colour - monsters in plain text with their drop chance, a counter in green, an anvil in amber - and the line only says nothing makes it when monsters, shops and the forge have all been checked.",
      },
    ],
  },
  {
    version: "1.96.0",
    date: "December 27, 2026",
    title: "The Honest Start Update",
    summary: "If the game cannot start, it now says why instead of waiting forever, and offers to save your heroes to a file.",
    changes: [
      {
        tag: "new",
        text: "A device that cannot start the game - no graphics support, a file that failed to download, or a start that simply stalls - now gets a plain screen saying so, with four things to try and a Try again button. Before this, the loading screen could sit at 0 percent with no reason given.",
      },
      {
        tag: "new",
        text: "That screen can also write your heroes to a file. It reads the saves straight from the browser, so a rescue does not depend on the game's code still running, and the file can be imported again from the hero list once the game starts.",
      },
      {
        tag: "improved",
        text: "The failure screen names the exact cause in a collapsible What the game saw box, and reassures you that heroes and gold live on the device rather than in the game, so closing the page cannot lose them.",
      },
      {
        tag: "fixed",
        text: "A failed asset download used to raise a passing toast over a loading screen that never moved. It now raises the full screen, and the loading screen is dismissed instead of being left behind.",
      },
    ],
  },
  {
    version: "1.95.0",
    date: "December 27, 2026",
    title: "The Safe Roster Update",
    summary: "One unreadable hero can no longer hide all the others.",
    changes: [
      {
        tag: "fixed",
        text: "Before, if a single saved hero could not be read - a save from a newer version of the game, or one damaged on disk - the hero list failed as a whole. Every hero disappeared and the only thing on screen was a storage error, even though the rest of the saves were perfectly fine.",
      },
      {
        tag: "new",
        text: "A hero that cannot be opened now appears in its own red card under the roster, naming the reason, with two buttons: Download it saves that hero's raw data as a file so nothing is lost, and Delete frees the slot.",
      },
      {
        tag: "improved",
        text: "Opening a hero also reads only the heroes it can understand, so one damaged save can never disturb the shared vault or stop you from playing.",
      },
    ],
  },
  {
    version: "1.94.0",
    date: "December 26, 2026",
    title: "The Counted Deeds Update",
    summary:
      "Eleven lifetime records were counted and saved from the first build and shown on no screen at all - including the counter for moving out of a wind-up attack, which is the one mechanic the whole dodge button exists for.",
    changes: [
      {
        tag: "new",
        text: "The Records page now shows tells dodged, weakness hits, best combo, flawless fights, gems fused, mimics sprung, blood moons, gold gambled, prizes taken from Gideon and your record on the training dummy.",
      },
      {
        tag: "new",
        text: "Two new deeds: Read The Wind (step out of 25 wind-up attacks, title the Unharmed) and Unbroken (win 10 fights without a scratch, title the Unbroken). Both count their progress like every other goal.",
      },
      {
        tag: "improved",
        text: "Tells dodged explains itself while it is still zero, so a new hero learns what the yellow shape on the ground is for.",
      },
    ],
  },
  {
    version: "1.93.0",
    date: "December 26, 2026",
    title: "The Story So Far Update",
    summary:
      "Five story chapters have always been gated on four bosses, tracked in the save, and shown nowhere: the journal's Story link pointed at your stats sheet. It now opens a real chapter list.",
    changes: [
      {
        tag: "new",
        text: "A Story section in the journal lists all five chapters with their act, the boss that gates each one, and whether it is read, next, or still locked.",
      },
      {
        tag: "new",
        text: "Chapters you have finished show their closing line and say that boss has fallen; the one ahead shows what it asks of you and who stands in the way.",
      },
      {
        tag: "improved",
        text: "The Story link in the journal nav now goes to the story, and your stat sheet has its own Your hero link instead of hiding behind it.",
      },
    ],
  },
  {
    version: "1.92.0",
    date: "December 26, 2026",
    title: "The How Close Update",
    summary:
      "Every deed in the journal now shows how far along you are, with a bar for the long ones.",
    changes: [
      {
        tag: "new",
        text: "Unearned deeds read their real count beside the name - \"12 of 25\" - and long goals carry a thin gold bar that fills as you close in.",
      },
      {
        tag: "new",
        text: "A goal that can no longer be reached says so plainly: Untouched marks itself \"missed this life\" once you have fallen, in red.",
      },
    ],
  },
  {
    version: "1.91.0",
    date: "December 26, 2026",
    title: "The Read The Weakness Update",
    summary:
      "The card you get for resting your pointer on a monster now names the element it cannot stand, and why.",
    changes: [
      {
        tag: "new",
        text: "Rest the pointer on any living body and its card now adds a weakness line: the element, the bonus it pays and the reason in plain words, in that element's colour.",
      },
      {
        tag: "fixed",
        text: "The weakness was only ever visible in the bestiary, so a fight never told you what to hit the thing with.",
      },
    ],
  },
  {
    version: "1.90.0",
    date: "December 25, 2026",
    title: "The Momentum Update",
    summary: "The ultimate button now shows when your hit chain can carry it.",
    changes: [
      {
        tag: "fixed",
        text: "The ultimate button lit up the same on every hero at every moment, so its gold rim meant nothing - the game already knew when your chain was high enough, and nothing on screen ever read it."
      },
      {
        tag: "new",
        text: "Past a twenty hit chain the ultimate brightens: a full gold sweep and a glow, so you can see the momentum you have built."
      },
      {
        tag: "improved",
        text: "Below that the button keeps a faint glint instead of the full sweep. It is only a look - the skill still fires at any chain length, and Reduce motion keeps the brightness without animating it."
      }
    ]
  },
  {
    version: "1.89.0",
    date: "December 25, 2026",
    title: "The Past The Cap Update",
    summary: "Experience earned after level 50 opens Awakening ranks, and the experience bar used to freeze at level 50 and read \"Max level\" forever. It now keeps filling toward your next rank, so the work you do at the cap finally shows on the HUD.",
    changes: [
      { tag: "fixed", text: "The experience bar no longer stops at level 50. It fills toward your next Awakening rank and names it, instead of showing a full bar and \"Max level\" while experience kept piling up unseen." },
      { tag: "fixed", text: "The pause screen said \"the cap\" and hid what came next once you reached level 50. It now shows your Awakening rank and the percentage toward the next one." },
      { tag: "fixed", text: "At the cap the pause screen no longer previews stats you cannot reach - it names the power and gold your Awakening is giving you right now instead." },
    ],
  },
  {
    version: "1.88.0",
    date: "December 25, 2026",
    title: "The Way Home Update",
    summary:
      "Recalling home sits on H, and the game already tracked whether it was usable - a short cooldown after each use, and a refusal near a living boss. Nothing on screen said either thing, so pressing H and getting nothing read as a broken key.",
    changes: [
      { tag: "new", text: "A Home chip sits beside Dodge and says whether the way back to the village is open." },
      { tag: "new", text: "After a recall it counts the cooldown down in tenths instead of leaving you guessing." },
      { tag: "new", text: "Near a living boss the chip turns red and reads Blocked, so the refusal is visible before you press." },
      { tag: "fixed", text: "The chip and the key now read the same rule, so what it shows and what H does can never disagree." },
    ],
  },
  {
    version: "1.87.0",
    date: "December 25, 2026",
    title: "The Chain Clock Update",
    summary:
      "The hit chain expires after four seconds of silence, but the HUD only ever showed the count, so a chain could vanish with no warning. It now shows how long you have.",
    changes: [
      { tag: "new", text: "The combo chip counts the chain's clock down in tenths, so you can see the window closing." },
      { tag: "new", text: "A thin bar along the chip drains as the timer runs, filling again with every landed hit." },
      { tag: "new", text: "In the last second the chip turns amber and pulses, so a chain about to drop is impossible to miss." },
      { tag: "fixed", text: "A broken character in the chip where the ultimate-ready bolt should have been now reads as a proper lightning mark." },
    ],
  },
{
    version: "1.86.0",
    date: "December 25, 2026",
    title: "The Dodge Readout Update",
    summary:
      "Dodging had a one-second cooldown and no readout at all, so a refused dodge was indistinguishable from a dropped keypress. The HUD now says when you can roll.",
    changes: [
      { tag: "new", text: "A Dodge chip under the top bar shows whether your roll is ready, counting down the last second in tenths." },
      { tag: "new", text: "Mid-roll the chip lights cyan, so you can see the moment you are untouchable." },
      { tag: "fixed", text: "A dodge pressed during its cooldown used to fail silently, with nothing on screen to explain why." },
      { tag: "improved", text: "The chip counts only what changed, so it costs nothing to leave on screen during a fight." },
    ],
  },
{
    version: "1.85.0",
    date: "December 25, 2026",
    title: "The Weather Report Update",
    summary:
      "The corner tag no longer just names the sky. It counts down until the weather turns and says, in real percentages, what that sky is doing to you.",
    changes: [
      { tag: "improved", text: "The weather tag now shows a live countdown, so you know how long the rain lasts." },
      { tag: "new", text: "Hover the tag for the real numbers: speed, monster speed, crit, drops and sight." },
      { tag: "new", text: "When the sky turns, a small notice names the new weather and its effects." },
      { tag: "fixed", text: "The weather used to change in silence, so a shift in your speed looked like lag." },
    ],
  },
{
    version: "1.84.0",
    date: "December 24, 2026",
    title: "The Read The Fight Update",
    summary:
      "Every creature is soft against one element, and the bestiary has printed it for a while - but a fight never showed you when you were actually landing it. A weakness hit and an ordinary hit looked exactly the same.",
    changes: [
      { tag: "new", text: "A hit on an element the creature cannot stand now prints in a pale green with a small mark after the number, so the answer is visible the moment you use it." },
      { tag: "new", text: "A weakness hit also prints larger than an ordinary one, sitting just under a crit so the three sizes read as ordinary, weak and critical." },
    ],
  },
{
    version: "1.83.0",
    date: "December 24, 2026",
    title: "The Real Numbers Update",
    summary:
      "Mastery has always made a skill cheaper to cast and quicker to come back - and the bar and the skill card kept printing the raw class numbers anyway. A rank five skill looked like it cost more than it did, and the bar greyed out skills you could actually afford.",
    changes: [
      { tag: "fixed", text: "Skill cards now show the cost and cooldown a cast really takes, with a green tag naming the saving from mastery, talents and gear." },
      { tag: "fixed", text: "The cost printed on each skill button follows mastery too, and a skill you can afford is no longer dimmed as unaffordable." },
    ],
  },
{
    version: "1.82.0",
    date: "December 24, 2026",
    title: "The Where To Find It Update",
    summary:
      "Every monster has carried a loot table since the first build, and no screen ever pointed at one. An item card listed its stats, its affixes and its set - but never which creature drops it or which ground to walk. Now it says.",
    changes: [
      { tag: "new", text: "An item card now ends with Found from: up to four creatures and the ground they walk, each with its real drop chance." },
      { tag: "new", text: "Chances are read straight from the monster loot tables, so a number on the card is the number the fight actually rolls." },
      { tag: "improved", text: "Drops are listed best chance first, one line per ground, so a rare piece points at the best place to farm it." },
      { tag: "improved", text: "Quest items and shop-only pieces say honestly that nothing walking these lands drops them, instead of showing an empty list." },
    ],
  },
{
    version: "1.81.0",
    date: "December 24, 2026",
    title: "The One Visit Update",
    summary:
      "Every other reward in the game already had a bulk button - achievements, the vault and selling. Quests did not, so finishing four meant four clicks at four rows. An NPC now turns in everything that is ready in one press.",
    changes: [
      { tag: "new", text: "An NPC with finished quests shows Turn in all above the quest list, with the count of what is ready." },
      { tag: "improved", text: "Quests that ask you to choose a reward stay one click each, so a bulk claim never picks for you." },
      { tag: "improved", text: "One toast reports how many were turned in, and nothing is claimed when none are ready." },
    ],
  },
{
    version: "1.80.0",
    date: "December 23, 2026",
    title: "The Second Thought Update",
    summary:
      "Return to hero list sat one click below Save now and did its work at once, with no word about what it ended. Leaving a run now asks first, so a mistimed click cannot cost you a Descent.",
    changes: [
      { tag: "new", text: "Pressing Return to hero list now opens a short question instead of leaving: Stay in the run, or Save and leave." },
      { tag: "improved", text: "The question says what leaving costs - progress is saved first, but an open Descent or boss attempt ends there." },
      { tag: "fixed", text: "The question clears itself when the pause screen closes, so a stray confirmation never waits for you later." },
    ],
  },
{
    version: "1.79.0",
    date: "December 22, 2026",
    title: "The Real Numbers Update",
    summary:
      "Every skill has always carried an exact damage or healing figure and a scaling factor, and its card showed only the cost and the cooldown. The cards now show what a skill actually does with your own attack behind it.",
    changes: [
      { tag: "new", text: "Hovering a skill slot now shows its real numbers: damage, healing, shield, over-time and trap figures, worked out from the flat amount plus your attack times the class scaling." },
      { tag: "new", text: "Buffs and slows read as percentages in your own colour, so a rally or a snare says what it gives or takes." },
      { tag: "improved", text: "The figures scale as you do, so re-reading the card after a relic or a talent shows what your build is really worth." },
    ],
  },
  {
    version: "1.78.0",
    date: "December 22, 2026",
    title: "The Search The Shelf Update",
    summary:
      "The bestiary could always be searched by name, and the two shelves you actually use every run could not. The backpack and the shared vault now have the same search box, matching a name, a kind or a rarity.",
    changes: [
      { tag: "new", text: "A search box in the backpack filters the grid as you type, so a piece is a few letters away instead of a scroll." },
      { tag: "new", text: "The village vault has the same box. Matching squares stay lit and the rest dim, so a slot number never moves under the pointer." },
      { tag: "new", text: "An empty result says what you typed rather than blaming the filter chips." },
      { tag: "fixed", text: "The search field keeps the caret while the grid redraws, so it can be typed into twice in a row." },
    ],
  },
  {
    version: "1.77.0",
    date: "December 22, 2026",
    title: "The One Trip Update",
    summary:
      "The vault could take a piece at a time and give one back at a time, so emptying a full pack meant dozens of clicks. It now moves a whole load in each direction, and locked pieces are left where they are.",
    changes: [
      { tag: "new", text: "Store all gear takes every unlocked piece out of your pack and into the vault in one press, and says how many locked pieces it left behind." },
      { tag: "new", text: "Take everything pulls the vault back into your pack, stopping honestly when the pack is full." },
      { tag: "fixed", text: "Materials and locked pieces are never swept up by the gear button, so a careful stack is not scattered by one click." },
    ],
  },
  {
    version: "1.76.0",
    date: "December 21, 2026",
    title: "The What It's Worth Update",
    summary:
      "The bag header counted your squares and your gems but never the gold sitting inside it, so a full pack and an empty one looked the same at a glance. It now states what a clear-out would pay.",
    changes: [
      { tag: "new", text: "The bag header shows what your pack is worth in gold, summed from what every square would actually sell for." },
      { tag: "new", text: "Locked pieces are counted apart and named on hover, so the number never promises gold you cannot collect." },
    ],
  },
  {
    version: "1.75.0",
    date: "December 21, 2026",
    title: "The Where Was I Update",
    summary: "The hero list told you a name, a level and a gold count, and nothing about which hero was actually waiting on you. It now opens with a Continue card, sorts itself newest first, and marks the hero who has work ready.",
    changes: [
      { tag: "new", text: "A Continue card sits at the top of the hero list, naming your last hero, their class, level, zone and time played. One press puts you back in." },
      { tag: "improved", text: "Heroes are listed newest first, so the one you played last is always the first card." },
      { tag: "new", text: "Each hero card now says what it needs: \"2 quests ready to turn in\", or how few bag slots are left (or that the backpack is full)." },
      { tag: "improved", text: "The hero you played last is edged in gold and wears a \"Last played\" chip." },
    ],
  },
  {
    version: "1.74.0",
    date: "December 21, 2026",
    title: "The This Sitting Update",
    summary: "The Records page only ever showed lifetime totals, so an hour of good work looked identical to standing still. It now opens with what this sitting added, then the all-time numbers underneath.",
    changes: [
      { tag: "new", text: "A \"This sitting\" block on the Records page counts what this stretch of play added: monsters, bosses, quests, chests, gold, items, distance, dodges and falls.", },
      { tag: "new", text: "The biggest gain leads, coloured gold, with how long the sitting has run written under it.", },
      { tag: "improved", text: "The lifetime numbers now sit under an \"All time\" heading, so the two are never confused.", },
      { tag: "improved", text: "A fresh sitting says so plainly instead of showing an empty block.", },
    ],
  },
  {
    version: "1.73.0",
    date: "December 21, 2026",
    title: "The Forge Preview Update",
    summary: "Tempering gear moved a number you could not see until you had already paid. Each row at the forge now says what the next rank gives, stat by stat, and which rank opens a gem socket.",
    changes: [
      { tag: "new", text: "Every worn piece at the forge now shows what the next temper adds: attack, defence, health, resource, crit or speed, with the new figure beside it." },
      { tag: "new", text: "A rank that opens a gem socket says so in its own blue chip, so the +3 jump is never a surprise." },
      { tag: "improved", text: "A piece already at its best reads \"Every stat is already at its best\" under its Masterwork chip." },
    ],
  },
  {
    version: "1.72.0",
    date: "December 21, 2026",
    title: "The Vault Filter Update",
    summary: "The vault is the biggest shelf in the game and the only one you could not narrow. A row of chips now counts what it holds by kind, so finding a stored weapon no longer means reading every square.",
    changes: [
      { tag: "new", text: "Filter chips above the vault grid: All, Weapon, Armour, Helm, Boots, Trinket, Consumable and Material, each with how many the vault holds." },
      { tag: "improved", text: "Squares the filter excludes step back to a ghost of themselves instead of disappearing, so a slot number still points at the same square when you take something out." },
      { tag: "improved", text: "A kind the vault does not hold shows a dead chip rather than a filter that empties the shelf." },
    ],
  },
  {
    version: "1.71.0",
    date: "December 20, 2026",
    title: "The Quiet Tracker Update",
    summary: "The quest tracker always took a corner of the screen, whether you were reading it or not. It can now be folded down to a single chip, and it stays folded until you want it back.",
    changes: [
      { tag: "new", text: "A small chevron on the tracker folds the whole stack away, leaving one Quests chip in the corner." },
      { tag: "improved", text: "The fold is remembered between sessions, so a player who plays without it never sees the full stack again." },
      { tag: "improved", text: "The chevron only appears when the tracker has something to show, and it dims until you hover, so it never competes with the quests themselves." },
    ],
  },
  {
    version: "1.70.0",
    date: "December 20, 2026",
    title: "The Buff Readout Update",
    summary: "A buff chip used to say only its name and a clock, so you knew something was running but never what it was doing for you. Each one now leads with its amount and wears the colour of the stat it touches.",
    changes: [
      { tag: "improved", text: "Buff chips now read as amount first, then name, then seconds left, so a battle cry is told from a ward without hovering." },
      { tag: "new", text: "Each chip carries a coloured edge by what it touches: orange for attack, blue for defence, green for speed and red for health." },
      { tag: "new", text: "Hovering a chip spells it out in full, for example Battle Cry: +25% attack for 8s." },
      { tag: "fixed", text: "A buff that changes its strength now redraws, instead of holding the old figure until the timer ticked over." },
    ],
  },
  {
    version: "1.69.0",
    date: "December 20, 2026",
    title: "The Vault Colours Update",
    summary: "The vault is the biggest shelf in the game, and it was the only grid that did not colour its cells by rarity, so a legendary looked like a plain ore stack until you clicked it.",
    changes: [
      { tag: "new", text: "Vault cells now carry the same rarity stripe as the pack, so a legendary piece shows gold from across the room." },
      { tag: "new", text: "Hovering a vault cell now names the item and its rarity, so taking the right piece back is not a guess." },
      { tag: "fixed", text: "Both sides of the vault share the pack's look, so moving gear in and out reads as one shelf, not two." },
    ],
  },
  {
    version: "1.68.0",
    date: "December 20, 2026",
    title: "The Bulk Sell Update",
    summary: "Selling worked like buying used to: the game could move a whole stack, but the pack only ever asked for one piece. A sell-amount selector now sits over your pack, and every square tells you what the chosen amount pays.",
    changes: [
      { tag: "new", text: "One, x5 and x10 chips sit above your pack, so emptying a stack of ore no longer means one click per piece." },
      { tag: "new", text: "The price under each square now reads for the amount you chose, so x10 shows what ten pay rather than one." },
      { tag: "fixed", text: "A stack never sells past what the square holds: x10 on a stack of five sells the five." },
    ],
  },
  {
    version: "1.67.0",
    date: "December 20, 2026",
    title: "The Bulk Buy Update",
    summary: "The counter already knew how to sell a whole stack, but the Buy button only ever asked for one. A buy-amount selector now sits over the shelves, so ten potions is one press instead of ten.",
    changes: [
      { tag: "new", text: "One, x5 and x10 chips sit above the stock, and the price, the upgrade note and the button all follow your choice." },
      { tag: "new", text: "The button reads Buy x10 so you can see the amount before you press it, and a stack never buys past its own limit." },
      { tag: "fixed", text: "A bulk buy now fails honestly when the pack cannot hold the whole amount, instead of quietly buying part of it." },
    ],
  },
  {
    version: "1.66.0",
    date: "December 20, 2026",
    title: "The Diary Filter Update",
    summary: "The diary mixed kills, quests, falls and loot into one page. It now has a chip row so you can read just one kind of memory at a time.",
    changes: [
      { tag: "new", text: "The hero's diary has a filter row: All, Kills, Quests, Bosses, Levels, Loot, Falls, Places and Deeds." },
      { tag: "new", text: "Each chip carries a count, and a chip only appears when the diary actually holds an entry of that kind." },
      { tag: "improved", text: "Picking a chip redraws just the diary, so the journal stays exactly where you were reading." },
    ],
  },
  {
    version: "1.65.0",
    date: "December 19, 2026",
    title: "The Set Complete Update",
    summary: "Gear sets were raising your stats with nothing on screen to say so. Now the character sheet counts what you wear.",
    changes: [
      { tag: "new", text: "The character sheet now has a Gear sets block: every set you are wearing, how many pieces, and which tiers are live." },
      { tag: "improved", text: "Each tier shows its full effect, lit when you have it and dimmed when you do not, so you can see exactly what a set is giving you." },
      { tag: "new", text: "One line per set names what the very next piece would add — no more wearing three of four and never knowing what the fourth did." },
    ],
  },
  {
    version: "1.64.0",
    date: "December 19, 2026",
    title: "The Read the Room Update",
    summary: "Rest the pointer on a monster and it tells you what it is — and what an elite's rule actually does to you.",
    changes: [
      { tag: "new", text: "Hover a monster to see its name, level and remaining health, held near the body so your eyes stay on the fight." },
      { tag: "new", text: "Elites now explain their affix in plain words: Swift moves faster, Armored soaks a third of your damage, Venomous poisons every swing, Volatile bursts when it dies." },
      { tag: "improved", text: "Bosses and enraged bodies say so on the same card, so the state of a fight is readable without opening a panel." },
    ],
  },
  {
    version: "1.63.0",
    date: "December 18, 2026",
    title: "The Rename and Reset Update",
    summary: "Two things a hero should always be able to do: change their name, and put their settings back the way they were.",
    changes: [
      { tag: "new", text: "Rename hero - a button in Settings next to your export and delete buttons. Press it, type the new name, and everything that prints your name follows at once." },
      { tag: "new", text: "Reset settings - one button at the bottom of Settings that returns every switch, slider, volume and keybind to how a fresh install has them. It asks first, and your heroes and saves are never touched." },
      { tag: "fixed", text: "A name is trimmed of extra spaces and held to 16 letters, so a pasted name cannot break a save." },
    ],
  },
  {
    version: "1.62.0",
    date: "December 17, 2026",
    title: "The Map Doors Update",
    summary: "The big map is now a way to get somewhere: tap a gold door and you travel through it.",
    changes: [
      { tag: "improved", text: "Doors on the zone map are clickable rings. Tap one you have already found and your hero travels there at once, instead of closing the map and walking." },
      { tag: "improved", text: "A door you have not found yet stays a dim square, and tapping it says so instead of doing nothing." },
      { tag: "new", text: "A line under the map names the place under your pointer, so a door is never a guess." }
    ]
  },
  {
    version: "1.61.0",
    date: "December 16, 2026",
    title: "The Loot Found Update",
    summary: "Gear that drops is now written into your feed, and rare and better pieces announce themselves.",
    changes: [
      { tag: "fixed", text: "Dropped gear used to be thrown away silently by the interface - a monster could drop an epic and the corner feed said nothing. Every drop now writes a line naming the item and how many." },
      { tag: "new", text: "Rare, epic and legendary drops raise a short banner with the rarity and the item name, so a good find is impossible to walk past." }
    ]
  },
  {
    version: "1.60.0",
    date: "December 15, 2026",
    title: "The Level Ledger Update",
    summary: "A level-up now says what it gave you, and the pause screen shows what the next one brings.",
    changes: [
      { tag: "new", text: "Every level-up writes its gains into the feed - how much health, attack, defence and resource it added - instead of only announcing the number." },
      { tag: "new", text: "The pause screen now shows the next level under your progress: the health, attack and resource it will bring, and the name of the next skill you unlock with the level it arrives at." },
      { tag: "improved", text: "The feed also names the next skill or talent tier waiting for you, so a level with no new button still tells you what to work towards." },
    ],
  },
  {
    version: "1.59.0",
    date: "December 14, 2026",
    title: "The Second Wind Update",
    summary: "A new Auto-potion switch sips your best healing potion by itself once health drops under 35%.",
    changes: [
      { tag: "new", text: "Settings now has an Auto-potion switch. While it is on, the game drinks your strongest healing potion for you the moment your health falls below 35%, so one bad moment no longer needs a reach for the keyboard." },
      { tag: "improved", text: "The sip still obeys every rule you already know: the one-second potion cooldown, an empty bag, and any Descent pact that forbids potions." },
      { tag: "fixed", text: "It stays silent when it cannot help, so a full health bar or an empty bag never fills the log." },
    ],
  },
  {
    version: "1.58.0",
    date: "December 14, 2026",
    title: "The Photo Roll Update",
    summary: "A shot taken in photo mode no longer leaves the game: your last twelve stay in a Photos panel.",
    changes: [
      { tag: "new", text: "Every picture you take is now kept in a Photos panel, reachable from the pause screen. Tap one to save it again, or delete the ones you do not want." },
      { tag: "new", text: "The roll holds your last twelve shots with the zone, hero and date under each, and the oldest drops off so it never grows forever." },
      { tag: "improved", text: "Pictures are stored as small thumbnails on this device, so keeping a dozen costs almost nothing and never slows your save down." },
    ],
  },
  {
    version: "1.57.0",
    date: "December 13, 2026",
    title: "The Read The Fight Update",
    summary: "The boss bar now shows where a boss turns, so a phase change stops being a surprise.",
    changes: [
      { tag: "new", text: "The boss health bar carries two marks, at 66% and 33% - the exact points where a boss changes phase, so you can see the turn coming." },
      { tag: "improved", text: "The bar heats up as the fight goes on: deep red at the start, ember orange in phase two, and white-hot with a glow in the final phase." }
    ]
  },
  {
    version: "1.56.0",
    date: "December 13, 2026",
    title: "The Never Lose The Boss Update",
    summary: "A boss that chases you past the edge of the view now gets a marker at the rim of the screen pointing at it.",
    changes: [
      { tag: "new", text: "A gold arrow appears at the edge of the view when a hunting boss is off-screen, with its name underneath, so a fight never turns into a search." },
      { tag: "improved", text: "The arrow turns to face the boss and breathes gently, so it reads as a direction and not a decoration." },
      { tag: "improved", text: "Reduce motion keeps the marker still, and it also stays put while a panel is open." },
    ],
  },
  {
    version: "1.55.0",
    date: "December 13, 2026",
    title: "The Choose Wisely Update",
    summary: "The creation screen now shows every skill a class owns before you commit to it.",
    changes: [
      { tag: "improved", text: "The kit preview lists each skill as a card: its icon, its element, when it unlocks, what it costs, how far it reaches and what it does." },
      { tag: "improved", text: "Keywords in those descriptions are colour-coded, so a burn, a shield and a stun read apart at a glance." },
    ],
  },
  {
    version: "1.54.0",
    date: "December 13, 2026",
    title: "The Clearer Death Update",
    summary: "A fall now shows the whole fight, and the long settings list can be searched.",
    changes: [
      { tag: "new", text: "The death card lists what wore you down: every attacker, its hits and its total, heaviest first." },
      { tag: "new", text: "The death card names who landed the biggest blow, not just the killing one." },
      { tag: "improved", text: "Settings has a search box: type \"shake\", \"music\" or \"frame\" and only the matching rows stay." },
      { tag: "improved", text: "Rows in the colour of the damage type, so a burn death reads orange and a shadow one purple." }
    ]
  },
  {
    version: "1.53.0",
    date: "December 13, 2026",
    title: "The Whole Map Update",
    summary: "Tap the corner map to see the entire zone at once, and a new switch stops the full-screen colour bursts for anyone they bother.",
    changes: [
      { tag: "new", text: "A full zone map: tap the minimap (or press Esc and choose Map) to see every wall, portal, chest and hostile on one screen, with your own position ringed in white." },
      { tag: "new", text: "Reduce flashes in Settings under Comfort and access. It stops the boss-phase and ultimate colour bursts while keeping the screen shake and the motion." },
      { tag: "improved", text: "The full map counts what is left in the zone - hostiles, unopened chests and portals - so a cleared room is obvious before you walk back into it." },
      { tag: "improved", text: "Treasure-hunt chests stay off both maps, because those are meant to be found by walking to them." },
    ],
  },
  {
    version: "1.52.0",
    date: "December 13, 2026",
    title: "The Bag Safety Update",
    summary: "Your bag can now protect the piece you care about, and a frame-rate readout tells you when the phone is struggling.",
    changes: [
      { tag: "new", text: "Lock any item in your bag. A locked item is never sold by Sell junk, and its Sell button is disabled until you unlock it." },
      { tag: "new", text: "A locked slot shows a small gold mark in the corner, so a favourite is obvious at a glance." },
      { tag: "new", text: "Settings has a Frame rate switch: a small readout in the corner, green when smooth, amber under 50 and red under 30." },
      { tag: "improved", text: "Sell junk now says what it skipped rather than quietly selling a piece you meant to keep." },
    ],
  },
  {
    version: "1.51.0",
    date: "December 13, 2026",
    title: "The Pause Screen Update",
    summary: "Escape now opens a proper pause screen instead of dropping you into the full settings list: who you are, four numbers, and one tap to anywhere.",
    changes: [
      { tag: "new", text: "Pressing Escape, or the gamepad menu button, opens a pause screen with your name, class, zone, level progress, gold, attack, defence and health." },
      { tag: "new", text: "Six buttons under it go straight to Resume, Backpack, Journal, Talents, Settings or Controls, so you no longer scroll a settings list to get to your bag." },
      { tag: "new", text: "Save now writes your progress on the spot, and Return to hero list leaves the run deliberately." },
      { tag: "improved", text: "The world stays frozen and the run stays safe for as long as the pause screen is open, the same way the other panels already behaved." },
    ],
  },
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
