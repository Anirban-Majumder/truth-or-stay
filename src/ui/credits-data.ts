/**
 * Whose work is in the game, for the Credits page. ASSETS.md holds the exact files. When something is added there, add a
 * line here. A licence that has to be handed on in full also goes into public/licences.txt.
 */
export type Credit = { what: string; who: string; licence: string; link: string };

const CC0 = 'CC0 1.0';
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
