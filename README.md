# Minecraft-GTA

An original browser-based voxel open-world driving game prototype.

## First playable slice

The current prototype includes:
- A small 3D voxel-style city test block
- A block-built El Camino-inspired lowrider
- Third-person on-foot movement
- Vehicle entry and exit
- Basic driving, steering, acceleration, and braking
- A hydraulic lift / bounce control
- Responsive touchscreen controls for phones

## Run locally

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the local Vite address shown in the terminal. To create a production build, run `npm run build`.

## Publish a phone-playable test

The repository includes a GitHub Actions workflow for GitHub Pages. In the repository's **Settings → Pages**, set the build and deployment source to **GitHub Actions**. Pushes to `main` will then build and publish the site. The expected address is:

https://voidframexmadethis-crypto.github.io/Minecraft-GTA/

The first deployment may take a few minutes. This is a prototype test build, not a finished game.

## Controls

- **WASD / arrow keys:** walk or drive
- **E:** enter or exit the El Camino when nearby
- **H:** toggle hydraulics while driving
- **Phone:** use the on-screen steering, gas, brake, hop, and enter buttons

## Project notes

See `story/part-1.md` for the story foundation and `docs/graphics-roadmap.md` for the visual target and staged graphics plan.