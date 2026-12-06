/* ------------------------------------------------------------------ *
 * Deep Diver Aquarium — ocean content
 * Everything hiding in the sea lives here: trash to clear up, treasure
 * to sell, coral and sea creatures for the tanks, and the shop
 * upgrades that turn a little aquarium into a very good day out.
 * ------------------------------------------------------------------ */

export const GAME_ID = 'deep-diver';

export const STARTING_COINS = 30;

/** The tank you open with, so the shop is never empty on day one. */
export const STARTER_TANK = ['guppy'];

export const RARITIES = {
  trash: {
    id: 'trash',
    label: 'Trash',
    weight: 49,
    luckBoost: -0.22,
    color: '#9fb0c0',
  },
  common: {
    id: 'common',
    label: 'Common',
    weight: 31,
    luckBoost: 0.02,
    color: '#8ee6ff',
  },
  uncommon: {
    id: 'uncommon',
    label: 'Uncommon',
    weight: 18,
    luckBoost: 0.14,
    color: '#7dffb0',
  },
  rare: {
    id: 'rare',
    label: 'Rare',
    weight: 6.3,
    luckBoost: 0.55,
    color: '#c9a0ff',
  },
  legendary: {
    id: 'legendary',
    label: 'Legendary',
    weight: 1.2,
    luckBoost: 1.3,
    color: '#ffd93d',
  },
};

/** What a sea friend is worth to the tanks. Coral is a little quieter. */
const CREATURE_APPEAL = { common: 2, uncommon: 4, rare: 8, legendary: 14 };
const CORAL_APPEAL = { common: 2, uncommon: 3, rare: 5 };

/** Display cases hold the really good finds, and everyone stops to look. */
const DISPLAY_APPEAL = { rare: 18, legendary: 40 };

/* The gallery opens holding sixty people a day. Lights and the sign pull a
   bigger crowd and build out the room for it, so neither upgrade is ever
   spent on a gallery that is already full: at the top level the room holds a
   hundred and sixty, twice the crowd the old fixed roof allowed. */
export const VISITOR_CAP_BASE = 60;
export const LIGHTS_SEATS = 10;
export const SIGN_SEATS = 15;
export const visitorCap = (lights = 0, sign = 0) =>
  VISITOR_CAP_BASE + lights * LIGHTS_SEATS + sign * SIGN_SEATS;

/* id, name, emoji, kind, rarity, low value, high value, blurb */
const FIND_ROWS = [
  // ---------------------------------------------------------- the trash
  ['plastic-bottle', 'Plastic Bottle', '🧴', 'trash', 'trash', 2, 5, 'Somebody’s picnic, now a very small flat for a fish.'],
  ['rusty-can', 'Rusty Can', '🥫', 'trash', 'trash', 2, 5, 'It rolled down here in 1998 and stayed.'],
  ['floating-bag', 'Floating Bag', '🛍️', 'trash', 'trash', 2, 4, 'It drifted for a thousand kilometres to be here.'],
  ['sunken-boot', 'Sunken Boot', '🥾', 'trash', 'trash', 3, 6, 'One boot. The other one is still out there somewhere.'],
  ['lost-tire', 'Lost Tire', '🛞', 'trash', 'trash', 3, 6, 'A crab has been living in it for years.'],
  ['soggy-newspaper', 'Soggy Newspaper', '📰', 'trash', 'trash', 2, 4, 'The headline still says SUNNY.'],
  ['straw-cup', 'Cup With Straw', '🥤', 'trash', 'trash', 2, 5, 'The straw is the only bit a fish can use.'],
  ['single-sandal', 'Single Sandal', '🩴', 'trash', 'trash', 3, 6, 'Somebody hopped home barefoot.'],
  ['tangled-net', 'Tangled Net', '🕸️', 'trash', 'trash', 2, 5, 'Somebody’s fishing trip ended badly.'],
  ['soggy-cardboard', 'Soggy Cardboard', '🗃️', 'trash', 'trash', 2, 4, 'It used to be a box. Now it is a suggestion of a box.'],
  ['empty-jar', 'Empty Jar', '🫙', 'trash', 'trash', 2, 5, 'The label says PICKLES. It is the only clue.'],
  ['plastic-fork', 'Plastic Fork', '🍴', 'trash', 'trash', 2, 4, 'One prong bent. It still works.'],
  ['trolley-wheel', 'Trolley Wheel', '🛒', 'trash', 'trash', 3, 6, 'The trolley is somewhere. The wheel is here.'],
  ['bottle-cap', 'Bottle Cap', '🔘', 'trash', 'trash', 2, 4, 'It came off a beer nobody remembers.'],
  ['rubber-duck', 'Rubber Duck', '🦆', 'trash', 'trash', 3, 7, 'It has seen things. It is still smiling.'],
  ['sunken-teapot', 'Sunken Teapot', '🫖', 'trash', 'trash', 3, 7, 'It pours seawater now. Very slowly.'],
  ['ballet-shoe', 'Ballet Shoe', '🩰', 'trash', 'trash', 3, 6, 'Somebody left mid-swim.'],
  ['chip-packet', 'Chip Packet', '🍟', 'trash', 'trash', 2, 4, 'The chips are long gone. The packet remains.'],
  ['flat-battery', 'Flat Battery', '🔋', 'trash', 'trash', 2, 4, 'It has been at zero since the nineties.'],
  ['lost-fishing-line', 'Lost Fishing Line', '🎣', 'trash', 'trash', 3, 6, 'Somebody’s line. Nobody’s fish.'],

  // ------------------------------------------------------ common treasure
  ['sea-glass', 'Sea Glass', '💠', 'treasure', 'common', 8, 14, 'The ocean sanded it round and blue.'],
  ['barnacled-coin', 'Barnacled Coin', '🪙', 'treasure', 'common', 9, 16, 'It buys you absolutely nothing now.'],
  ['silver-spoon', 'Silver Spoon', '🥄', 'treasure', 'common', 10, 18, 'Someone dropped it off a party boat.'],
  ['brass-key', 'Brass Key', '🔑', 'treasure', 'common', 10, 18, 'Nobody knows what it opens. Still nice.'],
  ['spiral-shell', 'Spiral Shell', '🐚', 'treasure', 'common', 8, 15, 'Hold it to your ear and the sea is in there.'],
  ['message-bottle', 'Message Bottle', '🍾', 'treasure', 'common', 12, 20, 'The note just says “hi :)” in very good handwriting.'],
  ['smooth-pebble', 'Smooth Pebble', '🪨', 'treasure', 'common', 6, 12, 'The sea spent forty years on it and it shows.'],
  ['sinker-weight', 'Sinker Weight', '⚖️', 'treasure', 'common', 8, 15, 'It held a fishing line. Now it holds a spot in the bag.'],
  ['eight-ball', 'Lost Eight Ball', '🎱', 'treasure', 'common', 9, 16, 'The sea rolled it. It came up wet.'],
  ['brass-hook', 'Brass Hook', '🪝', 'treasure', 'common', 10, 18, 'It caught a boot once and never recovered.'],
  ['little-bell', 'Little Bell', '🔔', 'treasure', 'common', 12, 20, 'It rings a note and the whole reef goes quiet.'],
  ['magnifier', 'Skipper’s Magnifier', '🔎', 'treasure', 'common', 9, 16, 'It shows exactly how small everything is down here.'],
  ['lost-dice', 'Lost Dice', '🎲', 'treasure', 'common', 8, 15, 'Somebody was playing for keeps and lost.'],
  ['white-bishop', 'White Bishop', '♟️', 'treasure', 'common', 10, 18, 'It fell off a table on a boat. A very long game.'],
  ['wet-harmonica', 'Wet Harmonica', '🎵', 'treasure', 'common', 11, 19, 'It plays one note, and only one note.'],
  ['skipper-goggles', 'Skipper’s Goggles', '🥽', 'treasure', 'common', 10, 18, 'The strap snapped. The skipper did not notice.'],
  ['lost-comb', 'Lost Comb', '🪮', 'treasure', 'common', 6, 12, 'Somebody’s holiday hair is ruined.'],
  ['key-on-string', 'Key on a String', '🗝️', 'treasure', 'common', 12, 20, 'Still on its string. Still opening nothing.'],

  // ---------------------------------------------------- uncommon treasure
  ['gold-ring', 'Gold Ring', '💍', 'treasure', 'uncommon', 35, 75, 'Somebody is going to be very happy about this.'],
  ['pearl-string', 'String of Pearls', '📿', 'treasure', 'uncommon', 48, 100, 'Still tied, still pearly, still lost.'],
  ['pocket-watch', 'Pocket Watch', '⌚', 'treasure', 'uncommon', 52, 115, 'It stopped at 4:20. On a Tuesday, probably.'],
  ['little-idol', 'Little Idol', '🗿', 'treasure', 'uncommon', 44, 94, 'It hums quietly when you pick it up.'],
  ['fish-fossil', 'Fish Fossil', '🦴', 'treasure', 'uncommon', 40, 85, 'This fish was having a much worse day than you.'],
  ['music-box', 'Sunken Music Box', '🎶', 'treasure', 'uncommon', 56, 125, 'It still plays three notes of something lovely.'],
  ['sunken-pen', 'Sunken Fountain Pen', '🖊️', 'treasure', 'uncommon', 40, 90, 'It still has ink. It has a lot of water too.'],
  ['waterlogged-camera', 'Waterlogged Camera', '📷', 'treasure', 'uncommon', 45, 100, 'Forty photos of the sea. None of the seal.'],
  ['sunken-record', 'Sunken Record', '💿', 'treasure', 'uncommon', 40, 95, 'It still plays. It skips at the good part.'],
  ['silver-medal', 'Second-Place Medal', '🥈', 'treasure', 'uncommon', 48, 105, 'Somebody was very nearly excellent.'],
  ['theatre-mask', 'Old Theatre Mask', '🎭', 'treasure', 'uncommon', 55, 120, 'That was a very dramatic sinking.'],
  ['brass-telescope', 'Brass Telescope', '🔭', 'treasure', 'uncommon', 52, 115, 'The reef was beautiful from up there.'],
  ['skipper-whistle', 'Skipper’s Whistle', '📯', 'treasure', 'uncommon', 45, 100, 'The skipper blew it once. Then he went quiet.'],
  ['sunken-teacup', 'Sunken Teacup', '☕', 'treasure', 'uncommon', 38, 90, 'It still has tea in it. It should not.'],
  ['galley-lantern', 'Galley Lantern', '🏮', 'treasure', 'uncommon', 50, 110, 'It still burns when it is held up. Do not ask how.'],
  ['bosuns-charm', 'Bosun’s Charm', '🧿', 'treasure', 'uncommon', 42, 95, 'It keeps the sea off the boat. On the boat it works.'],
  ['sheet-music', 'Sodden Sheet Music', '🎼', 'treasure', 'uncommon', 35, 85, 'The pages are all a bit blurred now. The tune is not.'],
  ['lost-suitcase', 'Lost Suitcase', '🧳', 'treasure', 'uncommon', 60, 130, 'It has a sandal inside and nothing else.'],

  // -------------------------------------------------------- rare treasure
  ['diamond-ring', 'Diamond Ring', '💎', 'treasure', 'rare', 150, 330, 'It sparkles even in the deep, where there is no light.'],
  ['tiny-crown', 'Tiny Crown', '👑', 'treasure', 'rare', 180, 400, 'A king of somewhere small, probably a crab.'],
  ['huge-emerald', 'Huge Emerald', '💚', 'treasure', 'rare', 170, 380, 'Green enough to glow through the whole case.'],
  ['deep-sapphire', 'Deep Sapphire', '🔷', 'treasure', 'rare', 160, 350, 'It is the exact colour of the water down here.'],
  ['captains-compass', 'Captain’s Compass', '🧭', 'treasure', 'rare', 170, 400, 'It points straight down. Not useful. Very pretty.'],
  ['treasure-map', 'Waterlogged Map', '🗺️', 'treasure', 'rare', 140, 300, 'X marks the spot. The spot is now underwater.'],
  ['sunken-clock', 'Sunken Grandfather Clock', '🕰️', 'treasure', 'rare', 190, 400, 'It is still keeping perfect time.'],
  ['bronze-lion', 'Little Bronze Lion', '🦁', 'treasure', 'rare', 180, 380, 'It was somebody’s very serious ornament.'],
  ['little-dresser', 'Sunken Chest of Drawers', '🗄️', 'treasure', 'rare', 160, 350, 'Every drawer is full of sand and one sock.'],
  ['waterlogged-violin', 'Waterlogged Violin', '🎻', 'treasure', 'rare', 195, 400, 'It plays a deep, slow note. By accident.'],
  ['cut-ruby', 'Cut Ruby', '♦️', 'treasure', 'rare', 185, 395, 'The sea cut it. Very tidily, in fact.'],
  ['sunken-opal', 'White Opal', '🪩', 'treasure', 'rare', 180, 390, 'It changes colour when you tilt it.'],
  ['gold-rosette', 'Gold Rosette', '🏵️', 'treasure', 'rare', 170, 360, 'Somebody won a prize with this on.'],
  ['framed-painting', 'Framed Painting', '🖼️', 'treasure', 'rare', 160, 350, 'The sea got into the frame. It improved it.'],
  ['antique-scroll', 'Antique Scroll', '📜', 'treasure', 'rare', 150, 330, 'It is a treasure map of a treasure map.'],
  ['sunken-model-ship', 'Model Ship in a Bottle', '⛵', 'treasure', 'rare', 175, 380, 'The bottle is full of seawater now, so the ship can sail.'],
  ['silver-coupe', 'Silver Coupe', '🥂', 'treasure', 'rare', 165, 355, 'It still has a toast in it. The toast is seawater.'],
  ['gold-doubloon', 'Gold Doubloon', '🟡', 'treasure', 'rare', 175, 360, 'A big yellow coin for a big yellow price.'],
  ['ballroom-chandelier', 'Ballroom Chandelier', '🕯️', 'treasure', 'rare', 150, 330, 'It lit a very small cabin. It is somehow still on.'],
  ['steamship-whistle', 'Steamship Whistle', '📢', 'treasure', 'rare', 155, 340, 'It sounded at the dock. The dock is forty metres down.'],

  // --------------------------------------------------- legendary treasure
  ['heart-of-the-ocean', 'Heart of the Ocean', '💗', 'treasure', 'legendary', 700, 1800, 'The big blue stone from the very last scene.'],
  ['captains-chest', 'Captain’s Chest', '🧰', 'treasure', 'legendary', 620, 1500, 'The lock rusted shut. Bring the whole chest up.'],
  ['golden-anchor', 'Golden Anchor', '⚓', 'treasure', 'legendary', 800, 2000, 'It held a ship. Now it holds a place in the case.'],
  ['old-phone', 'Phone From 2009', '📱', 'treasure', 'legendary', 500, 1200, 'Still at 41%. Somebody is still texting it.'],
  ['time-capsule', 'Time Capsule', '📦', 'treasure', 'legendary', 560, 1400, 'Sealed until 2098. Sorry, opening it anyway.'],
  ['golden-throne', 'Golden Throne', '🪑', 'treasure', 'legendary', 850, 2000, 'Somebody sat on it and then the sea came in.'],
  ['kings-sword', 'King’s Sword', '⚔️', 'treasure', 'legendary', 700, 1600, 'It is still sharp. Do not test that.'],
  ['cursed-skull', 'Cursed Skull', '💀', 'treasure', 'legendary', 780, 1750, 'It came with a warning. The warning has rubbed off.'],
  ['sunken-car', 'Sunken Car', '🚗', 'treasure', 'legendary', 600, 1500, 'The keys are still in it. It is still running.'],
  ['old-diving-helmet', 'Old Diving Helmet', '⛑️', 'treasure', 'legendary', 500, 1200, 'Somebody came down here properly.'],
  ['golden-tooth', 'Golden Tooth', '🦷', 'treasure', 'legendary', 480, 1150, 'The sea took the rest of him, very politely.'],
  ['pirate-flag', 'Pirate Flag', '🏴‍☠️', 'treasure', 'legendary', 560, 1300, 'It still flies. It is very wet.'],
  ['jewel-lotus', 'Jewel Lotus', '🪷', 'treasure', 'legendary', 620, 1400, 'It opens once a century, right on cue.'],
  ['sunken-meteorite', 'Sunken Meteorite', '☄️', 'treasure', 'legendary', 750, 1700, 'It came a very long way to be here.'],
  ['top-hat', 'Lost Top Hat', '🎩', 'treasure', 'legendary', 640, 1400, 'It held a very rich head. Probably a famous one.'],

  // ---------------------------------------------------------- the coral
  ['sea-fan', 'Sea Fan', '🌿', 'coral', 'common', 6, 14, 'It waves in the current like it is saying hello.'],
  ['tube-sponge', 'Tube Sponge', '🧽', 'coral', 'common', 5, 12, 'A small blue tube with big opinions.'],
  ['kelp-sprig', 'Kelp Sprig', '🌾', 'coral', 'common', 4, 10, 'It grows about a metre a day. Show-off.'],
  ['brain-coral', 'Brain Coral', '🧠', 'coral', 'uncommon', 30, 70, 'It looks like it is thinking very hard.'],
  ['pink-anemone', 'Pink Anemone', '🌺', 'coral', 'uncommon', 30, 65, 'Clownfish move in within a week.'],
  ['glow-coral', 'Glow Coral', '🪸', 'coral', 'uncommon', 40, 90, 'It glows a little at night, all by itself.'],
  ['star-coral', 'Star Coral', '⭐', 'coral', 'rare', 90, 200, 'Every arm has a tiny arm of its own.'],
  ['bubble-coral', 'Bubble Coral', '🫧', 'coral', 'rare', 80, 180, 'It is full of bubbles and it is not sorry.'],

  ['lettuce-coral', 'Lettuce Coral', '🥬', 'coral', 'common', 6, 13, 'It looks like lunch. It is not lunch.'],
  ['finger-coral', 'Finger Coral', '🤙', 'coral', 'common', 5, 12, 'It is a small waving pink hand.'],
  ['club-coral', 'Club Coral', '🏏', 'coral', 'common', 6, 14, 'It is entirely made of small clubs.'],
  ['trumpet-coral', 'Trumpet Coral', '🎺', 'coral', 'common', 7, 14, 'It is very loud for something so quiet.'],
  ['lemon-coral', 'Lemon Coral', '🍋', 'coral', 'common', 5, 12, 'Yellow enough to squint at.'],
  ['daisy-coral', 'Daisy Coral', '🌼', 'coral', 'common', 6, 13, 'The flowers that are actually animals.'],

  ['mushroom-coral', 'Mushroom Coral', '🍄', 'coral', 'uncommon', 30, 70, 'It looks like a mushroom. It is a coral. It is confused.'],
  ['hammer-coral', 'Hammer Coral', '🔨', 'coral', 'uncommon', 32, 72, 'It built nothing. It is only shaped like a hammer.'],
  ['torch-coral', 'Torch Coral', '🔦', 'coral', 'uncommon', 35, 80, 'It lights the way for exactly nobody.'],
  ['candy-coral', 'Candy Coral', '🍬', 'coral', 'uncommon', 33, 75, 'Do not lick it. It regenerates anyway.'],
  ['fire-coral', 'Fire Coral', '🔥', 'coral', 'uncommon', 40, 90, 'Do not touch it. Obviously.'],
  ['elk-horn-coral', 'Elk Horn Coral', '🦌', 'coral', 'uncommon', 36, 82, 'It grew horns. It is not sorry.'],

  ['acropora-coral', 'Acropora Coral', '🌸', 'coral', 'rare', 90, 200, 'It flowers once a year, underwater.'],
  ['chalice-coral', 'Chalice Coral', '🏺', 'coral', 'rare', 94, 200, 'It holds a very small amount of sea.'],
  ['elegance-coral', 'Elegance Coral', '💃', 'coral', 'rare', 85, 190, 'It sways like nobody is watching.'],
  ['dragon-coral', 'Dragon Coral', '🐲', 'coral', 'rare', 100, 200, 'It is a very small dragon. It lives in a vase.'],
];

export const FINDS = FIND_ROWS.map(([id, name, emoji, kind, rarity, min, max, blurb]) => {
  const displayable = kind !== 'coral' && (rarity === 'rare' || rarity === 'legendary');
  /* The shallow reef is nearly all trash and common treasure. Lifting those
     two tiers is what makes a first dive pay for its air; the rarer finds
     and everything deeper keep their own values. */
  const shallowLift = rarity === 'trash' ? 1.8 : rarity === 'common' ? 1.4 : 1;
  return {
    id,
    name,
    emoji,
    kind,
    rarity,
    min: Math.round(min * shallowLift),
    max: Math.round(max * shallowLift),
    blurb,
    rarityLabel: RARITIES[rarity].label,
    color: RARITIES[rarity].color,
    displayable,
    placeable: kind === 'coral',
    appeal: displayable
      ? DISPLAY_APPEAL[rarity] || 0
      : kind === 'coral'
        ? CORAL_APPEAL[rarity] || 0
        : 0,
  };
});

/* id, name, emoji, rarity, low value, high value, blurb */
const CREATURE_ROWS = [
  ['guppy', 'Guppy', '🐟', 'common', 10, 20, 'The friendliest fish in the whole ocean.'],
  ['clownfish', 'Clownfish', '🐠', 'common', 12, 24, 'Hides in anemones and waves at visitors.'],
  ['rock-crab', 'Rock Crab', '🦀', 'common', 10, 22, 'Walks sideways. On purpose.'],
  ['cleaner-shrimp', 'Cleaner Shrimp', '🦐', 'common', 12, 26, 'Tidies the other fish for free.'],
  ['sea-snail', 'Sea Snail', '🐌', 'common', 8, 18, 'Slow, shiny and extremely relaxed.'],

  ['starfish', 'Starfish', '⭐', 'uncommon', 35, 70, 'It can grow a whole new arm if it loses one.'],
  ['moon-jelly', 'Moon Jelly', '🪼', 'uncommon', 38, 76, 'It glows softly and has no bones at all.'],
  ['pufferfish', 'Pufferfish', '🐡', 'uncommon', 40, 80, 'It puffs up whenever somebody takes a photo.'],
  ['blue-lobster', 'Blue Lobster', '🦞', 'uncommon', 45, 90, 'One in two million, and he absolutely knows it.'],
  ['reef-squid', 'Reef Squid', '🦑', 'uncommon', 42, 84, 'It changes colour when it gets excited.'],

  ['sea-turtle', 'Sea Turtle', '🐢', 'rare', 120, 240, 'It has been swimming since the dinosaurs.'],
  ['octopus', 'Octopus', '🐙', 'rare', 130, 260, 'It can open a jar. It will open a jar.'],
  ['harbour-seal', 'Harbour Seal', '🦭', 'rare', 140, 280, 'It does laps along the glass and steals the show.'],
  ['sea-otter', 'Sea Otter', '🦦', 'rare', 150, 300, 'It floats on its back and holds hands with a friend.'],
  ['dolphin', 'Dolphin', '🐬', 'rare', 160, 320, 'It follows the visitors from one end of the tank to the other.'],

  ['manatee', 'Manatee', '🐋', 'legendary', 420, 900, 'The gentlest giant in the ocean. Loves a good lettuce.'],
  ['baby-whale', 'Baby Whale', '🐳', 'legendary', 480, 1000, 'Enormous. Still growing. Very polite.'],
  ['leafy-seadragon', 'Leafy Sea Dragon', '🐉', 'legendary', 400, 850, 'Looks like seaweed, swims like a small dragon.'],
  ['axolotl', 'Axolotl', '🦎', 'legendary', 380, 820, 'Smiles at everyone. It never stops smiling.'],
  ['giant-clam', 'Giant Clam', '🦪', 'legendary', 420, 880, 'Opens up once a day just to say hello.'],

  // A few more friends for the tanks.
  ['rockpool-frog', 'Rockpool Frog', '🐸', 'common', 10, 22, 'It walks on its fins when the water gets boring.'],
  ['sea-cucumber', 'Sea Cucumber', '🥒', 'common', 8, 18, 'It breathes through its bottom and is fine with it.'],
  ['hermit-crab', 'Hermit Crab', '🐚', 'common', 12, 26, 'A borrowed house and no plans to move out.'],
  ['bay-prawn', 'Bay Prawn', '🍤', 'common', 10, 22, 'It is mostly a very small dragon.'],
  ['brittle-star', 'Brittle Star', '🌟', 'common', 12, 24, 'A starfish that waves its arms about.'],
  ['sand-hopper', 'Sand Hopper', '🦗', 'common', 8, 18, 'It jumps when the wave pulls back. Very small, very fast.'],

  ['moray-eel', 'Moray Eel', '🐍', 'uncommon', 50, 100, 'It is a long argument with a face.'],
  ['butterflyfish', 'Butterflyfish', '🦋', 'uncommon', 45, 90, 'It does not fly. It wishes it could.'],
  ['angelfish', 'Angelfish', '👼', 'uncommon', 50, 100, 'It glides about like it owns the tank.'],
  ['parrotfish', 'Parrotfish', '🦜', 'uncommon', 55, 105, 'It eats the coral and poops out the beach.'],
  ['triggerfish', 'Triggerfish', '🤡', 'uncommon', 55, 105, 'It has a face on its side and a temper.'],
  ['seahorse', 'Seahorse', '🐴', 'uncommon', 55, 105, 'It is a fish that decided to be a horse instead.'],

  ['reef-shark', 'Reef Shark', '🦈', 'rare', 220, 320, 'It is just passing through. Probably.'],
  ['little-penguin', 'Little Penguin', '🐧', 'rare', 160, 300, 'It swims better than it walks and it knows it.'],
  ['eagle-ray', 'Eagle Ray', '🦅', 'rare', 150, 300, 'It flies through the water. It has the wings for it.'],
  ['ocean-sunfish', 'Ocean Sunfish', '🌞', 'rare', 180, 310, 'It is a very large, very confused pancake.'],
  ['manta-ray', 'Manta Ray', '🪁', 'rare', 200, 320, 'It flies through the water and never touches the bottom.'],
  ['wobbegong', 'Wobbegong', '🧶', 'rare', 160, 300, 'It is a shark that pretends to be a carpet. It is a carpet.'],

  ['alligator-gar', 'Alligator Gar', '🐊', 'legendary', 520, 1000, 'It is a fish that looks like it is not.'],
  ['whale-shark', 'Whale Shark', '🐋', 'legendary', 700, 1000, 'It is a shark that decided to be a whale about it.'],
  ['giant-squid', 'Giant Squid', '🦑', 'legendary', 480, 900, 'It has an eye the size of a dinner plate.'],
  ['blue-ringed-octopus', 'Blue-Ringed Octopus', '🐙', 'legendary', 450, 850, 'Very pretty. Very much do not touch.'],
  ['coelacanth', 'Coelacanth', '🐟', 'legendary', 500, 950, 'It was extinct for a while. It got better.'],
  ['narwhal', 'Narwhal', '🐳', 'legendary', 600, 1000, 'It is a whale with a hat that is also a tooth.'],
];

/* The only salamander glyph is green, and an axolotl is not. */
const EMOJI_TINT = { axolotl: 'hue-rotate(180deg) saturate(1.6)' };

export const CREATURES = CREATURE_ROWS.map(([id, name, emoji, rarity, min, max, blurb]) => ({
  id,
  name,
  emoji,
  kind: 'creature',
  rarity,
  min,
  max,
  blurb,
  rarityLabel: RARITIES[rarity].label,
  color: RARITIES[rarity].color,
  tint: EMOJI_TINT[id] || null,
  displayable: false,
  placeable: true,
  appeal: CREATURE_APPEAL[rarity] || 0,
}));

/* --------------------------------------------------------------- the deep
   One creature in the whole ocean is not in a table and is never rolled:
   the Kraken. It keeps to the black end of the reef, it leaves faster than
   every pair of Flippers but the last, and the chase after it drinks a whole
   tank of air. Netting it is the end of the game, so it is placed by hand,
   once in a while, and it is the one thing the shop's glass case is for. */
export const KRAKEN = {
  id: 'kraken',
  name: 'The Kraken',
  emoji: '🐙',
  kind: 'creature',
  rarity: 'legendary',
  min: 2600,
  max: 4800,
  blurb: 'It was down here before the pier, and it would like the reef back.',
  rarityLabel: 'The Deep',
  color: '#ff7ad9',
  tint: 'hue-rotate(286deg) saturate(2.2)',
  displayable: true,
  placeable: false,
  boss: true,
  appeal: 220,
};

export const KRAKEN_ID = KRAKEN.id;

/* Everything that lives in the water, the Kraken included: these are the
   friends the ledger asks for, and netting the last of them is the end. */
export const SEA_FRIENDS = [...CREATURES, KRAKEN];

/* Coral was mapped above; give it its tank appeal too. */
export const CORAL = FINDS.filter((item) => item.kind === 'coral');
export const PLACEABLES = [...CREATURES, ...CORAL];
export const DISPLAYABLES = [...FINDS, KRAKEN].filter((item) => item.displayable);

const ITEM_BY_ID = new Map([...FINDS, ...CREATURES, KRAKEN].map((item) => [item.id, item]));

export const itemById = (id) => ITEM_BY_ID.get(id) || null;

export const TOTAL_DISCOVERIES = FINDS.length + CREATURES.length + 1;

/** Rarity weights for one luck bonus, normalised into a 0..1 table. */
export function rarityTable(luckBonus = 0) {
  const entries = Object.values(RARITIES).map((rarity) => ({
    rarity,
    weight: Math.max(0.02, rarity.weight * (1 + rarity.luckBoost * luckBonus)),
  }));
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0) || 1;
  return entries.map((entry) => ({ ...entry, chance: entry.weight / total }));
}

/** Pick a rarity tier. `allowTrash` is false for things that live. */
export function rollRarity(luckBonus = 0, random = Math.random, allowTrash = true) {
  const table = rarityTable(luckBonus).filter((entry) => allowTrash || entry.rarity.id !== 'trash');
  const total = table.reduce((sum, entry) => sum + entry.chance, 0) || 1;
  let roll = random() * total;
  for (const entry of table) {
    roll -= entry.chance;
    if (roll <= 0) return entry.rarity.id;
  }
  return table[table.length - 1].rarity.id;
}

/** A whole coin value inside the item's range. */
export function rollValue(item, random = Math.random) {
  if (!item) return 0;
  const span = item.max - item.min + 1;
  return item.min + Math.floor(random() * span);
}

/** A piece of trash or treasure, with the value of this particular find. */
export function rollFind(luckBonus = 0, random = Math.random) {
  const rarity = rollRarity(luckBonus, random, true);
  const pool = FINDS.filter((item) => item.rarity === rarity);
  if (!pool.length) return null;
  const item = pool[Math.floor(random() * pool.length)];
  return { item, value: rollValue(item, random) };
}

/** A sea friend. Nothing that lives counts as trash. */
export function rollCreature(luckBonus = 0, random = Math.random) {
  const rarity = rollRarity(luckBonus, random, false);
  const pool = CREATURES.filter((item) => item.rarity === rarity);
  if (!pool.length) return null;
  return pool[Math.floor(random() * pool.length)];
}

/* ------------------------------------------------------- shop upgrades */

export const UPGRADES = [
  {
    id: 'fins',
    name: 'Flippers',
    emoji: '🤿',
    max: 5,
    costs: [150, 600, 1400, 3200, 6000],
    blurb: 'Swim faster so the quick friends stop getting away.',
    effect: (level) => `${swimSpeed(level)} swim speed`,
  },
  {
    id: 'air',
    name: 'Air Tank',
    emoji: '🫧',
    max: 5,
    costs: [180, 450, 1100, 2600, 5500],
    blurb: 'More air means longer dives, and the deep is where it matters.',
    effect: (level) => `${airSeconds(level)} seconds of air`,
  },
  {
    id: 'bag',
    name: 'Dive Bag',
    emoji: '🎒',
    max: 4,
    costs: [150, 600, 1500, 3500],
    blurb: 'Carry more finds before you have to swim back up.',
    effect: (level) => `${bagSize(level)} finds per dive`,
  },
  {
    id: 'luck',
    name: 'Lucky Charm',
    emoji: '🍀',
    max: 5,
    costs: [350, 900, 2000, 4200, 8000],
    blurb: 'Better odds of the good stuff, and the sunlit reef leans even luckier.',
    effect: (level) =>
      level === 0
        ? 'Rarity luck normal'
        : `Rare +${rarityShareGain(level, 'rare')}% · legendary +${rarityShareGain(level, 'legendary')}%`,
  },
  {
    id: 'net',
    name: 'Butterfly Net',
    emoji: '🥅',
    max: 4,
    costs: [260, 800, 1800, 4000],
    blurb: 'Scoop up sea friends from further away.',
    effect: (level) => `${catchRadius(level)} cm net`,
  },
  {
    id: 'tanks',
    name: 'Fish Tanks',
    emoji: '🐠',
    max: 4,
    costs: [130, 700, 2100, 5400],
    blurb: 'Build another tank on the wall for another friend.',
    effect: (level) => `${tankCount(level)} tanks on the wall`,
  },
  {
    id: 'tankSize',
    name: 'Bigger Tanks',
    emoji: '🐳',
    max: 2,
    costs: [220, 950],
    blurb: 'Stretch every tank so more friends fit inside.',
    effect: (level) => `${tankSlots(level)} spots per tank`,
  },
  {
    id: 'display',
    name: 'Display Case',
    emoji: '🏆',
    max: 3,
    costs: [220, 850, 2700],
    blurb: 'Another glass shelf for the really rare finds.',
    effect: (level) => `${displaySlots(level)} display shelves`,
  },
  {
    id: 'lights',
    name: 'Reef Lights',
    emoji: '💡',
    max: 4,
    costs: [110, 380, 1300, 3400],
    blurb:
      'Better lighting lifts the place: more visitors every level, and more room to hold them.',
    effect: (level) =>
      `Visitors +${level * 5}% · +${level} a day · room for ${level * LIGHTS_SEATS} more`,
  },
  {
    id: 'sign',
    name: 'Neon Sign',
    emoji: '🪧',
    max: 4,
    costs: [100, 340, 1100, 3000],
    blurb:
      'Word gets around the boardwalk: a bigger crowd every level, and a bigger room for it.',
    effect: (level) =>
      `Visitors +${level * 12}% · +${level * 2} a day · room for ${level * SIGN_SEATS} more`,
  },
  {
    id: 'ticket',
    name: 'Ticket Price',
    emoji: '🎟️',
    max: 4,
    costs: [120, 450, 1400, 3600],
    blurb: 'Ask a little more at the door. Everyone still comes.',
    effect: (level) => `${(1 + level * 0.6).toFixed(1)} coins a ticket`,
  },
  {
    id: 'snacks',
    name: 'Snack Bar',
    emoji: '🍿',
    max: 3,
    costs: [240, 900, 2600],
    blurb: 'Popcorn and juice by the exit: a trickle that swells with the crowd.',
    effect: (level) => `+${level} a second · +2% per visitor`,
  },
];

export const UPGRADE_BY_ID = new Map(UPGRADES.map((upgrade) => [upgrade.id, upgrade]));

/* Coins come from two taps: the dive and the door. A crowded gallery keeps
   the till busy while the player is under, which used to make the last tiers
   of every track pocket change. Tiers past the second cost more, so each one
   still takes real play to reach; the first two are untouched, so the early
   game spends exactly as it always did. */
const TIER_COST_STEPS = [1, 1, 1.4, 1.9, 2.4];

/** Cost of the next level, or null when that track is maxed out. */
export function upgradeCost(upgrade, level) {
  if (level >= upgrade.max) return null;
  const step = TIER_COST_STEPS[Math.min(level, TIER_COST_STEPS.length - 1)];
  return Math.round(upgrade.costs[level] * step);
}

/* ------------------------------------------------------ balance helpers */

export const bagSize = (level) => 10 + level * 3;
/* Less air in the tank, and the pressure down deep drinks it faster. */
export const airSeconds = (level) => 24 + level * 10;
export const swimSpeed = (level) => 220 + level * 32;
/* The net should feel like the upgrade that finally makes friends catchable. */
export const catchRadius = (level) => 40 + level * 18;
export const tankSlots = (level) => 4 + level * 3;
export const tankCount = (level) => 1 + level;
export const displaySlots = (level) => 1 + level;

/* Luck leans the rarity rolls. Each level adds this much at every depth, but
   depth luck adds more the deeper you go, so one level buys the least down at
   the floor and the most on the sunlit reef. The shop quotes the floor case. */
export const LUCK_PER_LEVEL_FIND = 0.47;
export const LUCK_PER_LEVEL_FRIEND = 0.36;
export const REEF_DEPTH_LUCK = 0.55;
export const DEEP_DEPTH_LUCK = 2.84;

/** How much one more luck level moves a rarity's odds at one depth's luck. */
export function rarityGain(level, luckBoost, depthLuck = DEEP_DEPTH_LUCK) {
  const after = 1 + luckBoost * (LUCK_PER_LEVEL_FIND * level + depthLuck);
  const before = 1 + luckBoost * (LUCK_PER_LEVEL_FIND * (level - 1) + depthLuck);
  return Math.round((after / before - 1) * 100);
}

/** Share of finds that come back a given rarity, at one depth's luck. */
function findShare(level, id, depthLuck) {
  const table = rarityTable(LUCK_PER_LEVEL_FIND * level + depthLuck);
  const total = table.reduce((sum, entry) => sum + entry.weight, 0) || 1;
  const entry = table.find((candidate) => candidate.rarity.id === id);
  return (entry ? entry.weight : 0) / total;
}

/** How much one more luck level moves the share of finds that rarity is. */
export function rarityShareGain(level, id, depthLuck = DEEP_DEPTH_LUCK) {
  const after = findShare(level, id, depthLuck);
  const before = findShare(level - 1, id, depthLuck);
  return Math.round((after / before - 1) * 100);
}
