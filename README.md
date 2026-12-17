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

- **Flashback intro**: five voiced, painted memory fragments.
- **The real world**: a forest road, the front garden (gate, fountain, old oak with a grave, mailbox), the house (foyer, living room, kitchen, dining room, hall, study) and the back garden (greenhouse, swing, well).
- **Apartment opening**: the phone call, the TV, the knock, the letter, the car keys, then the drive and crash as painted flashbacks.
- **Clue chain**: mailbox → angel statue (spare key) → front door → fire poker → covered mirror → calendar → study keypad → diary and bolt cutters → music box → back door → swing → well.
- **Three other-side dimensions**, each entered through an object in the house:
  1. *The Wrong House* (the mirror): waves of Hollows and Crawlers. You start with the fire poker and find the **pistol** here.
  2. *The Drowned Garden* (the music box): the **shotgun** and a Brute.
  3. *The Hollow* (the well): the boss fight against the Mourner.
- **Ending**: dawn in the garden.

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
