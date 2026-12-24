/* PLACEHOLDER (being written): somebody comes off a bike or out of a car. */
export function makeFall(kit) {
  return (char, { vel, body, ground }) => { let t = 0; const o = char.object, f = { phase: 'fly', focus: [body[12], body[13] + .5, body[14]], spot: null, update(dt) { t += dt; o.position.x = f.focus[0]; o.position.z = f.focus[2]; o.position.y = ground(f.focus[0], f.focus[2], 9) || 0; f.spot = { x: o.position.x, y: o.position.y, z: o.position.z, yaw: o.rotation.y }; return t < 2; } }; return f; };
}
