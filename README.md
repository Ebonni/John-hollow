# HOLLOW: Chapter One

A first-person 3D psychological horror game that runs in the browser, built with three.js.

Elias wakes up next to his wrecked car in the woods with no memory of the crash. Through the trees he sees a porch light he somehow recognises. The big house behind it holds clues about *her*, a woman named in fragments: two coffee cups, a scratched-out photograph, a note signed only "M." Some things in the house pull him somewhere else entirely.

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
- **Clue chain**: mailbox → grave → key → front door → fire poker → covered mirror → calendar → study keypad → diary and bolt cutters → music box → back door → swing → well.
- **Three other-side dimensions**, each entered through an object in the house:
  1. *The Wrong House* (the mirror): waves of Hollows and Crawlers. You start with the fire poker and find the **pistol** here.
  2. *The Drowned Garden* (the music box): the **shotgun** and a Brute.
  3. *The Hollow* (the well): the boss fight against the Mourner.
- **Ending**: dawn in the garden.

## Tech

- `index.html` holds the UI and overlays, `tex.js` the procedural textures, `world.js` the geometry for all areas, `game.js` the gameplay, story, combat and audio, and `lines.js` the subtitles.
- All textures, models and sound effects are generated in code.
- `vo/` holds the voice acting: neural TTS (Kokoro, voices `am_michael` + `am_fenrir` for Elias and `af_heart` for Mara), processed with ffmpeg (pitch, EQ and room reverb).
- Progress is saved to `localStorage` at checkpoints.
