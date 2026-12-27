const REQUIRED_FRAMES = 3
const MAX_FRAME_LENGTH = 600_000
const MAX_SESSION_ID_LENGTH = 200
const BASE64_FRAME = /^[A-Za-z0-9+/]+={0,2}$/

export function validFrames(body) {
  return !(
    typeof body?.session_id !== 'string' ||
    body.session_id.length > MAX_SESSION_ID_LENGTH ||
    !Array.isArray(body.frames) ||
    body.frames.length !== REQUIRED_FRAMES ||
    body.frames.some(
      (frame) => typeof frame !== 'string' || frame.length > MAX_FRAME_LENGTH || !BASE64_FRAME.test(frame),
    )
  )
}
