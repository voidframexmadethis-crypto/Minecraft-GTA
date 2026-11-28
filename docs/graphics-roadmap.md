# Minecraft-GTA — Graphics Upgrade Roadmap

## Visual target

Build a visually ambitious, high-detail open-world game while preserving one unmistakable visual identity: the entire world and vehicle fleet use a polished Minecraft-inspired voxel/block art style. The goal is not to copy GTA VI or imitate photorealistic cars. The goal is to make block-built environments look rich, cinematic, atmospheric, and technically impressive.

## Non-negotiable art direction

- Every car is constructed from readable block-based geometry: squared-off body panels, block-shaped fenders, pixel-style lights, voxel wheels, and block-compatible interiors.
- Trayvon's signature El Camino must be a recognizable squared-off voxel lowrider, with visible working hydraulics that lift, bounce, and hop the block-built body.
- Police vehicles, traffic, trucks, boats, and other vehicles must belong to the same voxel visual world. Do not mix photorealistic vehicles into the block world.
- Use detailed pixel/voxel materials, layered surface variation, convincing glass, emissive lights, and carefully authored wear without losing the block aesthetic.
- Environments should use rich voxel architecture, varied terrain, foliage, roads, street props, and readable silhouettes.

## Rendering and visual systems

1. **Modern renderer strategy:** use a modern Three.js rendering pipeline. Prefer WebGPU where supported, with a tested WebGL2 fallback so the game remains playable across browsers and devices.
2. **Lighting:** directional sunlight, time-of-day changes, ambient fill, contact shadows, and selective dynamic lights for headlights, streetlights, interiors, and effects.
3. **Materials:** high-quality voxel textures, roughness/metalness variation, reflective windows and water, emissive signs and lights, and detail that remains crisp at mobile resolutions.
4. **Atmosphere:** sky and cloud system, distance fog, atmospheric perspective, weather transitions, rain effects, and night lighting.
5. **World detail:** dense but performance-aware streets, buildings, vegetation, landmarks, interiors, and environmental props.
6. **Effects:** restrained bloom, color grading, particles, tire smoke, dust, sparks, water splashes, and weather effects. Effects must not obscure gameplay.
7. **Animation and physics presentation:** smooth vehicle suspension and hydraulics, responsive character animation, moving foliage where practical, and believable water movement.
8. **Camera:** smooth third-person follow camera, optional camera sensitivity settings, and clear visibility during driving and missions.

## Quality and performance rules

- Target a stable 60 FPS on capable hardware, but use measured adaptive quality rather than promising a fixed frame rate on every phone.
- Include graphics presets such as Low, Balanced, High, and Ultra, plus an automatic mode.
- Scale render resolution, shadow quality, view distance, foliage density, reflections, and effects independently.
- Use instancing, level of detail, chunk streaming, culling, texture atlases, and pooled effects to control draw calls and memory.
- Keep mobile controls responsive and unobstructed by menus.
- Test on the actual target iPhone in Safari; do not treat desktop or headless build success as proof of mobile GPU performance.
- Record frame time, memory use, load time, and device/browser details during tests. Fix stutter and overheating before increasing visual settings further.

## First playable graphics milestone

Do not attempt the entire open world at once. Build a small vertical slice first:
- One polished voxel street block with road, sidewalks, buildings, foliage, signs, and day/night lighting.
- One detailed voxel El Camino with working steering, acceleration, braking, camera follow, and visible hydraulic lift/bounce.
- A third-person player controller and simple mobile touch controls.
- A graphics settings panel and an on-screen performance readout for testing.
- A browser-hosted preview that can be opened on an iPhone.

Only expand the world after this slice runs reliably on the target phone.

## Current implementation status

This document defines the graphics target and implementation plan. It does not claim that a renderer, playable build, vehicle physics, or hosted test link already exists. Those must be implemented, built, deployed, and tested before the game can be called playable.
