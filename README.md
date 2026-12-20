# Foofire Games

Foofire Games is a collection of browser games built with three.js for kids. Play free online games with no downloads and no accounts.

Tagline: **Games for kids.**

## Features

- Three.js games that run entirely in the browser
- Game portal with a library of 31 playable games, with search and category filters
- Dark, mobile-first responsive UI
- Local high scores saved in the browser (top five per game)
- Dedicated legal disclaimer page

## Project Structure

```text
src/
  main.js          # Portal: latest games + Games-page search/filter
  scores.js        # High-scores page
  data/games.js    # The 31 games: id, category, title, description, image, path
  utils/           # Shared scores, audio prefs, auto-pause, reduced-motion helpers
  vendor/
    three.module.js  # Shared Three.js r169, used by Earwarts + Keep.
                     # Other games still load three@0.168.0 from esm.sh;
                     # moving them to the shared copy is a planned follow-up.
  games/
    ashveil/        # Ashveil: gothic action RPG — three classes, loot, the Ossuary
    earwarts/       # Earwarts Academy: listening / ear-training adventure
    muddle-keep/    # Keep: cheerful dungeon-keeper lair tycoon
    survive-family-vacation/  # Seven-chapter supernatural road-trip mystery
    survive-thanksgiving/     # Six-chapter Thanksgiving snow-comedy adventure
    rough-housing/  # Rough Housing: local two-player couch-fort wrestling
    roost-rider/    # Roost Rider: first-person off-road motorcycle race
    roof-rider/     # Roof Rider: 2D rooftop motocross rhythm racer
    escape-earth/   # Escape Earth: Survive Grandma's House, four levels
    spot-your-friends/  # First-person hide-and-seek in a 3D house
    ball-pit/       # Ball Pit Bonanza: dig up treasure, sell it, upgrade
    bear/           # Bear the Puppy: feed, fetch, tuck in a Shih Tzu
    pizza-homestead/  # Pizza Homestead: Fun Room Rush
    claw-machine/   # Claw Crew: collect 100 original plushies
    christmas-trees-and-missals/  # Decorate the town tree, then launch it
    zombie-deer/    # Zombie Deer: Christmas Edition tower defence
    crypt-crawl/    # Crypt Crawl: match-drag-slay puzzle dungeon crawler
    aisle-rush/     # Aisle Rush '85: 80s supermarket game show
    long-stair/     # The Long Stair: gothic turn-based cellar roguelike
    spooky-santa/   # Spooky Santa: chimney stealth before sunrise
    spark-curfew/   # Spark Curfew: backyard fireworks before curfew
    the-grin/       # The Grin: four-stage bullet-hell boss fight
    phrase-pad/     # Phrase Pad: pocket touch synth, no wrong notes
    beat-garden/    # Beat Garden: kid-sized song studio with saved songs
    rhythm-break/   # Soft Reset: two-minute rhythm break
    drum-quest/     # Drum Quest: kid-sized 3D drum kit, Free Play, Learn with Jack
    deep-diver/     # Deep Diver Aquarium: dive the reef, run the aquarium shop
    tiny-trigger/   # Tiny Trigger: giant-bedroom first-person bot shooter
    zoo-sling/      # Zoo Sling: slingshot zoo feeding, ice-cream bonuses and upgrades
    foos/           # Foos: 8-bit monster-catching saga with 12 original Foos
    drone-drop/     # Drone Drop: tap-to-load egg deliveries from drones to sky-town dots
public/
  data/
    muddle-keep/   # rooms, creatures, spells, traps, heroes, levels (JSON)
    vacation/      # levels, dialogue, collectibles, achievements (JSON)
  screenshots/     # Portal card art (one image per game)
```

Game categories in `src/data/games.js` are `adventure`, `racing`, `music`,
`arcade` and `cozy`. They drive the filter chips on the Games page and the
small category tag on each game card.

## Local Preview

Serve the site over HTTP instead of opening files directly:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`.

### Earwarts Academy

Earwarts Academy is plain HTML, CSS and JavaScript with a vendored Three.js module.
There is no install or build step. Serve the repository root as above and open:

```text
http://localhost:8080/src/games/earwarts/
```

The GitHub Pages workflow uploads the source directly, so the game is available at
`/src/games/earwarts/index.html` alongside the other games.

### Survive Family Vacation

A seven-chapter mystery-comedy adventure: explore a 3D vacation, collect Vacation
Memories, investigate clues about the Vacation Collector, then survive a themed boss
encounter. Levels, dialogue, collectibles, achievements and cutscenes live in
`public/data/vacation/*.json`, so new vacations are a data change rather than engine
code. Progress, the scrapbook, achievements and settings are stored in localStorage.

### Survive Thanksgiving 2026

A six-chapter Thanksgiving comedy with Jira, Joel, Mom and Dad. Dad drives for
biscuits on roads buried under four inches of snow, Aunt Pat's turkey has to be
cooked without electricity, CJ and the cousins start a backyard snowball war,
CJ returns as the pickle bandit, the family slides down the playground slides
like penguins, and the last chapter is a fight against brain rot on the iPads
and Switch.

Plain HTML, CSS, canvas and ES modules — no build step and no external assets.
Serve the repo root as above and open:

```text
http://localhost:8080/src/games/survive-thanksgiving/
```

Controls: mouse or touch for everything, plus arrow keys to steer the car and
the pickle jar and Space for the one-button chapters. Best total Thanksgiving
score is saved in localStorage.

Folder layout:

```text
src/games/survive-thanksgiving/
  index.html
  styles.css
  js/
    main.js      # story flow, overlay cards, scoring and the game loop
    core.js      # canvas, input, sound, snow, particles and cartoon helpers
    chapters.js  # the six chapters and the menu scene
```

### Crypt Crawl

A kid-friendly puzzle dungeon crawler: pick one of six original heroes, then drag
paths through a 6x6 board of matching tiles — swords hurt the monster, shields block
its bite, potions heal you, coins are treasure. Longer paths hit harder. Beat the
monster to descend; a boss waits every 5th floor and drops a relic to keep for the
run. Endless — the goal is your deepest floor, saved in localStorage.

Plain HTML, CSS and one ES module (`src/games/crypt-crawl/game.js`) — no build
step, no three.js, no external assets. Serve the repo root as above and open:

```text
http://localhost:8080/src/games/crypt-crawl/
```

### Aisle Rush '85

An original 1980s supermarket game show. Three teams play a six-question
grocery round; each correct answer adds five seconds to that team's Big Sweep
clock, and everyone starts with 0:30. Then the winner in each team races the
aisles for real groceries: giant display items and hidden cash pay the most,
five of any one product is the limit, and a full 24-item cart has to be
exchanged at your team's register. The coffee grinder and deli slicer run
quick station challenges — hold or stop the meter in the green for a cash
bonus while the sweep clock keeps running. The highest checkout total wins and
plays the Bonus Sweep — three clues, sixty seconds, and a $5,000 case of cash
waiting back at the register.

Plain HTML, CSS, canvas and ES modules — no build step and no external assets
except the show fonts. Serve the repo root as above and open:

```text
http://localhost:8080/src/games/aisle-rush/
```

Controls: WASD or arrow keys, or drag anywhere on the canvas on touch. P or
Escape pauses. Best winnings are saved in localStorage.

Folder layout:

```text
src/games/aisle-rush/
  index.html
  styles.css
  game.js      # show flow: title, teams, quiz, checkout, bonus, final
  sweep.js     # canvas store, cart, pickups and bonus-clue chase
  content.js   # teams, shelves, quiz questions, bonus clues
  audio.js     # synthesized 80s show band and effects
```

### The Long Stair

A gothic, Lovecraft-inspired turn-based roguelike. You are the overseer of
14 Halloway Street: you cannot go down the cellar stair yourself, so you muster
four heroes from a roster of flawed volunteers and send them into a procedurally
generated labyrinth with one lamp. Six floors down, something is kneeling at an
altar, and the house has been feeding it.

- **Roster management.** Six starting heroes and six recruitable volunteers,
  each with a flaw and a unique ability. The four who travel carry persistent
  wounds, stress and dreads back up with them. Rest, surgery, confession and
  laudanum between weeks. Three dreads and a hero is lost to the house for good.
- **A procedural cellar.** Every floor is a new arrangement of stone rooms and
  corridors with fog of war, roaming horrors, strongboxes, shrines, paper relics
  and traps. Lamp oil burns with every step, and some things follow the light.
- **Turn-based combat.** Heroes act one at a time; horrors telegraph their next
  move. Strike, guard, use an ability, steady the dying before the last horror
  falls, or break away. Downed heroes die when the fight ends unless someone
  stabilises them, and a party wipe costs all four.
- **Wounds and trauma.** Stress breaks at 100 and leaves a permanent dread;
  injuries lower stats until treated. A descent is only banked when the party
  withdraws or finishes it. Two difficulties: Dread and Lamplight.

Autosaves to localStorage. A full campaign is six floors and a boss; the
high-score table tracks the deepest safe return.

Plain HTML, CSS and ES modules — no build step and no three.js. Serve the repo
root as above and open:

```text
http://localhost:8080/src/games/long-stair/
```

Folder layout:

```text
src/games/long-stair/
  index.html
  styles.css       # gothic house, cellar and combat styling
  js/
    main.js        # boot
    rng.js         # seeded random, dice and shuffles
    content.js     # heroes, flaws, dreads, injuries, items, horrors, lore
    dungeon.js     # floor generation, fog of war, roaming, entities
    state.js       # campaign, roster, stress, wounds, weeks, save/load
    combat.js      # turn order, intents, abilities, boss phases, results
    ui.js          # title, house, delve, combat, modals, input
    audio.js       # quiet synthesized cellar drone and event sounds
```

### Keep

A cheerful monster-lair management game inspired by the classic dungeon-keeper
genre (original title, creatures and maps). You play a disembodied hand: mark
dirt to dig, paint rooms, then let imps, creatures and traps handle the tidying
knights who keep marching on your Dungeon Heart. It is one endless arena: waves
keep arriving, bosses turn up every fifth wave, and the goal is to set the
highest wave survived.

Plain HTML, CSS and ES modules with a vendored three.js — no build step. Serve
the repo root as above and open:

```text
http://localhost:8080/src/games/muddle-keep/
```

Folder layout:

```text
src/games/muddle-keep/
  index.html
  styles.css
  vendor/three.module.js
  js/
    main.js        # boot, fixed-timestep loop, run flow, saves
    content.js     # loads the JSON and parses ASCII maps
    tiles.js       # tile constants
    world.js       # grid, floors, rooms, walls, traps, serialisation
    path.js        # budgeted A* and visibility
    movement.js    # shared walk-the-path helpers
    tasks.js       # imp task queue, digging, hauling
    creatures.js   # creature stats, combat and manager
    needs.js       # eating, sleeping, training and wandering
    heroes.js      # invader waves and their AI
    spells.js      # Keeper spells
    economy.js     # gold, mana, food, research, wages
    game.js        # one endless run: actions, traps, loss, snapshots
    render.js      # three.js scene, instanced terrain, Heart and portal
    actors.js      # entity sync and pooled particle effects
    models.js      # procedural creature, imp and knight models
    camera.js      # angled top-down camera rig
    input.js       # mouse, touch and keyboard
    ui.js          # HUD, tool belt and live counters
    sheets.js      # room, trap and creature sheets
    tutorial.js    # endless tips that advance on player actions
    menus.js       # title, settings, pause, results
    save.js        # localStorage profile and best wave
    audio.js       # synthesised Web Audio sound and ambience
public/data/muddle-keep/
  rooms.json       # room types and research list
  creatures.json   # creature stats and requirements
  spells.json      # Keeper spells
  traps.json       # traps and doors
  heroes.json      # invader types
  levels.json      # endless arena and tutorial steps
```

Rooms, creatures, spells, traps and the arena are data changes rather than engine
code. The best wave, the current run snapshot and settings live in
`localStorage`; settings include volume, mute and a low-quality mode for slower
phones.

### Deep Diver Aquarium

A dark ocean game in two halves. Dive a very big reef from above: swim into
trash, sunken treasure, coral and sea friends, and get back to the boat before
the air runs out. Then run the aquarium upstairs — place friends and coral in the
tanks, show the rare finds off in the display case, buy upgrades for the water
and for the shop, and let the visitors pay at the door while you dive again.

The water is nearly black and the lamp only reaches so far; something long passes
the edge of it now and then. The soundscape is generated with Web Audio — a low
drone, dripping water, distant moans and a heartbeat that speeds up as the air
runs out. It starts on the first tap and follows the site-wide mute setting.

Plain HTML, CSS, canvas and ES modules — no build step and no three.js. Serve the
repo root as above and open:

```text
http://localhost:8080/src/games/deep-diver/
```

Controls: WASD or the arrow keys (or drag on the water) to swim, Space to net a
nearby find, E to surface. Coins, the tanks, the display case and the collection
save in localStorage.

Folder layout:

```text
src/games/deep-diver/
  index.html
  content.js   # rarities, finds, coral, sea friends, shop upgrades and balance
  game.js      # dive loop, ocean, aquarium view, shop panels and saves
```

### Tiny Trigger

A tiny first-person free-for-all in a giant bedroom. You are thumb-sized, five
bot snipers are patrolling the furniture, and everything — the bed, the books,
the soda can — is enormous. Bots telegraph each shot with a red laser and
respawn, so the two-minute round is about staying mobile, using cover and
taking headshots (one-shot) instead of body shots (two).

- **A giant bedroom arena.** A bed, desk, bookshelf, soda can, laundry basket,
  cardboard tunnel, toy-block tower and a sleeping cat, all with collision and
  walkable perches. The stacked books and toy blocks are a climbing route to
  high ground.
- **A bolt-action sniper.** Four rounds, a scope, movement spread, recoil and a
  bolt cycle. Scoped shots are pinpoint; hip fire is for panic.
- **Bots that shoot back.** They strafe, keep their distance, respect line of
  sight and paint a laser before firing, giving you time to break the beam.
  Headshots drop a bot in one hit; body shots take two.
- **A real match.** Two minutes on the clock, respawns, health regeneration, a
  kill feed, streaks, accuracy and a personal best in localStorage. No gore.

Plain HTML, CSS and ES modules with three.js from the shared import map — no
build step. Serve the repo root as above and open:

```text
http://localhost:8080/src/games/tiny-trigger/
```

Controls: WASD or the arrow keys to move, the mouse to look, click to shoot,
right-click or Q to scope, Space to jump, Shift to sprint, R to reload and P to
pause. Touch: the left stick to move, drag to look, and the FIRE / JUMP /
RELOAD / ZOOM buttons. The best score is saved in localStorage.

Folder layout:

```text
src/games/tiny-trigger/
  index.html
  room.js   # the giant bedroom: geometry, colliders, spawns and dust
  game.js   # movement, rifle, bot AI, match flow, HUD and sound
```

### Beat Garden

A kid-sized DAW for making and keeping songs. Seven instrument rows (kick, snare,
hats, bass, keys, bells and chords) sit on a grid of one to eight bars (4–32 steps);
parts A–D hold different ideas and the Song order shelf stacks them into a whole
song. The melody piano gives
every step its own note across three octaves of the scale — 15 rows in either
pentatonic, 18 in blues, 21 in the seven-note scales — and a scale picker
(pentatonic, major, minor, minor pentatonic, blues, dorian, mixolydian, lydian)
offers only notes that fit, so nothing sounds wrong. Changing scale keeps the tune:
a note the new scale does not have moves to its closest note. Three octaves do not always fit
on screen, so the piano opens on its lowest note and swipes up through the higher
octaves (the step numbers stay pinned at the top); a tall screen fits all of them.
A note can last longer than a step: drag a lit pad's right edge sideways and it holds
across the next beats (the tail glows in the same colour, a `×3` badge on the pad says
how many beats it lasts, the drag tells you how many beats it now holds, and playback
sustains it that long). The same works from the keyboard: focus a lit pad and press →
to hold it one beat longer or ← to shorten it, clamped to one beat at the low end and
to the end of the part at the high end, with the same message and pad name. Tapping
one of those held beats takes the whole note away, and the length is saved with the
song. Drum hits stay one step; notes and chords stretch.

**Length** in Setup sets how many bars every part has — one, two, four (the
starting length) or eight — so a quick four-step loop and a long eight-bar tune are
both one pick away. Growing a part adds silent steps at its end; shrinking cuts the
steps past the new last bar and asks first when sounds would be lost, shortening any
note that used to hold to the old ending. The step pager, the piano columns, note
holds and the playhead all follow the chosen length, and it is saved with the song,
so an older save opens at four bars. Playback books steps through `schedule.js`,
which is tested for one-, four- and eight-bar songs: each books exactly its own
steps in order and wraps, with nothing left over from a sixteen-step part.

A held note is not just scheduled longer, it is played longer: the synth keeps a
higher sustain while it is held and releases on time, a fresh press on the same
instrument and pitch takes over from the voice still ringing, and pressing Stop
releases every voice instead of leaving one hanging.

Every pad prints its note with the octave (`D3`, `G5`, `A6`). The instrument a melody
was written on is saved with the song, so reopening it — in this tab, another tab or
after a refresh — puts the piano back on those rows. The chord shelf plays a whole
three-note chord on any step, always in the song's key, and every chord it offers is
built from the scale itself: five or six chords per scale, each one using only notes
that scale has. Major, minor and the modes show their own triads (lydian's second
chord is D major, because F natural is not in lydian), while the pentatonics and
blues fill in with sus and six chords instead of borrowing a note from outside.

The phone layout is the whole app, at every size: a compact control bar switches
between four full-screen editors (Beat, Piano, Songs and Setup) instead of
scrolling one long page. On a wide screen the shell sits in a chunky console
panel with room for a whole four-bar part, so sixteen steps fit on screen at
once; a tablet shows eight and a narrow phone four, keeping every pad at least
40px wide, and a shorter part spreads its pads over its own steps instead of
trailing empty columns.

The type scales up on a desktop: above 960px the control bar, step numbers,
instrument names, pad labels and every list grow to 9.5–12.8px, because the
phone-sized 6–9px labels read as a smudge at arm's length. The tall stage
absorbs the extra line height, the instrument column widens so the longer names
still fit on one line, and every tap target stays at least 44px. The step pager
becomes a filled segmented row up there — wide Prev and Next buttons with the
step readout boxed between them — instead of two buttons marooned at the edges,
and the saved-song pager sits in a cluster at the right of the My Songs heading.

The save chip under the song name says `Draft` for a starter nobody has touched,
`Unsaved changes` once there is work that is not in My Songs, and `Saved` when
the song is stored. Starting a new song gives a real starter, so it reads
`Draft` rather than looking like work in progress.

The step pager lives in the control bar: Prev and Next with a live `1/2` page
readout between them, so it is always clear which steps are on screen (portrait
adds the full part, scale and step-range line). The page size follows the
screen: sixteen steps on a wide screen, eight on a tablet or landscape phone,
four on the narrowest ones. In landscape the bar
stays one row: a compact chip keeps the song name and its save state (`DRAFT`,
`UNSAVED`, `SAVED`) and the chord shelf becomes a rail beside the pads, so all
seven rows stay on screen with no stage or page scrolling — down to 568×320.
Below about 640px wide in landscape, Piano gives up the song chip for the melody
picker; on 480px-wide landscape the chip leaves the row (screen readers still get
it) and a small colour-coded dot in the page readout's place carries the save
state, the controls shrink to 32px, the grid pages four steps at a time and the
melody picker hides (tap a melodic pad in Beat to switch tracks), so the bar
never clips and no control is dropped. Songs and Setup have no
pager, so there the dot gives way to a short state word (`DRAFT`, `UNSAVED`,
`SAVED`) in the bar. Status messages ride in the 16px step-number strip at the top
of the stage — the one band with no controls — and ignore pointer events, so a
message never covers or swallows a tap; Songs and Setup show no floating message
because they have no step strip.

**Follow** sits in the step pager beside Prev and Next, and it is on until a kid
says otherwise: while the song plays, the steps turn their own page, the grid
slides sideways to the playing step and the piano lifts to the playing note, so
the music is always in view. Turn it off and the view stays exactly where it was
put — handy for planting pads on page one while the song loops — and the switch
catches up on its own, mid-play, when it is turned back on. The choice is
remembered in `localStorage` (`beatGarden.follow.v1`), so a kid who likes a still
view keeps it. While Follow is off and the music has moved on to another page,
the step readout turns orange and leads with the steps that are really sounding
(`▶ Tap 17–32 · Part A · C pentatonic · 1–16 / 32`), so a still page never plays
steps off-screen without saying so. That orange warning is a button — tapping it
(Enter or Space when focused) jumps straight to the page the music is on — and
pressing Next or turning Follow back on clears it the same way. No layout hides it: in landscape the switch takes the page
readout's place in the bar (the song chip already spells the save state out in a
word), and on 480px-wide landscape every bar control gives a few pixels back —
32px buttons, and the readout keeps only its save-state dot — so Follow still has
its slot with nothing clipped. The switch is part of the step pager, so Songs and
Setup, which have no steps, do not show it; turning it on or off and coming back
to Beat or Piano finds it just as it was left.

Songs live in `localStorage` and **My Songs** is a real little library: **Save
song** puts a named copy there, newest first, with the song you have open marked
**Now open**. Tap another song to open it, **New song** starts a fresh one named
`My song 1`, `My song 2` … (save it again under a new name to rename it), and the
bin button deletes one, after a dialog that names it and can be cancelled.
**Random song** deals a surprise tune from one of seven genres — disco, hip hop,
rock, dance, lullaby, reggae or arcade — with its own tempo, key, scale, chords,
bass line and melody, sometimes with a second part, and it asks before it
replaces unsaved work. The dice live in `random.js`, take their randomness as an
argument so `random.test.js` can pin a seed, and every genre stays inside the
song's own scale and chord shelf. A
phone shows two songs per page with Prev/Next; a wide screen shows six and the
list wraps, with a `1–6 / 8` readout and paging buttons rewritten as songs go
away — deleting the last song on a page folds back to the first page, so the
pager never points at a song that is gone. Renaming a saved song (save it again
under a new name) updates its card, the song chip and the playing song, and
pressing Play names the song in the step-strip message. With nothing saved, a
desktop My Songs fills the whole list with an invitation — a sprout, a line of
help and a **Make a song** button — instead of a short note over a dead panel;
the phone keeps its compact note. The current song autosaves, so a reload —
or
a second tab — opens the song you were last working on with every step, note,
octave, note length, tempo, mute and song-order slot intact, and every saved song
keeps its own copy of all of that.

Nothing is thrown away by surprise. Opening another song or starting a new one
while the current song has changes you have not saved asks first, in a dialog that
names both songs; cancelling — or pressing Escape — really cancels, and the edits
stay exactly where they were. A just-planted note counts as a change. Deleting
asks first too, and deleting the song you have open leaves its music on screen as
an unsaved song until you save it again. The pure part of this — reading and
writing the library, the next friendly name, and the guard that goes through an
injected storage and question — lives in `library.js` and is covered by
`library.test.js` against a fake `localStorage`, including a song with lengthened
notes and lit tail cells. Loading a song always selects the instrument it was
written on; a save from before that field existed opens on Keys instead of
breaking. The model in `song.js` normalises every save, so a broken or
hand-edited entry cannot break the studio.

Plain HTML, CSS and ES modules with Web Audio synthesis — no build step and no
external assets. Serve the repo root as above and open:

```text
http://localhost:8080/src/games/beat-garden/
```

Folder layout:

```text
src/games/beat-garden/
  index.html
  styles.css
  game.js       # grid, transport, song library and UI wiring
  song.js       # song model, normalising, song order and note maths
  song.test.js  # node --test coverage for the model
  audio.js      # synthesised drums and melodic voices
```

### Zoo Sling

A bright slingshot game for kids. The zoo map leads to four habitats — Arctic,
Aquatics, Safari and Jungle — each with three hungry animals in a drawn natural
setting. Pick the snack an animal asks for, drag back on the picture, follow the
dotted aim line and let go to land it in an open mouth. Each finished habitat
gets a one-to-three-star rating.

Sometimes a smaller ice-cream truck or parlor appears on the map. When it is
open, it teleports you to a timed bonus round: serve a line of customers in
order by shooting strawberry, chocolate or vanilla scoops into the open mouth at
the front. Coins from feeding and bonus rounds buy upgrades for launch power,
extra snacks, a longer dotted guide, bigger mouths, more bonus time and bigger
tips. Coins, stars, upgrades and the best total earnings are saved in
localStorage, and the best earnings also go to the shared high-score board.

Plain HTML, CSS, canvas and ES modules — no build step and no external assets.
Serve the repo root as above and open:

```text
http://localhost:8080/src/games/zoo-sling/
```

Folder layout:

```text
src/games/zoo-sling/
  index.html
  styles.css   # page, map, HUD and overlay styling
  game.js      # map, rounds, slingshot physics, bonus, shop and input
  art.js       # canvas habitats, animals, customers, food, scoops and map art
  audio.js     # synthesised Web Audio sound effects
  content.js   # zones, animals, upgrades, tuning and save helpers
```

### Foos

A small 8-bit monster-catching saga. Choose Cindkit, Dewfin or Mossprig, then explore Hearthmere, Mosswild Path, Mistmere Marsh and Cinder Peak. Wild Foos live in tall grass and fight in turn-based battles: weaken one, then throw a Lumen Jar or Moon Jar to befriend it. Ember beats Moss, Moss beats Tide, and Tide beats Ember.

Your party holds four Foos, and extra catches rest in the Roost. Level up to learn moves, evolve the three starters at level 9, and register all 12 original Foos in the Foos Journal. Three Wardens guard the gates on the way to Cinder Beacon, where the Gloam waits. Shrines and waystones heal the whole party for free.

The game is plain HTML, CSS, canvas and ES modules with original pixel sprites drawn in code and original chiptune sound made with Web Audio — no build step and no external art or sound assets. Saves live in localStorage, and the shared scores page tracks Journal progress.

```text
http://localhost:8080/src/games/foos/
```

Controls: arrow keys or WASD to move, Enter / Space / E to talk or interact, and Esc to open the menu. On phones and tablets, use the on-screen direction pad, Talk and Pack buttons. Battle choices are buttons.

Folder layout:

```text
src/games/foos/
  index.html
  styles.css
  game.js      # screens, world, battles, menus, input and saves
  content.js   # species, moves, items, maps, Wardens and encounters
  logic.js     # battle, catching, growth, party and save rules
  logic.test.js
  sprites.js   # original 16 x 16 pixel sprites
  art.js       # pixel-art scenes, tiles, title and battle backdrops
  audio.js     # original chiptune music and sound effects
```

### Drone Drop

A bright sky-delivery arcade game for kids. Tap fast to load an egg onto a squad of three
little drones, then the squad flies up to the sky town. Every glowing dot is a house; the big
golden one is the main house. Move the aiming circle (ringed with plus signs) onto the main
house and drop. Main-house hits score 100 points plus a growing streak bonus, neighbor dots
score 30, and a 75-second clock keeps the shift moving. Every three main-house hits moves the
delivery to a new town with more dots and a smaller golden target.

Plain HTML, CSS, canvas and ES modules — no build step and no external assets. Sound is
synthesised with Web Audio. Best scores use the shared high-score board.

```text
http://localhost:8080/src/games/drone-drop/
```

Controls: tap the big button, the picture or Space to load; move the mouse over the picture (the
circle locks onto the nearest dot), drag on the picture with a finger, or use arrow keys / WASD
to aim; click the picture, press DROP EGG or Space to drop. P or Escape pauses. Folder layout: `index.html`, `styles.css`, `game.js` (flow and input),
`scene.js` (layout and render order), `art.js` (canvas artwork), `audio.js` (sound), `rules.js`
(pure rules and round generation) and `rules.test.js`.

## Adding a New Game

1. Create a folder under `src/games/<game-name>/`.
2. Add an `index.html` that loads three.js (via the esm.sh import map) and your game script.
3. Add an entry to the `games` array in `src/data/games.js` with the game's `id`, `category` (`adventure`, `racing`, `music`, `arcade` or `cozy`), `title`, `description`, `image`, and `path`. The home page previews the latest seven entries, so append new games to the bottom of the array.
4. Add a card screenshot to `public/screenshots/`.
5. Link to the game from `games.html` (handled automatically by `src/main.js`).

## GitHub Pages Deployment

This repository includes `.github/workflows/deploy.yml` to deploy automatically with GitHub Actions.

### Setup steps

1. In GitHub repository settings, enable **Pages** and set **Build and deployment** source to **GitHub Actions**.
2. Ensure your DNS points `foofire.com` to GitHub Pages.
3. Keep the `CNAME` file in the repository root with:

```text
foofire.com
```

On pushes to `main`/`master` (and Copilot branches), the workflow deploys the static site.

## Legal

Foofire Games is a hobby project built for kids. It is not affiliated with any commercial entity, game studio, or organization.
