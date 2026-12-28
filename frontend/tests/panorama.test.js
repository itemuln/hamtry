import test from 'node:test'
import assert from 'node:assert/strict'
import { DURATION, timeline } from '../src/app/features/panorama/guide.js'
import { align, cameraPose, SHOTS, stitch, wrap } from '../src/app/features/panorama/stitch.js'

const RAD = Math.PI / 180
const near = (actual, expected, limit, label) =>
  assert.ok(Math.abs(actual - expected) <= limit, `${label}: ${actual} ≠ ${expected} ±${limit}`)

// Бүх чиглэлд хээтэй, 360°-д битүү зохиомол өрөө.
const waves = Array.from({ length: 40 }, (_, i) => [1 + ((i * 7) % 23), 3 + ((i * 11) % 29), i * 1.7])
const scene = (yaw, phi) =>
  125 + 7 * waves.reduce((sum, [kx, ky, phase]) => sum + Math.sin(kx * yaw + ky * phi + phase), 0)

function shoot({ yaw, pitch, roll, gain = 1, plain }, fov, width = 180, height = 240) {
  const focal = width / 2 / Math.tan((fov / 2) * RAD)
  const data = new Uint8ClampedArray(width * height * 4)
  const [cp, sp, cr, sr] = [Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)]
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [u, v] = [(x - (width - 1) / 2) / focal, ((height - 1) / 2 - y) / focal]
      const [side, up] = [cr * u - sr * v, sr * u + cr * v]
      const world = [side, cp * up + sp, cp - sp * up]
      const value = plain ? 120 : scene(yaw + Math.atan2(world[0], world[2]), Math.atan2(world[1], Math.hypot(world[0], world[2])))
      data.set([value * gain, value * gain, value * gain, 255], (y * width + x) * 4)
    }
  return { data, width, height }
}
const wobble = (i, size) => Math.sin(i * 2.3 + 1) * size * RAD
const capture = (fov, plain = []) => {
  const truth = Array.from({ length: SHOTS }, (_, i) => ({
    yaw: i * 30 * RAD + (i && wobble(i, 2)), pitch: wobble(i + 5, 3), roll: wobble(i + 9, 3),
    gain: 1 + 0.12 * Math.sin(i), plain: plain.includes(i),
  }))
  // Мэдрэгч бодит чиглэлээс 1.5° хүртэл зөрнө.
  const frames = truth.map((pose, i) => ({ ...shoot(pose, fov), yaw: pose.yaw + wobble(i + 3, 1.5) + 2, pitch: pose.pitch, roll: pose.roll }))
  return { truth, frames }
}

test('device orientation gives the rear camera direction for an upright phone', () => {
  for (const [alpha, yaw] of [[0, 0], [270, 90], [90, -90]]) {
    const pose = cameraPose(alpha, 90, 0)
    near(wrap(pose.yaw - yaw * RAD), 0, 1e-9, 'yaw')
    near(pose.pitch, 0, 1e-9, 'pitch')
    near(pose.roll, 0, 1e-9, 'roll')
  }
  near(cameraPose(0, 100, 0).pitch, 10 * RAD, 1e-9, 'tilting back looks up')
  // Euler утга өөр ч чиглэл ижил: босоо байрлалын gimbal lock.
  near(wrap(cameraPose(20, 90, 10).yaw - cameraPose(30, 90, 0).yaw), 0, 1e-9, 'gimbal')
})

test('overlaps recover lens angle and headings despite sensor error', () => {
  for (const fov of [47, 54, 64]) {
    const { truth, frames } = capture(fov)
    const { focal, poses, weak } = align(frames)
    assert.deepEqual(weak, [])
    near((2 * Math.atan(90 / focal)) / RAD, fov, 0.8, 'fov')
    poses.forEach((pose, i) => near(wrap(pose.yaw - truth[i].yaw) / RAD, 0, 0.4, `yaw ${i}`))
  }
})

test('a blank wall falls back to the sensor instead of a random match', () => {
  const { truth, frames } = capture(54, [4])
  const { poses, weak } = align(frames)
  assert.deepEqual(weak, [3, 4])
  near(wrap(poses[4].yaw - truth[4].yaw) / RAD, 0, 3, 'blank wall yaw')
})

test('stitched panorama reproduces the room without exposure steps', async () => {
  const { frames } = capture(54)
  const { data, width, height, top, bottom } = await stitch(frames, { width: 720 })
  assert.ok(top > 25 * RAD && bottom < -25 * RAD, `${top / RAD} ${bottom / RAD}`)
  let error = 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      error += Math.abs(data[(y * width + x) * 4] - scene((x / width) * Math.PI * 2, top - ((y + 0.5) / width) * Math.PI * 2))
  near(error / width / height, 0, 8, 'mean error')
})

test('guide shows twelve shots, each taken while the dot is inside the ring', () => {
  let previous = timeline(0)
  for (let time = 0; time <= DURATION; time += 0.02) {
    const now = timeline(time)
    assert.ok(now.taken - previous.taken <= 1 && now.taken >= previous.taken)
    if (now.taken > previous.taken) assert.ok(previous.aligned, `shot ${now.taken} taken while turning`)
    if (now.scene === 'turn') assert.ok(now.angle >= previous.angle - 1e-9 || previous.scene !== 'turn', 'turns right only')
    previous = now
  }
  assert.equal(previous.taken, SHOTS)
  assert.equal(previous.scene, 'result')
  assert.equal(timeline(23).angle, 330)
})
