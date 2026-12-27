// Browser-only interaction checks, not identity verification or spoof detection.
export const TURN_HINT = "Толгойгоо зүүн тийш бага зэрэг эргүүлээрэй.";

export function facePose(faces, video, viewport) {
  if (faces.length !== 1)
    return {
      valid: false,
      hint:
        faces.length ?
          "Камерт зөвхөн нэг хүн харагдах ёстой."
        : "Нүүрээ хүрээнд байрлуулаарай.",
    };
  const face = faces[0];
  const scale = Math.max(
    viewport.width / video.width,
    viewport.height / video.height,
  );
  const project = (p) => ({
    x:
      (p.x * video.width * scale - (video.width * scale - viewport.width) / 2) /
      viewport.width,
    y:
      (p.y * video.height * scale -
        (video.height * scale - viewport.height) / 2) /
      viewport.height,
  });
  const top = project(face[10]),
    chin = project(face[152]);
  const height = chin.y - top.y,
    centerY = (chin.y + top.y) / 2;
  const eyeA = face[33],
    eyeB = face[263],
    nose = face[1];
  const eyeDistance = Math.abs(eyeA.x - eyeB.x);
  const centerX = project({ x: (eyeA.x + eyeB.x) / 2, y: nose.y }).x;
  if (height < 0.32)
    return { valid: false, outside: true, hint: "Камерт ойртоорой." };
  if (height > 0.79)
    return { valid: false, outside: true, hint: "Камераас холдоорой." };
  if (
    top.y < 0.105 ||
    chin.y > 0.895 ||
    Math.abs(centerX - 0.5) > 0.16 ||
    Math.abs(centerY - 0.48) > 0.18
  )
    return {
      valid: false,
      outside: true,
      hint: "Нүүрээ хүрээний төвд байрлуулаарай.",
    };
  if (eyeDistance < 0.02)
    return { valid: false, hint: "Нүүрээ камер руу харуулаарай." };
  return { valid: true, turn: (nose.x - (eyeA.x + eyeB.x) / 2) / eyeDistance };
}

export function createPoseSequence() {
  let step = 0,
    since = null,
    baseline = 0,
    lastTime = null;
  return {
    update(pose, now) {
      if (lastTime !== null && now - lastTime > 500) since = null;
      lastTime = now;
      // Positive landmark yaw appears on the left in the mirrored preview.
      const matches =
        pose.valid &&
        (step === 1 ?
          pose.turn - baseline > 0.22
        : Math.abs(pose.turn - (step === 0 ? 0 : baseline)) < 0.16);
      if (!matches) since = null;
      else since ??= now;
      const duration = step === 1 ? 550 : 900;
      const progress =
        since === null ? 0 : Math.min(1, (now - since) / duration);
      let advanced = false;
      if (progress === 1) {
        if (step === 0) baseline = pose.turn;
        step++;
        since = null;
        advanced = true;
      }
      return {
        step,
        advanced,
        complete: step === 3,
        progress,
        hint:
          pose.valid ?
            matches ? "Түр тогтвортой бариарай…"
            : step === 1 ? TURN_HINT
            : "Камер руу эгц хараарай."
          : pose.hint,
      };
    },
  };
}
