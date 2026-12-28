// Дээд, доод ирмэг нь дутуу equirectangular зургийг эргүүлж харуулна.
const vertex = `attribute vec2 p; varying vec2 v; void main(){ v = p; gl_Position = vec4(p, 0., 1.); }`
const fragment = `precision highp float;
varying vec2 v; uniform sampler2D image; uniform vec2 look, range, lens;
void main(){
  vec3 d = normalize(vec3(v * lens, 1.));
  float c = cos(look.y), s = sin(look.y);
  d = vec3(d.x, d.y * c + d.z * s, d.z * c - d.y * s);
  float y = (range.x - asin(d.y)) / (range.x - range.y);
  float x = fract((atan(d.x, d.z) + look.x) / 6.28318530718);
  gl_FragColor = y < 0. || y > 1. ? vec4(0., 0., 0., 1.) : vec4(texture2D(image, vec2(x, y)).rgb, 1.);
}`

export function createViewer(canvas) {
  const gl = canvas.getContext('webgl')
  if (!gl) return null
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.bindAttribLocation(program, 0, 'p')
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const [key, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ]) gl.texParameteri(gl.TEXTURE_2D, key, value)

  let range = { top: 0.5, bottom: -0.5 }
  let [yaw, pitch, fov, loaded] = [0, 0, 1, false]
  const uniform = (name, x, y) => gl.uniform2f(gl.getUniformLocation(program, name), x, y)
  function draw() {
    if (!loaded || !canvas.clientWidth) return
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = canvas.clientWidth * ratio
    canvas.height = canvas.clientHeight * ratio
    gl.viewport(0, 0, canvas.width, canvas.height)
    const lens = Math.tan(fov / 2)
    uniform('look', yaw, pitch)
    uniform('range', range.top, range.bottom)
    uniform('lens', (lens * canvas.width) / canvas.height, lens)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function turn(x, y) {
    yaw += x
    pitch = Math.max(range.bottom + fov / 2, Math.min(range.top - fov / 2, pitch + y))
    draw()
  }
  let last = null
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId)
    last = event
  })
  canvas.addEventListener('pointermove', (event) => {
    if (!last || event.pointerId !== last.pointerId) return
    const scale = fov / canvas.clientHeight
    turn((last.clientX - event.clientX) * scale, (event.clientY - last.clientY) * scale)
    last = event
  })
  for (const name of ['pointerup', 'pointercancel']) canvas.addEventListener(name, () => (last = null))
  canvas.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[event.key]
    if (!step) return
    event.preventDefault()
    turn(...step)
  })
  new ResizeObserver(draw).observe(canvas)
  return {
    show(image, top, bottom) {
      range = { top, bottom }
      fov = Math.min(1.05, top - bottom)
      ;[yaw, pitch, loaded] = [0, 0, true]
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
      turn(0, 0)
    },
  }
}
