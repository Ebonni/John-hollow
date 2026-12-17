# HOLLOW: Chapter One

A first-person 3D psychological horror game that runs in the browser, built with three.js.

At three in the morning, Elias's phone rings in his apartment, and the voice on the line is one he hasn't heard in a long time. The TV turns itself on. Someone knocks on his door. Waiting on the doormat is a letter, and he recognises the handwriting: it's his wife Mara's. She has left the porch light on for him at their old house in the woods. On the drive there, he crashes. Inside the house, some things pull him somewhere else entirely.

## Play

The files are loaded by relative path, so serve this folder from a web server rather than opening `index.html` directly:

```
python3 -m http.server 8000
# then open http://localhost:8000
```

You can also publish it with GitHub Pages: go to **Settings → Pages → Deploy from branch → main / root**.

| Key | Action |
| --- | --- |
| WASD | Move |
| Mouse | Look |
| Shift | Run |
| E | Interact |
| F | Flashlight |
| Left click | Attack / shoot |
| R | Reload |
| 1 2 3, Q or mouse wheel | Switch weapon |
| Esc | Pause |

## Structure

- **Prologue**: Elias's apartment. The phone call, the TV, the knock, her letter.
- **The drive**: painted flashbacks, then the crash.
- **The grounds**: forest road, front garden (gate, mailbox, angel fountain), back garden (greenhouse, swing, well).
- **The mansion**, on three floors:
  - *Ground floor*: foyer with a grand staircase and balcony, living room, library, dining room, kitchen, pantry, back hall.
  - *Upper floor*: gallery, master bedroom, nursery, bathroom, study.
  - *Basement*: cellar stairs, boiler room, darkroom.
- **Locks and keys**: spare key, brass key, moth key, cellar key, study keypad, an electric lock that needs power, a door jammed from the other side (a shortcut) and a chained back door.
- **Puzzles**:
  - Set the grandfather clock to the time revealed in the bathroom mirror steam.
  - Order four books by the library plaque's poem.
  - Play her lullaby on the piano (the music box in the study plays the missing notes).
  - Open the jewelry box with the nursery mural's symbols.
  - Develop the photograph in the darkroom.
- **Other-side dimensions**: the mirror (the pistol), the black bathtub water (the shotgun), and the well (the final boss).
- **Survival**: inventory (I), map (M), current goal (Tab), tape-recorder save points, scarce ammo and bandages. Creatures roam the real house after each trip to the other side.

## Lore

Mara Vane illustrated children's books. Ashgrove, the house in the woods, belonged to her grandmother Edda. Elias and Mara lost their daughter Lily, stillborn at 34 weeks. Elias started drinking. On the night of April 11 they argued, and at ten to three he walked out. Mara got into the car because he was too drunk to drive. At 03:08 the car left Ashgrove Road.

Edda's journals tell of *Saknaden*, the hollow by the well, which keeps whatever you cannot let go of. Grieving people who stay too long come back without faces.

The house holds 16 documents to find: Edda's letter and journals, the hospital discharge note, the police report, a newspaper clipping, the therapist's notes, Elias's journal and unsent letter, Mara's sketchbook and last letter, the list of baby names, the liquor receipt, the wedding invitation and the unopened prescription. Memory echoes replay the argument, the fight on the stairs and the night he left.

There are two endings, **Dawn** and **The Light Stays On**. Finding every document adds an extra scene.

## Horror design

- **Light**: deep shadows, a narrow flashlight with a volumetric beam, flickering bulbs and thick fog.
- **Post-processing**: film grain, chromatic aberration, vignette, and fear-based desaturation and distortion.
- **Sound**: spatial audio (HRTF), with footsteps upstairs, breathing behind you, slamming doors, rattling pipes and sub-bass drones. The ambience drops to silence right before a scare.
- **Fake-outs**: a figure that vanishes when you look at it, dining chairs that turn to face you, and portraits that flip.
- **No HUD**: health shows as blood at the screen edges, heartbeat and heavy breathing, shaking hands and a limp. Press Tab to see your objective.

## Tech

- `index.html` holds the UI and overlays, `tex.js` the procedural textures, `world.js` the geometry for all areas, `game.js` the gameplay, story, combat and audio, and `lines.js` the subtitles.
- All textures, models and sound effects are generated in code.
- `vo/` holds the voice acting: neural TTS (Kokoro, voices `am_michael` + `am_fenrir` for Elias and `af_heart` for Mara), processed with ffmpeg (pitch, EQ and room reverb).
- Progress is saved to `localStorage` at checkpoints.
