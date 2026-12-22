# Design

**Spoilers.** This file holds the full plot, map and solution of both rooms.

## What the game is

Two to six friends (one works too) are shut in a place where something happened. The loop:

1. **Explore.** Walk, jump, crawl, open things, talk. Almost everything can be touched, and answers with at least a line.
2. **Collect.** A find opens in front of the finder and is pinned to everyone's evidence board.
3. **Connect.** Tie red string between two clues on the board. If they really mean something together the team earns an
   *insight* card. The plot is told by these.
4. **Prove.** Every exit is a statement: several questions, each needing an answer **and** a card that proves it.
5. **Get out.** The door opens and everybody has to reach it.

### Rules that keep it honest

- Answers, clue texts and dialogue live in `server/story` and are only sent once earned.
- A lock lists the clues that justify its answer (`knows`). The right answer without them gives a *hunch* ("you have the
  right idea, but not the reason") and does not open. It costs nothing, so a clever guess is never called wrong.
- A wrong answer jams the lock (15 s, doubling to 120 s) and costs 30 s of clock. `gentle` locks jam 6 s and cost nothing.
- A statement needs proof cards the team has. After a wrong try it says only how many lines hold up.
- Tying string at random does not work: after 6 meaningless ties in 60 s the board stops answering for 45 s.
- The server checks distance, crouching and height for everything, and limits walking speed.
- Guides (`nudge`) give a vague hint first, a plain one if asked again, and need 40 s between hints.
- Clues, items, flags, insights and proven strings are shared by the team. Own notes, own strings and card places are private.
- Nobody joins after the start. Anyone who drops out can return to the same seat with everything intact.
- The clock waits, for at most a minute, until everybody's room is built, and it stands still while the server is away. Otherwise it never
  stops, not even when nobody is there.

### Always give several things to do

Each act has at least two tracks that can be worked at the same time, so that a group can split up.

---

## The Last Act (circus, 45 minutes)

### What really happened

Barnaby Vane, manager of the Marigold Circus, owed 300 to R. Dunmore, ship chandler. On **12 October** last year he sold
Dunmore the circus's only safety net. On the **13th** he insured the wire walker, Elsa Marigold, for 900: payable if she
fell *with a net in place*. On the **14th**, closing night, he ordered the floor kept dark so nobody would see what was
missing, and told Goliath, the strongman who rigged the ropes, to keep his mouth shut or the police would hear about Leeds.
At **9:17** Elsa fell. Vane swore the net was up and she missed it, and was paid.

Elsa lived. She came back this year in a wheeled chair, under a veil, as Madame Zora the fortune teller. Only Pip the clown
knows. Tonight, one year on, Vane meant to run with the takings on the **10:05** as "Mr B. Smith". For that he needed
somebody to blame, so he hired strangers with no family near: **the players**. At nine, Pip shoved him in his own vanishing
cabinet. Elsa has the handle, and wants to hear him say it.

### Map (north is -z, metres)

- **Backstage tent** x -7..7, z -6..6, as it is now, but the north wall gets a curtained opening x -1..1, top 2.6
  (`curtain` box, `hideIf: open:ring`, drawn as velvet; the winch stands beside it). The poster and coat stand move aside.
  The cannon and its drum move to the ring. The free floor gets clutter: a costume rail, prop barrels, a hoop stand,
  a strongman's barbell, a juggling box, a ticket booth.
- **Big Top ring** x -9..9, z -6.2..-24, roof about 8 m. Sawdust floor, ring curb (jumpable, 0.35 m), bleachers along
  west and east, an animal podium, trapezes and bunting above. Dark at first: one ghost light and the glow from backstage.
  - *Dimmer board* by the entrance; *prompt desk* next to it; *calliope* (steam organ) against the north wall; *cannon* and
    *drum*; *sausage cart*; *Biscuit* the dog on a patch of dug sawdust near the ring curb.
  - *High wire*: platforms 3.2 m up at x ±6.6, z -15. The east one is reached by five jumpable steps (0.55 m each) that only
    come down when the calliope plays (`steps` prop with a motion, boxes with `showIf: open:steps`). The wire is a solid
    0.34 m wide, drawn as a thin cable. Half way along hangs a string of lanterns: crouch under it on the wire. Falling is harmless.
- **Vane's caravan** x -7.3..-12, z -1.6..1.6, ceiling 2.3. The only way in is under the lion wagon and through a hatch in the
  canvas (gap z -0.5..0.5, top 1.0, `hatch` box `hideIf: open:hatch`). Cramped, warm, fussy: bunk, stove, pigeonhole desk,
  strongbox, packed suitcase, parrot on a perch, an oil lamp.
- **Exit** through the south flap at z 6; exit zone z 6.2..8.5 (a short dark yard with a lantern, closed by a fence).

### People

- **Pip** (clown, backstage; guide): jokes that land a bit too hard. Loves Elsa like a sister.
- **Madame Zora** (veiled, behind her table; guide): dry, patient. Elsa, once unveiled.
- **Goliath** (strongman, stands guard inside the exit): gentle, ashamed, no liar. Takes the statement.
- **Barnaby Vane** (in the cabinet, `open:cabinet`): oily. Offers a bribe, lies, then breaks.
- **Biscuit** (dog, ring): wants a sausage.
- **The parrot** (a prop in the caravan): repeats what Vane rehearses.

### Clues

Start: `contract`: "Stagehand wanted, one night only, 14 October. No references needed. B. Vane."

| id | where | says |
| --- | --- | --- |
| `photo` | mirror, backstage | The troupe last summer; Elsa with a silver swallow at her throat, Pip's arm round her |
| `poster` | poster | The Flying Elsa, 14 October, circled, "one year" |
| `iou` | ringmaster's coat | 300 owed to Dunmore by 12 October |
| `vane-note` | desk, top drawer | "Key's in the old clock. Set it to the minute I can't stop hearing." |
| `blotter` | desk top | Backwards in the blotter: the word for the van hatch is now "the bird she wears. I see it anyway." |
| `clipping` | up on the rigging platform (jump) | Elsa fell at nine seventeen; Vane states the net was in place |
| `ledger` | desk, bottom drawer (brass key) | 12 October, sold to Dunmore: one safety net. 300 cash |
| `ribbons` | under the lion wagon (crawl) | Elsa's note to Pip: sky first, then the sun, the rose, the grass |
| `hospital-letter` | costume trunk | Elsa to Pip from hospital: alive, will not walk, will come "when the year turns, and you will know me by my bird" |
| `wheels` | under the fortune teller's cloth (crouch) | Wheels, and a silver swallow caught in the spokes |
| `music-box` | vanity drawer | Elsa's music box; inside the lid, her entrance tune as pictures: Bear, Swallow, Lion, Swallow, Moon |
| `cue-sheet` | prompt desk, ring | "Elsa, high wire. Lamps 2, 4 and 5 ONLY. Keep the floor dark. By order, B.V. 14 October" |
| `net-hooks` | west wire platform | Four hooks for a net, the paint on them not even scratched; a small steel key taped behind |
| `goliath-letter` | Biscuit digs it up | Goliath's unsent letter to the constable: there was no net, Vane threatened him |
| `cashbox` | cannon (stand on the drum) | Tonight's takings, luggage label in Vane's hand |
| `ticket` | suitcase, caravan | One way, 10:05 tonight, Mr B. Smith, and a false moustache |
| `patsies` | pigeonholes, caravan | Carbon copy: "three or four strong backs, new to the district, no family near... on the premises from nine until the constable has been" |
| `parrot` | parrot | "Never saw them before tonight, constable! Never saw them before tonight!" |
| `policy` | strongbox (steel key) | Life of E. Marigold, dated 13 October. 900 if she falls with a net in place. Stamped PAID |
| `goliath-truth` | Goliath, after his letter | He saw, he said nothing; and the cabinet he carried in tonight was heavier than it should be |
| `zora-truth` | Zora unveiled | "I wanted him to say it out loud." |
| `vane-found` | cabinet | Vane was in there all along |
| `vane-admits` | Vane, faced with `no-net`, `for-money` and `scapegoats` | He says it out loud |
| `pip-admits` | Pip, once Vane is found | He pushed; Elsa chose the hour |

### Insights (string)

| id | pairs | conclusion |
| --- | --- | --- |
| `no-net` | clipping + ledger, clipping + net-hooks | He swore the net was up. He had sold it two days before |
| `he-knew` | cue-sheet + goliath-letter, cue-sheet + goliath-truth, cue-sheet + ledger | Dark floor, silenced rigger: he knew before she climbed |
| `zora-is-elsa` | wheels + photo, wheels + hospital-letter | A chair, a swallow. Zora is Elsa |
| `for-money` | policy + ledger, policy + clipping | Sold the net on the 12th, insured her on the 13th |
| `scapegoats` | patsies + contract, patsies + ticket, patsies + parrot | You were not hired to work. You were hired to be blamed |
| `the-trap` | pip-admits + zora-truth, vane-found + zora-truth, vane-found + pip-admits | Pip pushed, Elsa chose the hour |

### Locks and items

| lock | kind | answer | knows | gives |
| --- | --- | --- | --- | --- |
| `clock` (grandfather clock) | clock | 9:17 | clipping, vane-note | `open:clock`, brass key |
| `trunk` | colors | blue, yellow, red, green | ribbons | `open:trunk`, hospital-letter, winch handle |
| `hatch` | word | SWALLOW | blotter, photo | `open:hatch` |
| `dimmers` (gentle) | switches, "Lamp 1" to "Lamp 6" | 2, 4, 5 on | cue-sheet | `lights:wire`: three spotlights on the wire and platforms |
| `calliope` (gentle) | tune, keys Bear, Horse, Lion, Moon, Seal, Star, Sun, Swallow | Bear, Swallow, Lion, Swallow, Moon | music-box | `open:steps` |
| `statement` (at the exit, taken by Goliath) | statement | below | | `open:exit` |

Items: `brass-key` (desk bottom), `winch-handle` (ring winch, `open:ring`), `sausage` (Biscuit), `steel-key` (strongbox),
`cabinet-handle` (from Zora; vanishing cabinet).

### Flow

- **Act 1, backstage.** Three tracks: the *time* (clipping, note, clock, ledger); the *ribbons* (wagon, trunk, winch handle);
  the *hatch* (photo, blotter, caravan). Winding the winch opens the ring (`fx: act2`).
- **Act 2, ring and caravan.** *Light and music*: cue sheet, dimmers, music box, calliope, steps, wire, steel key, strongbox.
  *The dog*: sausage, Goliath's letter, Goliath. *The cannon*. *The caravan's papers*.
- **Act 3, faces.** Zora only unveils for a team holding `zora-is-elsa` and `no-net`. Handle, cabinet, Vane, Pip. Goliath takes
  the statement only once Vane has been found.
- The organ has no breath until the wire lamps are lit, so the dimmers come before the calliope. Velvet ropes keep players off the
  spot where the steps come down.
- **Red herrings**, each explained later: a cut rope, a missing knife, "lamp oil" barrels, a hollow barbell. The empty till is a
  real pointer: only Vane had its key.
- **Statement**, six lines: who took the takings (Vane: ticket, cashbox, scapegoats); why nothing caught Elsa (the net had been
  sold: no-net, ledger, net-hooks); whether he knew (he had the floor kept dark and the rigger silenced: he-knew,
  goliath-truth, goliath-letter); what he gained (900: for-money, policy); why you were hired (scapegoats, patsies); and who
  shut Vane in the cabinet, **a choice**: "Pip and Elsa did" (the-trap, pip-admits; raises `told-all`) or "He hid there himself"
  (vane-found; raises `kept-secret`). Two endings, and three ways to lose, depending on how far the team got.
- **Events**: the cabinet thumps every minute or so until opened; the constable's progress at 25, 10 and 3 minutes left; a train
  whistle now and then; the parrot and the crowd-less ring creak.

---

## Ward Nine (horror, 50 minutes)

### What really happened

In autumn 1962 Dr Silas Harrow was paid by Corvane Laboratories to try a sleeping draught, *Somnal*, on Ward Nine of
St Orsola's: 50 a patient, and 500 more if no deaths were recorded. Edith Lowe died on **2 November**, Walter Marsh on the
**8th**, June Dunne on the **11th**. He wrote "transferred to Ashford" and kept them in the mortuary. Night sister **Agnes
Moreau** copied his register for the county inspector, due on the **15th**. On the 13th Harrow found out. He tagged a matchbox
"recovered from T. Bell" that same day. On the night of the 14th he had Thomas Bell strapped down as usual, locked Agnes in the
linen room with her book, lit the records office at **2:25**, locked the ward from outside, and ordered the porter, Pell, to
wait a quarter of an hour before ringing the brigade (**2:40**). Thomas tore one hand free and died with it on the linen room
door handle, trying to open it. The county's one-page report says a patient did it. Harrow retired with honours.

Every night the ward has its last night again, and Harrow walks his round to keep the record straight. The letter that invited
the players is signed A.M. It was written by a woman who died in 1962.

### Map (north is -z)

- **Ward** x -5..5, z -8..8 as now: six beds, nurse's desk with a **telephone**, draught cupboard, stopped clock on the north
  wall, wardrobe and gurney in the south east, exit south. Add privacy screens, a wheelchair, IV stands, a radiator, a
  drugs trolley, fallen plaster. Remove the windows at z 3.5 on both sides (doors go there).
- **Mortuary** x 5.2..9, z -8..-3 as now. Nine drawers, lightbox. Add an autopsy table and a drain.
- **Duct** x 7..8, z -3..1, one metre high. **Office** x 5.2..9, z 1..6: desk, safe, dictation machine, typewriter, filing
  cabinet. A door to the ward at x 5.1, z 3..4, bolted from the inside (`office-door`, `open:office`).
- **Linen room** x -8..-5.2, z -7.6..-4.2 as now. Agnes sits against the shelves under a sheet.
- **Treatment room** x -11..-5.2, z 2.6..8, white tiles, door in the ward's west wall z 3.1..4.2 (`treatment-door` box,
  `hideIf: power`): a chair with straps, a machine with dials, an instrument trolley, a property basket, a card index, a sink.
- **Records office** x -4.5..4.5, z -13..-8.2, burnt black: door in the north wall x 2..3.2 (`hideIf: open:records`). Fallen
  beams, charred cabinets, one desk untouched with a typewriter: the statement is typed here.
- **Exit** through the south door, zone z 8.3..10.5.

### People

- **Agnes** (ghost, by the nurse's desk; guide). Kind, exact, tired. Drifts to things and points.
- **Thomas** (ghost, under bed 4, crouch to talk).
- **Dr Harrow** (ghost, red). In his office once the vent is open; and he is the **patrol**.
- **Edith** (bed 3, `laid:lowe`), **Walter** (bed 6, `laid:marsh`), **June** (bed 1, `laid:dunne`): each sits up in bed
  when their belonging is returned.
- **Porter Pell**: a voice on the telephone.

### The round (patrol)

From the moment the third toe tag is read (`flag: rounds`) until `open:exit`. First round after 45 s, then every 200 s, 9 s of
warning: a handbell, lights sink, "He is coming. Get down." He walks from the records door down the middle of the ward to the
south end and back. Standing in his sight means being caught: black screen, you wake beside bed 5, the team loses 45 s.
Crouching is safe unless he is within 1.5 m. Walls and other rooms hide you. Agnes explains it when it first happens.

### Clues

Start: `invitation`: "Come on the fourteenth, after dark. I have kept the ward ready. Please write it down properly this time. A.M."

| id | where | says |
| --- | --- | --- |
| `chart-lowe`, `chart-marsh`, `chart-dunne` | beds 3, 6, 1 | Nightly draught, Dr Harrow; "transferred to Ashford" on 2, 8, 11 November |
| `chart-bell` | bed 4 | Refuses the draught. Both wrists strapped from 22:00. No personal effects |
| `thomas` | under bed 4 | Lamp oil on the doctor's cuffs; Nurse banging on the linen door; one hand loose |
| `telegram` | nurse's drawer | Inspector attends fifteenth November, have registers ready |
| `logbook` | nurse's desk | The cupboard number is now "the day he is most afraid of: the day, then the month". Signed A. Moreau |
| `somnal` | draught cupboard | Trial batch, not for sale, initialled S.H. |
| `fire-report` | on top of the wardrobe (climb) | Alarm 02:40, fire already a quarter hour old, started in the records office, ward locked from outside |
| `morgue` | all three tags | Lowe, Marsh, Dunne are here, tagged on their "transfer" dates |
| `films` | lightbox (power) | Post mortem films of E. Lowe, 5 November |
| `porter-card` | hook by the fuse box | "She'll carry four and no more. Office and telephone stay up, doctor's orders. The mortuary must have its cold. The ward lamps and the treatment room trip each other, and he wants the treatment room." |
| `porter-call` | telephone (rings once there is power) | Pell to the brigade: "He told me to wait. Count a quarter hour, he said, then ring." |
| `admissions` | card index, treatment room | Lowe, 71, "hair to her waist, brushes it herself"; Marsh, 58, railway signalman; Dunne, 23, reads the same novel aloud to the ward |
| `edith`, `walter`, `june` | the three, laid to rest | Edith: he counted my pulse while it stopped, and was pleased with the number. Walter: I heard him type "transferred" while I was still breathing. June: he talks to his machine at night; the air gets into his office even when we can't |
| `recording` | dictation machine (power) | "Nurse Moreau has been copying my register... the linen room has a good lock. Its key stays where I keep my patients: by their beds, in the order they left me." |
| `agreement` | office desk drawer | Corvane Laboratories: 50 per completed course, 500 if no adverse events are recorded |
| `matchbox` | safe | Tagged "recovered from T. Bell", 13 November |
| `register` | linen room, in Agnes's arms | Every dose. Last line: "He has seen me. Thomas Bell refused every dose and has harmed no one." |
| `handle` | records office | The linen room door handle, labelled as evidence and never sent: a burnt hand print; "found with the deceased Bell, left strap still on" |

### Insights (string)

| id | pairs | conclusion |
| --- | --- | --- |
| `the-writer` | invitation + logbook, invitation + register | A.M. is Agnes Moreau. She has been dead for sixty years. (`fx: agnes`) |
| `never-left` | morgue + any of the three charts, films + chart-lowe | Nobody was transferred |
| `the-trial` | somnal + agreement, agreement + morgue | It was never medicine. He was paid for each, and paid more for silence |
| `held-back` | porter-call + fire-report | The alarm waited because he ordered it to |
| `framed` | matchbox + fire-report, matchbox + chart-bell | Tagged a day before there was a fire; and a strapped man has no matches |
| `the-motive` | register + telegram, recording + telegram | The inspector was due in the morning. He burned the proof, and the nurse who held it |
| `the-hand` | handle + thomas, handle + chart-bell | Thomas got one hand free and went to the locked door, not the way out |

### Locks and items

| lock | kind | answer | knows | gives |
| --- | --- | --- | --- | --- |
| `cupboard` | digits | 1511 | logbook, telegram | `open:cabinet`, morgue key, somnal |
| `clock` | clock | 2:25 | fire-report | `open:clock`, fuse |
| `breakers` (gentle; after the fuse is in, `fuse-in`) | switches: Ward lamps, Mortuary, Office, Treatment room, Night bell, Telephone | Mortuary, Office, Treatment, Telephone on | porter-card | `power` |
| `bed-3`, `bed-6`, `bed-1` | pick among the three belongings | comb, watch, novel | the bed's chart, admissions | `laid:lowe`, `laid:marsh`, `laid:dunne` |
| `safe` | digits | 361 | recording, the three charts | `open:safe`, linen key, matchbox |
| `amendment` (records office desk) | statement | below | | `open:exit` |

Items: `spoon` (under bed 1; opens the vent, not used up until then), `morgue-key`, `fuse`, `belongings` (one basket holding a
tortoiseshell comb, a railway watch, a worn novel; taken from the treatment room), `linen-key`. A bed only offers its lock with
the belongings in hand; the last one uses them up.

### Flow

- **Act 1, dark ward.** Tracks: *charts, telegram, night book, cupboard, mortuary*; *wardrobe, fire report, clock, fuse, breakers*;
  *Thomas, spoon*. The third tag starts the rounds.
- **Act 2, power.** The ward lamps are sacrificed to open the treatment room, so the ward is darker than before. The telephone
  rings until answered. *Belongings and the three ghosts*; *vent, office, recording, agreement, safe*.
- **Act 3, the fire comes back.** Taking the register raises `night`: the fire bell, red light, embers and smoke, and the
  records office door bursts open. The handle, then the amendment.
- **Amendment**, six lines: who set the fire (Harrow: framed, the-motive); where the transferred went (the mortuary: never-left,
  morgue, films); what he was hiding (a paid drug trial: the-trial, agreement); why the alarm was late (held-back, porter-call);
  what Thomas did (tried to open the linen room door: the-hand, handle); and what to do with Harrow, **a choice**: "Put his name
  on the record" (register, the-motive; raises `named`) or "Strap him to bed four" (chart-bell; raises `strapped`). Two endings;
  in the second, when you count heads outside, somebody is still wearing a hospital band. Each has a fuller version for a team that
  returned all three belongings (`laid:all`), which is otherwise optional.
- **The way out.** `open:exit` raises the finale: a fallen beam to crouch under and a tipped bed to jump, flames on both sides
  (boxes with `showIf: open:exit`), and everybody has to get from the records office to the south door.
- **Events**: whispers, fingernails at the linen door until it opens, a wheelchair that moves, footsteps overhead, an apparition;
  more often as the clock runs down.

---

## Look and weight

The game has to look rich and still run on integrated graphics (Intel UHD/Iris, Vega) at 1080p.

- **Light is baked.** Static boxes and props that never move are merged by material into one mesh file per room, with a
  lightmap rendered offline by Cycles (soft shadows, bounce light, contact shadows). Moving parts and conditional things stay separate.
- **Few live lights.** A fixed pool (4 point lights on medium) is handed to the lamps that matter most near the player; the rest are
  only a glowing bulb. The player's torch is the one shadow caster in the ward. The number of lights never changes at run time,
  because that rebuilds shaders.
- **Budget per frame, medium:** 150 draw calls, 250k triangles, one shadow map of 1024, no more than one cheap full screen pass.
- **Phones and tablets** are fully supported in landscape, with thumb stick, look drag and buttons. They get the same default
  setting as a laptop: nothing is turned down for touch devices.
- **Controllers** play everything (`src/pad.ts`): sticks in the room, and over a panel the focus moves to the nearest control. `bun run touchtest pad`
  plays the first minutes and every kind of lock that way. Hints name the key, button or thumb in use (`src/touch.ts`).
- **Tips** (`src/ui/coach.ts`) say how, never what, until one room is finished. **Captions** (`src/ui/captions.ts`) write down sounds that matter.
- **Three settings.** Low: no shadows, no bloom, 0.7 scale. Medium (default): shadows, half resolution bloom. High: all.
  Under all of them the resolution scale adapts between 0.6 and 1 (1.5 on high) to hold 50 fps or more.
- **Download budget:** 15 MB for one room. A prop under 300 KB, textures 1K webp, shared between props.
- **Style:** stylised but detailed: real materials, bevelled edges, worn corners, clutter that tells a story. Every prop should
  read at a glance in its silhouette. Warm and saturated for the circus, cold, wet and quiet for the ward.
