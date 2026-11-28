# Block City — Open Voxel Sandbox

A GTA-style open sandbox world built out of Minecraft blocks, running in the browser.

## What you can do

- **Explore a procedural city** — 160×160 blocks of roads, crosswalks, sidewalks, towers, parks and street lamps, generated from a fixed seed so everyone gets the same map.
- **Walk, sprint, jump and swim** in first or third person (press `V`).
- **Break and place blocks** anywhere — pick a block from the hotbar and build on top of the city. The lowest two layers are bedrock.
- **Steal and drive cars** — walk up to any vehicle and press `E`. Full acceleration, braking, reverse, handbrake turns and a chase camera.
- **Get a wanted level** — stealing a police cruiser, running over pedestrians or ramming cop cars raises your stars. Police cruisers spawn and chase you; lose them for long enough and the heat dies down.
- **Collect cash** — glowing gold bars scattered around the city refill after a while.
- **Watch the day/night cycle** — a full day passes in twelve minutes, with the sun, shadow direction and sky colour changing.

## Controls

| Action | Key |
| --- | --- |
| Move | `W` `A` `S` `D` |
| Sprint | `Shift` |
| Jump | `Space` |
| Look | Mouse (click to lock the pointer) |
| Enter / exit vehicle | `E` |
| Break block | Left click |
| Place block | Right click |
| Select block | `1`–`9` or mouse wheel |
| Toggle view | `V` |

## Run it

```bash
npm install
npm run dev      # development server on http://localhost:3000
npm run build    # production bundle into dist/
npm start        # production server on http://localhost:3000
```

`npm start` serves the built `dist/` folder plus a `/api/status` health endpoint on `0.0.0.0:$PORT`.

## Tech

- **three.js** for WebGL rendering.
- **Custom voxel engine**: a 4-bit-per-block world stored in typed arrays, per-chunk greedy-free face-culled meshing with baked ambient occlusion, and a procedural texture atlas drawn at runtime on a canvas — so the whole game ships without any image assets.
- **Vite** for the dev server and production bundle.
- One small Node `http` server for static hosting in production.
