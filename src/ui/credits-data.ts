/**
 * Whose work is in the game, for the Credits page. ASSETS.md holds the exact files. When something is added there, add a
 * line here. A licence that has to be handed on in full also goes into public/licences.txt.
 */
export type Credit = { what: string; who: string; licence: string; link: string };

const CC0 = 'CC0 1.0';
const PD = 'Public domain';
const OFL = 'SIL Open Font License 1.1';

export const CREDITS: { title: string; items: Credit[] }[] = [
  {
    title: 'People and animals',
    items: [
      { what: 'Ultimate Modular Men', who: 'Quaternius', licence: CC0, link: 'https://quaternius.com/packs/ultimatemodularcharacters.html' },
      { what: 'Ultimate Modular Women', who: 'Quaternius', licence: CC0, link: 'https://quaternius.com/packs/ultimatemodularwomen.html' },
      { what: 'Lowpoly Animated Farm Animal Pack', who: 'Quaternius', licence: CC0, link: 'https://opengameart.org/content/lowpoly-animated-farm-animal-pack' },
    ],
  },
  { title: 'Surfaces', items: [{ what: 'Wood, cloth, tiles, plaster, metal and ground', who: 'ambientCG', licence: CC0, link: 'https://ambientcg.com' }] },
  {
    title: 'Music',
    items: [
      { what: 'Lost in a bad place', who: 'congusbongus', licence: CC0, link: 'https://opengameart.org/content/lost-in-a-bad-place-horror-ambience-loop' },
      { what: 'Carousel Waltz (Over the Waves, Juventino Rosas)', who: 'CHallSmith', licence: CC0, link: 'https://commons.wikimedia.org/wiki/File:Carousel_Waltz.ogg' },
      { what: 'Wound-up lullaby (Johannes Brahms)', who: 'stephan', licence: PD, link: 'https://commons.wikimedia.org/wiki/File:Lullaby_wound_up_clock_guten_abend_gute_nacht.ogg' },
    ],
  },
  {
    title: 'Recorded sounds',
    items: [
      { what: '50 RPG sound effects, 51 UI sound effects', who: 'Kenney', licence: CC0, link: 'https://opengameart.org/content/50-rpg-sound-effects' },
      { what: '100 CC0 SFX, 100 CC0 metal and wood SFX', who: 'rubberduck', licence: CC0, link: 'https://opengameart.org/content/100-cc0-sfx' },
      { what: "Fantozzi's Footsteps", who: 'Fantozzi', licence: CC0, link: 'https://opengameart.org/content/fantozzis-footsteps-grasssand-stone' },
      { what: 'Footsteps Leather, Cloth, Armor', who: 'HaelDB', licence: CC0, link: 'https://opengameart.org/content/footsteps-leather-cloth-armor' },
      { what: '10 Book Page Flips', who: 'StarNinjas', licence: CC0, link: 'https://opengameart.org/content/10-book-page-flips' },
      { what: 'Door Lock Sounds', who: 'Cough-E', licence: CC0, link: 'https://opengameart.org/content/door-lock-sounds' },
      { what: 'Mechanical Sounds', who: 'BMacZero', licence: CC0, link: 'https://opengameart.org/content/mechanical-sounds' },
      { what: 'SFX - Circuit breaker', who: 'CleytonKauffman', licence: CC0, link: 'https://opengameart.org/content/sfx-circuit-breaker' },
      { what: 'Creaky Door Hinge Spooky', who: 'w.forster.1', licence: CC0, link: 'https://opengameart.org/content/creaky-door-hinge-spooky' },
      { what: 'Tree Creaking, Fire Crackling, Scrapes', who: 'AntumDeluge', licence: CC0, link: 'https://opengameart.org/content/tree-creaking' },
      { what: 'Iron Door, Electric Buzz', who: 'themightyglider', licence: CC0, link: 'https://opengameart.org/content/iron-door' },
      { what: 'Bell dings/chimes', who: 'PWL', licence: CC0, link: 'https://opengameart.org/content/bell-dingschimes' },
      { what: 'Heartbeat sounds, Steam boiler sound loop, Steam whistle, Steam release sounds', who: 'bart', licence: CC0, link: 'https://opengameart.org/content/heartbeat-sounds' },
      { what: 'Dog sounds', who: 'pauliuw', licence: CC0, link: 'https://opengameart.org/content/dog-sounds' },
      { what: 'wind1', who: 'Luke.RUSTLTD', licence: CC0, link: 'https://opengameart.org/content/wind1' },
      { what: 'General Household Sound Effects', who: 'bretbernhoft', licence: CC0, link: 'https://opengameart.org/content/general-household-sound-effects' },
      { what: 'Doorbell ring', who: 'Dub', licence: CC0, link: 'https://opengameart.org/content/doorbell-ring' },
      { what: 'Dialog vocal samples', who: 'MirceaKitsune', licence: CC0, link: 'https://opengameart.org/content/dialog-vocal-samples' },
      { what: 'NHFEA: Sound', who: 'Roars Games', licence: CC0, link: 'https://opengameart.org/content/nhfea-sound' },
      { what: 'Dripping water loop', who: 'Independent.nu', licence: CC0, link: 'https://opengameart.org/content/dripping-water-loop' },
      { what: 'Platformer Sounds', who: 'yd', licence: CC0, link: 'https://opengameart.org/content/platformer-sounds-terminal-interaction-door-shots-bang-and-footsteps' },
      { what: 'Old school bell 5, Four sighs, Dry grass burning in open fireplace', who: 'ezwa', licence: PD, link: 'https://commons.wikimedia.org/wiki/File:Old_school_bell_5.ogg' },
      { what: 'Striking a bell 15cm large, Gong or bell vibrant, Knocking on wood or door, Creaky wooden casket, Door handle creaking, Clickick switch', who: 'stephan', licence: PD, link: 'https://commons.wikimedia.org/wiki/File:Striking_a_bell_15cm_large.ogg' },
      { what: 'Parrots perroquets', who: 'aldor', licence: PD, link: 'https://commons.wikimedia.org/wiki/File:Parrots_perroquets.ogg' },
      { what: 'Cry of woman', who: 'AlucardsBride', licence: CC0, link: 'https://commons.wikimedia.org/wiki/File:Cry_of_woman.ogg' },
      { what: 'Dull thud', who: 'gregoryweir', licence: PD, link: 'https://commons.wikimedia.org/wiki/File:Dull_thud.ogg' },
      { what: 'Country night noise', who: 'hc', licence: PD, link: 'https://commons.wikimedia.org/wiki/File:Country_night_noise.ogg' },
      { what: 'Earthquake', who: 'igel457', licence: PD, link: 'https://commons.wikimedia.org/wiki/File:Earthquake.ogg' },
      { what: 'Plattenknistern record', who: 'bernhardleimbrock', licence: PD, link: 'https://commons.wikimedia.org/wiki/File:Plattenknistern_record.ogg' },
    ],
  },
  {
    title: 'Lettering',
    items: [
      { what: 'Rye', who: 'Sorkin Type Co', licence: OFL, link: 'https://fontsource.org/fonts/rye' },
      { what: 'Caveat', who: 'The Caveat Project Authors', licence: OFL, link: 'https://github.com/googlefonts/caveat' },
      { what: 'Alegreya Sans', who: 'The Alegreya Sans Project Authors', licence: OFL, link: 'https://github.com/huertatipografica/Alegreya-Sans' },
      { what: 'Special Elite', who: 'Brian J. Bonislawsky, Astigmatic', licence: 'Apache License 2.0', link: 'https://fontsource.org/fonts/special-elite' },
    ],
  },
  {
    title: 'Under the stage',
    items: [
      { what: 'three.js', who: 'three.js authors', licence: 'MIT License', link: 'https://threejs.org' },
      { what: 'Rapier', who: 'Dimforge', licence: 'Apache License 2.0', link: 'https://rapier.rs' },
    ],
  },
];
