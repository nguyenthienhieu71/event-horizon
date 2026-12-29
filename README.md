# Event Horizon

A game about flying around a black hole. The closer you get the more it pays, and the faster time runs at home. Get back while someone is still waiting.

**[Play now](https://nguyenthienhieu71.github.io/chan-troi-su-kien/)** · Desktop and mobile · English and Vietnamese

![The ship skims the burning disc, with the shadow of the black hole on the left](docs/1.jpg)

## How to play

- **Steer** with the mouse, the arrow keys, or a finger. The black hole is on your left and always pulls you in.
- **Collect** the blue and gold lights. The closer in you are, the more each one is worth.
- **Dodge** the asteroids and the columns of fire that burst out of the disc. A near miss earns a bonus.
- **Break away** with the mouse button, the space bar, or the button on screen when you have gone too deep.
- **Go home** through the gate that opens every 26 seconds. Until you do, the points are not yours. Staying longer earns more, but home only waits 70 years.

![The gate home opens ahead](docs/2.jpg)

## How the picture is made

There are no photos and no downloaded models. For every pixel, the graphics card traces a ray of light backwards through the curved space around the black hole (the Schwarzschild solution). That is why you see the far side of the disc arching over the shadow, and why one side is brighter: the gas there is rushing towards you. The ship and asteroids are sculpted in code, and the glow of the disc on them is computed from the disc itself. On slower machines the sky lowers its own resolution to keep the game smooth.

| File | What it does |
|---|---|
| `src/game.ts` | The rules, fully separate from the drawing, on a fixed time step |
| `src/game.test.ts` | An autopilot flies 40 different runs to make sure the game can be played |
| `src/glsl.ts` | The path of light, the disc, the materials |
| `src/shapes.ts` | Sculpts the ship, the asteroids and the gate |
| `src/view.ts` | Camera, particles, bloom, automatic quality |
| `src/sound.ts` | Music and sound effects, made in the browser |

Add `?demo` to the address to watch the autopilot play.

## What is not real

- Light bends by the real formula, but this black hole does not spin. For a few minutes to equal decades you would need one spinning extremely fast, and you would have to be extremely close to the horizon. I chose the time curve in the game for drama.
- The ship, the asteroids and the gate are drawn straight, without the bending applied to the sky.
- The closest stable circular orbit around a black hole that does not spin is at 3 times its radius. In the game the disc starts at about 1.9 times so it looks better, and the ship can fly there because of its engines.
- The letters from home are fiction.

## Run it locally

```bash
npm install
npm run dev      # opens at http://localhost:5173
npm test
npm run build    # writes static files to dist
```

You need Node 22.18 or newer. Every push to `main` runs the tests on GitHub Actions, builds, and deploys to GitHub Pages.

Fonts: Anybody and Be Vietnam Pro, under the SIL Open Font License. Code: [MIT](LICENSE).
