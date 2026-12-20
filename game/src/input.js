// Keyboard and mouse flight controls.
// A/D or arrows bank, W/S work the pedals, Up/Down pitch, C camera,
// 1/2 answer the decision card, mouse drag steers gently.

export function createInput(stage) {
  const keys = new Set();
  let dragX = 0, dragY = 0, dragging = false, lastX = 0, lastY = 0;
  const input = { turn: 0, pitch: 0, pedal: 0, pressed: new Set() };

  window.addEventListener('keydown', e => {
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) input.pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  stage.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener('pointerup', () => { dragging = false; dragX = 0; dragY = 0; });
  window.addEventListener('pointermove', e => {
    if (!dragging) return;
    dragX = Math.max(-1, Math.min(1, (e.clientX - lastX) / 90));
    dragY = Math.max(-1, Math.min(1, (lastY - e.clientY) / 90));
  });

  input.poll = () => {
    const left = keys.has('KeyA') || keys.has('ArrowLeft');
    const right = keys.has('KeyD') || keys.has('ArrowRight');
    input.turn = (right ? 1 : 0) - (left ? 1 : 0) + dragX;
    input.pitch = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0) + dragY;
    input.pedal = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    return input;
  };
  input.takePresses = () => {
    const p = [...input.pressed];
    input.pressed.clear();
    return p;
  };
  return input;
}
