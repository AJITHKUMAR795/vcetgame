import * as THREE from 'three';
import { MeshBVH, SAH, ExtendedTriangle } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface CapsuleResolveResult {
  grounded: boolean;
  feetY: number;
}

const _ray = new THREE.Ray();
const _downDir = new THREE.Vector3(0, -1, 0);
const _box = new THREE.Box3();
const _triPoint = new THREE.Vector3();
const _capsulePoint = new THREE.Vector3();
const _pushDir = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _probeSeg = new THREE.Line3();
const _stepRayDir = new THREE.Vector3();
const _instMat = new THREE.Matrix4();
const _worldInstMat = new THREE.Matrix4();

export class CampusCollider {
  readonly geometry: THREE.BufferGeometry;
  readonly bvh: MeshBVH;
  readonly mesh: THREE.Mesh;
  readonly boundaryBoxes: THREE.Box3[];

  private constructor(
    geometry: THREE.BufferGeometry,
    bvh: MeshBVH,
    mesh: THREE.Mesh,
    boundaryBoxes: THREE.Box3[]
  ) {
    this.geometry = geometry;
    this.bvh = bvh;
    this.mesh = mesh;
    this.boundaryBoxes = boundaryBoxes;
  }

  /**
   * Compile all static campus meshes & tactical cover props under `root` into a world-space MeshBVH,
   * and collect invisible perimeter boundary walls for player capsule containment.
   */
  static fromObject3D(root: THREE.Object3D): CampusCollider {
    root.updateMatrixWorld(true);

    const geometries: THREE.BufferGeometry[] = [];
    const boundaryBoxes: THREE.Box3[] = [];

    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
      if (obj.userData?.noCollide) return;

      if (obj.userData?.arenaBoundary) {
        const box = new THREE.Box3().setFromObject(obj);
        boundaryBoxes.push(box);
        return;
      }

      if (obj.userData?.noBulletHit) return;

      const raw = obj.geometry as THREE.BufferGeometry;
      const posAttr = raw.getAttribute('position');
      if (!posAttr || posAttr.count === 0) return;

      // Normalize every geometry to non-indexed position-only local template
      const basePosOnly = raw.index ? raw.toNonIndexed() : raw.clone();
      for (const attrName of Object.keys(basePosOnly.attributes)) {
        if (attrName !== 'position') {
          basePosOnly.deleteAttribute(attrName);
        }
      }
      basePosOnly.morphAttributes = {};

      if (obj instanceof THREE.InstancedMesh) {
        const count = obj.count;
        for (let i = 0; i < count; i++) {
          obj.getMatrixAt(i, _instMat);
          _worldInstMat.multiplyMatrices(obj.matrixWorld, _instMat);
          const instGeo = basePosOnly.clone();
          instGeo.applyMatrix4(_worldInstMat);
          geometries.push(instGeo);
        }
        basePosOnly.dispose();
      } else {
        basePosOnly.applyMatrix4(obj.matrixWorld);
        geometries.push(basePosOnly);
      }
    });

    if (geometries.length === 0) {
      const fallbackGround = new THREE.PlaneGeometry(480, 520);
      fallbackGround.rotateX(-Math.PI / 2);
      geometries.push(fallbackGround.toNonIndexed());
      fallbackGround.dispose();
    }

    const mergedGeometry = mergeGeometries(geometries, false);
    for (let i = 0; i < geometries.length; i++) {
      geometries[i].dispose();
    }

    const bvh = new MeshBVH(mergedGeometry, {
      strategy: SAH,
      maxLeafTris: 10,
    });
    mergedGeometry.boundsTree = bvh;

    const colliderMesh = new THREE.Mesh(
      mergedGeometry,
      new THREE.MeshBasicMaterial({ visible: false })
    );

    return new CampusCollider(mergedGeometry, bvh, colliderMesh, boundaryBoxes);
  }

  /**
   * Raycast against the static campus BVH in world space.
   */
  raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    near = 0,
    far = 500
  ): THREE.Intersection | null {
    _ray.origin.copy(origin);
    _ray.direction.copy(direction).normalize();
    return this.bvh.raycastFirst(_ray, THREE.DoubleSide, near, far) ?? null;
  }

  /**
   * Push a horizontal bot circle at chest height cleanly out of all static walls,
   * interior partitions, pillars, and cover props so bots never clip into walls.
   */
  resolveHorizontalCircle(
    pos: [number, number, number],
    radius = 0.92,
    probeHeight = 1.05
  ): [number, number, number] {
    _capsulePoint.set(pos[0], pos[1] + probeHeight, pos[2]);

    for (let iter = 0; iter < 2; iter++) {
      let pushed = false;
      _box.makeEmpty();
      _box.expandByPoint(_capsulePoint);
      _box.expandByScalar(radius + 0.05);

      this.bvh.shapecast({
        intersectsBounds: (box) => box.intersectsBox(_box),
        intersectsTriangle: (tri: ExtendedTriangle) => {
          tri.closestPointToPoint(_capsulePoint, _triPoint);
          const distSq = _capsulePoint.distanceToSquared(_triPoint);
          if (distSq >= radius * radius) return false;

          const dist = Math.sqrt(distSq);
          if (dist < 1e-6) {
            tri.getNormal(_normal);
            _pushDir.copy(_normal);
          } else {
            _pushDir.subVectors(_capsulePoint, _triPoint).divideScalar(dist);
          }

          // Ignore flat floor/ceiling hits; only push out of walls/obstacles
          if (Math.abs(_pushDir.y) > 0.6) return false;

          _pushDir.y = 0;
          const lenSq = _pushDir.lengthSq();
          if (lenSq > 1e-6) {
            _pushDir.divideScalar(Math.sqrt(lenSq));
            const depth = radius - dist;
            _capsulePoint.x += _pushDir.x * depth;
            _capsulePoint.z += _pushDir.z * depth;
            pushed = true;

            _box.makeEmpty();
            _box.expandByPoint(_capsulePoint);
            _box.expandByScalar(radius + 0.05);
          }
          return false;
        },
      });
      if (!pushed) break;
    }

    return [_capsulePoint.x, pos[1], _capsulePoint.z];
  }

  /**
   * Resolve capsule collisions against the static campus BVH.
   * Mutates `segment` (bottom sphere center -> top sphere center) and `velocity`.
   */
  resolveCapsule(
    segment: THREE.Line3,
    radius: number,
    capsuleHeight: number,
    velocity: THREE.Vector3,
    wasGrounded: boolean,
    justJumped: boolean,
    desiredStepDx: number,
    desiredStepDz: number,
    maxStepHeight = 0.65
  ): CapsuleResolveResult {
    let grounded = false;
    let blockedHorizontally = false;
    const preStepFeetY = segment.start.y - radius;

    // 1. Swept centerline wall guard: prevents high-speed sprint steps from tunneling into/past thin walls
    const stepLen = Math.hypot(desiredStepDx, desiredStepDz);
    if (stepLen > 1e-5) {
      const prevX = segment.start.x - desiredStepDx;
      const prevZ = segment.start.z - desiredStepDz;
      _stepRayDir.set(desiredStepDx / stepLen, 0, desiredStepDz / stepLen);

      let earliestHitDist = Infinity;
      let hitNx = 0;
      let hitNz = 0;

      const probeHeights = [maxStepHeight + 0.22, capsuleHeight - 0.25];
      for (let p = 0; p < probeHeights.length; p++) {
        _ray.origin.set(prevX, preStepFeetY + probeHeights[p], prevZ);
        _ray.direction.copy(_stepRayDir);
        const wallHit = this.bvh.raycastFirst(
          _ray,
          THREE.DoubleSide,
          0,
          stepLen + radius * 0.85
        );
        if (wallHit && wallHit.distance < earliestHitDist) {
          const ny = wallHit.face ? Math.abs(wallHit.face.normal.y) : 0;
          if (ny < 0.48) {
            earliestHitDist = wallHit.distance;
            if (wallHit.face?.normal) {
              hitNx = wallHit.face.normal.x;
              hitNz = wallHit.face.normal.z;
            }
          }
        }
      }

      if (earliestHitDist < stepLen + radius * 0.75) {
        const safeAdvance = Math.max(0, earliestHitDist - radius * 0.9);
        let nx = hitNx;
        let nz = hitNz;
        if (nx * desiredStepDx + nz * desiredStepDz > 0) {
          nx = -nx;
          nz = -nz;
        }
        const nLen = Math.hypot(nx, nz);

        let targetX = prevX + _stepRayDir.x * safeAdvance;
        let targetZ = prevZ + _stepRayDir.z * safeAdvance;

        // Slide the remaining step along the wall tangent instead of freezing on oblique contact
        const remRatio = Math.max(0, 1 - safeAdvance / stepLen);
        if (nLen > 1e-5 && remRatio > 1e-4) {
          nx /= nLen;
          nz /= nLen;
          let remDx = desiredStepDx * remRatio;
          let remDz = desiredStepDz * remRatio;
          const intoWall = remDx * nx + remDz * nz;
          if (intoWall < 0) {
            remDx -= intoWall * nx;
            remDz -= intoWall * nz;
          }
          targetX += remDx;
          targetZ += remDz;

          const vn = velocity.x * nx + velocity.z * nz;
          if (vn < 0) {
            velocity.x -= vn * nx;
            velocity.z -= vn * nz;
          }
        }

        segment.start.x = targetX;
        segment.end.x = targetX;
        segment.start.z = targetZ;
        segment.end.z = targetZ;
        blockedHorizontally = true;
      }
    }

    const iterations = 4;
    for (let iter = 0; iter < iterations; iter++) {
      let anyOverlap = false;
      _box.makeEmpty();
      _box.expandByPoint(segment.start);
      _box.expandByPoint(segment.end);
      _box.expandByScalar(radius + 0.05);

      this.bvh.shapecast({
        intersectsBounds: (box) => box.intersectsBox(_box),
        intersectsTriangle: (tri: ExtendedTriangle) => {
          const dist = tri.closestPointToSegment(
            segment,
            _triPoint,
            _capsulePoint
          );
          if (dist >= radius) return false;
          anyOverlap = true;

          const depth = radius - dist;
          if (dist < 1e-6) {
            tri.getNormal(_normal);
            if (_normal.lengthSq() < 1e-6) {
              _pushDir.set(0, 1, 0);
            } else {
              _pushDir.copy(_normal).normalize();
              if (Math.abs(_pushDir.y) > 0.5 && _pushDir.y < 0) {
                _pushDir.negate();
              }
            }
          } else {
            _pushDir.subVectors(_capsulePoint, _triPoint).divideScalar(dist);
          }

          if (_pushDir.y > 0.58) {
            // Walkable floor / stair top / ramp
            segment.start.addScaledVector(_pushDir, depth);
            segment.end.addScaledVector(_pushDir, depth);
            grounded = true;
            if (velocity.y < 0) velocity.y = 0;
          } else if (_pushDir.y < -0.58) {
            // Ceiling / overhang
            segment.start.addScaledVector(_pushDir, depth);
            segment.end.addScaledVector(_pushDir, depth);
            if (velocity.y > 0) velocity.y = 0;
          } else {
            // Vertical wall / curb: push horizontally & clip inward sprint velocity to prevent clipping
            _pushDir.y = 0;
            const lenSq = _pushDir.lengthSq();
            if (lenSq > 1e-6) {
              _pushDir.divideScalar(Math.sqrt(lenSq));
              segment.start.addScaledVector(_pushDir, depth);
              segment.end.addScaledVector(_pushDir, depth);

              const vn = velocity.x * _pushDir.x + velocity.z * _pushDir.z;
              if (vn < 0) {
                velocity.x -= vn * _pushDir.x;
                velocity.z -= vn * _pushDir.z;
              }

              if (_triPoint.y - preStepFeetY <= maxStepHeight) {
                blockedHorizontally = true;
              }
            }
          }

          // Keep bounds box fresh for remaining triangles in this pass
          _box.makeEmpty();
          _box.expandByPoint(segment.start);
          _box.expandByPoint(segment.end);
          _box.expandByScalar(radius + 0.05);

          return false;
        },
      });
      if (!anyOverlap) break;
    }

    // Stair / curb step-up assist when horizontal motion was stopped by a low ledge
    if (
      blockedHorizontally &&
      wasGrounded &&
      !justJumped &&
      stepLen > 1e-5
    ) {
      const probeX = segment.start.x + desiredStepDx;
      const probeZ = segment.start.z + desiredStepDz;

      // Never step-up through an upper solid wall at torso/head height
      _stepRayDir.set(desiredStepDx / stepLen, 0, desiredStepDz / stepLen);
      _ray.origin.set(
        segment.start.x,
        preStepFeetY + maxStepHeight + 0.25,
        segment.start.z
      );
      _ray.direction.copy(_stepRayDir);
      const upperWallBlock = this.bvh.raycastFirst(
        _ray,
        THREE.DoubleSide,
        0,
        stepLen + radius * 0.7
      );
      const hasUpperWall =
        upperWallBlock !== null &&
        (upperWallBlock.face ? Math.abs(upperWallBlock.face.normal.y) < 0.55 : true);

      if (!hasUpperWall) {
        _ray.origin.set(probeX, preStepFeetY + maxStepHeight + 0.08, probeZ);
        _ray.direction.copy(_downDir);

        const stepHit = this.bvh.raycastFirst(
          _ray,
          THREE.DoubleSide,
          0.02,
          maxStepHeight + 0.1
        );

        if (
          stepHit &&
          stepHit.point.y > preStepFeetY + 0.02 &&
          stepHit.point.y <= preStepFeetY + maxStepHeight + 0.02
        ) {
          const hitNormalY = stepHit.face ? Math.abs(stepHit.face.normal.y) : 1;
          if (hitNormalY > 0.65) {
            // Verify headroom at stepped-up position
            const targetStartY = stepHit.point.y + radius + 0.01;
            const targetEndY = stepHit.point.y + capsuleHeight - radius + 0.01;
            _probeSeg.start.set(probeX, targetStartY, probeZ);
            _probeSeg.end.set(probeX, targetEndY, probeZ);

            let hasObstacle = false;
            _box.makeEmpty();
            _box.expandByPoint(_probeSeg.start);
            _box.expandByPoint(_probeSeg.end);
            _box.expandByScalar(radius * 0.9);

            this.bvh.shapecast({
              intersectsBounds: (box) => box.intersectsBox(_box),
              intersectsTriangle: (tri: ExtendedTriangle) => {
                const d = tri.closestPointToSegment(
                  _probeSeg,
                  _triPoint,
                  _capsulePoint
                );
                if (d < radius * 0.85 && _triPoint.y > stepHit.point.y + 0.05) {
                  hasObstacle = true;
                  return true;
                }
                return false;
              },
            });

            if (!hasObstacle) {
              segment.start.copy(_probeSeg.start);
              segment.end.copy(_probeSeg.end);
              velocity.y = 0;
              grounded = true;
            }
          }
        }
      }
    }

    // Ground snap for smooth stair descent & slope following
    let feetY = segment.start.y - radius;
    if (!grounded && wasGrounded && !justJumped && velocity.y <= 0) {
      _ray.origin.set(segment.start.x, feetY + 0.25, segment.start.z);
      _ray.direction.copy(_downDir);
      const snapHit = this.bvh.raycastFirst(_ray, THREE.DoubleSide, 0, 0.55);
      if (snapHit && snapHit.point.y >= feetY - 0.3 && snapHit.point.y <= feetY + 0.05) {
        const dy = snapHit.point.y - feetY;
        segment.start.y += dy;
        segment.end.y += dy;
        velocity.y = 0;
        grounded = true;
        feetY = snapHit.point.y;
      }
    }

    // Enforce invisible perimeter boundary walls on player capsule
    for (let b = 0; b < this.boundaryBoxes.length; b++) {
      const wall = this.boundaryBoxes[b];
      const cx = Math.max(wall.min.x, Math.min(wall.max.x, segment.start.x));
      const cy = Math.max(wall.min.y, Math.min(wall.max.y, segment.start.y));
      const cz = Math.max(wall.min.z, Math.min(wall.max.z, segment.start.z));

      const dx = segment.start.x - cx;
      const dz = segment.start.z - cz;
      const dy = segment.start.y - cy;

      if (dy <= capsuleHeight && dx * dx + dz * dz < radius * radius) {
        const dist = Math.hypot(dx, dz);
        if (dist > 1e-6) {
          const push = radius - dist;
          const nx = dx / dist;
          const nz = dz / dist;
          segment.start.x += nx * push;
          segment.end.x += nx * push;
          segment.start.z += nz * push;
          segment.end.z += nz * push;
        }
      }
    }

    // Safety floor clamp so player can never fall below the terrain plane
    if (feetY < -0.05) {
      const fixY = 0.01 - feetY;
      segment.start.y += fixY;
      segment.end.y += fixY;
      if (velocity.y < 0) velocity.y = 0;
      grounded = true;
      feetY = 0.01;
    }

    return { grounded, feetY };
  }

  dispose(): void {
    this.geometry.disposeBoundsTree?.();
    this.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
