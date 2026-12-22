# Third-party files

Everything else in this repository (props, signs, stories) was made for it.

## Characters

Everybody in `public/models/characters/*.glb` except the dog is put together from two packs by Quaternius, both **CC0 1.0**:

- *Ultimate Modular Men* (July 2022): <https://quaternius.com/packs/ultimatemodularcharacters.html>
- *Ultimate Modular Women* (November 2022): <https://quaternius.com/packs/ultimatemodularwomen.html>

The files are the GLB copies on poly.pizza. Each of these is marked CC0 1.0 there as well; the women on that site marked CC-BY are not used.

| Source | Used in |
| --- | --- |
| [Business Man](https://poly.pizza/m/JFrLIKqvCH) | `player-m`, `ringmaster`, `doctor`, `man` |
| [Casual Character](https://poly.pizza/m/kZ3DmIoGip) | `player-m`, `patient` |
| [Worker](https://poly.pizza/m/Yg2bQZO6Hj) | `player-m`, `clown`, `ringmaster`, `strongman`, `doctor`, `man` |
| [Beach Character](https://poly.pizza/m/DojKLcO34E) | `strongman`, `patient` |
| [Hoodie Character](https://poly.pizza/m/gKLBoRsyKe) | `clown` |
| [Animated Woman](https://poly.pizza/m/qJ2gsTUBHL) (casual) | `player-f`, `teller`, `girl` |
| [Animated Woman](https://poly.pizza/m/nIItLV9nxS) (formal) | `nurse`, `lady`, `girl` |
| [Hooded Adventurer](https://poly.pizza/m/y9KWOVG21R) | `player-f`, `teller`, `nurse`, `lady` |

`scripts/trim-characters.py` joins the parts, keeps the standing, walking and running animations, and makes the sitting, crouching, jumping and
lying ones itself. Clothes, hats, hair pieces and colours are added at run time by `src/world/costumes.ts`.

The dog (`pug.glb`) is from Quaternius, *Lowpoly Animated Farm Animal Pack*, **CC0 1.0**:
<https://opengameart.org/content/lowpoly-animated-farm-animal-pack>. The glTF copy came from
<https://github.com/gfxfundamentals/threejsfundamentals/tree/master/threejs/resources/models/animals>.

## Textures

`public/textures/*.webp`: from [ambientCG](https://ambientcg.com), **CC0 1.0** (<https://docs.ambientcg.com/license/>), converted to webp and
partly recoloured. `<name>` below stands for the colour map and its `-normal` map. The address of each is
`https://ambientcg.com/view?id=<source>`.

| File | Source |
| --- | --- |
| `planks` | Planks037A |
| `wood` | Wood066 |
| `boards` | WoodFloor051 |
| `fabric` | Fabric030 |
| `leather` | Leather014 |
| `checker` | Tiles074 |
| `tiles` | Tiles107 |
| `plaster` | PaintedPlaster017 |
| `peeling` | PaintedPlaster018, PaintedPlaster015 |
| `chips` | PaintedMetal012 |
| `cork` | Cork002 |
| `sand` | Ground054 |
| `earth` | Ground037 |
| `straw` | ThatchedRoof001A |

`stain` and `burnt` were generated for this project.

## Sound

`public/sounds/**/*.mp3`: cut, pitched and mixed by `scripts/sounds.ts` from the recordings below. Each was checked on its own page: **CC0 1.0** or
**public domain**, nothing else. A name in the last column stands for all takes of that sound. What has no recording is synthesised in the browser (`src/sounds.ts`).

From [OpenGameArt](https://opengameart.org), all CC0 1.0 (*Footsteps Leather, Cloth, Armor* is offered under OGA-BY 3.0 or CC0; CC0 is used here):

| Source | By | Used in |
| --- | --- | --- |
| [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | steps on wood and in the duct, landing, drawer, canvas, locks |
| [51 UI sound effects](https://opengameart.org/content/51-ui-sound-effects-buttons-switches-and-clicks) | Kenney | `tick` |
| [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | switches, locks, metal, `pipes`, `far-door`, `clang`, `thump`, `power` |
| [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx) | rubberduck | `step-duct`, drawer, locks, `clang`, `patrol-step`, `far-door`, `boom` |
| [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) | Fantozzi | `step-tile`, `step-sawdust`, `patrol-step`, `footsteps` |
| [Footsteps Leather, Cloth, Armor](https://opengameart.org/content/footsteps-leather-cloth-armor) | HaelDB | `step-soft` |
| [10 Book Page Flips](https://opengameart.org/content/10-book-page-flips) | StarNinjas | `page` |
| [Door Lock Sounds](https://opengameart.org/content/door-lock-sounds) | Cough-E | `unlock`, `refused` |
| [Mechanical Sounds](https://opengameart.org/content/mechanical-sounds) | BMacZero | `lever`, `refused` |
| [SFX - Circuit breaker](https://opengameart.org/content/sfx-circuit-breaker) | CleytonKauffman | `lever`, `power` |
| [Creaky Door Hinge Spooky](https://opengameart.org/content/creaky-door-hinge-spooky) | w.forster.1 | `creak` |
| [Tree Creaking](https://opengameart.org/content/tree-creaking) | AntumDeluge | `creak` |
| [Iron Door](https://opengameart.org/content/iron-door) | themightyglider | `clang`, `haunt` |
| [Bell dings/chimes](https://opengameart.org/content/bell-dingschimes) | PWL | `clue`, `reveal`, `insight` |
| [Heartbeat sounds](https://opengameart.org/content/heartbeat-sounds) | bart | `heartbeat` |
| [Steam boiler sound loop](https://opengameart.org/content/steam-boiler-sound-loop) | bart | `power` |
| [Electric Buzz](https://opengameart.org/content/electric-buzz) | themightyglider | `power` |
| [Dog sounds](https://opengameart.org/content/dog-sounds) | pauliuw | `barks` |
| [Steam whistle](https://opengameart.org/content/steam-whistle) | bart | `whistle` |
| [Steam release sounds](https://opengameart.org/content/steam-release-sounds) | bart | `whoosh` |
| [wind1](https://opengameart.org/content/wind1) | Luke.RUSTLTD | `night`, `room`, `chill` |
| [Lost in a bad place](https://opengameart.org/content/lost-in-a-bad-place-horror-ambience-loop) | congusbongus | `dread`, the music of Ward Nine |
| [General Household Sound Effects](https://opengameart.org/content/general-household-sound-effects) | bretbernhoft | `room` |
| [Fire Crackling](https://opengameart.org/content/fire-crackling) | AntumDeluge | `crackle` |
| [Doorbell ring](https://opengameart.org/content/doorbell-ring) | Dub | `ring`, `firebell` |
| [Dialog vocal samples](https://opengameart.org/content/dialog-vocal-samples) | MirceaKitsune | `whisper`, `recording` |
| [NHFEA: Sound](https://opengameart.org/content/nhfea-sound) | Roars Games | `scratch` |
| [Dripping water loop](https://opengameart.org/content/dripping-water-loop) | Independent.nu | `drip` |
| [Platformer Sounds](https://opengameart.org/content/platformer-sounds-terminal-interaction-door-shots-bang-and-footsteps) | yd | `boom` |
| [Scrapes](https://opengameart.org/content/scrapes) | AntumDeluge | `haunt` |

From [Wikimedia Commons](https://commons.wikimedia.org), most of them from the former PDSounds collection:

| Source | By | Licence | Used in |
| --- | --- | --- | --- |
| [Carousel Waltz](https://commons.wikimedia.org/wiki/File:Carousel_Waltz.ogg) | CHallSmith | CC0 1.0 | `waltz`, `act2` and the endings of The Last Act. A band organ plays *Over the Waves* (Juventino Rosas, 1888) |
| [Lullaby wound up clock guten abend gute nacht](https://commons.wikimedia.org/wiki/File:Lullaby_wound_up_clock_guten_abend_gute_nacht.ogg) | stephan | public domain | `agnes` and the endings of Ward Nine. *Guten Abend, gut' Nacht* (Johannes Brahms, 1868) |
| [Old school bell 5](https://commons.wikimedia.org/wiki/File:Old_school_bell_5.ogg) | ezwa | public domain | `bell` |
| [Striking a bell 15cm large](https://commons.wikimedia.org/wiki/File:Striking_a_bell_15cm_large.ogg) | stephan | public domain | `chime`, `chill` |
| [Gong or bell vibrant](https://commons.wikimedia.org/wiki/File:Gong_or_bell_vibrant.ogg) | stephan | public domain | `haunt`, `chill`, `lose` in Ward Nine |
| [Parrots perroquets](https://commons.wikimedia.org/wiki/File:Parrots_perroquets.ogg) | aldor | public domain | `parrot` |
| [Cry of woman](https://commons.wikimedia.org/wiki/File:Cry_of_woman.ogg) | AlucardsBride | CC0 1.0 | `sob` |
| [Four sighs](https://commons.wikimedia.org/wiki/File:Four_sighs.ogg) | ezwa | public domain | `gasp` |
| [Knocking on wood or door](https://commons.wikimedia.org/wiki/File:Knocking_on_wood_or_door.ogg) | stephan | public domain | `thump` |
| [Dull thud](https://commons.wikimedia.org/wiki/File:Dull_thud.ogg) | gregoryweir | public domain | `land`, `thump`, `patrol-step`, `footsteps`, `act2`, `chime`, `boom`, `haunt` |
| [Creaky wooden casket](https://commons.wikimedia.org/wiki/File:Creaky_wooden_casket.ogg) | stephan | public domain | `creak` |
| [Door handle creaking](https://commons.wikimedia.org/wiki/File:Door_handle_creaking.ogg) | stephan | public domain | `creak` |
| [Clickick switch](https://commons.wikimedia.org/wiki/File:Clickick_switch.ogg) | stephan | public domain | `switch` |
| [Country night noise](https://commons.wikimedia.org/wiki/File:Country_night_noise.ogg) | hc | public domain | `night` |
| [Dry grass burning in open fireplace](https://commons.wikimedia.org/wiki/File:Dry_grass_burning_in_open_fireplace.ogg) | ezwa | public domain | `fire`, `crackle` |
| [Earthquake](https://commons.wikimedia.org/wiki/File:Earthquake.ogg) | igel457 | public domain | `fire`, `boom` |
| [Plattenknistern record](https://commons.wikimedia.org/wiki/File:Plattenknistern_record.ogg) | bernhardleimbrock | public domain | `recording` |

## Fonts

Installed from npm (`@fontsource/*`) and served with the game.

| Font | Licence |
| --- | --- |
| Rye | SIL Open Font License 1.1 |
| Caveat | SIL Open Font License 1.1 |
| Alegreya Sans | SIL Open Font License 1.1 |
| Special Elite | Apache License 2.0 |

## Libraries that ship to players

three.js (MIT), Rapier (Apache-2.0).
