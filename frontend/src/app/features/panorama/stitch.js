// Утсаар тойруулж авсан зургуудыг equirectangular 360 зураг болгож нийлүүлнэ. DOM ашиглахгүй. Өнцөг бүр радианаар.
export const SHOTS = 12
const TAU = Math.PI * 2
const RAD = Math.PI / 180
// Тулгах жижиг зургийн нягт (px/рад) ба хагас хэмжээ.
const SCALE = 4 / RAD
const HALF_X = 120
const HALF_Y = 60

export const wrap = (angle) => angle - TAU * Math.round(angle / TAU)

// W3C deviceorientation (Z-X'-Y'') → арын камерын чиглэл. Утас босоо үед Euler өнцөг тогтворгүй тул матрицаар бодно.
export function cameraPose(alpha, beta, gamma) {
  const [ca, sa, cb, sb, cg, sg] = [alpha, beta, gamma].flatMap((value) => [Math.cos(value * RAD), Math.sin(value * RAD)])
  const forward = [-(ca * sg + sa * sb * cg), -(sa * sg - ca * sb * cg), -cb * cg]
  return {
    yaw: Math.atan2(forward[0], forward[1]),
    pitch: Math.asin(Math.max(-1, Math.min(1, forward[2]))),
    roll: Math.atan2(-cb * sg, sb),
  }
}

// Камерын хэвтээ чиглэлээс theta, тэнгэрийн хаяанаас phi өнцөгт байгаа цэг зургийн аль пиксельд буухыг олно.
function projector(frame, focal, pitch) {
  const [cp, sp, cr, sr] = [Math.cos(pitch), Math.sin(pitch), Math.cos(frame.roll), Math.sin(frame.roll)]
  const [cx, cy] = [(frame.width - 1) / 2, (frame.height - 1) / 2]
  const out = [0, 0]
  return (sinTheta, cosTheta, sinPhi, cosPhi) => {
    const side = cosPhi * sinTheta
    const front = cosPhi * cosTheta
    const up = sinPhi * cp - front * sp
    const depth = sinPhi * sp + front * cp
    if (depth < 0.1) return null
    out[0] = cx + (focal * (cr * side + sr * up)) / depth
    out[1] = cy - (focal * (cr * up - sr * side)) / depth
    return out[0] >= 0 && out[1] >= 0 && out[0] <= frame.width - 1 && out[1] <= frame.height - 1 ? out : null
  }
}

function sample({ data, width, height }, channels, x, y, channel) {
  const left = Math.min(width - 2, x | 0)
  const top = Math.min(height - 2, y | 0)
  const [fx, fy] = [x - left, y - top]
  const at = (top * width + left) * channels + channel
  const below = at + width * channels
  return (
    (data[at] * (1 - fx) + data[at + channels] * fx) * (1 - fy) +
    (data[below] * (1 - fx) + data[below + channels] * fx) * fy
  )
}

function shrink(frame) {
  const step = Math.max(1, Math.round(frame.width / 240))
  const width = Math.floor(frame.width / step)
  const height = Math.floor(frame.height / step)
  const data = new Float32Array(width * height)
  for (let y = 0; y < height * step; y++)
    for (let x = 0; x < width * step; x++) {
      const at = (y * frame.width + x) * 4
      data[((y / step) | 0) * width + ((x / step) | 0)] +=
        (frame.data[at] * 0.299 + frame.data[at + 1] * 0.587 + frame.data[at + 2] * 0.114) / step ** 2
    }
  return { data, width, height, roll: frame.roll, ratio: width / frame.width }
}

// Камерын хазайлтыг зассан жижиг зураг. Гадуур үлдсэн цэг NaN.
function patchOf(small, focal, pitch) {
  const width = HALF_X * 2 + 1
  const patch = new Float32Array(width * (HALF_Y * 2 + 1)).fill(NaN)
  const project = projector(small, focal * small.ratio, pitch)
  for (let y = -HALF_Y; y <= HALF_Y; y++)
    for (let x = -HALF_X; x <= HALF_X; x++) {
      const [theta, phi] = [x / SCALE, -y / SCALE]
      const point = project(Math.sin(theta), Math.cos(theta), Math.sin(phi), Math.cos(phi))
      if (point) patch[(y + HALF_Y) * width + x + HALF_X] = sample(small, 1, point[0], point[1], 0)
    }
  return patch
}

function correlation(a, b, dx, dy, stride) {
  const width = HALF_X * 2 + 1
  let [n, sa, sb, saa, sbb, sab] = [0, 0, 0, 0, 0, 0]
  for (let y = Math.max(0, -dy); y <= HALF_Y * 2 - Math.max(0, dy); y += stride)
    for (let x = Math.max(0, -dx); x < width - Math.max(0, dx); x += stride) {
      const va = a[(y + dy) * width + x + dx]
      const vb = b[y * width + x]
      if (va !== va || vb !== vb) continue
      n++
      sa += va
      sb += vb
      saa += va * va
      sbb += vb * vb
      sab += va * vb
    }
  const [varA, varB] = [saa / n - (sa / n) ** 2, sbb / n - (sb / n) ** 2]
  // Хээгүй хана, хэт бага давхцлаас гарсан тохирол санамсаргүй байдаг.
  if (n * stride ** 2 < 1200 || varA < 9 || varB < 9) return -1
  return (sab / n - (sa * sb) / n ** 2) / Math.sqrt(varA * varB)
}

// step: эхний өргөн хайлтыг бүдүүн алхмаар хийж утасны ачааллыг бууруулна.
function match(a, b, seed, reachX, reachY, step) {
  const score = (x, y) => correlation(a, b, x, y, step * 2)
  const [x0, y0] = [Math.round(seed.dx * SCALE), Math.round(-seed.dy * SCALE)]
  let best = { score: -1, x: x0, y: y0 }
  for (let y = y0 - reachY; y <= y0 + reachY; y += step)
    for (let x = x0 - reachX; x <= x0 + reachX; x += step) {
      const value = score(x, y)
      if (value > best.score) best = { score: value, x, y }
    }
  const edge = Math.abs(best.x - x0) === reachX || Math.abs(best.y - y0) === reachY
  if (best.score < 0.6 || edge) return null
  const refine = (before, after) => {
    const bend = before - 2 * best.score + after
    return bend < 0 && before > -1 && after > -1 ? (before - after) / 2 / bend : 0
  }
  return {
    dx: (best.x + refine(score(best.x - 1, best.y), score(best.x + 1, best.y))) / SCALE,
    dy: -(best.y + refine(score(best.x, best.y - 1), score(best.x, best.y + 1))) / SCALE,
  }
}

// Тойрог битүү тул хуримтлагдсан алдааг бүх залгаасанд тэнцүү хуваана.
function closeLoop(steps, total = 0) {
  const error = (total - steps.reduce((sum, step) => sum + step, 0)) / steps.length
  let value = 0
  return steps.map((step) => {
    const current = value
    value += step + error
    return current
  })
}
const centred = (values) => {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return values.map((value) => value - mean)
}

/** Хөрш зургуудын давхцлаас камерын фокус ба зураг бүрийн бодит чиглэлийг олно. Мэдрэгч зөвхөн эхний таамаг өгнө. */
export function align(frames) {
  const next = (i) => (i + 1) % frames.length
  const small = frames.map(shrink)
  const sensor = frames.map((frame, i) => wrap(frames[next(i)].yaw - frame.yaw))
  const guess = frames[0].width / 2 / Math.tan(27 * RAD)
  let focal = guess
  let seeds = sensor.map((dx) => ({ dx, dy: 0 }))
  let found = []
  for (let pass = 0; pass < 4; pass++) {
    const patches = small.map((image, i) => patchOf(image, focal, frames[i].pitch))
    found = seeds.map((seed, i) => match(patches[i], patches[next(i)], seed, pass ? 6 : 36, pass ? 4 : 12, pass ? 1 : 2))
    if (pass === 3) break
    const sure = found.flatMap((pair, i) => (pair ? [i] : []))
    // Бүх хос таарвал sensor-ийн нийлбэр яг 360° тул фокус мэдрэгчийн алдаанаас хамаарахгүй.
    const ratio =
      sure.length < 4 ? 1 : (
        sure.reduce((sum, i) => sum + found[i].dx, 0) / sure.reduce((sum, i) => sum + sensor[i], 0)
      )
    const updated = Math.min(guess * 1.7, Math.max(guess * 0.55, focal * ratio))
    seeds = found.map((pair, i) => (pair ? { dx: (pair.dx * focal) / updated, dy: pair.dy } : { dx: sensor[i], dy: 0 }))
    focal = updated
  }
  const yaws = closeLoop(found.map((pair, i) => pair?.dx ?? sensor[i]), TAU)
  const lift = centred(closeLoop(found.map((pair) => pair?.dy ?? 0)))
  return {
    focal,
    poses: frames.map((frame, i) => ({ yaw: yaws[i], pitch: frame.pitch + lift[i] })),
    weak: found.flatMap((pair, i) => (pair ? [] : [i])),
  }
}

// Цонх, булангийн гэрлийн зөрүүг хөрш зургийн давхцсан хэсгийн дунджаар тэнцүүлнэ.
function gainsOf(frames, poses, projectors) {
  const steps = frames.map((frame, i) => {
    const j = (i + 1) % frames.length
    const middle = wrap(poses[j].yaw - poses[i].yaw) / 2
    const sums = [0, 0, 0, 0, 0, 0]
    for (let phi = -20; phi <= 20; phi += 1)
      for (let theta = -8; theta <= 8; theta += 1) {
        const [sp, cp] = [Math.sin(phi * RAD), Math.cos(phi * RAD)]
        const [ta, tb] = [theta * RAD + middle, theta * RAD - middle]
        const a = projectors[i](Math.sin(ta), Math.cos(ta), sp, cp)
        const b = projectors[j](Math.sin(tb), Math.cos(tb), sp, cp)
        if (!a || !b) continue
        const colors = [0, 1, 2, 3, 4, 5].map((c) =>
          c < 3 ? sample(frame, 4, a[0], a[1], c) : sample(frames[j], 4, b[0], b[1], c - 3),
        )
        if (colors.every((value) => value > 4 && value < 250)) colors.forEach((value, c) => (sums[c] += value))
      }
    return [0, 1, 2].map((c) => (sums[c] && sums[c + 3] ? Math.log(sums[c] / sums[c + 3]) : 0))
  })
  const channels = [0, 1, 2].map((c) => centred(closeLoop(steps.map((step) => step[c]))))
  return frames.map((_, i) => channels.map((values) => Math.min(2, Math.max(0.5, Math.exp(values[i])))))
}

function coverage(projectors, poses) {
  const covered = (phi) =>
    projectors.every((project, i) =>
      [poses.at(i - 1), poses[i], poses[(i + 1) % poses.length]].every((other) => {
        const theta = wrap(other.yaw - poses[i].yaw) / 2
        return project(Math.sin(theta), Math.cos(theta), Math.sin(phi), Math.cos(phi))
      }),
    )
  const edge = (sign) => {
    let phi = 0
    while (Math.abs(phi) < 80 * RAD && covered(phi + sign * RAD * 0.25)) phi += sign * RAD * 0.25
    return phi
  }
  return { top: edge(1), bottom: edge(-1) }
}

/**
 * frames: [{data, width, height, yaw, pitch, roll}], баруун тийш эргэсэн дарааллаар.
 * Гаралтын зүүн ирмэг нь эхний зургийн төв; дээд, доод ирмэгийн өнцгийг top/bottom-оор өгнө.
 */
export async function stitch(frames, { width = 4096, onProgress = () => {} } = {}) {
  const { focal, poses, weak } = align(frames)
  const projectors = frames.map((frame, i) => projector(frame, focal, poses[i].pitch))
  const { top, bottom } = coverage(projectors, poses)
  const height = Math.floor(((top - bottom) / TAU) * width)
  if (height < width / 24) throw new Error('coverage')
  const gains = gainsOf(frames, poses, projectors)
  const data = new Uint8ClampedArray(width * height * 4)
  const reach = Math.ceil((Math.atan(frames[0].width / 2 / focal) / TAU) * width * 1.2)
  const columns = Array.from({ length: reach * 2 + 1 }, (_, i) => ((i - reach) / width) * TAU)
  const [sines, cosines] = [columns.map(Math.sin), columns.map(Math.cos)]
  const row = new Float32Array(width * 4)
  for (let y = 0; y < height; y++) {
    const phi = top - ((y + 0.5) / width) * TAU
    const [sinPhi, cosPhi] = [Math.sin(phi), Math.cos(phi)]
    row.fill(0)
    frames.forEach((frame, i) => {
      const centre = Math.round((poses[i].yaw / TAU) * width)
      for (let column = 0; column < columns.length; column++) {
        const point = projectors[i](sines[column], cosines[column], sinPhi, cosPhi)
        if (!point) continue
        // shortcut: ирмэгээс холдох тусам огцом өсөх жингээр залгана; ойрын тавилга давхардвал seam cut хэрэгтэй.
        const weight = Math.min(point[0] + 1, frame.width - point[0]) ** 6 * 1e-15 + 1e-20
        const at = ((((centre + column - reach) % width) + width) % width) * 4
        for (let c = 0; c < 3; c++) row[at + c] += sample(frame, 4, point[0], point[1], c) * gains[i][c] * weight
        row[at + 3] += weight
      }
    })
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4
      for (let c = 0; c < 3; c++) data[at + c] = row[x * 4 + 3] ? row[x * 4 + c] / row[x * 4 + 3] : 0
      data[at + 3] = 255
    }
    if (y % 48 === 0) {
      onProgress(y / height)
      await new Promise((resolve) => setTimeout(resolve))
    }
  }
  return { data, width, height, top, bottom, weak, fov: 2 * Math.atan(frames[0].width / 2 / focal) }
}
