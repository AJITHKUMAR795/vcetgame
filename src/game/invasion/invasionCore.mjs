/**
 * Shared AI Bot / Invasion Mode engine for both Node.js Socket.io co-op server
 * and client-side solo offline play. Pure math, zero DOM/Three dependencies.
 */

export const BOT_BODY_DAMAGE = 25;
export const BOT_CRIT_DAMAGE = 50;
export const WAVE_INTERMISSION_MS = 3500;

function addRotatedWall(
  obstacles,
  id,
  cx,
  cz,
  lx,
  lz,
  w,
  l,
  height,
  rotY,
  kind,
  minY = 0
) {
  // Exact Three.js Euler(0, rotY, 0) local->world transform:
  // wx = cx + lx * cos(rotY) + lz * sin(rotY)
  // wz = cz - lx * sin(rotY) + lz * cos(rotY)
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const wx = cx + (lx * cos + lz * sin);
  const wz = cz + (-lx * sin + lz * cos);
  obstacles.push({
    id,
    cx: wx,
    cz: wz,
    hw: w / 2,
    hl: l / 2,
    minY,
    height,
    cos,
    sin,
    cosFwd: cos,
    sinFwd: sin,
    kind,
  });
}

function addWallWithDoorway(
  obstacles,
  idPrefix,
  cx,
  cz,
  lx,
  lz,
  totalLen,
  thickness,
  doorWidth,
  height,
  rotY,
  alongZ,
  doorHeight = 3.35
) {
  const segLen = (totalLen - doorWidth) / 2;
  if (segLen <= 0.3) return;
  const offset = doorWidth / 2 + segLen / 2;

  if (alongZ) {
    addRotatedWall(obstacles, `${idPrefix}-a`, cx, cz, lx, lz - offset, thickness, segLen, height, rotY, 'building', 0);
    addRotatedWall(obstacles, `${idPrefix}-b`, cx, cz, lx, lz + offset, thickness, segLen, height, rotY, 'building', 0);
  } else {
    addRotatedWall(obstacles, `${idPrefix}-a`, cx, cz, lx - offset, lz, segLen, thickness, height, rotY, 'building', 0);
    addRotatedWall(obstacles, `${idPrefix}-b`, cx, cz, lx + offset, lz, segLen, thickness, height, rotY, 'building', 0);
  }

  // Solid wall lintel above doorway so elevated sightlines & bolts cannot pass above the door opening
  if (height > doorHeight + 0.15) {
    addRotatedWall(
      obstacles,
      `${idPrefix}-lintel`,
      cx,
      cz,
      lx,
      lz,
      alongZ ? thickness : doorWidth,
      alongZ ? doorWidth : thickness,
      height,
      rotY,
      'building',
      doorHeight
    );
  }
}

function addWindowedWall(
  obstacles,
  idPrefix,
  cx,
  cz,
  lx,
  lz,
  totalLen,
  thickness,
  doorWidth,
  floors,
  floorHeight,
  walkHeight,
  totalHeight,
  rotY,
  alongZ,
  doorHeight = 3.35,
  windowCenters = null,
  bayWidth = 4.2
) {
  const halfL = totalLen / 2;
  const clampedDoorW = doorWidth > 0 ? Math.min(doorWidth, totalLen - 1.2) : 0;
  const doorRanges = clampedDoorW > 0.4 ? [{ min: -clampedDoorW / 2, max: clampedDoorW / 2 }] : [];

  let bays = [];
  if (Array.isArray(windowCenters) && windowCenters.length > 0) {
    bays = windowCenters
      .map((wcx) => ({ min: wcx - bayWidth / 2, max: wcx + bayWidth / 2 }))
      .filter((b) => b.min >= -halfL + 0.9 && b.max <= halfL - 0.9);
  } else {
    const usable = totalLen - 3.6;
    const pitch = bayWidth + 2.2;
    const count = Math.max(0, Math.floor(usable / pitch));
    if (count > 0) {
      const spanStart = -((count - 1) * pitch) / 2;
      for (let i = 0; i < count; i++) {
        const wcx = spanStart + i * pitch;
        bays.push({ min: wcx - bayWidth / 2, max: wcx + bayWidth / 2 });
      }
    }
  }

  for (let f = 0; f < floors; f++) {
    const yBase = f * floorHeight;
    const fH = f === floors - 1 ? Math.max(2.6, walkHeight - yBase) : floorHeight;
    const floorDoors = f === 0 ? doorRanges : [];
    const floorWindows = bays.filter(
      (w) => !floorDoors.some((d) => w.min < d.max + 0.6 && w.max > d.min - 0.6)
    );

    const ops = [
      ...floorDoors.map((d) => ({ kind: 'door', ...d })),
      ...floorWindows.map((w) => ({ kind: 'window', ...w })),
    ].sort((a, b) => a.min - b.min);

    let cursor = -halfL;
    let pIdx = 0;
    const pushSeg = (subId, sMin, sMax, y0, y1) => {
      const span = sMax - sMin;
      if (span <= 0.05 || y1 - y0 <= 0.05) return;
      const mid = (sMin + sMax) / 2;
      addRotatedWall(
        obstacles,
        `${idPrefix}-f${f}-${subId}`,
        cx,
        cz,
        alongZ ? lx : lx + mid,
        alongZ ? lz + mid : lz,
        alongZ ? thickness : span,
        alongZ ? span : thickness,
        y1,
        rotY,
        'building',
        y0
      );
    };

    for (const op of ops) {
      if (op.min - cursor > 0.05) {
        pushSeg(`p${pIdx++}`, cursor, op.min, yBase, yBase + fH);
      }
      cursor = Math.max(cursor, op.max);
    }
    if (halfL - cursor > 0.05) {
      pushSeg(`p${pIdx++}`, cursor, halfL, yBase, yBase + fH);
    }

    for (let di = 0; di < floorDoors.length; di++) {
      const d = floorDoors[di];
      const dH = Math.min(doorHeight, fH - 0.15);
      pushSeg(`dl${di}`, d.min, d.max, yBase + dH, yBase + fH);
    }

    const sillH = 1.05;
    const winH = Math.min(1.38, Math.max(0.8, fH - sillH - 0.35));
    for (let wi = 0; wi < floorWindows.length; wi++) {
      const w = floorWindows[wi];
      pushSeg(`ws${wi}`, w.min, w.max, yBase, yBase + sillH);
      pushSeg(`wh${wi}`, w.min, w.max, yBase + sillH + winH, yBase + fH);
    }
  }

  if (totalHeight > walkHeight + 0.2) {
    addRotatedWall(
      obstacles,
      `${idPrefix}-top`,
      cx,
      cz,
      lx,
      lz,
      alongZ ? thickness : totalLen,
      alongZ ? totalLen : thickness,
      totalHeight,
      rotY,
      'building',
      walkHeight
    );
  }
}

/**
 * Build doorway-aware oriented bounding boxes (OBBs) from campus buildings.json + cover props
 * so bots and energy bolts respect building interiors, courtyards, and open doorways.
 */
export function buildCampusObstacles(buildings = [], coverProps = []) {
  const obstacles = [];

  for (const b of buildings) {
    if (!b || !b.position || !b.dimensions) continue;
    if (
      b.id === 'vcet-sports-ground' ||
      b.id === 'vcet-sports-courts' ||
      (b.dimensions.height || 0) < 1.2
    ) {
      continue;
    }

    const cx = b.position[0];
    const cz = b.position[2];
    const rotY = Array.isArray(b.rotation) ? b.rotation[1] || 0 : 0;
    const h = b.dimensions.height || 10;

    if (b.id === 'vcet-main-block' || b.id === 'vcet-girls-hostel') {
      const isMain = b.id === 'vcet-main-block';
      const W = isMain ? 68 : 54;
      const L = isMain ? 74 : 58;
      const cw = isMain ? 28 : 22;
      const cl = isMain ? 34 : 26;
      const wingEW = (W - cw) / 2;
      const wingNS = (L - cl) / 2;
      const t = 0.8;

      // Outer walls with doorway openings + real shoot-through window bays across 3 walkable floors
      const walkH = 10.5;
      const winCentersNS = isMain ? [-30, -22, -14, 14, 22, 30] : [-20, -14, -6, 6, 14, 20];
      const winCentersEW = isMain ? [-28, -20, -12, 12, 20, 28] : [-21, -14, -7, 7, 14, 21];
      const bayW = isMain ? 4.4 : 3.8;
      addWindowedWall(obstacles, `${b.id}-os`, cx, cz, 0, L / 2 - 0.3, W, t, isMain ? 5.4 : 5.0, 3, 3.5, walkH, h, rotY, false, 3.4, winCentersNS, bayW);
      addWindowedWall(obstacles, `${b.id}-on`, cx, cz, 0, -(L / 2 - 0.3), W, t, 4.8, 3, 3.5, walkH, h, rotY, false, 3.4, isMain ? [-28, -20, -8, 8, 20, 28] : winCentersNS, bayW);
      addWindowedWall(obstacles, `${b.id}-ow`, cx, cz, -(W / 2 - 0.3), 0, L, t, isMain ? 4.6 : 4.8, 3, 3.5, walkH, h, rotY, true, 3.4, winCentersEW, bayW);
      addWindowedWall(obstacles, `${b.id}-oe`, cx, cz, W / 2 - 0.3, 0, L, t, isMain ? 5.4 : 4.8, 3, 3.5, walkH, h, rotY, true, 3.4, winCentersEW, bayW);

      // Inner courtyard walls with wide courtyard archways
      addWallWithDoorway(obstacles, `${b.id}-is`, cx, cz, 0, cl / 2 + 0.3, cw, t, 5.6, 3.6, rotY, false, 3.3);
      addWallWithDoorway(obstacles, `${b.id}-in`, cx, cz, 0, -(cl / 2 + 0.3), cw, t, 5.6, 3.6, rotY, false, 3.3);
      addWallWithDoorway(obstacles, `${b.id}-iw`, cx, cz, -(cw / 2 + 0.3), 0, cl, t, 5.6, 3.6, rotY, true, 3.3);
      addWallWithDoorway(obstacles, `${b.id}-ie`, cx, cz, cw / 2 + 0.3, 0, cl, t, 5.6, 3.6, rotY, true, 3.3);

      // Upper courtyard parapets + upper solid shell (keeps upper floors occluded from courtyard)
      addRotatedWall(obstacles, `${b.id}-upper-s`, cx, cz, 0, L / 2 - wingNS / 2, W, wingNS, h, rotY, 'building', walkH);
      addRotatedWall(obstacles, `${b.id}-upper-n`, cx, cz, 0, -(L / 2 - wingNS / 2), W, wingNS, h, rotY, 'building', walkH);
      addRotatedWall(obstacles, `${b.id}-upper-w`, cx, cz, -(W / 2 - wingEW / 2), 0, wingEW, cl, h, rotY, 'building', walkH);
      addRotatedWall(obstacles, `${b.id}-upper-e`, cx, cz, W / 2 - wingEW / 2, 0, wingEW, cl, h, rotY, 'building', walkH);

      // Floor 1 (3.5m) & Floor 2 (7.0m) slabs so ground bots cannot see/shoot through ceilings
      const floorHeights = [3.5, 7.0];
      for (const fy of floorHeights) {
        addRotatedWall(obstacles, `${b.id}-f${fy}-s`, cx, cz, 0, L / 2 - wingNS / 2, W - 0.8, wingNS - 0.6, fy + 0.14, rotY, 'building', fy - 0.14);
        addRotatedWall(obstacles, `${b.id}-f${fy}-n`, cx, cz, 0, -(L / 2 - wingNS / 2), W - 0.8, wingNS - 0.6, fy + 0.14, rotY, 'building', fy - 0.14);
        addRotatedWall(obstacles, `${b.id}-f${fy}-w`, cx, cz, -(W / 2 - wingEW / 2), 0, wingEW - 0.4, cl + 1.0, fy + 0.14, rotY, 'building', fy - 0.14);
        addRotatedWall(obstacles, `${b.id}-f${fy}-e`, cx, cz, W / 2 - wingEW / 2, 0, wingEW - 0.4, cl + 1.0, fy + 0.14, rotY, 'building', fy - 0.14);
      }

      if (!isMain) {
        // Girls Hostel wing corridor partition walls + Eastern Dining Mess
        addWallWithDoorway(obstacles, `${b.id}-gp1`, cx, cz, -11, 21, 15, 0.4, 4.4, walkH, rotY, true, 2.9);
        addWallWithDoorway(obstacles, `${b.id}-gp2`, cx, cz, 11, 21, 15, 0.4, 4.4, walkH, rotY, true, 2.9);
        addWallWithDoorway(obstacles, `${b.id}-gp3`, cx, cz, -11, -21, 15, 0.4, 4.4, walkH, rotY, true, 2.9);
        addWallWithDoorway(obstacles, `${b.id}-gp4`, cx, cz, 11, -21, 15, 0.4, 4.4, walkH, rotY, true, 2.9);
        const mx = cx + W / 2 + 14;
        addWallWithDoorway(obstacles, `${b.id}-mess-s`, mx, cz, 0, 8 - 0.3, 22, 0.75, 5.0, 6, rotY, false, 3.2);
        addWallWithDoorway(obstacles, `${b.id}-mess-w`, mx, cz, -(11 - 0.3), 0, 16, 0.75, 5.0, 6, rotY, true, 3.2);
        addRotatedWall(obstacles, `${b.id}-mess-n`, mx, cz, 0, -(8 - 0.3), 22, 0.75, 6, rotY, 'building', 0);
        addRotatedWall(obstacles, `${b.id}-mess-e`, mx, cz, 11 - 0.3, 0, 0.75, 16, 6, rotY, 'building', 0);
      }

      if (isMain) {
        // Interior partition walls in North/South wings
        addWallWithDoorway(obstacles, `${b.id}-p1`, cx, cz, -14, 27, 19, 0.4, 4.2, walkH, rotY, true, 2.9);
        addWallWithDoorway(obstacles, `${b.id}-p2`, cx, cz, 14, 27, 19, 0.4, 4.2, walkH, rotY, true, 2.9);
        addWallWithDoorway(obstacles, `${b.id}-p3`, cx, cz, -14, -27, 19, 0.4, 4.2, walkH, rotY, true, 2.9);
        addWallWithDoorway(obstacles, `${b.id}-p4`, cx, cz, 14, -27, 19, 0.4, 4.2, walkH, rotY, true, 2.9);
      }
      continue;
    }

    if (b.id === 'vcet-l-block') {
      const mainW = 52;
      const mainL = 16;
      const extW = 14;
      const extL = 18;
      const jx = mainW / 2 - extW / 2;
      const t = 0.75;
      addWallWithDoorway(obstacles, `${b.id}-m-n`, cx, cz, 0, -(mainL / 2 - 0.3), mainW, t, 5.0, h, rotY, false, 3.2);
      addWallWithDoorway(obstacles, `${b.id}-m-w`, cx, cz, -(mainW / 2 - 0.3), 0, mainL, t, 5.0, h, rotY, true, 3.2);
      addRotatedWall(obstacles, `${b.id}-m-e`, cx, cz, mainW / 2 - 0.3, 0, t, mainL, h, rotY, 'building', 0);
      // South wall with dual doorways at x = 0 and x = jx (19) matching southDoorOffsets={[0, 19]}
      addRotatedWall(obstacles, `${b.id}-m-s-w`, cx, cz, -14.25, mainL / 2 - 0.3, 23.5, t, h, rotY, 'building', 0);
      addRotatedWall(obstacles, `${b.id}-m-s-m`, cx, cz, 9.5, mainL / 2 - 0.3, 14.0, t, h, rotY, 'building', 0);
      addRotatedWall(obstacles, `${b.id}-m-s-e`, cx, cz, 23.75, mainL / 2 - 0.3, 4.5, t, h, rotY, 'building', 0);
      addRotatedWall(obstacles, `${b.id}-m-s-l1`, cx, cz, 0, mainL / 2 - 0.3, 5.0, t, h, rotY, 'building', 3.2);
      addRotatedWall(obstacles, `${b.id}-m-s-l2`, cx, cz, jx, mainL / 2 - 0.3, 5.0, t, h, rotY, 'building', 3.2);
      addRotatedWall(obstacles, `${b.id}-m-f1`, cx, cz, 0, 0, mainW - 0.6, mainL - 0.6, 3.62, rotY, 'building', 3.38);

      const ex = cx + jx;
      const ez = cz + mainL / 2 + extL / 2;
      addWallWithDoorway(obstacles, `${b.id}-e-n`, ex, ez, 0, -(extL / 2 - 0.3), extW, t, 5.0, h, rotY, false, 3.2);
      addWallWithDoorway(obstacles, `${b.id}-e-s`, ex, ez, 0, extL / 2 - 0.3, extW, t, 5.0, h, rotY, false, 3.2);
      addWallWithDoorway(obstacles, `${b.id}-e-w`, ex, ez, -(extW / 2 - 0.3), 0, extL, t, 5.0, h, rotY, true, 3.2);
      addRotatedWall(obstacles, `${b.id}-e-e`, ex, ez, extW / 2 - 0.3, 0, t, extL, h, rotY, 'building', 0);
      addRotatedWall(obstacles, `${b.id}-e-f1`, ex, ez, 0, 0, extW - 0.6, extL - 0.6, 3.62, rotY, 'building', 3.38);
      continue;
    }

    if (b.id === 'vet-arts-science') {
      const W = b.dimensions.outerWidth || 75;
      const L = b.dimensions.outerLength || 35;
      const t = 0.75;
      const walkH = 11.6;
      addWindowedWall(obstacles, `${b.id}-s`, cx, cz, 0, L / 2 - 0.3, W, t, 5.6, 3, 3.65, walkH, h, rotY, false, 3.45, [-30, -24, -12, 12, 26, 32], 4.2);
      addWindowedWall(obstacles, `${b.id}-n`, cx, cz, 0, -(L / 2 - 0.3), W, t, 5.2, 3, 3.65, walkH, h, rotY, false, 3.45, [-30, -24, -12, -6, 6, 12, 26, 32], 4.2);
      addWindowedWall(obstacles, `${b.id}-w`, cx, cz, -(W / 2 - 0.3), 0, L, t, 5.6, 3, 3.65, walkH, h, rotY, true, 3.45, [-11, 11], 4.2);
      addWindowedWall(obstacles, `${b.id}-e`, cx, cz, W / 2 - 0.3, 0, L, t, 5.0, 3, 3.65, walkH, h, rotY, true, 3.45, [-11, 11], 4.2);
      // 3-floor interior slabs (Floor 1 @ 3.69m & Floor 2 @ 7.34m) + interior partitions
      addRotatedWall(obstacles, `${b.id}-floor1`, cx, cz, 0, 0, W - 0.6, L - 0.6, 3.81, rotY, 'building', 3.57);
      addRotatedWall(obstacles, `${b.id}-floor2`, cx, cz, 0, 0, W - 0.6, L - 0.6, 7.46, rotY, 'building', 7.22);
      addWallWithDoorway(obstacles, `${b.id}-p-w`, cx, cz, -19, 0, L - 1.2, 0.4, 5.0, 11.4, rotY, true, 3.0);
      addWallWithDoorway(obstacles, `${b.id}-p-e`, cx, cz, 21, 0, L - 1.2, 0.4, 5.0, 11.4, rotY, true, 3.0);
      continue;
    }

    const enterableIds = new Set([
      'vcet-it-park',
      'vcet-civil-mech-block',
      'vcet-mens-hostel',
      'vcet-indoor-games',
      'vcet-canteen',
      'vcet-student-lounge',
      'vcet-generator-room',
    ]);

    if (enterableIds.has(b.id)) {
      const W = b.id === 'vcet-it-park' ? 46 : b.dimensions.outerWidth || 32;
      const L = b.id === 'vcet-it-park' ? 26 : b.dimensions.outerLength || 18;
      const t = 0.75;
      const dw = b.id === 'vet-arts-science' ? 6.0 : 4.8;
      addWallWithDoorway(obstacles, `${b.id}-s`, cx, cz, 0, L / 2 - 0.3, W, t, dw, h, rotY, false, 3.2);
      addWallWithDoorway(obstacles, `${b.id}-n`, cx, cz, 0, -(L / 2 - 0.3), W, t, dw, h, rotY, false, 3.2);
      addWallWithDoorway(obstacles, `${b.id}-w`, cx, cz, -(W / 2 - 0.3), 0, L, t, dw, h, rotY, true, 3.2);
      addWallWithDoorway(obstacles, `${b.id}-e`, cx, cz, W / 2 - 0.3, 0, L, t, dw, h, rotY, true, 3.2);
      if (h > 7.2) {
        addRotatedWall(obstacles, `${b.id}-floor1`, cx, cz, 0, 0, W - 0.6, L - 0.6, 3.62, rotY, 'building', 3.38);
      }
      continue;
    }

    const hw = (b.dimensions.outerWidth || 20) / 2 + 0.6;
    const hl = (b.dimensions.outerLength || 20) / 2 + 0.6;
    addRotatedWall(obstacles, b.id, cx, cz, 0, 0, hw * 2, hl * 2, h, rotY, 'building', 0);
  }

  for (const p of coverProps) {
    if (!p || p.type === 'jump-pad') continue;
    const size = p.size || [3, 1.5, 1];
    const rotY = p.rotationY || 0;
    addRotatedWall(
      obstacles,
      p.id,
      p.position[0],
      p.position[2],
      0,
      0,
      size[0] + 0.4,
      size[2] + 0.4,
      (p.position[1] || 0) + (size[1] || 1.5),
      rotY,
      'cover',
      p.position[1] || 0
    );
  }

  return obstacles;
}

export function pointInsideObstacle(x, z, obs, pad = 0, y = 1.0) {
  if ((obs.minY || 0) > y + 0.85 || obs.height < y - 0.5) return false;
  const dx = x - obs.cx;
  const dz = z - obs.cz;
  const lx = dx * obs.cos - dz * obs.sin;
  const lz = dx * obs.sin + dz * obs.cos;
  return Math.abs(lx) < obs.hw + pad && Math.abs(lz) < obs.hl + pad;
}

export function resolveCircleAgainstObstacles(pos, radius, obstacles) {
  let x = pos[0];
  let z = pos[2];
  const y = pos[1] || 0;

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if ((obs.minY || 0) > y + 1.75 || obs.height < y) continue;

    const dx = x - obs.cx;
    const dz = z - obs.cz;
    const lx = dx * obs.cos - dz * obs.sin;
    const lz = dx * obs.sin + dz * obs.cos;

    const clampedX = Math.max(-obs.hw, Math.min(obs.hw, lx));
    const clampedZ = Math.max(-obs.hl, Math.min(obs.hl, lz));

    const diffX = lx - clampedX;
    const diffZ = lz - clampedZ;
    const distSq = diffX * diffX + diffZ * diffZ;

    if (distSq < radius * radius) {
      let pushLx = 0;
      let pushLz = 0;

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const pen = radius - dist;
        pushLx = (diffX / dist) * pen;
        pushLz = (diffZ / dist) * pen;
      } else {
        const penX = obs.hw - Math.abs(lx) + radius;
        const penZ = obs.hl - Math.abs(lz) + radius;
        if (penX < penZ) {
          pushLx = (lx >= 0 ? 1 : -1) * penX;
        } else {
          pushLz = (lz >= 0 ? 1 : -1) * penZ;
        }
      }

      const wx = pushLx * obs.cosFwd + pushLz * obs.sinFwd;
      const wz = -pushLx * obs.sinFwd + pushLz * obs.cosFwd;
      x += wx;
      z += wz;
    }
  }

  return [x, pos[1], z];
}

/**
 * Exact analytic 3D segment-vs-OBB slab intersection test (tunnel-proof at any step size).
 */
export function segmentHitsObstacle(ax, ay, az, bx, by, bz, obstacles, pad = 0) {
  const day = by - ay;

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const minY = (obs.minY || 0) - pad;
    const maxY = obs.height + pad;

    let tMin = 0;
    let tMax = 1;

    // 1. Y slab
    if (Math.abs(day) < 1e-8) {
      if (ay < minY || ay > maxY) continue;
    } else {
      const invY = 1 / day;
      let ty1 = (minY - ay) * invY;
      let ty2 = (maxY - ay) * invY;
      if (ty1 > ty2) {
        const tmp = ty1;
        ty1 = ty2;
        ty2 = tmp;
      }
      tMin = Math.max(tMin, ty1);
      tMax = Math.min(tMax, ty2);
      if (tMin > tMax) continue;
    }

    // Transform segment endpoints into OBB local XZ space
    const adx = ax - obs.cx;
    const adz = az - obs.cz;
    const alx = adx * obs.cos - adz * obs.sin;
    const alz = adx * obs.sin + adz * obs.cos;

    const bdx = bx - obs.cx;
    const bdz = bz - obs.cz;
    const blx = bdx * obs.cos - bdz * obs.sin;
    const blz = bdx * obs.sin + bdz * obs.cos;

    const dlx = blx - alx;
    const dlz = blz - alz;
    const hw = obs.hw + pad;
    const hl = obs.hl + pad;

    // 2. Local X slab
    if (Math.abs(dlx) < 1e-8) {
      if (alx < -hw || alx > hw) continue;
    } else {
      const invX = 1 / dlx;
      let tx1 = (-hw - alx) * invX;
      let tx2 = (hw - alx) * invX;
      if (tx1 > tx2) {
        const tmp = tx1;
        tx1 = tx2;
        tx2 = tmp;
      }
      tMin = Math.max(tMin, tx1);
      tMax = Math.min(tMax, tx2);
      if (tMin > tMax) continue;
    }

    // 3. Local Z slab
    if (Math.abs(dlz) < 1e-8) {
      if (alz < -hl || alz > hl) continue;
    } else {
      const invZ = 1 / dlz;
      let tz1 = (-hl - alz) * invZ;
      let tz2 = (hl - alz) * invZ;
      if (tz1 > tz2) {
        const tmp = tz1;
        tz1 = tz2;
        tz2 = tmp;
      }
      tMin = Math.max(tMin, tz1);
      tMax = Math.min(tMax, tz2);
      if (tMin > tMax) continue;
    }

    return true;
  }

  return false;
}

/**
 * 3D segment-to-player capsule proximity check (prevents fast bolts from tunneling).
 */
function segmentHitsPlayerCapsule(ax, ay, az, bx, by, bz, plPos) {
  const segX = bx - ax;
  const segY = by - ay;
  const segZ = bz - az;
  const lenSq = segX * segX + segY * segY + segZ * segZ;

  let t = 0;
  if (lenSq > 1e-6) {
    const targetY = plPos[1] + 0.95;
    t =
      ((plPos[0] - ax) * segX +
        (targetY - ay) * segY +
        (plPos[2] - az) * segZ) /
      lenSq;
    t = Math.max(0, Math.min(1, t));
  }

  const cx = ax + segX * t;
  const cy = ay + segY * t;
  const cz = az + segZ * t;

  const dx = cx - plPos[0];
  const dz = cz - plPos[2];
  return (
    dx * dx + dz * dz <= 0.72 * 0.72 &&
    cy >= plPos[1] - 0.1 &&
    cy <= plPos[1] + 1.88
  );
}

/**
 * Tuned wave difficulty scaling: fair, dodgeable bot power that scales per wave.
 */
export function getWaveConfig(waveNumber) {
  const w = Math.max(1, waveNumber);
  return {
    wave: w,
    botCount: Math.min(20, 4 + w * 2),
    baseHp: 55 + w * 20,
    speed: Math.min(7.8, 3.6 + w * 0.38),
    fireCooldownMs: Math.max(1450, 2850 - w * 140),
    boltSpeed: Math.min(23, 14 + w * 0.9),
    boltDamage: Math.min(12, 4 + w), // Wave 1: 5 dmg, Wave 2: 6 dmg, max 12
  };
}

export function createInvasionState(waveNumber = 1) {
  return {
    wave: waveNumber,
    totalInWave: 0,
    nextWaveAt: null,
    bots: [],
    bolts: [],
    nextBotSeq: 1,
    nextBoltSeq: 1,
  };
}

export function spawnWaveBots(state, waveNumber, spawnPoints, players, obstacles) {
  const cfg = getWaveConfig(waveNumber);
  state.wave = cfg.wave;
  state.totalInWave = cfg.botCount;
  state.nextWaveAt = null;
  state.bots = [];
  state.bolts = [];

  const alivePlayers = players.filter((p) => p.isAlive);
  const rankedSpawns = [...spawnPoints].sort((a, b) => {
    if (alivePlayers.length === 0) return 0;
    const minDist = (sp) =>
      Math.min(
        ...alivePlayers.map((pl) =>
          Math.hypot(sp.position[0] - pl.position[0], sp.position[2] - pl.position[2])
        )
      );
    return minDist(b) - minDist(a);
  });

  const pool = rankedSpawns.length > 0 ? rankedSpawns : spawnPoints;

  for (let i = 0; i < cfg.botCount; i++) {
    const sp = pool[i % Math.min(pool.length, 6)];
    const jitterAngle = (i * 2.39996) % (Math.PI * 2);
    const jitterRadius = 2.0 + (i % 3) * 1.6;
    const rawPos = [
      sp.position[0] + Math.cos(jitterAngle) * jitterRadius,
      sp.position[1],
      sp.position[2] + Math.sin(jitterAngle) * jitterRadius,
    ];
    const safePos = resolveCircleAgainstObstacles(rawPos, 0.85, obstacles);

    const isEnforcer = cfg.wave >= 3 && i % 4 === 3;
    const maxHealth = isEnforcer ? Math.round(cfg.baseHp * 1.55) : cfg.baseHp;

    const patrolTarget =
      spawnPoints[(i + 3) % spawnPoints.length]?.position || safePos;

    state.bots.push({
      id: `bot-${cfg.wave}-${state.nextBotSeq++}`,
      tier: isEnforcer ? 'enforcer' : 'drone',
      position: safePos,
      yaw: sp.yaw || 0,
      health: maxHealth,
      maxHealth,
      speed: isEnforcer ? cfg.speed * 0.86 : cfg.speed,
      fireCooldownMs: isEnforcer
        ? Math.round(cfg.fireCooldownMs * 0.85)
        : cfg.fireCooldownMs,
      lastFiredAt: Date.now() - Math.random() * 1200,
      boltSpeed: cfg.boltSpeed,
      boltDamage: isEnforcer ? cfg.boltDamage + 2 : cfg.boltDamage,
      patrolTarget: [...patrolTarget],
      strafeSign: i % 2 === 0 ? 1 : -1,
      mode: 'patrol',
    });
  }
}

export function stepInvasionSimulation(
  state,
  dt,
  nowMs,
  players,
  spawnPoints,
  arenaBounds,
  obstacles,
  worldOcclusionFn = null
) {
  const playerHits = [];
  const alivePlayers = players.filter((p) => p.isAlive);
  const isBlocked = (ax, ay, az, bx, by, bz, pad = 0) =>
    segmentHitsObstacle(ax, ay, az, bx, by, bz, obstacles, pad) ||
    Boolean(worldOcclusionFn && worldOcclusionFn(ax, ay, az, bx, by, bz, pad));

  // 1. Update AI bots
  for (let i = 0; i < state.bots.length; i++) {
    const bot = state.bots[i];
    if (bot.health <= 0) continue;

    let target = null;
    let targetDist = Infinity;
    let targetHasLos = false;

    for (let j = 0; j < alivePlayers.length; j++) {
      const pl = alivePlayers[j];
      const d = Math.hypot(
        pl.position[0] - bot.position[0],
        pl.position[2] - bot.position[2]
      );
      if (d > 62) continue;

      const los = !isBlocked(
        bot.position[0],
        bot.position[1] + 1.3,
        bot.position[2],
        pl.position[0],
        pl.position[1] + 1.2,
        pl.position[2],
        0.04
      );

      if (los && (!targetHasLos || d < targetDist)) {
        target = pl;
        targetDist = d;
        targetHasLos = true;
      } else if (!targetHasLos && d < targetDist) {
        target = pl;
        targetDist = d;
      }
    }

    let moveDx = 0;
    let moveDz = 0;

    if (target && targetHasLos) {
      bot.mode = 'engage';
      const dx = target.position[0] - bot.position[0];
      const dz = target.position[2] - bot.position[2];
      const len = Math.max(0.001, Math.hypot(dx, dz));
      const nx = dx / len;
      const nz = dz / len;

      bot.yaw = Math.atan2(-nx, -nz);

      if (len > 22) {
        moveDx = nx + -nz * 0.3 * bot.strafeSign;
        moveDz = nz + nx * 0.3 * bot.strafeSign;
      } else if (len < 10) {
        moveDx = -nx * 0.5 + -nz * 0.85 * bot.strafeSign;
        moveDz = -nz * 0.5 + nx * 0.85 * bot.strafeSign;
      } else {
        moveDx = -nz * bot.strafeSign;
        moveDz = nx * bot.strafeSign;
      }

      if (nowMs - bot.lastFiredAt >= bot.fireCooldownMs) {
        const origin = [
          bot.position[0] + nx * 0.65,
          bot.position[1] + 1.28,
          bot.position[2] + nz * 0.65,
        ];
        const muzzleClear =
          !isBlocked(
            bot.position[0],
            origin[1],
            bot.position[2],
            origin[0],
            origin[1],
            origin[2],
            0.16
          ) &&
          !isBlocked(
            origin[0],
            origin[1],
            origin[2],
            target.position[0],
            target.position[1] + 1.1,
            target.position[2],
            0.16
          );

        if (muzzleClear) {
          bot.lastFiredAt = nowMs;
          const aimY = target.position[1] + 1.1 - origin[1];
          const aimDist = Math.max(0.1, Math.hypot(dx, aimY, dz));
          const spread = 0.065;
          const vx =
            (dx / aimDist + (Math.random() - 0.5) * spread) * bot.boltSpeed;
          const vy =
            (aimY / aimDist + (Math.random() - 0.5) * spread * 0.35) *
            bot.boltSpeed;
          const vz =
            (dz / aimDist + (Math.random() - 0.5) * spread) * bot.boltSpeed;

          state.bolts.push({
            id: `bolt-${state.nextBoltSeq++}`,
            botId: bot.id,
            position: origin,
            velocity: [vx, vy, vz],
            damage: bot.boltDamage,
            tier: bot.tier,
            ageMs: 0,
            maxAgeMs: 4200,
          });
        }
      }
    } else {
      bot.mode = 'patrol';
      const goal = target ? target.position : bot.patrolTarget;
      const dx = goal[0] - bot.position[0];
      const dz = goal[2] - bot.position[2];
      const dist = Math.hypot(dx, dz);

      if (dist < 2.8 && spawnPoints.length > 0) {
        const nextSp =
          spawnPoints[Math.floor(Math.random() * spawnPoints.length)];
        bot.patrolTarget = [...nextSp.position];
      } else if (dist > 0.1) {
        moveDx = dx / dist;
        moveDz = dz / dist;
        bot.yaw = Math.atan2(-moveDx, -moveDz);
      }
    }

    const moveLen = Math.hypot(moveDx, moveDz);
    if (moveLen > 0.01) {
      const step = (bot.speed * dt) / moveLen;
      let nextX = bot.position[0] + moveDx * step;
      let nextZ = bot.position[2] + moveDz * step;

      let blocked = false;
      for (let o = 0; o < obstacles.length; o++) {
        if (pointInsideObstacle(nextX, nextZ, obstacles[o], 0.95, 1.0)) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        const tangX = (-moveDz * bot.strafeSign * bot.speed * dt) / moveLen;
        const tangZ = (moveDx * bot.strafeSign * bot.speed * dt) / moveLen;
        nextX = bot.position[0] + tangX;
        nextZ = bot.position[2] + tangZ;
      }

      nextX = Math.max(
        arenaBounds.minX + 1.5,
        Math.min(arenaBounds.maxX - 1.5, nextX)
      );
      nextZ = Math.max(
        arenaBounds.minZ + 1.5,
        Math.min(arenaBounds.maxZ - 1.5, nextZ)
      );

      bot.position = resolveCircleAgainstObstacles(
        [nextX, 0.05, nextZ],
        0.95,
        obstacles
      );
    }
  }

  // Bot-to-bot separation, followed by wall re-clamping so bots never push each other into walls
  for (let i = 0; i < state.bots.length; i++) {
    const bot = state.bots[i];
    if (bot.health <= 0) continue;
    for (let k = i + 1; k < state.bots.length; k++) {
      const other = state.bots[k];
      if (other.health <= 0) continue;
      const sdx = bot.position[0] - other.position[0];
      const sdz = bot.position[2] - other.position[2];
      const sDistSq = sdx * sdx + sdz * sdz;
      if (sDistSq > 1e-5 && sDistSq < 2.56) {
        const sDist = Math.sqrt(sDistSq);
        const push = (1.6 - sDist) * 0.5;
        const px = (sdx / sDist) * push;
        const pz = (sdz / sDist) * push;
        bot.position[0] += px;
        bot.position[2] += pz;
        other.position[0] -= px;
        other.position[2] -= pz;
      }
    }
    bot.position = resolveCircleAgainstObstacles(bot.position, 0.95, obstacles);
  }

  // 2. Advance energy bolts and check 3D wall + capsule intersections
  const nextBolts = [];
  for (let i = 0; i < state.bolts.length; i++) {
    const bolt = state.bolts[i];
    bolt.ageMs += dt * 1000;
    if (bolt.ageMs >= bolt.maxAgeMs) continue;

    const prevX = bolt.position[0];
    const prevY = bolt.position[1];
    const prevZ = bolt.position[2];

    const nx = prevX + bolt.velocity[0] * dt;
    const ny = prevY + bolt.velocity[1] * dt;
    const nz = prevZ + bolt.velocity[2] * dt;

    if (
      ny < 0.05 ||
      nx < arenaBounds.minX ||
      nx > arenaBounds.maxX ||
      nz < arenaBounds.minZ ||
      nz > arenaBounds.maxZ
    ) {
      continue;
    }

    if (isBlocked(prevX, prevY, prevZ, nx, ny, nz, 0.18)) {
      continue;
    }

    let hitPlayer = false;
    for (let j = 0; j < alivePlayers.length; j++) {
      const pl = alivePlayers[j];
      if (segmentHitsPlayerCapsule(prevX, prevY, prevZ, nx, ny, nz, pl.position)) {
        playerHits.push({
          playerId: pl.id,
          botId: bolt.botId,
          damage: bolt.damage,
          hitPoint: [nx, ny, nz],
        });
        hitPlayer = true;
        break;
      }
    }
    if (hitPlayer) continue;

    bolt.position[0] = nx;
    bolt.position[1] = ny;
    bolt.position[2] = nz;
    nextBolts.push(bolt);
  }
  state.bolts = nextBolts;

  return { playerHits };
}
