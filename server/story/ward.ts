import type { Cond, Effect, Lock, Rule, Story, Topic } from './types.ts';

/** The three drawers with somebody in them, and the tag on each. */
const tags: Record<number, string> = {
  2: 'A shape under a sheet. The toe tag, in the same hand as the charts: LOWE, E. Received 2 November.',
  6: 'A shape under a sheet, broad in the shoulder. Toe tag: MARSH, W. Received 8 November.',
  7: 'A shape under a sheet. Hardly any weight on the runners. Toe tag: DUNNE, J. Received 11 November.',
};
const tagFlags = Object.keys(tags).map((n) => `tag-${n}`);

const empties: Record<number, [first: string, later: string]> = {
  1: ['Empty, and very cold.', 'Empty. Your fingerprints are still on the steel, and somebody else\'s.'],
  3: ['Empty. The tray has been wiped, and wiped again.', 'Still empty.'],
  4: ['Empty. A blank toe tag lies on the tray, already tied into a loop.', 'The tag has turned over. BELL, T. No date yet.'],
  5: ['Empty. A folded sheet, ready.', 'The sheet has been unfolded.'],
  8: ['Empty. The runners have been oiled. They make no sound at all.', 'Still empty.'],
  9: ['Empty. It smells of carbolic, and faintly of oranges.', 'Still empty. The oranges have gone.'],
};

function drawer(n: number): Rule[] {
  const tag = tags[n];
  const [first, later] = empties[n] ?? ['', ''];
  return [
    { if: { flags: [`open:morgue-${n}`] }, do: [{ say: tag ?? later }] },
    {
      if: { flags: ['got:morgue-key'] },
      do: [
        { flag: `open:morgue-${n}` },
        ...(tag ? [{ flag: `tag-${n}` }, { fx: 'chill' }] : []),
        { say: tag ?? first },
      ],
    },
    { do: [{ say: 'Locked. There is one keyhole at the top of the cabinet for all nine.' }] },
  ];
}

/** One line the first time, another after that. `flag` remembers it, for the whole team. */
function twice(id: string, first: string, later: string, ...extra: Effect[]): Rule[] {
  return [
    { if: { flags: [`seen:${id}`] }, do: [{ say: later }] },
    { do: [{ flag: `seen:${id}` }, ...extra, { say: first }] },
  ];
}

/** A thing that gives a clue the first time and only a remark later. */
function find(clue: string, first: string, later: string, ...extra: Effect[]): Rule[] {
  return [
    { if: { clues: [clue] }, do: [{ say: later }] },
    { do: [{ clue }, ...extra, { say: first }] },
  ];
}

const BELONGINGS = ['A tortoiseshell comb', 'A railway watch, still going', 'A worn novel, a hairpin keeping the page'];

/** A bed with somebody missing from it. */
function emptyBed(n: number, laid: string, at: string, waiting: string, later: string): Rule[] {
  return [
    { if: { flags: [laid] }, do: [{ say: later }] },
    { if: { items: ['belongings'] }, do: [{ lock: `bed-${n}` }] },
    { do: [{ say: `${waiting} Something ought to be lying ${at}.` }] },
  ];
}

function bedLock(n: number, chart: string, answer: number, laid: string, solved: string, hint: string): Lock {
  return {
    kind: 'pick',
    title: `Bed ${n}`,
    prompt: `The blanket is turned down for somebody. ${hint} Which of the three do you lay on the pillow?`,
    options: BELONGINGS,
    answer,
    knows: [chart, 'admissions'],
    hunch: 'It feels right in your hand, but you are guessing. Find out who slept here, and what the hospital wrote down when they came in.',
    onSolve: [{ flag: laid }, { fx: 'agnes', at: `bed-${n}` }],
    solved,
    refused: 'The pillow stays cold. You take it back before anybody can be hurt by it.',
  };
}
const NOT_NIGHT: Cond = { not: ['night'] };
const topic = (id: string, label: string, say: string, cond?: Cond, ...extra: Effect[]): Topic => ({
  id, label, ...(cond && { if: cond }), do: [{ say }, ...extra],
});

export const ward: Story = {
  id: 'ward',
  title: 'Ward Nine',
  synopsis:
    "St Orsola's Sanatorium burned on the night of 14 November 1962. The county's report is one page long: a patient " +
    'on Ward Nine started the fire and died in it. Sixty years later a letter reached you, in a neat old-fashioned ' +
    'hand, signed A.M. It asked you to come on the anniversary, after dark. Ward Nine is not burned. The beds are ' +
    'made. The door has closed behind you, and your torches will not last.',
  minutes: 50,
  start: ['invitation'],

  clues: {
    invitation: {
      style: 'letter',
      title: 'The letter that brought you here',
      text: '"Come on the fourteenth, after dark. I have kept the ward ready. Please write it down properly this time. A.M."',
    },
    'chart-lowe': { style: 'report', title: 'Chart, bed 3', text: 'LOWE, Edith. Nightly draught, Dr S. Harrow. 2 November: transferred to Ashford.' },
    'chart-marsh': { style: 'report', title: 'Chart, bed 6', text: 'MARSH, Walter. Nightly draught, Dr S. Harrow. 8 November: transferred to Ashford.' },
    'chart-dunne': { style: 'report', title: 'Chart, bed 1', text: 'DUNNE, June. Nightly draught, Dr S. Harrow. 11 November: transferred to Ashford.' },
    'chart-bell': {
      style: 'report',
      title: 'Chart, bed 4',
      text: 'BELL, Thomas. Refuses the draught. Restraints, both wrists, from 22:00 every night. No personal effects permitted.',
    },
    thomas: {
      style: 'voice',
      title: 'The man under bed 4',
      text: '"Strapped at ten, same as every night. Doctor came by after, with lamp oil on his cuffs. Then Nurse, banging, banging on the linen room door. I got one hand loose."',
    },
    telegram: { style: 'note', title: 'Telegram', text: 'COUNTY HEALTH INSPECTOR ATTENDS ST ORSOLA FIFTEENTH NOVEMBER STOP HAVE ALL REGISTERS READY STOP' },
    logbook: {
      style: 'letter',
      title: 'The night book, last page',
      text: '"I have changed the number on the draught cupboard. It is now the day he is most afraid of: the day, then the month. A. Moreau, night sister."',
    },
    somnal: {
      style: 'object',
      title: 'In the draught cupboard',
      text: 'Brown bottles labelled SOMNAL. Trial batch, not for sale. Every dose is initialled S.H.',
    },
    'fire-report': {
      style: 'report',
      title: 'County Fire Brigade sheet',
      text: 'Alarm received 02:40 from the night porter. Fire already a quarter of an hour old. Seat of fire: the records office, not Ward Nine. Ward door found locked from outside.',
    },
    morgue: {
      style: 'object',
      title: 'Three tags',
      text: 'Lowe, Marsh and Dunne are in the mortuary. They are tagged the 2nd, the 8th and the 11th of November, the very days their charts say they left for Ashford.',
    },
    films: {
      style: 'photo',
      title: 'Film on the lightbox',
      text: 'Ribs and spine, stamped POST MORTEM, ST ORSOLA. Name: E. Lowe. Dated 5 November, three days after her transfer.',
    },
    'porter-card': {
      style: 'note',
      title: "The porter's card",
      text: '"Breakers. She\'ll carry four and no more. Office and telephone stay up, doctor\'s orders. The mortuary must have its cold. The ward lamps and the treatment room trip each other, and he wants the treatment room. Pell."',
    },
    'porter-call': {
      style: 'voice',
      title: 'A voice on the telephone',
      text: '"Brigade? Pell, porter, St Orsola\'s. There\'s a fire. ... No. No, a while now. He told me to wait. Count a quarter hour, he said, then ring. ... The doctor. Who else would I mean?"',
    },
    admissions: {
      style: 'ledger',
      title: 'Admission cards',
      text: 'LOWE, Edith, 71. Hair to her waist, brushes it herself, will not be helped. MARSH, Walter, 58. Railway signalman. Asks the time, though he always knows it. DUNNE, June, 23. Reads aloud to the ward, the same novel every month, and will not say how it ends.',
    },
    edith: {
      style: 'voice',
      title: 'Edith Lowe',
      text: '"He held my wrist and counted my pulse while it stopped. He was pleased with the number. He told me so."',
    },
    walter: {
      style: 'voice',
      title: 'Walter Marsh',
      text: '"I heard him at the typewriter. T, R, A, N. He typed \'transferred\' while I was still breathing. I have good ears. You need them in a signal box."',
    },
    june: {
      style: 'voice',
      title: 'June Dunne',
      text: '"He talks to his machine at night. You can hear him through the grate where they keep the cold drawers. The air gets into his office, even when we can\'t."',
    },
    recording: {
      style: 'voice',
      title: "Dr Harrow's dictation",
      text: '"Nurse Moreau has been copying my register. Dates and doses. The inspector comes on Thursday. The linen room has a good lock. Its key stays where I keep my patients: by their beds, in the order they left me."',
    },
    agreement: {
      style: 'letter',
      title: 'Corvane Laboratories, private',
      text: '"To Dr S. Harrow. For each completed course of the preparation: 50. On conclusion, if no adverse events are recorded: a further 500. We need hardly add that we do not wish to be told of any."',
    },
    matchbox: {
      style: 'object',
      title: "From Harrow's safe",
      text: 'A matchbox with an evidence tag in Harrow\'s hand: "Recovered from T. Bell." The tag is dated 13 November. The fire was on the 14th.',
    },
    register: {
      style: 'ledger',
      title: "Agnes Moreau's register",
      text: 'Every dose, every name, every date, all in the same neat hand. The last line: "He has seen me. If this is found: Thomas Bell refused every dose and has harmed no one."',
    },
    handle: {
      style: 'object',
      title: 'An evidence label, never sent',
      text: 'A brass door handle with the print of a hand burnt into it. The label: "Linen room door, corridor side. Found in the grip of the deceased Bell. Left strap still on. NOT TO BE FORWARDED. S.H."',
    },

    'the-writer': {
      style: 'insight',
      title: 'A.M. is Agnes Moreau',
      text: 'The hand that wrote your letter also wrote the night book. Agnes Moreau asked you here. She has been dead for sixty years.',
    },
    'never-left': {
      style: 'insight',
      title: 'Nobody was transferred',
      text: 'Nobody went to Ashford. They were carried forty steps, through one door, and put away.',
    },
    'the-trial': {
      style: 'insight',
      title: 'It was never medicine',
      text: 'Harrow was paid for every patient who finished the course, and paid ten times that to say nobody had died of it.',
    },
    'held-back': {
      style: 'insight',
      title: 'The alarm was told to wait',
      text: 'The porter saw the fire and stood by the telephone for a quarter of an hour, because the doctor had ordered him to.',
    },
    framed: {
      style: 'insight',
      title: 'Thomas had no matches',
      text: 'Harrow had the evidence ready a day before there was a fire, against a man who was strapped to his bed by both wrists.',
    },
    'the-motive': {
      style: 'insight',
      title: 'Why it had to be that night',
      text: 'The inspector was due in the morning. Harrow burned the proof, and locked up the nurse who held the only copy.',
    },
    'the-hand': {
      style: 'insight',
      title: 'What he did with one free hand',
      text: 'Thomas got one hand loose. He did not go to the way out. He went to the locked door, because somebody was knocking on it.',
    },
  },

  insights: [
    { clue: 'the-writer', pairs: [['invitation', 'logbook'], ['invitation', 'register']], do: [{ fx: 'agnes' }] },
    { clue: 'never-left', pairs: [['morgue', 'chart-lowe'], ['morgue', 'chart-marsh'], ['morgue', 'chart-dunne'], ['films', 'chart-lowe']] },
    { clue: 'the-trial', pairs: [['somnal', 'agreement'], ['agreement', 'morgue']] },
    { clue: 'held-back', pairs: [['porter-call', 'fire-report']] },
    { clue: 'framed', pairs: [['matchbox', 'fire-report'], ['matchbox', 'chart-bell']] },
    { clue: 'the-motive', pairs: [['register', 'telegram'], ['recording', 'telegram']] },
    { clue: 'the-hand', pairs: [['handle', 'thomas'], ['handle', 'chart-bell']] },
  ],

  items: {
    spoon: { name: 'Bent spoon', text: 'The handle has been worn flat, a little every night. It would turn a screw.' },
    'morgue-key': { name: 'Mortuary key', text: 'Small, and colder than the room. One key for nine drawers.' },
    fuse: { name: 'Ceramic fuse', text: 'Heavy, for a big circuit. It was hidden behind the clock face.' },
    belongings: {
      name: 'Three belongings',
      text: 'A tortoiseshell comb, a railway watch and a worn novel, in a basket marked TO BE BURNED. They belong beside three of the beds.',
    },
    'linen-key': { name: 'Linen room key', text: 'It has a paper tag: "Not to be opened."' },
  },

  use: {
    'chart-1': find('chart-dunne', 'The ink is still wet.', 'June Dunne. Transferred on the 11th. The ink will not dry.'),
    'chart-3': find('chart-lowe', 'The chart swings on its hook, as if somebody had just let go of it.', 'Edith Lowe. Transferred on the 2nd.'),
    'chart-4': find('chart-bell', 'REFUSES has been underlined twice, hard enough to tear the paper.', 'Thomas Bell. No personal effects. Not even a comb.'),
    'chart-6': find('chart-marsh', 'The page is stiff with age.', 'Walter Marsh. Transferred on the 8th.'),

    'bed-1': emptyBed(1, 'laid:dunne', 'open beside it', 'Slept in, and made again by somebody careful. The pillow is propped up for reading.', 'The novel lies open on the blanket. The page has moved on since you left it there.'),
    'bed-2': [
      { if: { flags: ['night'] }, do: [{ say: 'There is a shape in the ash on the pillow now. It is about your size.' }] },
      ...twice('bed-2', 'Made so tightly you could not slide a hand in. Nobody has a name here. The card says RESERVED.', 'RESERVED. There are more cards tucked behind it, one for each of you.', { fx: 'chill' }),
    ],
    'bed-3': emptyBed(3, 'laid:lowe', 'on it', 'One long white hair on the pillow, laid out straight.', 'The comb is on the pillow, with one white hair in it. The sheet is warm.'),
    'bed-4': [
      { if: { clues: ['thomas'] }, do: [{ say: 'One strap is still buckled at its last hole. The other has been pulled clean out of its stitching.' }] },
      { do: [{ say: 'Leather straps, bolted to the frame. The leather is dark where a wrist would go. Underneath, something breathes in.' }, { fx: 'chill' }] },
    ],
    'bed-5': [
      { if: { flags: ['power'] }, do: [{ say: 'The dent in the pillow is deeper than it was, and the blanket has been turned down. He keeps this one for whoever he finds standing.' }] },
      ...twice('bed-5', 'An empty bed. There is a dent in the pillow, and it fills out slowly while you look.', 'The pillow is smooth again. You did not smooth it.'),
    ],
    'bed-6': emptyBed(6, 'laid:marsh', 'by the pillow', 'The mattress dips on one side, where a heavy man always sat to do up his boots. Nothing on this bed tells the time.', 'The watch ticks on the pillow. It is the only thing on the ward that is right.'),

    'under-1': [
      { if: { flags: ['got:spoon'] }, do: [{ say: 'Only dust now, and forty short scratches where somebody counted the nights.' }] },
      { do: [{ give: 'spoon' }, { say: 'A spoon, its handle bent flat. Somebody has been turning screws with it, a little every night.' }] },
    ],
    'desk-drawer': find('telegram', 'Under the hairpins and a bag of mint humbugs: a telegram.', 'Hairpins and humbugs. You leave them where she likes them.'),
    logbook: find('logbook', 'Every night is written up in the same neat hand. The last page was written in a hurry.', 'You turn the page after the last one. Your own names are on it, and the time you came in.'),
    telephone: [
      { if: { flags: ['power'], clues: ['porter-call'] }, do: [{ say: 'The line is open. Somebody is counting under his breath. "Eight hundred and one. Eight hundred and two."' }] },
      {
        if: { flags: ['power'] },
        do: [{ fx: 'recording', at: 'telephone' }, { clue: 'porter-call' }, { say: 'It stops in the middle of a ring. A man, close to the mouthpiece: "Brigade? Pell, porter, St Orsola\'s. There\'s a fire. ... No. No, a while now. He told me to wait. Count a quarter hour, he said, then ring. ... The doctor. Who else would I mean?"' }],
      },
      { do: [{ say: 'Dead. Not even a hum. But the receiver is warm, as if somebody had just put it down.' }] },
    ],
    radio: [
      { if: { flags: ['night'] }, do: [{ say: '"... and now the closing headlines. St Orsola\'s Sanatorium. One dead. Two dead. We will repeat the names until somebody writes them down."' }, { fx: 'whisper' }] },
      { if: { flags: ['power'] }, do: [{ say: 'It warms up on its own. A dance band, a long way down. When you lean closer, the band stops playing.' }] },
      { do: [{ say: 'A little wireless, turned to the wall. Dead.' }] },
    ],
    cupboard: [
      { if: { flags: ['open:cabinet'] }, do: [{ say: 'Bottles, rows of them. Three have a black line drawn across the label.' }] },
      { do: [{ lock: 'cupboard' }] },
    ],
    noticeboard: [
      { if: { flags: ['night'] }, do: [{ say: 'Every notice has been turned to face the wall except one. IN CASE OF FIRE THE WARD DOOR WILL BE OPENED BY THE DOCTOR ON DUTY.' }] },
      ...twice('noticeboard', '"Visitors are reminded that Ward Nine has no visitors." Below it, a rota. Harrow has every night this month. So has Moreau.', 'A drawing pin holds up a square of newer paper: "Night round at any hour. Patients found standing will be put to bed. S.H."'),
    ],
    clock: [
      { if: { flags: ['open:clock'] }, do: [{ say: 'The face hangs open. It is ticking, a little too slowly.' }] },
      { do: [{ lock: 'clock' }] },
    ],
    writing: [
      { if: { flags: ['night'] }, do: [{ say: 'He wrote it down. The paint has begun to run upwards.' }] },
      ...twice('writing', 'HE WROTE IT DOWN. It has been scrubbed at, many times. It is not paint.', 'It is wet again. Under the first line somebody has started a second: AND SO DID I.', { fx: 'whisper', at: 'writing' }),
    ],
    'wardrobe-top': find('fire-report', 'A typed sheet, scorched down one side. Somebody short could never have seen it up here.', 'Dust, and the clean square where the sheet lay.'),
    cloaks: twice('cloaks', 'Two navy cloaks with red linings. In one pocket: a tram ticket for the morning of 15 November 1962, never punched.', 'One of the cloaks is damp at the hem, as if it had just come in from the rain. The ticket is still in the pocket.'),
    gurney: [
      { if: { flags: ['rounds'] }, do: [{ say: 'The straps have been undone and laid open, one to each side. It would take a tall person now.' }] },
      ...twice('gurney', 'A trolley with a rubber sheet. It has been left where a person could climb on it.', 'One wheel is turning, slowly. You are standing on nothing that would push it.'),
    ],
    fusebox: [
      { if: { flags: ['power'] }, do: [{ say: 'Four breakers up. The fuse hums, and the box is hot enough to smell.' }] },
      { if: { flags: ['fuse-in'] }, do: [{ lock: 'breakers' }] },
      { if: { items: ['fuse'] }, do: [{ take: 'fuse' }, { flag: 'fuse-in' }, { fx: 'clang', at: 'fusebox' }, { say: 'The fuse seats with a spit of blue. Under it, a row of six breakers, all down.' }, { lock: 'breakers' }] },
      { do: [{ say: 'Six dead breakers, and one porcelain holder with nothing in it. Somebody has taken the main fuse away. The ward lamps are living on an old battery, and not living well.' }] },
    ],
    'porter-card': find('porter-card', 'A dirty card on a nail, in thick pencil.', 'Four and no more. He has underlined "no more".'),
    'screen-3': [
      { if: { flags: ['laid:lowe'] }, do: [{ say: 'Behind the screen, somebody is humming and brushing out her hair.' }] },
      ...twice('screen-3', 'You look round the edge. Nothing. The cloth keeps the outline of a tall man for a moment longer than it should.', 'There are two small holes in the cloth, at the height of a man\'s eyes.', { fx: 'gasp', at: 'screen-3' }),
    ],
    'screen-4': twice('screen-4', 'They wheel these round a bed when they do not want the others to see. This one is on casters, and the casters have worn a groove in the floor.', 'The groove goes from bed 4 to the white door, and back.'),
    'iv-stand': [
      { if: { flags: ['power'] }, do: [{ say: 'It has started to drip. There is no needle on the end of it, and no puddle on the floor.' }, { fx: 'drip', at: 'iv-stand' }] },
      { do: [{ say: 'An empty bottle on a hook. The label says 2 November, 21:00, and a number: 41.' }] },
    ],
    radiator: [
      { if: { flags: ['night'] }, do: [{ say: 'Too hot to touch. The paint is coming up in blisters.' }] },
      ...twice('radiator', 'Stone cold. Something in the pipes knocks twice, then waits.', 'It knocks twice and waits. You knock twice. Far away in the building, somebody starts to cry with relief.', { fx: 'thump', at: 'radiator' }),
    ],
    'window-west': [
      { if: { flags: ['night'] }, do: [{ say: 'Orange, from edge to edge. People stand on the lawn in rows, in nightclothes, watching.' }] },
      ...twice('window-west', 'Bars, and a lawn with no footprints on it. The moon is full. When you came in, there was no moon.', 'Somebody is standing on the lawn. When you wipe the glass, the smear is on the inside, and it was him.'),
    ],
    'window-east': [
      { if: { flags: ['night'] }, do: [{ say: 'The fire engine is at the gate with its lamps off. Nobody gets down. They are waiting to be told that it is late enough.' }] },
      ...twice('window-east', 'The road, the gate, and your car with its doors open. The ivy has grown right over it.', 'The car has gone. So has the road.'),
    ],
    'drugs-trolley': twice('drugs-trolley', 'Six little paper cups in a row, each with a bed number. Five are empty. Number four is full, and has a skin of dust on it.', 'There are more cups than there were. The new ones have no numbers. They have been filled.', { fx: 'chill' }),
    wheelchair: twice('wheelchair', 'A wicker and iron chair, facing the corner. The blanket on the seat has been folded by somebody who was taught how.', 'You turned it to face the room. It is facing the corner.'),
    'wheelchair-moved': [
      { if: { flags: ['night'] }, do: [{ say: 'The blanket has been thrown off. Whoever it was, they are ahead of you.' }] },
      { do: [{ say: 'It was at the other end of the ward. Now it is waiting at the door, brake on, like somebody who was told they could go home.' }, { fx: 'chill' }] },
    ],
    'treatment-door': [
      { if: { flags: ['fuse-in'] }, do: [{ say: 'The magnetic lock clicks when you lean on it. It wants current. This room must have its own breaker.' }] },
      { do: [{ say: 'White enamel, no handle, an electric lock. The plate says TREATMENT. Nobody has scratched the outside. You can feel the scratches through it.' }] },
    ],
    'office-door-outside': twice('office-door-outside', 'DR S. HARROW. PRIVATE. Bolted from the inside, though no light shows. You would have to be in there already.', 'Bolted. On the other side a chair creaks, and a man clears his throat.', { fx: 'whisper', at: 'office-door-outside' }),
    'records-door': [
      { if: { flags: ['rounds'] }, do: [{ say: 'The steel is warm now. When he goes on his round, this is where he comes from, and he does not open it.' }] },
      { do: [{ say: 'RECORDS. The paint has blistered on this side, and the steel is stone cold. There is no keyhole. It will open when it wants to.' }] },
    ],
    exit: [
      { if: { flags: ['night'] }, do: [{ say: 'Hot, and still bolted from outside. The notice about the record is curling, but it will not burn. The blistered door at the far end is open now.' }] },
      ...twice('exit', 'Bolted from the outside. Taped to the steel: "This door will be opened when the record is complete."', 'You shout. A long way off, on the other side, a man goes on counting.', { fx: 'clang', at: 'exit' }),
    ],

    'morgue-1': drawer(1),
    'morgue-2': drawer(2),
    'morgue-3': drawer(3),
    'morgue-4': drawer(4),
    'morgue-5': drawer(5),
    'morgue-6': drawer(6),
    'morgue-7': drawer(7),
    'morgue-8': drawer(8),
    'morgue-9': drawer(9),
    'autopsy-table': [
      { if: { flags: ['rounds'] }, do: [{ say: 'It has been hosed down since you last looked. The water is still running to the hole.' }, { fx: 'drip', at: 'autopsy-table' }] },
      ...twice('autopsy-table', 'Steel, with a raised edge and a hole at the foot. A wooden block to hold up a head. It has been worn into a shallow curve.', 'You put your hand flat on it. For a moment it is not cold at all.'),
    ],
    drain: twice('drain', 'A square drain. Caught in the bars: a small pearl button, from a nightdress.', 'You listen. Under the floor somebody is whispering names, in order, without stopping for breath.', { fx: 'drip', at: 'drain' }),
    lightbox: [
      { if: { clues: ['films'] }, do: [{ say: 'E. Lowe, 5 November. Ribs like the bars of a bed.' }] },
      { if: { flags: ['power'] }, do: [{ clue: 'films' }, { say: 'The tube stutters on behind a chest film.' }] },
      { do: [{ say: 'A film is clipped to it, black on black. The box is dead.' }] },
    ],
    vent: [
      { if: { items: ['spoon'] }, do: [{ take: 'spoon' }, { flag: 'open:vent' }, { fx: 'clang', at: 'vent' }, { say: 'The flat of the spoon fits the screws as if it had done this before. The grate drops, and the dark beyond breathes out. It goes somewhere. You would have to crawl.' }] },
      { do: [{ say: 'Warm air, pipe tobacco, a man\'s voice too low to follow. The slots of the screws are bright with scratches. Your fingers cannot turn them. You need something thin and flat.' }] },
    ],

    'office-door': [{ do: [{ flag: 'open:office' }, { fx: 'clang', at: 'office-door' }, { say: 'The bolt slides. The door opens straight onto the ward.' }] }],
    blotter: twice('blotter', 'The same word, over and over, pressed hard enough to tear the paper: TRANSFERRED.', 'TRANSFERRED. TRANSFERRED. And in one corner, small, a sum: 3 times 50, plus 500.'),
    typewriter: [
      { if: { flags: ['night'] }, do: [{ say: 'The keys go down by themselves, one at a time. B, E, L, L. He is still trying to finish the first version.' }, { fx: 'switch', at: 'typewriter' }] },
      { do: [{ say: 'A sheet is still in the roller. "The patient Bell, who had been recovering matches" and there it stops. It is dated the 13th of November, a day before there was a fire.' }] },
    ],
    'office-drawer': find('agreement', 'You reach past where he is standing, and the drawer is not locked. A letter on heavy cream paper. He never thought anyone would get this far.', 'Pens, laid out by length. He watches your hands.'),
    phonograph: [
      { if: { clues: ['recording'] }, do: [{ say: '"... by their beds, in the order they left me. By their beds ..."' }, { fx: 'recording', at: 'phonograph' }] },
      { if: { flags: ['power'] }, do: [{ clue: 'recording' }, { fx: 'recording', at: 'phonograph' }, { say: 'The wax cylinder turns. The same pleasant voice, a little younger: "Nurse Moreau has been copying my register. Dates and doses. The inspector comes on Thursday. The linen room has a good lock. Its key stays where I keep my patients: by their beds, in the order they left me."' }] },
      { do: [{ say: 'A dictation machine, with a cylinder on it. The motor will not turn without power.' }] },
    ],
    'filing-cabinet': twice('filing-cabinet', 'Folders for Ward Nine, A to Z. Every one is empty, and every one has been signed.', 'At the very back, a folder with this year on it. You do not take it out.'),
    'white-coat': twice('white-coat', 'His outdoor coat. The cuffs are stiff and yellow, and smell of lamp oil.', 'You did not leave the sleeves folded like that, across the chest.', { fx: 'chill' }),
    safe: [
      { if: { flags: ['open:safe'] }, do: [{ say: 'Empty now, except for a smell of matches.' }] },
      { do: [{ lock: 'safe' }] },
    ],

    'linen-door': [
      { if: { items: ['linen-key'] }, do: [{ take: 'linen-key' }, { flag: 'open:linen' }, { fx: 'clang', at: 'linen-door' }, { say: 'The scratching stops the moment the key goes in. The door sticks, then gives. It smells of smoke in here, and nowhere else.' }] },
      { if: { clues: ['thomas'] }, do: [{ say: 'Locked. The handle on this side is new. The wood around it is burnt in the shape of a hand.' }, { fx: 'scratch', at: 'linen-door' }] },
      { do: [{ say: 'Locked. From this side you can hear fingernails.' }, { fx: 'scratch', at: 'linen-door' }] },
    ],
    'linen-frame': twice('linen-frame', 'The inside of the frame is scored white, from shoulder height down to the floor. It gets lower as it goes on.', 'At the bottom, the last thing she did with her nails was a neat line under it all. Like closing a register.'),
    'linen-shelves': twice('linen-shelves', 'Sheets, pillow slips, a tin of talc. She had stuffed wet towels under the door. She knew what to do. She did all of it.', 'One sheet has been taken from the top of the pile. It is the one she is wearing.'),
    register: find('register', 'Somebody small is sitting against the shelves, with a clean sheet over her. Her arms are folded round an exercise book. When you take hold of it, she lets go.', 'She has nothing left to hold. Somebody has straightened the sheet.'),

    'card-index': [
      { if: { clues: ['admissions'] }, do: [{ say: 'Three cards. The rest of the drawer is dividers, with a name on every one, waiting.' }] },
      { do: [{ flag: 'open:card-index' }, { clue: 'admissions' }, { say: 'Admission cards, in Agnes\'s hand. She wrote down what they were like. Nobody had asked her to.' }] },
    ],
    belongings: [
      { if: { flags: ['got:belongings'] }, do: [{ say: 'Only a clean square in the dust.' }] },
      { do: [{ give: 'belongings' }, { say: 'A wire basket, labelled TO BE BURNED. A tortoiseshell comb, a railway watch, a worn novel. Nobody has burned them. You take all three.' }] },
    ],
    'treatment-chair': twice('treatment-chair', 'Straps for wrists, ankles and head. The arms have been gripped so often that the varnish has gone, in the shape of fingers.', 'The head strap has been let out by two holes. It would fit you.', { fx: 'chill' }),
    'shock-machine': twice('shock-machine', 'Two dials. Somebody has marked the usual setting in pencil, and then, a little further round, a second mark, and the initials S.H.', 'The needle lifts a hair when you come near, and settles when you step away.', { fx: 'pipes', at: 'shock-machine' }),
    instruments: twice('instruments', 'Rubber mouthpieces, in a row, in order of size. Each has been bitten through on one side.', 'You count them. Six. You count them again, and one is wet.'),
    sink: twice('sink', 'The tap gives a cough, and then rust. Somebody has left a sliver of soap with a thumb print in it.', 'The basin is full. You did not put the plug in. A long white hair turns slowly on the water.', { fx: 'drip', at: 'sink' }),
    mirror: [
      { if: { flags: ['laid:lowe', 'laid:marsh', 'laid:dunne'] }, do: [{ say: 'Only yourself, tired and dirty. Behind you, three people nod.' }] },
      ...twice('mirror', 'Your own face, a moment late.', 'In the mirror the chair behind you is not empty. You decide not to turn round, and then you have to.', { fx: 'chill' }),
    ],

    amendment: [{ do: [{ lock: 'amendment' }] }],
    handle: find('handle', 'Wrapped in a cloth on top of the cabinet. Everything round it burned. Somebody wanted this found.', 'You put your own hand over the print. It is a bigger hand than yours, and it was holding on.'),
    'burnt-files': twice('burnt-files', 'Ash, in the shape of paper. You can read it until you breathe out.', 'One corner has survived: "... no adverse events ..."'),
    rubble: twice('rubble', 'Plaster and charred beam. The ceiling came down on this side first. He must have started it here, and walked backwards to the door.', 'A tin can under the plaster. LAMP OIL. HOSPITAL PROPERTY.'),
  },

  npcs: {
    agnes: {
      nudge: 'Show us where to look.',
      greeting: [
        { if: { flags: ['open:exit'] }, do: [{ say: 'Go. Walk, do not run, and keep together. I will see to the beds.' }] },
        { if: { flags: ['night'] }, do: [{ say: 'It is tonight again. It is always tonight. The records door is open. Write it there, properly, and he cannot unwrite it.' }] },
        { if: { flags: ['laid:lowe', 'laid:marsh', 'laid:dunne'] }, do: [{ say: 'All three of them, in their own beds. I had stopped hoping to see it.' }] },
        { if: { clues: ['the-writer'] }, do: [{ say: 'So you know whose letter it was. I was not sure the post still went.' }] },
        { if: { flags: ['rounds'] }, do: [{ say: 'You have seen them, then. He walks now. When you hear the handbell, get down beside a bed, and stay down.' }] },
        { do: [{ say: "You're late for the night round. Walk softly. Some of them are still asleep." }] },
      ],
      topics: [
        topic('who', 'Who are you?', 'Agnes Moreau, night sister. I have been on shift a very long time.', { not: ['the-writer'] }),
        topic('letter', 'You wrote to us.', 'I wrote to a great many people. You are the first who came. The handwriting is the same, you see. That is all I have ever had, good handwriting and the truth.', { clues: ['the-writer'] }),
        topic('fire', 'What happened here?', 'The county says Thomas lit it. The county never asked me. There is an account on the record, and it is false, and until it is put right we all have the same night again.'),
        topic('doctor', 'Tell us about the doctor.', "Dr Harrow wrote everything down. He just didn't write it true. Read the charts at the feet of the beds.", NOT_NIGHT, { lead: ['agnes', 'chart-3'] }),
        topic('door', 'How do we get out?', 'The door is bolted on his word. It will only open on a better one. Find out what he did, and how you know. When it is time I will show you where to write it.', NOT_NIGHT),
        topic('clocks', 'Why has the clock stopped?', 'He stopped it when it was over. Put it back to the moment he struck the match, not the moment they noticed.', { not: ['open:clock'] }),
        topic('rounds', 'Who is walking on the ward?', 'He is. He counts the beds, so that the number stays right. He looks for people standing up. Crouch, keep a bed or a screen between you, and never be in the middle of the floor.', { flags: ['rounds'], not: ['open:exit'] }),
        topic('caught', 'What if he catches us?', 'He puts you to bed. You lose a little of your night each time, and you have not got much of it.', { flags: ['rounds'], not: ['open:exit'] }),
        topic('belongings', 'Whose things are these?', 'Oh. He told me those had been sent on. A person\'s own comb, a person\'s own watch. Put them back where they belong. The cards by the basket will tell you what each of them was like.', { items: ['belongings'] }),
        topic('dark', 'You have lost your lamps.', 'It was the lamps or that room, it always was. I know my way in the dark. Take care where the light does reach. He likes to be seen.', { flags: ['power'], not: ['night'] }),
        topic('book', 'We found your book.', 'Then somebody has read it. Thank you. I would have carried it out to you, but I cannot get up.', { clues: ['register'] }),
        topic('thomas', 'Thomas tried to reach you.', 'I heard him. I told him to go the other way. He never would do as he was told, that boy of forty. It is the kindest thing anyone has done for me.', { clues: ['the-hand'] }),
      ],
    },
    thomas: {
      greeting: [
        { if: { clues: ['the-hand'] }, do: [{ say: 'You put it together. My hand, and the door. Nobody ever put it together.' }] },
        { if: { flags: ['rounds'] }, do: [{ say: 'Ssh. Get lower than that. I can hear his shoes.' }] },
        { if: { clues: ['thomas'] }, do: [{ say: 'You came back. They do not usually come back.' }] },
        { do: [{ say: "Don't. Don't put the straps on." }] },
      ],
      topics: [
        topic('night', 'What happened that night?', 'Strapped at ten, same as every night. Doctor came by after, with lamp oil on his cuffs. Then Nurse, banging, banging on the linen room door. I got one hand loose.', undefined, { clue: 'thomas' }),
        topic('nurse', 'Did you reach her?', 'The handle was hot. I did not let go of it.', { clues: ['thomas'] }),
        topic('matches', 'Did you have matches?', 'With these hands? Tied to the frame? They took my shoelaces. Ask him where his own went.', { clues: ['chart-bell'] }),
        topic('draught', 'Why did you refuse the draught?', 'Edith took it like a lamb. Then Walter. I counted, and there were always fewer. So I bit him.', { clues: ['chart-bell'] }),
        topic('spoon', 'Did you hide a spoon?', 'June did, under her own bed. She was getting the screws out of the grate, where the cold drawers are. She wanted to hear what he said about us at night. She never finished.', { not: ['open:vent'] }),
        topic('hide', 'How do you hide from him?', 'Low, and close to a bed. He looks at people the way you look at a page. He misses what is under the line.', { flags: ['rounds'], not: ['open:exit'] }),
        topic('matchbox', 'He had a matchbox with your name on.', 'The thirteenth? On the thirteenth I was here. I was always here. Oh. He wrote it down first, and did it after.', { clues: ['matchbox'] }),
        topic('strap', 'What should become of him?', 'I used to lie here and think about that. There is a strap still good on this bed. But I would settle for my name.', { flags: ['night'] }),
      ],
    },
    harrow: {
      greeting: [
        { if: { flags: ['night'] }, do: [{ say: 'You smell smoke? How very suggestible you are. Lie down.' }] },
        { if: { clues: ['matchbox'] }, do: [{ say: 'You have been in my safe. I shall have to make a note of that, and of when you stopped.' }] },
        { if: { clues: ['recording'] }, do: [{ say: 'One should never play another man\'s dictation. One hears only what one deserves.' }] },
        { do: [{ say: 'This is a private office. You have no appointment.' }] },
      ],
      topics: [
        topic('patients', 'Where are Mrs Lowe and the others?', 'Transferred. Ashford has excellent facilities.', { not: ['morgue'] }),
        topic('fire', 'Who started the fire?', 'Bell. Ask him about his matches. It is in the report, therefore it is so.'),
        topic('rounds', 'Why do you walk the ward?', 'To count. Six beds, six patients. When the number is wrong I correct it. How many are you?', { flags: ['rounds'] }, { fx: 'chill' }),
        topic('tags', 'We opened your drawers.', 'Then you will have noticed how very quiet they are.', { clues: ['morgue'] }, { fx: 'haunt' }),
        topic('somnal', 'What is Somnal?', 'Sleep. Do you know how much people will give for sleep? Three of them could not wait to have it.', { clues: ['somnal'] }),
        topic('money', 'Corvane paid you.', 'Fifty for each. You find it a small sum? I found it a small ward.', { clues: ['agreement'] }),
        topic('nurse', 'Where is Nurse Moreau?', 'Off duty. She was always so anxious about the linen, and now she need never leave it.', { clues: ['recording'], not: ['register'] }),
        topic('matchbox', 'You dated the tag a day early.', 'A tidy man prepares his evidence. The untidy ones wait for events.', { clues: ['matchbox'] }, { fx: 'chill' }),
        topic('register', "We have Nurse Moreau's register.", 'Then you will burn with it.', { clues: ['register'] }, { fx: 'haunt' }),
      ],
    },
    edith: {
      greeting: [
        { if: { flags: ['night'] }, do: [{ say: 'Is that the bell? I am ready, dear. I have done my hair.' }] },
        { if: { clues: ['edith'] }, do: [{ say: 'Sit a minute, if you have one. A hundred strokes. I am at sixty.' }] },
        { do: [{ say: 'My comb. Oh, you good things. I would not have gone anywhere without it, you know. They might have wondered at that.' }] },
      ],
      topics: [
        topic('end', 'What did he do to you?', 'He held my wrist and counted my pulse while it stopped. He was pleased with the number. He told me so.', undefined, { clue: 'edith' }),
        topic('ashford', 'Did they ever take you to Ashford?', 'I had my hat on for it. He said the car was waiting. It is not far to the car, is it? It is through that door and it is very cold.'),
        topic('agnes', 'Was Agnes kind to you?', 'She warmed the brush in her hands first. Nobody tells you to do that.'),
        topic('draught', 'What did the draught taste of?', 'Oranges. I thought, how nice, somebody has gone to some trouble.', { clues: ['somnal'] }),
        topic('rest', 'Is there anything you need?', 'My name, spelt with an E at the end. He was careless with it.', { clues: ['edith'] }),
      ],
    },
    walter: {
      greeting: [
        { if: { flags: ['night'] }, do: [{ say: 'Two twenty-five. She is running to time.' }] },
        { if: { clues: ['walter'] }, do: [{ say: 'All clear up this end. You carry on.' }] },
        { do: [{ say: 'Still going. Never lost a minute, this. Thirty-one years in the box at Farley Cross and I never put a train where another train was.' }] },
      ],
      topics: [
        topic('end', 'What do you remember?', 'I heard him at the typewriter. T, R, A, N. He typed "transferred" while I was still breathing. I have good ears. You need them in a signal box.', undefined, { clue: 'walter' }),
        topic('time', 'How long between the fire and the alarm?', 'There is a bell in the porter\'s lodge. I listened for it. A quarter of an hour, by this. You could stop the Night Mail in four minutes.', { clues: ['walter'] }),
        topic('round', 'What does the doctor listen for?', 'Feet. A man on his feet makes a noise even when he is standing still. Get down, and you are furniture.', { flags: ['rounds'], not: ['open:exit'] }),
        topic('porter', 'Do you know the porter, Pell?', 'Not a bad man. A man who waits to be told. Those are the ones you have to watch, on a railway.'),
        topic('june', 'Did you know June?', 'She read to us. I must have heard that book nine times, and she always stopped at the last chapter. Said we should want something to stay for.'),
      ],
    },
    june: {
      greeting: [
        { if: { flags: ['night'] }, do: [{ say: 'I would like to tell you how it ends now. There isn\'t time, is there? Then you will have to get out and read it.' }] },
        { if: { clues: ['june'] }, do: [{ say: 'Hush, listen. When he stops talking, that is when he stands up.' }] },
        { do: [{ say: 'Chapter nineteen. You kept my place. Everybody always loses my place.' }] },
      ],
      topics: [
        topic('end', 'What did you hear at night?', "He talks to his machine at night. You can hear him through the grate where they keep the cold drawers. The air gets into his office, even when we can't.", undefined, { clue: 'june' }),
        topic('spoon', 'Was it your spoon?', 'Three weeks, two screws. I would have done it. I am a very good sticker at things. I wanted to hear him say our names.'),
        topic('thomas', 'Do you know the man in bed 4?', 'Thomas? He gave me his window, before the straps. He couldn\'t strike a match, his hands shake so. We lit his cigarettes for him.'),
        topic('book', 'How does the book end?', 'She opens the door. That is all I will say. Everybody has told her not to, and she opens it.', { clues: ['june'] }),
        topic('order', 'Who was the last to go?', 'Me. Edith was first and she took her hat. Then Walter, in the night. Then I had the whole side of the ward to read to, and only Thomas to laugh in the right places.', { clues: ['june'] }),
      ],
    },
  },

  nudges: [
    {
      done: { clues: ['chart-dunne', 'chart-lowe', 'chart-marsh', 'chart-bell'] },
      hint: 'Begin where a nurse begins. Who is on the ward tonight?',
      say: 'Four charts matter: beds one, three, four and six. They hang at the foot.',
      lead: 'chart-3',
    },
    {
      done: { clues: ['thomas'] },
      hint: 'One of them never left. He is frightened of people who stand over him.',
      say: 'Thomas is under bed four. Get down to where he is, and ask him about that night.',
      lead: 'chart-4',
    },
    {
      done: { clues: ['telegram', 'logbook'] },
      hint: 'I kept a book, and I kept a telegram. A nurse keeps everything at her desk.',
      say: 'My desk. Read the night book on top, and what I was sent, in the drawer.',
      lead: 'logbook',
    },
    {
      done: { clues: ['the-writer'] },
      hint: 'A card alone is only a card. Put two of them side by side, and look at the handwriting.',
      say: 'On your board, tie your letter to my night book. String between two cards that belong together tells you something neither of them says.',
    },
    {
      done: { flags: ['open:cabinet'] },
      hint: 'I hid the number of the draught cupboard in plain words. What was he afraid of? When was it coming?',
      say: 'He was afraid of the inspector, and the telegram gives the day. Two wheels for the day, two for the month.',
      lead: 'cupboard',
    },
    {
      done: { clues: ['morgue'] },
      hint: 'That key is not for anything on the ward. Think of somewhere colder.',
      say: 'It opens the drawers in the mortuary, through the open doorway. Look in all of them. All of them.',
      lead: 'morgue-5',
    },
    {
      done: { clues: ['fire-report'] },
      hint: 'The firemen wrote it down, and somebody put their sheet where I could not reach it.',
      say: 'On top of the wardrobe. Up on the trolley, then the steel cupboard, then stretch.',
      lead: 'wardrobe-top',
    },
    {
      done: { flags: ['open:clock'] },
      hint: 'The clock wants the minute the fire was lit. The firemen only knew when they were told.',
      say: 'The alarm was at twenty to three, and the fire was a quarter of an hour old by then. Take the one from the other, and set the hands.',
      lead: 'clock',
    },
    {
      done: { flags: ['fuse-in'] },
      hint: 'You are holding the thing that wakes this place up.',
      say: 'The fuse belongs in the box on the wall, between beds two and three.',
      lead: 'fusebox',
    },
    {
      done: { flags: ['power'] },
      hint: 'Mr Pell left himself a card about those breakers. He was not a clever man, but he was exact.',
      say: 'Four up, two down. Office, telephone, mortuary. Then he had to choose between my lamps and the treatment room, and you know which the doctor wanted.',
      lead: 'porter-card',
    },
    {
      done: { clues: ['porter-call'] },
      hint: 'Will nobody answer that telephone?',
      say: 'On my desk. It has been ringing for sixty years.',
      lead: 'telephone',
    },
    {
      done: { flags: ['got:belongings'], clues: ['admissions'] },
      hint: 'The white door has opened. I never liked what was kept in there, and some of it was never his.',
      say: 'In the treatment room: the basket on the bench, and the card index behind the screen. Bring what is in the one, and read the other.',
      lead: 'belongings',
    },
    {
      done: { flags: ['laid:lowe', 'laid:marsh', 'laid:dunne'] },
      hint: 'Three things, three beds. The cards say what each of them was like.',
      say: 'Hair to her waist: the comb, bed three. The signalman always knew the time: bed six. June read to us: bed one.',
      lead: 'bed-3',
    },
    {
      done: { clues: ['edith', 'walter', 'june'] },
      hint: 'They are sitting up. It would be rude not to talk to them.',
      say: 'Ask Edith, Walter and June what they remember. They have waited long enough.',
      lead: 'bed-1',
    },
    {
      done: { flags: ['got:spoon'] },
      hint: 'June hid something under her bed, and thought I had not noticed.',
      say: 'Bed one. Get down beside it and feel underneath.',
      lead: 'under-1',
    },
    {
      done: { flags: ['open:vent'] },
      hint: 'His door is bolted from inside. But the air goes in and out of that room as it pleases.',
      say: 'There is a grate in the wall of the mortuary. A spoon will turn those screws. Then crawl.',
      lead: 'vent',
    },
    {
      done: { clues: ['recording', 'agreement'] },
      hint: 'He could never stop talking, and he never threw away a letter that had money in it.',
      say: 'In his office. Play the machine in the corner, and open the drawer on his own side of the desk. He will not stop you. He only talks.',
      lead: 'office-door-outside',
    },
    {
      done: { flags: ['open:safe'] },
      hint: 'He keeps my key by their beds, in the order they left. He means it exactly.',
      say: 'Three left him: Edith, then Walter, then June. Their bed numbers, in that order, on his safe.',
      lead: 'chart-3',
    },
    {
      done: { clues: ['register'] },
      hint: 'You have a key with my name on it, or as good as. I am afraid I shall not look my best.',
      say: 'The linen room. My book is where he left me. When you take it, everything will happen quickly.',
      lead: 'linen-door',
    },
    {
      done: { clues: ['handle'] },
      hint: 'The records door is open. He kept one thing in there that he should have sent to the county.',
      say: 'On top of a burnt cabinet, on the right as you go in, in a cloth. It is what Thomas was holding.',
      lead: 'handle',
    },
    {
      if: { not: ['the-motive'] },
      done: { clues: ['framed'] },
      hint: 'Look at the date on that matchbox, and then look at Thomas\'s wrists.',
      say: 'Tie the matchbox to his chart, or to the fire sheet.',
    },
    {
      done: { flags: ['open:exit'] },
      hint: 'You know enough. Now write it down properly, and for every line, say how you know.',
      say: 'The typewriter in the records office. Who, where, why, how long, what Thomas did, and what is to be done. Pin a card to every line that proves it.',
      lead: 'amendment',
    },
    {
      done: { flags: ['outside'] },
      hint: 'It is open. All of you, now.',
      say: 'The ward door, at the south end. Under the beam, and over the bed.',
    },
  ],

  derived: [
    { if: { flags: tagFlags }, do: [{ take: 'morgue-key' }, { clue: 'morgue' }, { fx: 'haunt' }, { flag: 'rounds' }] },
    {
      if: { flags: ['laid:lowe', 'laid:marsh', 'laid:dunne'] },
      do: [{ take: 'belongings' }, { flag: 'laid:all' }, { fx: 'agnes' }, { announce: 'Three in their beds. Thank you. That is the right number.', who: 'Nurse Agnes' }],
    },
  ],

  onClue: {
    somnal: [{ fx: 'chill' }],
    register: [
      { flag: 'night' },
      { flag: 'open:records' },
      { fx: 'firebell' },
      { fx: 'clang', at: 'handle' },
      { announce: 'It is twenty-five past two. The records door is open. Go and write it down, all of it, before he does.', who: 'Nurse Agnes' },
    ],
  },

  // Quiet at first. The ward gets busier once `late` is raised, a quarter of an hour before the end.
  events: [
    { at: 75, do: [[{ fx: 'sob', at: 'screen-3' }]] },
    { at: 200, do: [[{ fx: 'footsteps' }]] },
    { every: 170, if: { not: ['late', 'open:linen'] }, do: [[{ fx: 'scratch', at: 'linen-door' }], [{ fx: 'thump', at: 'linen-door' }]] },
    {
      every: 150,
      if: { not: ['late', 'open:exit'] },
      do: [[{ fx: 'footsteps' }], [{ fx: 'whisper', at: 'bed-2' }], [{ fx: 'drip', at: 'sink' }], [{ fx: 'whisper', at: 'writing' }], [{ fx: 'whisper', at: 'office-door-outside' }]],
    },

    { after: { flag: 'open:cabinet', seconds: 25 }, if: { not: ['rounds'] }, do: [[{ fx: 'thump', at: 'morgue-5' }]] },
    { after: { flag: 'open:clock', seconds: 5 }, do: [[{ fx: 'chime', at: 'clock' }]] },
    {
      after: { flag: 'rounds', seconds: 32 },
      do: [[{ announce: 'You have read their tags, and he knows. In a moment you will hear a handbell. That is Dr Harrow, starting his round. Get down beside a bed and stay down until he has gone. He takes the ones who are standing.', who: 'Nurse Agnes' }]],
    },

    { after: { flag: 'power', seconds: 4 }, if: { not: ['porter-call'] }, do: [[{ fx: 'ring', at: 'telephone' }, { announce: 'On the dark ward, a telephone begins to ring.' }]] },
    { every: 9, if: { flags: ['power'], not: ['porter-call', 'open:exit'] }, do: [[{ fx: 'ring', at: 'telephone' }]] },
    { after: { flag: 'power', seconds: 95 }, do: [[{ flag: 'chair-moved' }, { fx: 'creak', at: 'wheelchair-moved' }]] },
    { after: { flag: 'open:vent', seconds: 12 }, do: [[{ announce: 'Come in, if you must. Do wipe your knees.', who: 'A pleasant voice, behind the wall' }]] },
    { after: { flag: 'open:linen', seconds: 3 }, if: { not: ['register'] }, do: [[{ fx: 'agnes', at: 'register' }]] },

    { after: { flag: 'night', seconds: 14 }, if: { not: ['open:exit'] }, do: [[{ fx: 'crackle', at: 'burnt-files' }, { announce: 'Patients will remain in their beds. There is no fire.', who: 'Dr Harrow' }]] },
    { every: 45, if: { flags: ['night'], not: ['open:exit'] }, do: [[{ fx: 'firebell' }], [{ fx: 'crackle', at: 'burnt-files' }], [{ fx: 'whisper', at: 'amendment' }], [{ fx: 'thump', at: 'exit' }]] },
    { after: { flag: 'open:exit', seconds: 3 }, do: [[{ fx: 'crackle', at: 'clock' }, { announce: 'The ward door is open. Stay low under the beam, climb over the bed, and take each other with you.', who: 'Nurse Agnes' }]] },
    { after: { flag: 'open:exit', seconds: 14 }, do: [[{ announce: 'Get back to bed!', who: 'Dr Harrow' }, { fx: 'haunt' }]] },

    { left: 1500, if: { not: ['open:exit'] }, do: [[{ announce: 'Half the night has gone. The torches are a little yellower than they were.' }]] },
    { left: 900, if: { not: ['open:exit'] }, do: [[{ flag: 'late' }, { fx: 'haunt' }, { announce: 'A quarter of an hour. Pell is counting. Can you hear him?', who: 'Nurse Agnes' }]] },
    {
      every: 60,
      if: { flags: ['late'], not: ['open:exit'] },
      do: [[{ fx: 'footsteps' }], [{ fx: 'whisper', at: 'bed-5' }], [{ fx: 'scratch', at: 'exit' }], [{ fx: 'gasp', at: 'screen-4' }], [{ fx: 'haunt' }], [{ fx: 'thump', at: 'radiator' }]],
    },
    { left: 300, if: { not: ['open:exit'] }, do: [[{ fx: 'whisper' }, { announce: 'Five minutes. Write down what you can prove. It need not be beautiful.', who: 'Nurse Agnes' }]] },
    { left: 60, if: { not: ['open:exit'] }, do: [[{ fx: 'haunt' }, { announce: 'Somebody has started to turn down the beds.' }]] },
  ],

  locks: {
    cupboard: {
      kind: 'digits',
      title: 'Draught cupboard',
      prompt: 'A lock with four wheels. The old number has been scratched out, by somebody with a neat hand.',
      answer: '1511',
      knows: ['logbook', 'telegram'],
      hunch: 'The lock gives a little, as if it knew you. But it was set by somebody who left word of it. Find out what day this is, and why he feared it.',
      onSolve: [{ flag: 'open:cabinet' }, { give: 'morgue-key' }, { clue: 'somnal' }],
      solved: 'The lock drops open. Behind the bottles hangs a small cold key.',
      refused: 'The wheels hold.',
    },
    clock: {
      kind: 'clock',
      title: 'The ward clock',
      prompt: 'It stopped long ago. The hands will move if you push them. Under the glass, somebody has scratched: "When was it lit?"',
      answer: '2:25',
      knows: ['fire-report'],
      hunch: 'Something behind the face shifts, and settles again. You have the minute, but nothing that proves it.',
      onSolve: [{ flag: 'open:clock' }, { give: 'fuse' }, { fx: 'chime', at: 'clock' }],
      solved: 'The clock strikes once, and its face swings out. There is a fuse behind it.',
      refused: 'The hands creep back to where they were.',
    },
    breakers: {
      kind: 'switches',
      title: 'The breakers',
      prompt: 'Six breakers, all down, and a main switch waiting. The porter must have known what she would carry.',
      labels: ['Ward lamps', 'Mortuary', 'Office', 'Treatment room', 'Night bell', 'Telephone'],
      answer: [false, true, true, true, false, true],
      knows: ['porter-card'],
      hunch: 'It holds for a second, and drops out again. The porter would have known how to nurse it. He left himself a card.',
      gentle: true,
      // `up:` lifts the levers of the box on the wall.
      onSolve: [{ flag: 'up:2' }, { flag: 'up:3' }, { flag: 'up:4' }, { flag: 'up:6' }, { flag: 'power' }, { fx: 'power', at: 'fusebox' }],
      solved: 'The main switch goes over and stays over. Behind you the ward lamps go out, one after the other. Across the floor a white door unlocks itself.',
      refused: 'A bang, a smell of hot dust, and all six drop again.',
    },
    'bed-3': bedLock(3, 'chart-lowe', 0, 'laid:lowe', 'You put the comb on the pillow. The blanket fills out, slowly, and somebody sits up.', 'One long white hair on the pillow.'),
    'bed-6': bedLock(6, 'chart-marsh', 1, 'laid:marsh', 'You lay the watch by the pillow. The ticking steadies. The mattress dips on the side where he always sat.', 'The mattress dips on one side.'),
    'bed-1': bedLock(1, 'chart-dunne', 2, 'laid:dunne', 'You open the book where the hairpin is. A page turns. Somebody was only waiting for you to find her place.', 'The pillow is propped up.'),
    safe: {
      kind: 'digits',
      title: "Harrow's safe",
      prompt: 'Three wheels. A little brass plate: PROPERTY OF THE PHYSICIAN.',
      answer: '361',
      knows: ['recording', 'chart-lowe', 'chart-marsh', 'chart-dunne'],
      hunch: 'The bolt lifts, and drops back. The numbers mean something to him. You have not yet heard him say what, or read who they were.',
      onSolve: [{ flag: 'open:safe' }, { give: 'linen-key' }, { clue: 'matchbox' }],
      solved: 'The door swings. A key, and a matchbox with a tag on it.',
      refused: 'The handle will not turn.',
    },
    amendment: {
      kind: 'statement',
      title: 'Amendment to incident report',
      prompt: 'The one desk that did not burn. A county form is already in the typewriter: "Ward Nine, 14 November 1962. To be completed in full by a witness holding proof."',
      knows: [],
      questions: [
        {
          q: 'Who set the fire?',
          options: ['Thomas Bell', 'Dr Silas Harrow', 'Agnes Moreau', 'Pell, the night porter'],
          accept: { 1: ['framed', 'the-motive'] },
        },
        {
          q: "Where did the 'transferred' patients go?",
          options: ['To Ashford', 'Home to their families', 'Over the wall', 'Into the mortuary drawers'],
          accept: { 3: ['never-left', 'morgue', 'films', 'walter'] },
        },
        {
          q: 'What was being hidden?',
          options: ['A drug trial, so much for every patient', 'A theft from the dispensary', 'An error in the accounts', 'An outbreak of fever'],
          accept: { 0: ['the-trial', 'agreement'] },
        },
        {
          q: 'Why did the alarm come so late?',
          options: ['The line was down', 'The porter was asleep', 'The porter was ordered to wait', 'Nobody saw the fire'],
          accept: { 2: ['held-back', 'porter-call'] },
        },
        {
          q: 'What did Thomas Bell do that night?',
          options: ['He struck the match', 'He tried to open the linen room door', 'He slept through it', 'He ran, and left the others'],
          accept: { 1: ['the-hand', 'handle'] },
        },
        {
          q: 'What is to be done with Dr Harrow?',
          options: ['Put his name on the record', 'Strap him to bed four'],
          accept: { 0: ['register', 'the-motive'], 1: ['chart-bell'] },
          raises: { 0: 'named', 1: 'strapped' },
        },
      ],
      onSolve: [{ flag: 'open:exit' }, { fx: 'boom', at: 'clock' }],
      solved: 'The last key falls. At the other end of the ward a bolt draws back by itself. Then the ceiling comes down.',
      refused: 'The ink fades from the page as you watch.',
    },
  },

  won: [
    {
      if: { flags: ['strapped', 'laid:all'] },
      title: 'Bed four',
      paragraphs: [
        'Behind you a buckle is drawn up to its last hole. He does not shout. He asks, pleasantly, whether you have an appointment.',
        'Dr Silas Harrow was paid so much a head to try a draught nobody had licensed. Three died of it, and he wrote that they had been transferred. On the night before the inspector came he locked Agnes Moreau in the linen room, burned the records, and had the alarm held back a quarter of an hour. Thomas Bell died at her door, trying to open it. All of that is on the record now.',
        'Edith, Walter and June went out ahead of you, across the grass, in no hurry. She had her hat on.',
        'In the cold air you count heads, and the number is right. You count again. Somebody has a paper band round the wrist: HARROW, S. Night round, every night. He is standing very still, and smiling, and waiting to be driven home.',
      ],
    },
    {
      if: { flags: ['strapped'] },
      title: 'Bed four',
      paragraphs: [
        'Behind you a buckle is drawn up to its last hole. He does not shout. He asks, pleasantly, whether you have an appointment.',
        'Dr Silas Harrow was paid so much a head to try a draught nobody had licensed. Three died of it, and he wrote that they had been transferred. On the night before the inspector came he locked Agnes Moreau in the linen room, burned the records, and had the alarm held back a quarter of an hour. Thomas Bell died at her door, trying to open it.',
        'Through the smoke you see the other beds. Not all of them were given back what was theirs. They are still waiting to be told that they can go.',
        'In the cold air you count heads, and the number is right. You count again. One of you is wearing a hospital band, and does not remember putting it on.',
      ],
    },
    {
      if: { flags: ['laid:all'] },
      title: 'Discharged',
      paragraphs: [
        'The bolt draws back onto an ordinary night. Behind you there is no fire. There is a ruin with ivy on it, and six iron bedsteads, and rain coming in.',
        'In the spring the county prints an amendment. It is two pages long. Dr Silas Harrow, honours withdrawn, was paid so much a head to try a draught that killed three people. He called them transferred. He burned the records on the night before he would have been found out, and ordered the alarm to wait.',
        'It has their names in it: Edith Lowe, with an E. Walter Marsh, signalman. June Dunne. Agnes Moreau, night sister, who kept a true register. Thomas Bell, who had one hand free, and used it to try to let her out.',
        'With the letter comes a small parcel, posted sixty years ago. A worn novel. Somebody has cut the pages of the last chapter for you.',
      ],
    },
    {
      title: 'Discharged',
      paragraphs: [
        'The bolt draws back onto an ordinary night. Behind you there is no fire. There is a ruin with ivy on it, and six iron bedsteads, and rain coming in.',
        'In the spring the county prints an amendment. It is two pages long. Dr Silas Harrow, honours withdrawn, was paid so much a head to try a draught that killed three people. He called them transferred. He locked Agnes Moreau in with her register, burned the records, and ordered the alarm to wait. Thomas Bell had one hand free, and died trying to let her out.',
        'His name is on the record, and so are theirs. But somebody has written in the margin, in a neat hand: "Three beds still to be settled. A.M."',
        'There is a second letter in the post. It asks you to come on the fourteenth.',
      ],
    },
  ],
  lost: [
    {
      if: { flags: ['night'] },
      title: 'Twenty to three',
      paragraphs: [
        'The telephone rings in the porter\'s lodge, exactly on time. Nobody on Ward Nine hears it.',
        'The county report is one page long. A party of trespassers, it says, started the fire, and died in it.',
        'Next year somebody else will get a letter.',
      ],
    },
    {
      title: 'Lights out',
      paragraphs: [
        'The last torch dies. In the dark, somebody tucks you in very tightly.',
        "'Transferred,' says a pleasant voice, and writes it down.",
      ],
    },
  ],
};
