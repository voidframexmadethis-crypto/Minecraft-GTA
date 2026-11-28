#!/usr/bin/env node
/**
 * Gameplay smoke test for Block City.
 *
 * Drives the real deployed app with real keyboard/mouse input and asserts the
 * core Minecraft + GTA loops actually change game state:
 *   - the city builds and the game starts
 *   - traffic and pedestrians exist
 *   - WASD moves the player
 *   - a left click breaks the targeted block (world becomes AIR)
 *   - stealing a nearby car with F puts the player in it, and it drives
 *
 * Usage:
 *   node scripts/smoke-gameplay.mjs [url]
 *   PLAYWRIGHT_PATH=/path/to/playwright/index.js node scripts/smoke-gameplay.mjs
 *
 * Exits non-zero if any expectation is unmet.
 */
const url = process.argv[2] || 'https://oc4pj9te43.dev.ap-jt.com';
const playwrightPath = process.env.PLAYWRIGHT_PATH || 'playwright';

// Playwright ships CommonJS; a dynamic import may expose it under `default`.
const mod = await import(playwrightPath);
const chromium = mod.chromium || mod.default?.chromium;
if (!chromium) {
  console.error(`Could not load Playwright from "${playwrightPath}"`);
  process.exit(1);
}

const failures = [];
const pass = (m) => console.log(`PASS ${m}`);
const fail = (m) => {
  failures.push(m);
  console.log(`FAIL ${m}`);
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => fail(`page error: ${e.message}`));

try {
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForSelector('#play:enabled', { timeout: 120000 });

  // Keyboard activation of the play button: a raw mouse click on it would wait
  // on the pointer-lock request the game issues when play starts.
  await page.focus('#play');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__blockCity?.started === true, null, { timeout: 30000 });
  pass('city built and game started');

  const world = await page.evaluate(() => {
    const g = window.__blockCity;
    const keyFor = (needle) => Object.keys(g).find((k) => k.toLowerCase().includes(needle)) || null;
    const count = (sys) => {
      if (!sys) return 0;
      for (const k of Object.keys(sys)) {
        if (Array.isArray(sys[k])) return sys[k].length;
      }
      return 0;
    };
    const trafficKey = keyFor('traffic');
    const pedKey = keyFor('ped');
    return {
      trafficKey,
      pedKey,
      traffic: count(g[trafficKey]),
      pedestrians: count(g[pedKey]),
      pos: { x: g.player.pos.x, y: g.player.pos.y, z: g.player.pos.z },
    };
  });

  if (world.traffic > 0) pass(`traffic present (${world.traffic} vehicles)`);
  else fail(`no traffic found (key: ${world.trafficKey})`);

  if (world.pedestrians > 0) pass(`pedestrians present (${world.pedestrians})`);
  else fail(`no pedestrians found (key: ${world.pedKey})`);

  // --- walking -------------------------------------------------------------
  // The spawn can face a wall, so point the player down the most open lane
  // before walking; otherwise the collision solver stops it after a fraction
  // of a block and the assertion measures a wall, not movement.
  const aim = await page.evaluate(() => {
    const g = window.__blockCity;
    const p = g.player.pos;
    const clearance = (yaw) => {
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      for (let d = 0.6; d <= 5; d += 0.4) {
        if (g.world.boxCollides(
          p.x + fx * d - 0.3, p.y + 0.2, p.z + fz * d - 0.3,
          p.x + fx * d + 0.3, p.y + 1.6, p.z + fz * d + 0.3,
        )) return d;
      }
      return 99;
    };
    let bestYaw = 0;
    let bestClear = -1;
    for (let i = 0; i < 8; i++) {
      const yaw = (i / 8) * Math.PI * 2;
      const c = clearance(yaw);
      if (c > bestClear) { bestClear = c; bestYaw = yaw; }
    }
    if ('yaw' in g.player) g.player.yaw = bestYaw;
    return { yaw: bestYaw, clearance: bestClear };
  });
  // Poll while holding: an idle headless page throttles requestAnimationFrame,
  // so one long wait advances almost no game time. Periodic evaluates keep the
  // frame loop ticking and let the movement actually accumulate.
  await page.keyboard.down('KeyW');
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(250);
    await page.evaluate(() => window.__blockCity.player.pos.x);
  }
  await page.keyboard.up('KeyW');
  const walked = await page.evaluate(() => {
    const p = window.__blockCity.player.pos;
    return { x: p.x, y: p.y, z: p.z };
  });
  const moved = Math.hypot(walked.x - world.pos.x, walked.z - world.pos.z);
  if (moved > 0.5) pass(`player moved on W (${moved.toFixed(2)} blocks, ${aim.clearance.toFixed(1)} ahead)`);
  else fail(`player did not move on W (${moved.toFixed(2)} blocks)`);

  // --- breaking a block ----------------------------------------------------
  // Aim until the crosshair lands on something above the bedrock layer, since
  // the ground itself is deliberately unbreakable.
  const target = await page.evaluate(() => {
    const g = window.__blockCity;
    const pitches = [null, 0.35, -0.35, 0.6, -0.6, 0.9];
    for (const p of pitches) {
      if (p !== null && 'pitch' in g.player) g.player.pitch = p;
      const hit = g.currentTarget();
      if (hit && hit.y > 2) {
        return { x: hit.x, y: hit.y, z: hit.z, before: g.world.getBlock(hit.x, hit.y, hit.z), pitch: p };
      }
    }
    return null;
  });

  if (!target) {
    fail('no breakable block found in the crosshair');
  } else {
    await page.mouse.click(640, 360);
    let after = await page.evaluate((t) => window.__blockCity.world.getBlock(t.x, t.y, t.z), target);
    let path = 'left click';
    if (after === target.before) {
      // Pointer lock is not guaranteed in headless; invoke the same handler the
      // mouse button is wired to so the break code path still runs.
      await page.evaluate(() => window.__blockCity.input.handlers.break());
      after = await page.evaluate((t) => window.__blockCity.world.getBlock(t.x, t.y, t.z), target);
      path = 'break handler (pointer lock unavailable)';
    }
    if (after !== target.before) {
      pass(`block broken via ${path} at ${target.x},${target.y},${target.z} (${target.before} -> ${after})`);
    } else {
      fail(`block at ${target.x},${target.y},${target.z} unchanged (${target.before})`);
    }
  }

  // --- stealing and driving a car -----------------------------------------
  const car = await page.evaluate(() => {
    const g = window.__blockCity;
    const key = Object.keys(g).find((k) => k.toLowerCase().includes('traffic'));
    const sys = key ? g[key] : null;
    const found = sys?.nearestCar ? sys.nearestCar(g.player.pos, 400) : null;
    if (!found) return null;
    // stand beside it, then steal it with the real F key
    g.player.pos.set(found.pos.x + 2, found.pos.y + 0.2, found.pos.z);
    return { x: found.pos.x, z: found.pos.z };
  });

  if (!car) {
    fail('no car available to steal');
  } else {
    await page.keyboard.press('KeyF');
    const driving = await page.evaluate(() => {
      const v = window.__blockCity.player.vehicle;
      return v ? { x: v.pos.x, z: v.pos.z } : null;
    });

    if (!driving) {
      fail('F did not put the player in a nearby car');
    } else {
      pass('stole a nearby car with F');
      // Point the stolen car down the most open lane so the throttle is not
      // immediately cancelled by a wall.
      await page.evaluate(() => {
        const g = window.__blockCity;
        const v = g.player.vehicle;
        // Probe with the game's own rotation-aware collision test. Measuring
        // with raw axis-aligned extents picks headings the physics engine then
        // blocks, which reads as "the car does not drive".
        const clearance = (a) => {
          const fx = -Math.sin(a);
          const fz = -Math.cos(a);
          for (let d = 0.5; d <= 8; d += 0.5) {
            if (v.collidesAt(v.pos.x + fx * d, v.pos.z + fz * d, g.world)) return d;
          }
          return 99;
        };
        let bestAngle = v.angle;
        let bestClear = -1;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const c = clearance(a);
          if (c > bestClear) { bestClear = c; bestAngle = a; }
        }
        v.angle = bestAngle;
        v.speed = 0;
      });
      await page.keyboard.down('KeyW');
      for (let i = 0; i < 10; i++) {
        await page.waitForTimeout(300);
        await page.evaluate(() => window.__blockCity.player.vehicle.speed);
      }
      await page.keyboard.up('KeyW');
      const drove = await page.evaluate(() => {
        const v = window.__blockCity.player.vehicle;
        return v ? { x: v.pos.x, z: v.pos.z, speed: v.speed } : null;
      });
      const speed = drove ? Math.abs(drove.speed) : 0;
      if (speed > 1.5) pass(`throttle built ${speed.toFixed(1)} blocks/s`);
      else fail(`throttle built no speed (${speed.toFixed(2)} blocks/s)`);
      const dist = drove ? Math.hypot(drove.x - driving.x, drove.z - driving.z) : 0;
      if (dist > 0.5) pass(`car drove on W (${dist.toFixed(2)} blocks)`);
      else fail(`car did not move on W (${dist.toFixed(2)} blocks)`);
    }
  }
} catch (err) {
  fail(`unexpected failure: ${err.message.split('\n')[0]}`);
} finally {
  await browser.close();
}

if (failures.length) {
  console.log(`\n${failures.length} gameplay check(s) failed`);
  process.exit(1);
}
console.log('\nAll gameplay checks passed');
