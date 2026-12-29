# AuntyGravity

A 3D browser game: feed Aunty, bounce the seesaw, fly. Every bite makes Aunty bigger, from 1.55 m and 95 kg to a 40 m, 3,339 tonne giant. The bigger she gets, the higher you both fly: 12 m at first, 120 km when she is full. Set on Laddu Planet.

![Giant Aunty on the seesaw](docs/seesaw.jpg)

| | |
|---|---|
| ![The start of the game](docs/start.jpg) | ![Raju offers the rides at the top of the tower](docs/tower.jpg) |
| ![Aunty chasing the player down the river](docs/aunty-chase.jpg) | ![The Ghost Train graveyard](docs/ghost-train.jpg) |

## Play

You need [Python 3](https://www.python.org/downloads/) and a modern browser. There is nothing else to install or build.

**Windows:**

1. Download the game: `git clone https://github.com/Noufalthecoder/AUNTYGRAVITY.git`, or **Code > Download ZIP** on GitHub and unzip it.
2. Double-click `play.bat`. It starts a local server and opens <http://127.0.0.1:8765/>. Close the black window to stop it.

**Mac and Linux:** run this in the game folder, then open <http://127.0.0.1:8765/>.

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Opening `index.html` directly does not work, because browsers block 3D files loaded that way.

## Controls

| | Walking | On the seesaw |
|---|---|---|
| W A S D | move (Shift to run) | |
| Mouse | turn the camera | look around |
| Space | jump | call the launcher, then drop it (hold while parachuting to dive) |
| X | | change launcher (one unlocks per level) |
| C | | first-person or side view |
| E | sit, when near the seesaw | get off |
| 1 to 4 | | feed Aunty |

On a touch screen: joystick on the left, drag to look, JUMP and RUN buttons on the right (tap RUN to switch it on or off). M or the top-right button turns sound off.

## Danger Water Park

Walk to **Raju**, the park helper beside the seesaw (or press **P**). He talks in cloud bubbles: answer with 1, 2, 3 or tap. He takes you up in his old cable car (Space skips the trip). The rope starts to break on the way: answer his brain teaser before the time runs out, or you fall further. At the top he offers six rides. Pick one and he shows it to you first, then you decide.

- **Cobra Coil**: fast circles, then a jump over a missing piece of slide
- **Black Hole**: a giant dark tunnel with a drop you cannot see
- **Death Drop**: a trapdoor that opens before the countdown ends, 50 m straight down, then a loop
- **No Return**: goes underground into a lava cave, then picks one of three ways out, never the same one twice in a row
- **Aunty Chase**: giant Aunty slides after you down a wild river at night. Tap Space (or SWIM) to stay ahead
- **Ghost Train**: a small cart on a 1.1 km track with a room that turns over, a corridor that repeats, a broken bridge and more

Every slide also has surprises in different places each time.


A/D or the joystick leans into the turns, the mouse looks around, C (VIEW on a phone) switches between your eyes and the camera behind you, P stops the ride.

## Brain teasers

There are 38, and none comes back until you have seen the others in its group.

- **Raju's Brain Game**: ask him on the ground or on the tower. Puzzle after puzzle, 30 seconds each, with a score and your best row
- **The breaking rope**: answer Raju before the time runs out
- **Ghost Train**: the cart stops in the dark and a skull asks you a riddle
- **Aunty Chase**: Aunty asks in the middle of the river. Right gives you a head start, wrong brings her closer

![The skull asks a riddle](docs/skull.jpg)

## A round

1. Sit and feed Aunty.
2. Call the launcher and drop it while the marker is in the green. Aunty flies up into the sky and you watch her from the ground.
3. Run to the empty seat and sit, best while the marker is in the green (+25% height).
4. Aunty lands and launches you.

## Files

- `src/main.js`: game loop, controls, camera, seesaw
- `src/characters.js`: player and Aunty (animation, posing, expressions)
- `src/audio.js`: all sound. Voices, eating, wood and air are real recordings in `assets/sfx` (CC0, listed in `assets/sfx/CREDITS.md`); wind, water, impacts and engines are generated live. Only one voice plays at a time.
- `src/launchers.js`: crane, balloon elephant, helicopter, UFO, meteor
- `src/waterpark.js`: slides, ride physics, tower, pools
- `src/realwater.js`: water in the slides and pools, splashes, drops on the screen
- `src/haunt.js`: night, lightning, ghosts, bats
- `src/realms.js`: the river and the Ghost Train
- `src/helper.js`: Raju, what he says, cloud bubbles, cable car
- `src/flight.js`: launch heights, levels, sky layers, parachute
- `src/world.js`: islands, water, plants, stall, slide, giant wheel
- `assets/models/aunty.glb`, `player.glb`: the characters
- `source/`: the same characters as Blender files, plus the Python scripts that generated them. The scripts expect MPFB and the MakeHuman asset pack. Set `AUNTY_WORK` to the folder that holds them before a re-run.

## Credits

- Human bodies, skins, hair, clothes: MakeHuman / MPFB system assets (CC0)
- Sky, textures, plants, picnic table, rocks: Poly Haven (CC0)
- Idle, walk and run motion: Mixamo clips from the three.js `Xbot.glb` example. Check Adobe's Mixamo terms before a commercial release.
- Sounds: CC0 recordings, each one listed in `assets/sfx/CREDITS.md`
- Engine: three.js (MIT)
