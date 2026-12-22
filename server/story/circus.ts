import type { Effect, Rule, Story } from './types.ts';

/** Something to look at: one line the first time, another every time after. */
const twice = (id: string, first: string, later: string, ...effects: Effect[]): Rule[] => [
  { if: { flags: [`seen:${id}`] }, do: [{ say: later }] },
  { do: [{ flag: `seen:${id}` }, { say: first }, ...effects] },
];

/** Something that holds a clue: found once, remembered after. */
const find = (clue: string, first: string, later: string, ...effects: Effect[]): Rule[] => [
  { if: { clues: [clue] }, do: [{ say: later }] },
  { do: [{ clue }, { say: first }, ...effects] },
];

/** Bear, Swallow, Lion, Swallow, Moon, as places on the organ's keyboard. */
const ENTRANCE = [0, 7, 2, 7, 3];

export const circus: Story = {
  id: 'circus',
  title: 'The Last Act',
  synopsis:
    'Closing night at the Marigold Circus. You were hired this morning: one night only, no references needed. ' +
    'Then the ringmaster, Barnaby Vane, vanished in the middle of the show, the takings vanished with him, and ' +
    'everybody turned to look at the new hands. Goliath the strongman has laced you into the backstage tent until the ' +
    'constable comes. Find out what really happened here, and be ready to prove it, or answer for it yourselves.',
  minutes: 45,
  start: ['contract'],

  clues: {
    contract: {
      style: 'note',
      title: 'Your contract',
      text: 'STAGEHANDS WANTED, one night only, 14 October. Lifting and carrying. No references needed, no questions asked. Report to the backstage tent for nine. Signed, B. Vane, Manager.',
    },
    photo: {
      style: 'photo',
      title: 'Troupe photograph',
      text: 'The Marigold troupe, summer of last year. Elsa Marigold in the middle, laughing, with a little silver swallow on a chain at her throat. Pip has his arm round her. On the back: "Me, my best girl and her swallow. She says it does the flying."',
    },
    poster: {
      style: 'news',
      title: 'Poster: The Flying Elsa',
      text: 'THE FLYING ELSA. One night only, Saturday the 14th of October. It is last year\'s poster. Somebody has circled the date in red and written underneath: "one year".',
    },
    iou: {
      style: 'note',
      title: 'IOU from a coat pocket',
      text: 'Three hundred, to R. Dunmore, ship chandler, by the 12th of October, or he takes it out of my hide. Signed, unhappily, B. Vane. Across it in another hand: "Settled. R.D."',
    },
    'vane-note': {
      style: 'note',
      title: 'Reminder in the top drawer',
      text: "Key's in the old clock. Set it to the minute I can't stop hearing. B.V.",
    },
    blotter: {
      style: 'note',
      title: 'Backwards in the blotter',
      text: 'Read from right to left, one letter at a time, in Vane\'s hand: "Have changed the word on the van hatch. It is now the bird she wears. I see it anyway."',
    },
    clipping: {
      style: 'news',
      title: 'Newspaper cutting',
      text: 'AERIALIST FALLS ON CLOSING NIGHT. Last night, the 14th of October, as the church clock showed nine seventeen, Miss Elsa Marigold fell from the high wire. Mr B. Vane, manager, states that the safety net was in its place and that Miss Marigold "simply missed it". The family asks for privacy. She has no family.',
    },
    ledger: {
      style: 'ledger',
      title: "Vane's account book",
      text: 'Last year\'s book, October. "12th. Sold to R. Dunmore, ship chandler: one safety net, forty feet, good repair. Received 300, cash." The page has been folded down, and opened, and folded down again.',
    },
    ribbons: {
      style: 'letter',
      title: "Elsa's note to Pip",
      text: "Pip, here is the order I tie my ribbons on the wire, since you will ask me again. First the sky, then the sun, then the rose, then the grass. I have set the dials on your costume trunk the same way, so now neither of us can forget. E.",
    },
    'hospital-letter': {
      style: 'letter',
      title: 'Letter from a hospital',
      text: "Dear Pip, I am alive. The doctors say so, and they write it down, so it must be true. I will not walk. Don't come, and don't tell a soul, or he will hear of it. I shall come to you when the year turns, and you will know me by my bird. Till then keep the ring shut and make them laugh. Your Elsa.",
    },
    wheels: {
      style: 'object',
      title: "Under the fortune teller's cloth",
      text: 'Not feet. Wheels: an invalid chair, well used, with the brake on. Caught in the spokes of one wheel, on a broken chain, a little silver swallow.',
    },
    'music-box': {
      style: 'object',
      title: "Elsa's music box",
      text: 'It plays five notes and stops, as if somebody had walked on. Painted inside the lid, in a row, five small pictures: a bear, a swallow, a lion, a swallow again, a moon. Underneath: "My way up. E.M."',
    },
    'cue-sheet': {
      style: 'report',
      title: 'Cue sheet, closing night',
      text: 'Last year\'s, dated 14 October. "ELSA, HIGH WIRE. Lamps 2, 4 and 5 ONLY. Keep the floor dark. Nobody is to bring up a floor lamp for any reason. By order, B.V." Somebody has written beside it in pencil: "Why??"',
    },
    'net-hooks': {
      style: 'object',
      title: 'Four hooks on the wire platform',
      text: 'Four iron hooks, made to take the corner of a net. On the bar above them: "Painted 13 October", last year, the day before she fell. The red paint inside every hook is whole. Nothing has ever hung there since: not on the 14th, not once.',
    },
    'goliath-letter': {
      style: 'letter',
      title: 'What Biscuit buried',
      text: '"To the Constable. Sir, I rig the ropes at Marigold\'s. The night Miss Elsa fell there was no net. I asked Mr Vane where it was, and he said mind your ropes, or the police will hear about Leeds. So I minded my ropes. I have not slept. Yours, G." It was never posted. It has been chewed, with great respect.',
    },
    cashbox: {
      style: 'object',
      title: 'Inside the cannon',
      text: 'Tonight\'s takings, all of them, in a strapped cash box with a luggage label: "Mr B. Smith. Passenger will carry." The handwriting is the same as on your contract.',
    },
    ticket: {
      style: 'object',
      title: 'Packed for a journey',
      text: 'One railway ticket. One way, the 10:05, tonight, in the name of Mr B. Smith. Folded in tissue paper beside it, like something for a wedding: a false moustache.',
    },
    patsies: {
      style: 'letter',
      title: 'Carbon copy to a labour office',
      text: '"Send me three or four strong backs, new to the district, no family near. They must be on the premises from nine o\'clock and must not leave until the constable has been. I shall not need them after that. B. Vane." Dated this week.',
    },
    parrot: {
      style: 'voice',
      title: 'What the parrot has learned',
      text: '"Never saw them before tonight, constable! Never saw them before tonight!" Then, quieter, in the voice of a man at a mirror: "No. Sadder. Never saw them before tonight."',
    },
    policy: {
      style: 'report',
      title: 'An insurance policy',
      text: 'On the life and limbs of E. Marigold, aerialist. Taken out by B. Vane on 13 October, last year. "900, payable should the insured fall while a safety net is in place." Across the front, in purple: PAID.',
    },
    'goliath-truth': {
      style: 'voice',
      title: 'Goliath says it',
      text: '"I saw there was no net. I saw her go up. I said nothing, and then there was nothing left to say. And tonight, after nine, I carried the vanishing cabinet back here. I\'ve carried it four hundred times. It was never that heavy. I put it down very gently, and I didn\'t ask."',
    },
    'zora-truth': {
      style: 'voice',
      title: 'Madame Zora lifts her veil',
      text: '"Yes. I am Elsa. A month of reading cards ten yards from his desk, and he never once looked down at the chair. Nine o\'clock was my hour. I chose it. I don\'t want his money, or his neck. I wanted him to say it out loud."',
    },
    'vane-found': {
      style: 'voice',
      title: 'The man in the cabinet',
      text: 'Barnaby Vane, manager, was in his own vanishing cabinet all along. He says that a clown shoved him in. He says that the girl missed the net. He says he has never seen you before tonight, and he says it sadly.',
    },
    'vane-admits': {
      style: 'voice',
      title: 'Vane says it out loud',
      text: '"All right! There was no net. I sold it. I had the lamps kept off the floor so nobody would look down and see. She was never meant to fall. The policy was only in case. And you people were only in case. Can none of you understand a man making arrangements?"',
    },
    'pip-admits': {
      style: 'voice',
      title: 'Pip, without the joke',
      text: '"I told him the cabinet was sticking. He put his head in to shout at it. He always has to put his head in. So I pushed. Elsa picked the hour, I did the shoving, and I should like it written down that I\'d do it again. No punchline. That\'s all of it."',
    },

    // Conclusions, earned with string.
    'no-net': {
      style: 'insight',
      title: 'There was no net',
      text: 'Vane swore that the net was up and that she missed it. He had sold it to Dunmore two days before. There was nothing under Elsa but the floor.',
    },
    'he-knew': {
      style: 'insight',
      title: 'He knew before she climbed',
      text: 'He kept the floor dark so that nobody would see what was missing, Elsa least of all, and he frightened the one man who had noticed. That is not bad luck. That is staging.',
    },
    'zora-is-elsa': {
      style: 'insight',
      title: 'Madame Zora is Elsa Marigold',
      text: 'A chair, because she will not walk. A silver swallow, because she never takes it off. She has been sitting in this tent under a veil, waiting for the year to turn.',
    },
    'for-money': {
      style: 'insight',
      title: 'Three days in October',
      text: 'On the 12th he sold the net. On the 13th he insured her against falling into it. On the 14th he sent her up. Three hundred for the net, and nine hundred for the girl.',
    },
    scapegoats: {
      style: 'insight',
      title: 'What you were hired for',
      text: 'Not to lift, and not to carry. Strangers, new here, no family to ask after them, in the tent when the money went. Vane would be on a train, and you would be in a cell. You were hired to be blamed.',
    },
    'the-trap': {
      style: 'insight',
      title: 'Two people and a cabinet',
      text: 'Pip did the pushing. Elsa chose the hour and kept the handle. If they had not, Vane would be on his way to the station, and nobody would ever have known to look for him. You are the only ones who know all of it.',
    },
  },

  insights: [
    { clue: 'no-net', pairs: [['clipping', 'ledger'], ['clipping', 'net-hooks']] },
    { clue: 'he-knew', pairs: [['cue-sheet', 'goliath-letter'], ['cue-sheet', 'goliath-truth'], ['cue-sheet', 'ledger']] },
    { clue: 'zora-is-elsa', pairs: [['wheels', 'photo'], ['wheels', 'hospital-letter']] },
    { clue: 'for-money', pairs: [['policy', 'ledger'], ['policy', 'clipping']] },
    { clue: 'scapegoats', pairs: [['patsies', 'contract'], ['patsies', 'ticket'], ['patsies', 'parrot']] },
    { clue: 'the-trap', pairs: [['pip-admits', 'zora-truth'], ['vane-found', 'zora-truth'], ['vane-found', 'pip-admits']] },
  ],

  items: {
    'brass-key': { name: 'Small brass key', text: 'Tiny, and polished by a nervous thumb. It fits something low down that he did not want opened.' },
    'winch-handle': { name: 'Winch handle', text: 'A cranked iron handle with a square socket. It was wrapped in a spangled leotard. Whatever it winds has not been wound for a year.' },
    sausage: { name: 'One sausage', text: 'Cold, noble, and slightly older than the evening. You would not eat it. Somebody would.' },
    'steel-key': { name: 'Steel key', text: 'It was taped behind the hooks, where only somebody who dared to go up there would find it. A paper tag: "Van. Strongbox. B.V."' },
    'cabinet-handle': { name: 'Cabinet handle', text: 'Brass, with a square end and a star on the grip. Elsa kept it in her lap all night, under the cards.' },
  },

  use: {
    // Backstage.
    mirror: find(
      'photo',
      'Lipstick on the glass: SMILE ANYWAY. A photograph of the troupe is tucked into the frame.',
      'SMILE ANYWAY, says the glass. You try it. It needs work.',
    ),
    'vanity-drawer': find(
      'music-box',
      'Greasepaint, a red nose, a spare red nose. At the back, wrapped in a clean handkerchief, a music box that is not a clown\'s at all.',
      'The spare nose looks up at you. The music box has left a clean square in the dust.',
      { tune: ENTRANCE },
      { flag: 'open:vanity' },
    ),
    poster: find('poster', 'A big, brave poster, a year out of date. Somebody has been at it with a red pencil.', 'She is laughing, up there on the wire. The artist did not draw a net. Nobody thought about it.'),
    coat: find('iou', 'The ringmaster left without his tailcoat, on a cold night. In the inside pocket, a scrap of paper.', 'The other pocket holds a comb, a peppermint, and a hole.'),
    blotter: find('blotter', 'He presses hard when he writes. The last thing he blotted is still there, back to front.', 'Mostly it is his own signature, over and over. He was practising "Smith".'),
    'desk-top': [
      { if: { clues: ['vane-note'] }, do: [{ say: 'Pen nibs and a stale biscuit. He has nothing else to remind himself of in here.' }] },
      { do: [{ flag: 'open:desk-top' }, { clue: 'vane-note' }, { say: 'The drawer slides out. One slip of paper, written by a man, to himself.' }] },
    ],
    'desk-bottom': [
      { if: { flags: ['open:desk-bottom'] }, do: [{ say: 'Only the account book was in here. It was enough.' }] },
      {
        if: { items: ['brass-key'] },
        do: [
          { take: 'brass-key' },
          { flag: 'open:desk-bottom' },
          { clue: 'ledger' },
          { fx: 'drawer', at: 'desk-bottom' },
          { say: 'The brass key turns. Inside lies an account book, with one page folded down.' },
        ],
      },
      { do: [{ say: 'Locked. The keyhole is tiny, and ringed with brass.' }] },
    ],
    clock: [
      { if: { flags: ['open:clock'] }, do: [{ say: 'It shows the minute she fell. It has decided to go on ticking from there.' }] },
      { do: [{ lock: 'clock' }] },
    ],
    trunk: [
      { if: { flags: ['open:trunk'] }, do: [{ say: "Spangles, mothballs, and one ladies' slipper with chalk on the sole. You shut your hand on nothing and leave it where it is." }] },
      { do: [{ lock: 'trunk' }] },
    ],
    winch: [
      { if: { flags: ['open:ring'] }, do: [{ say: 'Wound tight. The way to the ring is open.' }] },
      {
        if: { items: ['winch-handle'] },
        do: [
          { take: 'winch-handle' },
          { flag: 'open:ring' },
          { fx: 'act2', at: 'winch' },
          { say: 'The handle bites. A year of dust comes down with the rope, and the big curtain goes up on the dark.' },
          { announce: 'The curtain to the Big Top is open.' },
        ],
      },
      { do: [{ flag: 'seen:winch' }, { say: 'The winch for the ring curtain. A square spindle, and no handle to turn it with. Chalked on the drum: "GONE IN WITH MY COSTUMES. P."' }] },
    ],
    curtain: twice(
      'curtain',
      'Red velvet, heavy as a wet horse. It goes up, not sideways, and not by hand. Cold air comes under it, and the smell of old sawdust.',
      'It will not lift by hand. The rope from it runs to the winch.',
    ),
    perch: find('clipping', 'A cutting from last year, soft from being folded and unfolded.', 'Just the outline of a cutting, in the dust. Somebody comes up here to read it alone.'),
    'wagon-letter': find('ribbons', 'In the straw where the lion used to sleep: a note, tied with four ribbons.', 'Straw, and a smell of lion that will outlive us all.'),
    hatch: [{ do: [{ lock: 'hatch' }] }],
    cage: twice(
      'cage',
      'Empty. A card on the bars: "CAESAR. Do not feed. Sold to a zoo in September, he is very happy, please stop asking."',
      'Under the wagon the canvas has a square cut in it, down low, behind the wheels. That was never for the lion.',
    ),
    'under-table': [
      { if: { flags: ['zora-unveiled'] }, do: [{ say: 'You already know what is under there, and she knows you know.' }] },
      ...find('wheels', 'You lift the fringe and look for her feet.', 'Wheels, and a very patient silence from above.'),
    ],
    cabinet: [
      {
        if: { items: ['cabinet-handle'] },
        do: [
          { take: 'cabinet-handle' },
          { flag: 'open:cabinet' },
          { clue: 'vane-found' },
          { fx: 'reveal', at: 'cabinet' },
          { say: 'The handle fits. The door swings, and a very angry man with greasepaint on his collar blinks at you.' },
        ],
      },
      {
        if: { flags: ['seen:cabinet'] },
        do: [{ fx: 'thump', at: 'cabinet' }, { say: 'You knock. Something knocks back, with feeling. Without its handle this door is a wall.' }],
      },
      {
        do: [
          { flag: 'seen:cabinet' },
          { fx: 'thump', at: 'cabinet' },
          { say: 'A tall lacquered box painted with stars. Where the handle should be there is only a square socket, and beside it, at shoulder height, a smear of white. Inside, something thumps.' },
        ],
      },
    ],
    'costume-rail': twice(
      'costume-rail',
      'Tailcoats, tights, half a horse. One hanger holds only a paper tag: "Hers. Do not lend. P."',
      'You find the other half of the horse. It does not help.',
    ),
    'juggling-box': twice(
      'juggling-box',
      'Clubs, balls, and slots for six throwing knives. Five knives. The sixth slot is empty.',
      'Still five knives. You count your friends as well, to be safe.',
    ),
    hoops: twice('hoops', 'You take a hoop. You put the hoop back. Some gifts are for other people.', 'One of the hoops is a small one, wound with blue ribbon. You leave that one alone.'),
    barbell: twice(
      'barbell',
      'It says 500 LB. You brace, you heave, and you nearly throw it through the roof. It is hollow.',
      'You lift it again with one finger. From his corner Goliath says, quietly, "That one\'s for matinees."',
      { fx: 'clang', at: 'barbell' },
    ),
    barrels: twice(
      'barrels',
      'LAMP OIL, says the stencil. You think of the caravan, and the straw, and all this canvas. You sniff. It is water, with a duck in it. A wooden one.',
      'You wind up the duck. It swims in a small circle and stops, exactly like closing night.',
      { fx: 'thump', at: 'barrels' },
    ),
    'ticket-booth': twice(
      'ticket-booth',
      'The till is open and empty. The lock is not broken: whoever cleared it out had a key.',
      'A pad of unsold tickets, stamped 14 OCTOBER, last year. All the front rows were refunded.',
    ),
    bell: twice(
      'bell',
      'Ding. From across the tent Pip shouts, "NEXT!" and then seems to remember.',
      'Ding. Nobody shouts this time.',
      { fx: 'bell', at: 'bell' },
    ),
    exit: [
      { if: { clues: ['vane-found'] }, do: [{ lock: 'statement' }] },
      {
        do: [
          { say: 'Laced shut, and Goliath tied the knots. "Not yet," he says. "The constable wants a statement he can hold up to the light. Find me Mr Vane first. Then tell me all of it, and I\'ll undo this myself."' },
        ],
      },
    ],

    // Caravan.
    parrot: [
      { if: { clues: ['parrot'], not: ['seen:parrot-2'] }, do: [{ flag: 'seen:parrot-2' }, { fx: 'parrot', at: 'parrot' }, { say: '"Who\'s a pretty boy? Mr Smith is! Mr Smith is!"' }] },
      { if: { clues: ['parrot'] }, do: [{ fx: 'parrot', at: 'parrot' }, { say: '"Mind your ropes!" says the parrot, and hides its head under its wing.' }] },
      { do: [{ fx: 'parrot', at: 'parrot' }, { clue: 'parrot' }, { say: 'It looks you over, one eye at a time. "Never saw them before tonight, constable! Never saw them before tonight!" Then, quietly, in the voice of a man at a mirror: "No. Sadder."' }] },
    ],
    suitcase: find('ticket', 'Packed by a man who folds his socks. Under the shirts, a ticket.', 'Six shirts, no photographs. He was not planning to miss anybody.', { flag: 'open:suitcase' }),
    pigeonholes: find('patsies', 'Bills, threats, a love letter to himself from the Gazette. And one carbon copy, dated this week.', 'Every pigeonhole has a label. The one marked CONSCIENCE is full of string.'),
    strongbox: [
      { if: { flags: ['open:strongbox'] }, do: [{ say: 'Empty now, except for the smell of new banknotes. He spent it long ago.' }] },
      {
        if: { items: ['steel-key'] },
        do: [
          { take: 'steel-key' },
          { flag: 'open:strongbox' },
          { clue: 'policy' },
          { fx: 'unlock', at: 'strongbox' },
          { say: 'The steel key turns as if it had been oiled every night. One document, tied with ribbon.' },
        ],
      },
      { do: [{ say: 'Bolted to the crate, and too good for this caravan. A steel lock, and he does not keep the key anywhere near it.' }] },
    ],
    stove: twice(
      'stove',
      'He has been burning papers. One corner survives: "...and regret that Miss Marigold will not..." The rest is ash.',
      'Ash. You warm your hands on whatever it was.',
    ),
    bunk: twice(
      'bunk',
      'Under the pillow is the sixth throwing knife. Its handle is worn, and the blade is as blunt as a spoon. He was not hunting anybody. He was afraid of the dark.',
      'The blanket is tucked in on all sides, like a child\'s.',
    ),
    portrait: twice(
      'portrait',
      'Barnaby Vane in oils, larger than life. The painter has got the eyes right, and has not been paid: a bill is pinned to the frame.',
      'It is hung so that he can see it from the bunk. It is also hung over a much paler square, where there used to be a poster.',
    ),

    // Big Top.
    'cue-sheet': find(
      'cue-sheet',
      'The stage manager\'s desk, and the book still open at last closing night. Nobody has turned the page.',
      'The rest of the page is blank. The show stopped there.',
    ),
    dimmers: [
      { if: { flags: ['lights:wire'] }, do: [{ say: 'Lamps 2, 4 and 5 are burning, just as he ordered. This time somebody is looking at the floor.' }] },
      { do: [{ lock: 'dimmers' }] },
    ],
    calliope: [
      { if: { flags: ['open:steps'] }, do: [{ fx: 'whoosh', at: 'calliope' }, { say: 'You play one note, softly. The steam hangs in the light for a while. The steps are down already.' }] },
      { if: { flags: ['lights:wire'] }, do: [{ lock: 'calliope' }] },
      {
        do: [
          { flag: 'seen:calliope' },
          { say: 'A steam organ with a picture on every key. You press the lion. Nothing. The blower is dead, and a tag hangs on its cable: "Runs off the wire lamps. No light, no music."' },
        ],
      },
    ],
    hoist: twice(
      'hoist',
      'A whole flight of steps is hanging up there, under the roof. On the rope, a card: "STAND CLEAR. Elsa\'s steps come down to Elsa\'s tune, and to nothing else."',
      '"Elsa\'s steps come down to Elsa\'s tune." The rope runs along the roof to the steam organ.',
    ),
    'net-hooks': find(
      'net-hooks',
      'You come all this way to look at four hooks. Then you look at the paint. Behind the last one your fingers find a strip of tape, and a key.',
      'Four hooks, red as the day they were painted. It is a long way down, and there is nothing in between.',
      { give: 'steel-key' },
    ),
    'sausage-cart': [
      { if: { flags: ['got:sausage'] }, do: [{ say: 'Onions, mustard, regret. Someone patient is watching you from beside the ring.' }] },
      { do: [{ give: 'sausage' }, { say: 'Cold, shuttered, and mostly mustard. One sausage has survived the evening. Behind you, a tail begins to beat the floor.' }] },
    ],
    cannon: find(
      'cashbox',
      'Something heavy is wedged down the barrel. You drag it out, and it jingles.',
      'It is empty now. The human cannonball left in the spring. He sends postcards.',
    ),
    'trapeze-rope': twice(
      'trapeze-rope',
      'A heavy rope, hanging from the roof beside the ring. It is not frayed, and it did not snap. Somebody cut it through with a knife.',
      'A clean cut, and an old one. Whoever did it had strong hands. You could ask the man who looks after the ropes.',
    ),
    'floor-lantern': twice(
      'floor-lantern',
      'One small lantern, right under the wire. The sawdust round it has been raked, over and over, for longer than tonight. The wick is trimmed. Somebody does this every evening.',
      'You check that it has enough oil. It has. It always will.',
    ),
    'ghost-light': twice(
      'ghost-light',
      'A bare bulb on a stand. Every theatre leaves one burning, so that the dead can see their way about. This one was left on for the living.',
      'A moth goes round it, and round. It has been in show business a long time.',
    ),
    podium: twice(
      'podium',
      'You climb up and bow to four hundred empty seats. A seal once did this better. Far away, one pair of hands begins to clap, and stops.',
      'You bow again. You are getting better. Nobody will ever know.',
    ),
    bleachers: twice(
      'bleachers',
      'Under the benches: a glove, a toffee, and a programme from last year. "Miss Marigold will be caught by the finest net in England." Somebody has underlined "finest".',
      'You try the toffee. It has been there a year. It wins.',
    ),
    popcorn: twice('popcorn', 'One warm box, half eaten. Somebody sat here tonight and watched an empty ring.', 'You take one piece. It is only polite to leave the rest.'),
    hay: twice('hay', 'You put your whole arm into the hay. You find a mouse, who finds you.', 'The mouse has told the others. The hay is now looking at you.'),
    'ring-crates': twice(
      'ring-crates',
      'Labels, one on top of another: Leeds, Hull, Whitby. The bottom one reads "NET, SAFETY, 40 FT". It is packed full of old programmes.',
      'You push at it. A crate that size should be too heavy for you. Everybody here must have noticed. Nobody said.',
    ),
    'wire-lanterns': twice(
      'wire-lanterns',
      'Each lantern has a name painted on it, very small, where only a wire walker would see. Pip. Goliath. Caesar. Biscuit. The last one says "Me".',
      'They sway a little when you breathe. You decide to breathe less.',
    ),
  },

  npcs: {
    pip: {
      greeting: [
        { if: { clues: ['pip-admits'] }, do: [{ say: "Well, you've heard my confession and I've seen your faces. I'd call that a draw." }] },
        { if: { clues: ['vane-found'] }, do: [{ say: 'He looks smaller, doesn\'t he? Out of the box. They always do. Go on, then. Ask me.' }] },
        { if: { flags: ['zora-unveiled'] }, do: [{ say: "She took the veil off. For you. I've had a month of card tricks, and you get that." }] },
        { if: { clues: ['ledger'] }, do: [{ say: "So you've read his books. Then you're not his." }] },
        { if: { flags: ['met:pip'] }, do: [{ say: 'Back again! I do birthdays, you know. And inquests.' }] },
        {
          do: [
            { flag: 'met:pip' },
            { say: "Don't look at me like that, I only do faces. They all think you took the money. Did you? No. You've got honest, stupid faces. It's a compliment. I paint mine on." },
          ],
        },
      ],
      nudge: "We're stuck. Where should we look?",
      topics: [
        {
          id: 'vane',
          label: "Where's Vane?",
          if: { not: ['vane-found'] },
          do: [{ say: "Vanished. Poof! Best trick he's ever done, and he did it without me. I mean, without help. I mean, have you tried his desk?" }, { lead: ['pip', 'desk-top'] }],
        },
        {
          id: 'elsa',
          label: "Who's the woman in your photograph?",
          if: { clues: ['photo'] },
          do: [{ say: 'Elsa. She was the only person here who laughed at my jokes before I told them. Never took that little swallow off, not to wash, not to sleep.' }],
        },
        {
          id: 'date',
          label: 'What is it about the 14th of October?',
          if: { clues: ['poster'] },
          do: [{ say: 'Some people sell tickets on it. Some people count the days up to it. I had a calendar with a red ring round it, and then I had a pencil and a poster.' }],
        },
        {
          id: 'winch',
          label: 'You took the winch handle?',
          if: { flags: ['seen:winch'], not: ['open:ring'] },
          do: [{ say: "It's in my trunk with the costumes. I shut that ring the day after, and I'd have nailed it if they'd let me. We've played the small tent ever since. The dials go by her ribbons. The note about them, I dropped. Somewhere low, where the straw is." }, { lead: ['pip', 'wagon-letter'] }],
        },
        {
          id: 'ledger',
          label: 'He sold the net. Two days before.',
          if: { clues: ['ledger'] },
          do: [
            { say: "He sold it. She told me there was nothing under her, in the ambulance, and I said hush, you're muddled." },
            { say: 'I did a somersault at the matinee the next day. They clapped. If you want to know what I\'ve got against applause, there it is.' },
          ],
        },
        {
          id: 'caravan',
          label: 'Where does Vane sleep?',
          if: { not: ['open:hatch'] },
          do: [{ say: "In the van, up against the canvas, behind the lion. He had a hatch put in, under the wagon. Said nobody would go past a lion to rob him. Then he sold the lion. He's not a man who thinks about what's underneath." }, { lead: ['pip', 'hatch'] }],
        },
        {
          id: 'music',
          label: 'You have her music box.',
          if: { clues: ['music-box'] },
          do: [{ say: "Her way up. She couldn't read music, so she had pictures put on the organ, and she walked out to it every night. The steps come down for that tune and no other. I haven't played it. I've stood near it." }],
        },
        {
          id: 'letter',
          label: 'We read her letter from the hospital.',
          if: { clues: ['hospital-letter'] },
          do: [{ say: '"Make them laugh," she says. Have you ever tried to be funny for a year on somebody else\'s instructions? I got quite good. Then the year turned. That\'s all I\'ll say till you\'ve worked out the rest.' }],
        },
        {
          id: 'smear',
          label: "There's white paint on the cabinet.",
          if: { flags: ['seen:cabinet'], not: ['pip-admits'] },
          do: [{ say: "Is there? Must be a ghost. Or a baker. The country's full of bakers." }],
        },
        {
          id: 'knife',
          label: 'One of your knives is missing.',
          if: { flags: ['seen:juggling-box'], not: ['seen:bunk'] },
          do: [{ say: "I know. Mr Vane borrowed it. Been jumpy all week. I told him they're blunt, every one, I'm a clown, not a maniac. He took it to bed anyway." }],
        },
        {
          id: 'admit',
          label: 'You put him in there, Pip.',
          if: { clues: ['vane-found'], not: ['pip-admits'] },
          do: [{ clue: 'pip-admits' }, { say: "I told him the cabinet was sticking, and he put his head in to shout at it. So I pushed. She picked the hour, I did the shoving. What you tell Goliath about it is up to you. I'd only ask you to leave her out of it, if you can. If you can't, spell her name right." }],
        },
      ],
    },

    zora: {
      greeting: [
        { if: { clues: ['vane-admits'] }, do: [{ say: 'I heard him. The canvas is thin. A whole year I thought it would feel like flying. It feels like coming down. That will do.' }] },
        { if: { flags: ['zora-unveiled'] }, do: [{ say: 'No veil now. Ask, and I will answer as myself.' }] },
        { if: { clues: ['wheels'] }, do: [{ say: 'Somebody has been at my tablecloth. The cards told me. So did the draught.' }] },
        { if: { flags: ['met:zora'] }, do: [{ say: 'You again. Good. The cards were starting to talk among themselves.' }] },
        { do: [{ flag: 'met:zora' }, { say: 'Sit, my dears. No? Then stand. The cards have been waiting, and they are very patient. Not as patient as I am.' }] },
      ],
      nudge: 'Read our cards.',
      topics: [
        {
          id: 'future',
          label: 'What do you see in our future?',
          if: { not: ['zora-unveiled'] },
          do: [{ say: 'A small room with one window, high up. Bread. A man with a moustache asking the same question every morning. It is not fixed. But I should read faster, if I were you.' }],
        },
        {
          id: 'vane',
          label: 'What do you know about Vane?',
          if: { not: ['vane-found'] },
          do: [{ say: 'A man who counts his money twice and his ropes not at all. He has walked past this table every day for a month. He has never looked at who sits behind it. People like that always tell you more than they mean to.' }],
        },
        {
          id: 'fall',
          label: 'Did you see the girl fall?',
          if: { clues: ['clipping'], not: ['zora-unveiled'] },
          do: [{ say: 'I had the closest view of anyone. I can tell you that it is very quiet, and that there is time to notice things. She noticed the floor was dark.' }],
        },
        {
          id: 'thump',
          label: 'Something is thumping in that cabinet.',
          if: { flags: ['seen:cabinet'], not: ['open:cabinet'] },
          do: [{ say: 'Old wood settles. That wood has been settling since nine o\'clock, and using some very old words. Let it settle a while longer.' }],
        },
        {
          id: 'pip',
          label: 'How well do you know Pip?',
          do: [{ say: 'He brings me soup. He tells it a joke on the way, so that it arrives warm. If you repeat that, I shall see something dreadful in your palm.' }],
        },
        {
          id: 'unveil',
          label: 'We know who you are, Elsa.',
          if: { clues: ['zora-is-elsa', 'no-net'], not: ['zora-unveiled'] },
          do: [
            { say: 'Then you have looked harder than anybody has looked in a year. And you know there was no net. You didn\'t come to tell me I missed it.' },
            { flag: 'zora-unveiled' },
            { clue: 'zora-truth' },
            { fx: 'canvas-flap' },
            { give: 'cabinet-handle' },
            { say: 'Yes. I am Elsa. Nine o\'clock was my hour, and I chose it. Here: the handle. I wanted him to say it out loud, and he never will, not to a woman in a veil. Go and open the box. Make him.' },
          ],
        },
        {
          id: 'why',
          label: 'Why tonight? Why not go to the police?',
          if: { flags: ['zora-unveiled'] },
          do: [{ say: 'With what? My word, against a paid policy and a signed statement? I needed somebody to find it who had nothing to gain. Then he hired you. It is the only kind thing he ever did for me, and he did it to have you hanged.' }],
        },
        {
          id: 'wire',
          label: 'Do you miss it?',
          if: { flags: ['zora-unveiled'] },
          do: [{ say: 'Every night at nine I walk it, in my head. Left foot, right foot, duck under the lanterns. I always get across. If you go up there, look at the hooks for me. I only ever saw them from the wrong side.' }],
        },
        {
          id: 'statement',
          label: 'What should we say about you and Pip?',
          if: { clues: ['pip-admits'], flags: ['zora-unveiled'] },
          do: [{ say: 'The truth, or a kindness. You will have to pick, they are not always the same thing. I have been a secret for a year, and I am tired of it. But Pip has never been in a cell, and he snores. Do as you think right. I mean that.' }],
        },
      ],
    },

    goliath: {
      greeting: [
        { if: { flags: ['open:exit'] }, do: [{ say: "It's open. Go on. Mind the guy ropes, it's dark out." }] },
        { if: { clues: ['goliath-truth'] }, do: [{ say: "I feel lighter. That's a strange thing for me to say." }] },
        { if: { clues: ['vane-found'] }, do: [{ say: "That's his voice. I know that voice. So that's what I carried." }] },
        { if: { clues: ['goliath-letter'] }, do: [{ say: "You've got a bit of paper there with teeth marks in it. I know that paper." }] },
        { if: { flags: ['met:goliath'] }, do: [{ say: "Still here. Me and you both. Anything you want to tell me?" }] },
        { do: [{ flag: 'met:goliath' }, { say: "Nothing personal. The constable's wife said on the telephone, keep them where they are, so I'm keeping you where you are. There's a bucket, if anybody's nervous." }] },
      ],
      topics: [
        {
          id: 'out',
          label: 'Let us out. We did nothing.',
          if: { not: ['open:exit'] },
          do: [{ say: "I'd like to. You don't look like thieves. But then I've been wrong before by not saying anything, so now I ask. Find Mr Vane, and find me the why of it, and I'll write it down and undo these knots." }],
        },
        {
          id: 'takings',
          label: 'Who could get at the takings?',
          do: [{ say: "Mr Vane has the only key to the till. And the money was there at the interval, I carried it over for him. He was very cheerful. He gave me a cigar. He's never given anybody anything." }],
        },
        {
          id: 'rope',
          label: 'Somebody cut a rope in the ring.',
          if: { flags: ['seen:trapeze-rope'] },
          do: [{ say: "That was me. The morning after. It was the one she used to slide down on, at the end, waving. It kept swinging. There wasn't any wind. I couldn't have it swinging." }],
        },
        {
          id: 'lantern',
          label: 'Who looks after the lantern under the wire?',
          if: { flags: ['seen:floor-lantern'] },
          do: [{ say: "It should have been lit that night. The floor. So I light it. It's late, I know it's late. It's only a pint of oil a week." }],
        },
        {
          id: 'crate',
          label: 'The net crate is full of old programmes.',
          if: { flags: ['seen:ring-crates'] },
          do: [{ say: 'Is it.' }, { say: 'He looks at his hands for a while. "I lift things for a living," he says. "I know what things weigh."' }],
        },
        {
          id: 'letter',
          label: 'We found your letter. Biscuit had it.',
          if: { clues: ['goliath-letter'], not: ['goliath-truth'] },
          do: [
            { clue: 'goliath-truth' },
            { say: "I threw it away. Four times. That dog kept bringing it back, so I thought, right, bury it. And he did. It's all true. There was no net. I saw, and I said nothing." },
            { say: 'And I\'ll tell you one more. I carried that cabinet back in here tonight, after nine. I know what it weighs. It weighed that and a man. I put it down very gently.' },
          ],
        },
        {
          id: 'leeds',
          label: 'What happened in Leeds?',
          if: { clues: ['goliath-letter'] },
          do: [{ say: "A man was hitting a horse. I picked him up and put him on a roof. He was there two days, it was a high roof. They're still looking for whoever did it. Mr Vane had the cutting framed, to show me, now and then." }],
        },
        {
          id: 'constable',
          label: 'What is the constable like?',
          do: [{ say: "Fair. Slow. Believes whatever's written down first. That's why I want yours written down first." }],
        },
        {
          id: 'vane',
          label: 'Vane was in the cabinet you carried.',
          if: { clues: ['vane-found'], not: ['cashbox'] },
          do: [{ say: "Then he hasn't got the money on him, he was in there from nine. So where did he put it, before? He'd want it by the way out. And somewhere no one in his right mind would put his arm." }],
        },
        {
          id: 'who',
          label: "What if we don't know who shut him in?",
          if: { clues: ['pip-admits'] },
          do: [{ say: "I write down what I'm told. I'm a slow writer, and I don't write anything twice. If you tell me he climbed in there himself to hide, then that's what the constable gets. I'll not ask you to look me in the eye." }],
        },
      ],
    },

    vane: {
      greeting: [
        { if: { clues: ['vane-admits'] }, do: [{ say: "I've nothing more to say. I've said rather a lot." }] },
        { if: { clues: ['scapegoats'] }, do: [{ say: "Ah. You've been in my caravan. I can explain the parrot." }] },
        { if: { flags: ['met:vane'] }, do: [{ say: 'Are you still here? Where is that constable? I pay rates!' }] },
        { do: [{ flag: 'met:vane' }, { say: "Out! At last! That painted lunatic shoved me in. An hour in the dark with my own knees! And you, I never saw you before tonight. Never saw them before tonight, constable. You're not the constable." }] },
      ],
      topics: [
        { id: 'inside', label: 'What were you doing in there?', if: { not: ['vane-admits'] }, do: [{ say: "Inspecting it! A manager inspects. The clown said the door was sticking. It isn't. I can tell you with some authority that it isn't." }] },
        {
          id: 'money',
          label: 'Where are the takings?',
          if: { not: ['cashbox'] },
          do: [{ say: "Gone! Stolen! By strangers, I dare say, with no references. I should start by turning out your own pockets. I shouldn't bother with the props. Nobody need go near the props." }],
        },
        {
          id: 'cashbox',
          label: 'We found the cash box. In your cannon.',
          if: { clues: ['cashbox'] },
          do: [{ say: 'Well! Thank heaven. I put it there for safety. The label? A Mr Smith must have... there are a great many Smiths.' }],
        },
        {
          id: 'bribe',
          label: 'What would you give us to let you go?',
          if: { not: ['vane-admits'] },
          do: [{ say: 'Now you\'re talking like show people. Fifty. Each! There\'s a train at 10:05, and you never saw me, and I never saw you, which I had already planned to say. No? A hundred. The parrot. Think about the parrot.' }],
        },
        {
          id: 'fall',
          label: 'Why did Elsa Marigold fall?',
          if: { not: ['vane-admits'] },
          do: [{ say: "She missed the net. Tragic. It was up, it was in perfect repair, it's all in my statement. I wept. There are photographs of it." }],
        },
        {
          id: 'smith',
          label: 'Who is Mr B. Smith?',
          if: { clues: ['ticket'] },
          do: [{ say: 'A cousin. On my moustache\'s side. My mother\'s side! It\'s very close in that box.' }],
        },
        {
          id: 'dark',
          label: 'Why did you keep the floor dark?',
          if: { clues: ['cue-sheet'], not: ['vane-admits'] },
          do: [{ say: 'Atmosphere. She floats, you see, if you can\'t see the ground. It\'s an effect. It was a very good effect, right up until.' }],
        },
        {
          id: 'confess',
          label: 'You sold the net, insured her, and hired us to hang for tonight.',
          if: { clues: ['no-net', 'for-money', 'scapegoats'], not: ['vane-admits'] },
          do: [
            { say: 'You lay it out in front of him: the book, the policy, the letter with your lives in it. He looks for somebody behind you to talk to. There is nobody.' },
            { clue: 'vane-admits' },
            { fx: 'gasp', at: 'cabinet' },
            { say: '"All right! There was no net. I sold it. I had the lamps kept off the floor so that nobody would look down. She was never meant to fall! The policy was only in case. And you were only in case. Can none of you understand a man making arrangements?"' },
            { flag: 'vane-said-it' },
          ],
        },
        {
          id: 'sorry',
          label: 'Is there anything you want to say to Elsa?',
          if: { clues: ['vane-admits'] },
          do: [{ say: '"Is she here?" He looks at the table, and the veil on it, and at the chair. He looks for a long time. "She used to say good morning to me," he says. "I thought it was a different woman."' }],
        },
      ],
    },

    biscuit: {
      greeting: [
        { if: { flags: ['dog-fed'] }, do: [{ say: 'Biscuit thumps his tail. As far as he is concerned, you live here now.' }] },
        { if: { items: ['sausage'] }, do: [{ say: 'Biscuit sits up. Biscuit is a very good dog. Biscuit has always been a very good dog. Biscuit can smell your pocket.' }] },
        { do: [{ say: 'A small dog in a ruff, flat on a patch of freshly dug floor. When you look at the patch, he puts a paw on it.' }] },
      ],
      topics: [
        { id: 'ears', label: 'Scratch his ears', do: [{ say: 'His back leg starts to run by itself. For a moment nobody here is accused of anything.' }] },
        { id: 'dig', label: "See what he's lying on", if: { not: ['dog-fed'] }, do: [{ say: 'He lies down harder. There is a corner of paper under him. He would trade it, his eyebrows say, but not for nothing.' }] },
        { id: 'ask', label: 'Ask him who did it', do: [{ say: 'He looks at the wire. He looks at you. He would make an excellent witness, if anybody could swear him in.' }] },
        {
          id: 'sausage',
          label: 'Offer the sausage',
          if: { items: ['sausage'] },
          do: [
            { take: 'sausage' },
            { flag: 'dog-fed' },
            { fx: 'barks' },
            { clue: 'goliath-letter' },
            { say: 'The sausage is gone before you have finished offering it. Fair is fair: he digs, sneezes, and drops a chewed envelope on your foot.' },
          ],
        },
        { id: 'trick', label: 'Ask for a trick', do: [{ say: 'He plays dead. It is a wonderful performance. It goes on slightly too long.' }] },
        { id: 'good', label: "Tell him he's a good dog", if: { flags: ['dog-fed'] }, do: [{ say: 'He knows. He kept that letter safe for a year. It was the only honest thing in the place, and it smelled of ham.' }, { fx: 'barks' }] },
      ],
    },
  },

  nudges: [
    { done: { clues: ['photo'] }, hint: 'Start with faces. Know who you are dealing with.', say: 'There is a photograph stuck in the mirror, on the vanity. Look at what she wears.', lead: 'mirror' },
    { done: { clues: ['vane-note'] }, hint: 'A man who trusts nobody writes everything down.', say: "Vane's desk. The top drawer does not lock.", lead: 'desk-top' },
    { done: { clues: ['clipping'] }, hint: 'Look up. Somebody goes where nobody follows, to read.', say: 'Jump up the crates, box to box, to the rigging platform. There is a newspaper cutting on it.', lead: 'perch' },
    { done: { flags: ['open:clock'] }, hint: "There is a minute he can't stop hearing. The newspaper heard it too.", say: 'Set the old clock to the minute she fell. The cutting says nine seventeen.', lead: 'clock' },
    { done: { clues: ['ledger'] }, hint: 'A little brass key wants a little brass keyhole.', say: "The bottom drawer of Vane's desk. Use the brass key.", lead: 'desk-bottom' },
    { done: { clues: ['no-net'] }, hint: 'Two of your papers call each other liars. You have string, use it.', say: 'On your board, tie the newspaper cutting to the account book. One says the net was up. The other sold it.' },
    { done: { clues: ['ribbons'] }, hint: 'Not everything lost is lost high up. Think about where a lion sleeps.', say: 'Crouch and crawl under the lion wagon. There is a note in the straw.', lead: 'wagon-letter' },
    { done: { flags: ['open:trunk'] }, hint: 'Sky, sun, rose, grass. Say them slowly and see colours.', say: 'The costume trunk: blue, yellow, red, green.', lead: 'trunk' },
    { done: { flags: ['open:ring'] }, hint: 'You are holding a handle. Something in here is missing one.', say: 'Put the winch handle on the winch, next to the big red curtain, and wind.', lead: 'winch' },
    { done: { clues: ['blotter'] }, hint: 'Ink remembers. Even back to front.', say: "Look at the blotter on top of Vane's desk.", lead: 'blotter' },
    { done: { flags: ['open:hatch'] }, hint: 'He sleeps behind the lion. The door is low, and it wants the name of a bird.', say: 'Crawl under the lion wagon to the hatch in the canvas. The bird in the photograph is a swallow. Spell it.', lead: 'hatch' },
    { done: { clues: ['patsies', 'ticket'] }, hint: 'You have been in his caravan. Have you been through it?', say: "In the caravan, search the pigeonholes and the suitcase. And listen to the parrot.", lead: 'pigeonholes' },
    { done: { clues: ['scapegoats'] }, hint: 'Ask yourselves why he hired you. He wrote it down twice.', say: 'On your board, tie your own contract to the carbon copy from his pigeonholes.' },
    { done: { clues: ['cue-sheet'] }, hint: 'The ring remembers that night better than any of us. Somebody kept the book.', say: 'Read the prompt desk, just inside the ring.', lead: 'cue-sheet' },
    { done: { flags: ['lights:wire'] }, hint: 'Light it the way he had it lit.', say: 'The dimmer board in the ring. Switch on lamps 2, 4 and 5, and leave the rest off.', lead: 'dimmers' },
    { done: { clues: ['music-box'] }, hint: 'There is music in with the greasepaint.', say: "Open the drawer of the vanity, under the mirror. That is Elsa's music box.", lead: 'vanity-drawer' },
    { done: { flags: ['open:steps'] }, hint: 'Her steps come down to her tune. The organ has pictures on its keys, and so has the music box.', say: 'Play the steam organ at the far end of the ring: Bear, Swallow, Lion, Swallow, Moon.', lead: 'calliope' },
    { done: { clues: ['net-hooks'] }, hint: 'Go up, and go all the way across. If you fall you will only bruise your pride.', say: 'Up the steps and along the wire. Crouch under the lanterns half way. The hooks are on the far platform.', lead: 'net-hooks' },
    { done: { clues: ['policy'] }, hint: 'A steel key, hidden from cowards. What does he keep that needs steel?', say: "The strongbox in Vane's caravan. Use the steel key.", lead: 'strongbox' },
    { done: { clues: ['for-money'] }, hint: 'Look at the dates. The 12th, the 13th, the 14th.', say: 'On your board, tie the insurance policy to the account book.' },
    { done: { flags: ['got:sausage'] }, hint: 'There is a witness in the ring who works for food.', say: 'Take the last sausage from the cart by the ring entrance.', lead: 'sausage-cart' },
    { done: { clues: ['goliath-letter'] }, hint: 'You have a sausage. He has a secret. Do business.', say: 'Give the sausage to Biscuit, the dog beside the ring.', lead: 'sausage-cart' },
    { done: { clues: ['goliath-truth'] }, hint: 'A big man has been waiting a year for somebody to ask.', say: 'Talk to Goliath, by the exit, about his letter.', lead: 'exit' },
    { done: { clues: ['he-knew'] }, hint: 'Who told them to keep the floor dark? And who was told to keep quiet?', say: "On your board, tie the cue sheet to Goliath's letter." },
    { done: { clues: ['wheels'] }, hint: 'Not every secret in this tent sits on top of a table.', say: "Crouch in front of the fortune teller's table and lift the cloth.", lead: 'under-table' },
    { done: { clues: ['zora-is-elsa'] }, hint: 'You have seen that bird twice.', say: 'On your board, tie what was under the fortune teller\'s table to the troupe photograph. The same silver swallow.' },
    { done: { clues: ['zora-truth'] }, hint: 'Somebody here would like to be called by her own name.', say: 'Go to the fortune teller and tell her that you know who she is.', lead: 'under-table' },
    { done: { flags: ['open:cabinet'] }, hint: 'That thumping has gone on long enough.', say: 'Put the handle on the vanishing cabinet and open it.', lead: 'cabinet' },
    { done: { clues: ['cashbox'] }, hint: 'Where would you hide money if you wanted nobody to put an arm in after it?', say: 'The cannon, in the ring. Stand on the drum and reach down the barrel.', lead: 'cannon' },
    { done: { clues: ['vane-admits'] }, hint: 'He will lie until there is no room left to lie in.', say: 'Face Vane with all of it: no net, the insurance, and why you were hired.', lead: 'cabinet' },
    { done: { clues: ['pip-admits'] }, hint: 'White paint, at shoulder height. Who in this tent is made of white paint?', say: 'Ask Pip about it. Pip has been dying to tell somebody.', lead: 'mirror' },
    { done: { clues: ['the-trap'] }, hint: 'One pushed. One chose the hour. Tie them together.', say: "On your board, tie Pip's confession to what Elsa told you." },
    { done: { flags: ['open:exit'] }, hint: 'You have all of it. Now say it, to somebody who writes slowly.', say: 'Give your statement at the exit. Put a card behind every line.', lead: 'exit' },
  ],

  locks: {
    clock: {
      kind: 'clock',
      title: 'The stopped clock',
      prompt: 'The hands move freely. Something behind the face is waiting for one particular minute.',
      answer: '9:17',
      knows: ['clipping', 'vane-note'],
      hunch: 'Something behind the face stirs, and settles. You may be right, but you could not say why that minute. Find out what he was hearing.',
      onSolve: [{ flag: 'open:clock' }, { give: 'brass-key' }],
      solved: 'A click behind the face. A small brass key drops into your hand, and the clock begins to tick.',
      refused: 'The hands settle. Nothing gives.',
    },
    trunk: {
      kind: 'colors',
      title: 'The costume trunk',
      prompt: 'Four painted dials in a row, left to right. Each one turns through six colours.',
      choices: ['red', 'blue', 'yellow', 'green', 'purple', 'white'],
      answer: ['blue', 'yellow', 'red', 'green'],
      knows: ['ribbons'],
      hunch: 'The hasp twitches. That was a lucky guess, and this trunk does not believe in luck. Somebody wrote the order down.',
      onSolve: [{ flag: 'open:trunk' }, { clue: 'hospital-letter' }, { give: 'winch-handle' }],
      solved: 'The hasp springs. Between the costumes lie a letter and an iron handle, wrapped in spangles.',
      refused: 'The hasp holds fast.',
    },
    hatch: {
      kind: 'word',
      title: 'The hatch in the canvas',
      prompt: 'A low door, bolted on the other side. Seven brass wheels, each with the whole alphabet on it.',
      answer: 'SWALLOW',
      knows: ['blotter', 'photo'],
      hunch: 'One bolt slides, and stops. It might be the right word. But whose bird, and who says it is the word? Find that out first.',
      onSolve: [{ flag: 'open:hatch' }],
      solved: 'Seven wheels, seven small clicks. The hatch swings in, and warm air comes out, smelling of lamp oil and parrot.',
      refused: 'The wheels turn. The bolts do not.',
    },
    dimmers: {
      kind: 'switches',
      title: 'The dimmer board',
      prompt: 'Six big levers. A brass plate: "WIRE SETTINGS ONLY. The board trips if the lamps do not match the cue."',
      labels: ['Lamp 1', 'Lamp 2', 'Lamp 3', 'Lamp 4', 'Lamp 5', 'Lamp 6'],
      answer: [false, true, false, true, true, false],
      knows: ['cue-sheet'],
      hunch: 'The board hums, thinks about it, and trips. There is a cue for this. Somebody will have kept the book.',
      gentle: true,
      // `up:` lifts the levers of the board.
      onSolve: [{ flag: 'up:2' }, { flag: 'up:4' }, { flag: 'up:5' }, { flag: 'lights:wire' }, { fx: 'power', at: 'dimmers' }, { announce: 'Three lamps blaze up in the roof of the Big Top, on nothing but a wire. Somewhere at the back, an organ draws a breath.' }],
      solved: 'Clunk, clunk, clunk. The wire jumps out of the dark, so bright that you cannot tell what is under it. That is just how he wanted it.',
      refused: 'The board trips. Every lever falls back to off.',
    },
    calliope: {
      kind: 'tune',
      title: 'The steam organ',
      prompt: 'Eight brass keys, each with a picture. A card on the music stand: "FIVE NOTES. She walks on the last one."',
      keys: ['Bear', 'Horse', 'Lion', 'Moon', 'Seal', 'Star', 'Sun', 'Swallow'],
      answer: ENTRANCE,
      knows: ['music-box'],
      hunch: 'The organ coughs. It sounded right, but nobody here has told you what her tune was. Somebody must have kept it.',
      gentle: true,
      onSolve: [
        { flag: 'open:steps' },
        { fx: 'creak', at: 'hoist' },
        { fx: 'clang', at: 'hoist' },
        { announce: 'The organ plays five notes, loud enough for the next village. Under the roof the ropes start to run, and the steps to the high wire come down.' },
      ],
      solved: 'Steam, brass, and five notes that have not been heard here for a year. The steps are coming down.',
      refused: 'The organ hoots like an owl in a bucket. That is not her tune.',
    },
    statement: {
      kind: 'statement',
      title: 'Your statement',
      prompt: 'Goliath licks his pencil. "Six lines. For each one, tell me what happened, and show me the card that proves it. I don\'t write down guesses."',
      knows: ['vane-found'],
      questions: [
        {
          q: "Who took tonight's takings?",
          options: ['Pip the clown', 'Goliath the strongman', 'Madame Zora', 'Barnaby Vane', 'R. Dunmore, ship chandler'],
          accept: { 3: ['ticket', 'cashbox', 'scapegoats'] },
        },
        {
          q: 'Why did nothing catch Elsa Marigold?',
          options: ['She missed the net', 'The net was rotten', 'The net had been sold', 'Somebody cut the ropes'],
          accept: { 2: ['no-net', 'ledger', 'net-hooks'] },
        },
        {
          q: 'Did Vane know that, when he sent her up?',
          options: [
            'No. Nobody told him until after',
            'Yes. He kept the floor dark and the rigger quiet',
            'No. Goliath hid it from him',
            'Yes. Elsa and he had planned it together',
          ],
          accept: { 1: ['he-knew', 'goliath-truth', 'goliath-letter'] },
        },
        {
          q: 'What did he get out of it?',
          options: ['Nothing. It ruined him', '300, from the front rows', '900, from the insurance', 'A better act for the next season'],
          accept: { 2: ['for-money', 'policy'] },
        },
        {
          q: 'Why did he hire you?',
          options: ['He was short of hands', 'To guard the money', 'To take the blame', 'Pip asked him to'],
          accept: { 2: ['scapegoats', 'patsies'] },
        },
        {
          q: 'And who shut Vane in the cabinet? (Goliath is looking at the ceiling. This one is yours to choose.)',
          options: ['Goliath did', 'Pip and Elsa did', 'He hid there himself', 'Dunmore did'],
          accept: { 1: ['the-trap', 'pip-admits'], 2: ['vane-found'] },
          raises: { 1: 'told-all', 2: 'kept-secret' },
        },
      ],
      onSolve: [
        { flag: 'open:exit' },
        { fx: 'unlock', at: 'exit' },
        { announce: '"That\'s it, then. That\'s all of it." He starts on the knots. "Out you go. Everybody. Mind the ropes."', who: 'Goliath' },
      ],
      solved: '"Well," says Goliath. He reads it through twice, folds it, and puts it inside his shirt. Then he starts to unlace the flap.',
      refused: '"That\'s not a story, that\'s a guess," says Goliath, and rubs it out. "Some of it won\'t stand up."',
    },
  },

  derived: [
    {
      if: { clues: ['zora-is-elsa', 'no-net'] },
      do: [{ announce: 'Across the tent, beads rattle. Madame Zora has put down her cards and turned to look at you.' }],
    },
    {
      if: { clues: ['no-net', 'for-money', 'scapegoats'], flags: ['open:cabinet'] },
      do: [{ announce: "What's that you've got there? What have they got there? I want a lawyer!", who: 'Barnaby Vane' }],
    },
  ],

  events: [
    // Late enough that everybody has read the first page.
    { at: 40, do: [[{ announce: "Stay put, please. The constable's been sent for. It's a long way, and he's only got the bicycle.", who: 'Goliath' }]] },
    {
      every: 70,
      if: { not: ['open:cabinet'] },
      do: [
        [{ fx: 'thump', at: 'cabinet' }],
        [{ fx: 'thump', at: 'cabinet' }],
        [{ fx: 'thump', at: 'cabinet' }, { announce: 'Three thumps, and something that might be a word.' }],
        [{ fx: 'thump', at: 'cabinet' }, { announce: 'Old wood. It settles.', who: 'Madame Zora' }],
        [{ fx: 'thump', at: 'cabinet' }, { announce: 'Mice! Big ones! With opinions!', who: 'Pip' }],
      ],
    },
    { every: 260, do: [[{ fx: 'whistle' }], [{ fx: 'whistle' }, { announce: 'A train whistles, a long way down the valley.' }]] },
    {
      every: 110,
      if: { flags: ['open:ring'], not: ['open:exit'] },
      do: [[{ fx: 'creak', at: 'trapeze-rope' }], [{ fx: 'creak', at: 'net-hooks' }], [{ fx: 'creak', at: 'bleachers' }]],
    },
    {
      every: 95,
      if: { flags: ['open:hatch'], not: ['open:exit'] },
      do: [
        [{ fx: 'parrot', at: 'parrot' }],
        [{ fx: 'parrot', at: 'parrot' }, { announce: 'Never saw them before tonight!', who: 'The parrot' }],
        [{ fx: 'parrot', at: 'parrot' }, { announce: 'All aboard! All aboard!', who: 'The parrot' }],
      ],
    },
    { after: { flag: 'open:ring', seconds: 25 }, do: [[{ announce: "That's the ring. Nobody's been in the ring for a year. Leave the lantern lit, will you? The little one.", who: 'Goliath' }]] },
    // Late enough that it does not run ahead of his own words.
    { after: { flag: 'vane-said-it', seconds: 14 }, do: [[{ announce: 'A voice carries right across the tent: "There was no net. I sold it."' }]] },
    { after: { flag: 'open:cabinet', seconds: 40 }, if: { not: ['open:exit'] }, do: [[{ announce: 'I can hear him from here. Is he hurt? I only want to know if I should be sorry.', who: 'Goliath' }]] },
    { left: 25 * 60, if: { not: ['open:exit'] }, do: [[{ fx: 'whistle' }, { announce: "There's a lamp on the top road. That'll be the constable. He walks the hills.", who: 'Goliath' }]] },
    { left: 10 * 60, if: { not: ['open:exit'] }, do: [[{ announce: "He's at the bridge. Ten minutes. If you've got something to say, get it straight.", who: 'Goliath' }]] },
    { left: 3 * 60, if: { not: ['open:exit'] }, do: [[{ fx: 'bell' }, { announce: "That's his bell, in the lane. I'll have to open to him. I'd sooner open to you.", who: 'Goliath' }]] },
  ],

  won: [
    {
      if: { flags: ['told-all'] },
      title: 'All of it',
      paragraphs: [
        'The constable props his bicycle on the fence and reads Goliath\'s six lines by the light of the lantern. Then he reads them again, and takes off his helmet.',
        'Vane goes first, in handcuffs, still explaining. He passes the chair. Elsa says good morning to him, as she did every day for a month, and this time he hears who it is.',
        '"And you two shut a man in a box for the best part of an hour," the constable says. Pip holds out his wrists. Elsa holds out hers. The constable looks at them for some time. "I shall have to write that down," he says. "I shall say the door was sticking."',
        'There is a hearing in the spring. Everybody tells the truth at it, which takes four days. The insurance company wants its nine hundred back, and the papers want Elsa, on the front page, under her own name.',
        'The 10:05 leaves without Mr Smith. You stand in the lane and listen to it go. Behind you, for the first time in a year, somebody has turned on every lamp in the Big Top, and the floor is as bright as day.',
      ],
    },
    {
      title: 'A kindness',
      paragraphs: [
        'The constable reads Goliath\'s six lines by the light of the lantern. At the last one he stops. "He hid in there himself?" Goliath looks at the moon. "That\'s what it says," says Goliath.',
        'It is enough. The cash box, the book, the policy, the ticket for Mr Smith: a man like that would hide anywhere. Vane shouts about a clown all the way down the lane, and nobody believes a word. He has used up all his words.',
        'Nobody asks about the fortune teller. In the morning her table is folded and the van is gone from the end of the field, and Pip has gone with it, and so has the dog.',
        'At Christmas a parcel reaches each of you. Inside is a paper lantern, very small, with your name painted where only a wire walker would see it. There is no letter. There is a drawing of a bird.',
        'You never tell anybody. Now and then, on the 14th of October, you leave a light on over the floor.',
      ],
    },
  ],
  lost: [
    {
      if: { clues: ['vane-found'], not: ['vane-admits'] },
      title: 'His word against yours',
      paragraphs: [
        'The constable ducks under the canvas, and Barnaby Vane is on his feet before anybody can speak. "Never saw them before tonight, constable," he says. He says it very sadly.',
        'You have half of it. You try to tell it all at once. It is not written down, and the constable believes what is written down.',
        'From the back of the cart you see the fortune teller lower her veil again. The 10:05 leaves on time.',
      ],
    },
    {
      if: { clues: ['vane-admits'] },
      title: 'Nearly',
      paragraphs: [
        'You heard him say it. So did the whole tent. But the constable arrives with his notebook open, and by then Vane has his hat on and his voice back, and it was a joke, constable, show people will have their joke.',
        'Goliath stands there with a pencil and six empty lines. "They were just going to tell me," he says.',
        'You are out in a week. Vane has been out since the 10:05.',
      ],
    },
    {
      title: 'The constable is here',
      paragraphs: [
        'A bicycle bell, and boots on the boards. Goliath tells the constable about the new hands, because it is true, and nobody thinks to ask who is thumping inside the vanishing cabinet.',
        'You spend the night in the cells. There is one small window, high up, just as the cards said. There is bread.',
        'Somebody lets the ringmaster out at midnight. He is very sorry to hear about you. He never saw you before tonight.',
      ],
    },
  ],
};
