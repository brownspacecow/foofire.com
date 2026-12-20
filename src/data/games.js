/**
 * The games shown on the portal and on the high scores page.
 * `id` is the key used for the per-device high score store.
 * The home page previews the latest entries; the Games page shows all.
 * `category` is one of 'adventure', 'racing', 'music', 'arcade' or 'cozy'
 * and drives the filter chips on the Games page.
 */
export const games = [
  {
    id: 'muddle-keep',
    category: 'adventure',
    title: 'Keep',
    description:
      'Dig a cosy dungeon under the hill, fill it with grumpy little monsters, and survive an endless parade of tidying knights. Build rooms, research spells, set bouncy traps, and see how many waves you can last.',
    image: './public/screenshots/keep.svg',
    path: './src/games/muddle-keep/index.html',
  },
  {
    id: 'survive-family-vacation',
    category: 'adventure',
    title: 'Survive Family Vacation',
    description:
      'Seven vacations, one very small mystery. Explore the weird version of every family trip with Jira and Joel, collect Vacation Memories, investigate the clues, and face the thing that keeps standing just outside the photo.',
    image: './public/screenshots/survive-family-vacation.svg',
    path: './src/games/survive-family-vacation/index.html',
  },
  {
    id: 'earwarts',
    category: 'adventure',
    title: 'Earwarts Academy',
    description:
      'Explore a moonlit 3D castle, learn spells by listening, and wake the sealed wings one note at a time. Touch humming crystals, echo the forest drum, hatch a friendship with a pocket owl, and collect Magic Resonance. A gentle ear-training adventure for kids — no accounts, no wrong answers.',
    image: './public/screenshots/earwarts.svg',
    path: './src/games/earwarts/index.html',
  },
  {
    id: 'phrase-pad',
    category: 'music',
    title: 'Phrase Pad',
    description:
      'A pocket touch synth: drag your finger across the neon pad to play in any scale, slide up for brightness, and stack a looping phrase layer by layer. No wrong notes, no downloads.',
    image: './public/screenshots/phrase-pad.svg',
    path: './src/games/phrase-pad/index.html',
  },
  {
    id: 'spot-your-friends',
    category: 'adventure',
    title: 'Spot Your Friends',
    description:
      'Ten friends are hiding all over a three.js house and front yard. Walk around in first person, peek behind couches and inside bathtubs, and tag every one. Clues cost ten seconds, so keep your eyes open.',
    image: './public/screenshots/spot-your-friends.webp',
    path: './src/games/spot-your-friends/index.html',
  },
  {
    id: 'rough-housing',
    category: 'arcade',
    title: 'Rough Housing',
    description:
      'Build a couch-fort wrestling arena out of ten foam pieces, then bump, jump and cartwheel your friend into the lava. Local two-player physics chaos.',
    image: './public/screenshots/rough-housing.webp',
    path: './src/games/rough-housing/index.html',
  },
  {
    id: 'roost-rider',
    category: 'racing',
    title: 'Roost Rider',
    description:
      'A first-person off-road motorcycle race: three laps, three rivals, big jumps and nitro on a dusty dirt circuit. Preload the lips, land your spins, and keep it pinned.',
    image: './public/screenshots/roost-rider.webp',
    path: './src/games/roost-rider/index.html',
  },
  {
    id: 'roof-rider',
    category: 'racing',
    title: 'Roof Rider',
    description:
      'A 2D rooftop motocross rhythm racer. Preload the suspension into the gable, pop the ridge, scrub the jump flat and land on the backside of the next roof to carry speed through three long rooflines.',
    image: './public/screenshots/roof-rider.svg',
    path: './src/games/roof-rider/index.html',
  },
  {
    id: 'rhythm-break',
    category: 'music',
    title: 'Soft Reset',
    description:
      'A two-minute rhythm break with two original early-2000s hip-hop grooves and a reggae one-drop. Four pads, no failing, and nothing that needs you for a hundred seconds. For whoever has been holding everything together since 6 a.m.',
    image: './public/screenshots/rhythm-break.webp',
    path: './src/games/rhythm-break/index.html',
  },
  {
    id: 'drum-quest',
    category: 'music',
    title: 'Drum Quest',
    description:
      "Joel's 3D drum game for kids learning to play: tap a real kit on a lit stage, or use the big colour-coded pads. Bash away in Free Play with a count, or learn real beats with Jack — he plays it, you copy it, and nothing ever fails.",
    image: './public/screenshots/drum-quest.svg',
    path: './src/games/drum-quest/index.html',
  },
  {
    id: 'escape-earth',
    category: 'adventure',
    title: "Escape Earth: Survive Grandma's House",
    description:
      'Four levels of bad decisions: survive the drive to Grandma\'s, escape Raggedy Ann and Andy in the dark, hold the remote against your head, then wrestle Papa.',
    image: './public/screenshots/escape-earth.webp',
    path: './src/games/escape-earth/index.html',
  },
  {
    id: 'ball-pit',
    category: 'arcade',
    title: 'Ball Pit Bonanza',
    description:
      'Wade through a giant ball pit, shove the balls around, and dig up buried treasure — old watches, soggy pizza, and maybe something brand new. Sell your haul for upgrades and prizes.',
    image: './public/screenshots/ball-pit.webp',
    path: './src/games/ball-pit/index.html',
  },
  {
    id: 'spooky-santa',
    category: 'arcade',
    title: 'Spooky Santa',
    description:
      'Sneak down the chimney, dodge flashlight beams, the dog and the sweeping tree lights, and leave every present without being detected before sunrise.',
    image: './public/screenshots/spooky-santa.webp',
    path: './src/games/spooky-santa/index.html',
  },
  {
    id: 'pizza-homestead',
    category: 'arcade',
    title: 'Pizza Homestead: Fun Room Rush',
    description:
      'Raid a very sincere pizza buffet, eat slices at the booths for arcade money, and whack Hank the mascot in the Fun Room before Mom says it is time to go.',
    image: './public/screenshots/pizza-homestead.webp',
    path: './src/games/pizza-homestead/index.html',
  },
  {
    id: 'claw-machine',
    category: 'arcade',
    title: 'Claw Crew',
    description:
      'Steer the claw and fill your saved Plushie Dex with 100 original characters — including a wild digital circus and some cute-spooky friends.',
    image: './public/screenshots/claw-machine.webp',
    path: './src/games/claw-machine/index.html',
    /** Claw Crew tracks a collection, so its board shows progress, not a best. */
    progress: { total: 100, unit: 'plushies' },
  },
  {
    id: 'christmas-trees-and-missals',
    category: 'arcade',
    title: 'Christmas Trees and Missals',
    description:
      'Decorate the town tree with hundreds of ornaments from every holiday, then launch it like a rocket at a random landmark. Every ornament comes back, and fancier decorations pay better.',
    image: './public/screenshots/christmas-trees-and-missals.webp',
    path: './src/games/christmas-trees-and-missals/index.html',
    /** Tracks the ornament album, so its board shows progress, not a best. */
    progress: { total: 180, unit: 'ornaments' },
  },
  {
    id: 'crypt-crawl',
    category: 'adventure',
    title: 'Crypt Crawl',
    description:
      'Match. Drag. Slay. Pick a hero, drag through matching tiles, and crawl as deep into the crypt as you can — swords hurt the silly monsters, shields block their bites, potions heal you, and coins are treasure. A boss waits every 5th floor.',
    image: './public/screenshots/crypt-crawl.svg',
    path: './src/games/crypt-crawl/index.html',
  },
  {
    id: 'zombie-deer',
    category: 'arcade',
    title: 'Zombie Deer: Christmas Edition',
    description:
      'Defend a snow-covered house from waves of zombie reindeer. Throw snowballs, light up the tree, and call Bear the puppy for backup.',
    image: './public/screenshots/zombie-deer.webp',
    path: './src/games/zombie-deer/index.html',
  },
  {
    id: 'the-grin',
    category: 'adventure',
    title: 'The Grin',
    description:
      'A four-stage bullet-hell boss fight with touch controls. Something at the end of the hallway is wearing a smile you recognise, and it is coming apart. Dodge, strike, and decide whether to spare what is left.',
    image: './public/screenshots/the-grin.webp',
    path: './src/games/the-grin/index.html',
  },
  {
    id: 'spark-curfew',
    category: 'arcade',
    title: 'Spark Curfew',
    description:
      'Run a backyard fireworks show before curfew. Little fireworks bring the daylight, the big shells only go up at night, and Big Bertha ends the whole street in a white flash. The faster you light her, the bigger your time bonus.',
    image: './public/screenshots/spark-curfew.webp',
    path: './src/games/spark-curfew/index.html',
  },
  {
    id: 'bear',
    category: 'cozy',
    title: 'Bear the Puppy',
    description:
      'Take care of Bear, a cute black and white Shih Tzu puppy. Feed him, play fetch, and tuck him into bed!',
    image: './public/screenshots/bear.webp',
    path: './src/games/bear/index.html',
  },
  {
    id: 'aisle-rush',
    category: 'arcade',
    title: "Aisle Rush '85",
    description:
      'The supermarket game show where the groceries are free and the clock is not. Answer grocery questions to buy sweep time, then race a neon 1980s supermarket for giant bonuses and hidden cash. Win the checkout and chase the $5,000 Bonus Sweep.',
    image: './public/screenshots/aisle-rush.svg',
    path: './src/games/aisle-rush/index.html',
  },
  {
    id: 'long-stair',
    category: 'adventure',
    title: 'The Long Stair',
    description:
      'A gothic turn-based roguelike in the cellar. Muster four flawed heroes, descend six procedural floors by lamplight, and manage the wounds and dread they bring back up. Something is kneeling at the bottom, and it knows the lamp.',
    image: './public/screenshots/long-stair.svg',
    path: './src/games/long-stair/index.html',
  },
  {
    id: 'survive-thanksgiving',
    category: 'adventure',
    title: 'Survive Thanksgiving 2026',
    description:
      'Four inches of snow, one turkey with no electricity, and a cousin with a very good throwing arm. Drive for biscuits, rescue dinner at Aunt Pat\'s, out-snowball CJ, protect Grandma\'s pickles from the pickle bandit, slide like a penguin, and protect two brains from screen time.',
    image: './public/screenshots/survive-thanksgiving.svg',
    path: './src/games/survive-thanksgiving/index.html',
  },

  {
    id: 'ashveil',
    category: 'adventure',
    title: 'Ashveil',
    description:
      'A hand-drawn gothic action RPG in the shadow of the Ninth Watch. Choose an Emberknight, Bonecaller or Gloomrunner, cross the ash-fall moor, and descend through the Ossuary to silence the thing that has been singing since the last bell. Click to move, click to kill, and take what the dead were keeping.',
    image: './public/screenshots/ashveil.jpg',
    path: './src/games/ashveil/index.html',
  },
  {
    id: 'beat-garden',
    category: 'music',
    title: 'Beat Garden',
    description:
      'A kid-sized song studio: tap colourful pads to plant drums, notes and chords, use the melody piano to give every step its own pitch, and pick chords that always fit the pentatonic, major or minor scale. Build parts A to D, stack them in Song order, and save your songs in the browser.',
    image: './public/screenshots/beat-garden.svg',
    path: './src/games/beat-garden/index.html',
  },
  {
    id: 'deep-diver',
    category: 'adventure',
    title: 'Deep Diver Aquarium',
    description:
      'The pier is closed and the water is black. Dive for treasure, rubbish and things that were better left down there, then keep a small aquarium lit so the visitors keep paying.',
    image: './public/screenshots/deep-diver.svg',
    path: './src/games/deep-diver/index.html',
    /** Tracks the collection, so its board shows progress, not a best. */
    progress: { total: 59, unit: 'discoveries' },
  },
  {
    id: 'tiny-trigger',
    category: 'arcade',
    title: 'Tiny Trigger',
    description:
      'A thumb-sized first-person free-for-all in a giant bedroom. Five bot snipers patrol the furniture, telegraph their shots with a red laser, and respawn as fast as you can drop them. Climb the books, hide behind the soda can, scope in, and score by eliminations before the two-minute clock runs out.',
    image: './public/screenshots/tiny-trigger.svg',
    path: './src/games/tiny-trigger/index.html',
  },
  {
    id: 'zoo-sling',
    category: 'arcade',
    title: 'Zoo Sling',
    description:
      'Explore a colourful zoo map, then slingshot snacks into hungry mouths in the Arctic, Aquatics, Safari and Jungle habitats. Follow the dotted aim line, earn stars, find surprise ice-cream bonus rounds and spend your coins on upgrades.',
    image: './public/screenshots/zoo-sling.svg',
    path: './src/games/zoo-sling/index.html',
  },
  {
    id: 'foos',
    category: 'adventure',
    title: 'Foos',
    description:
      'Catch light-touched monsters in a small 8-bit saga. Explore Mosswild Path, Mistmere Marsh and Cinder Peak, battle wild Foos in turn-based fights, throw Lumen Jars to befriend them, and relight the valley before the Gloam takes it.',
    image: './public/screenshots/foos.svg',
    path: './src/games/foos/index.html',
    /** Tracks the Foos Journal, so its board shows progress, not a best. */
    progress: { total: 12, unit: 'foos' },
  },
  {
    id: 'drone-drop',
    category: 'arcade',
    title: 'Drone Drop',
    description:
      'Tap fast to load an egg onto your three-drone squad, fly up to the sky town and aim the plus-sign circle at the golden main house. Drop eggs on the dots, build a main-house streak and beat the 75-second clock.',
    image: './public/screenshots/drone-drop.svg',
    path: './src/games/drone-drop/index.html',
  },
];
