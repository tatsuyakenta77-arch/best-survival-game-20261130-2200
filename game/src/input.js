// Emberwild — keyboard and mouse state. One job: turn DOM events into the
// small, plain object the game loop reads each tick. Nothing here knows
// about the game itself.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    // Edge-triggered presses, consumed by the game once per tick.
    pressed: new Set(),
    // True while the pointer is over the canvas.
    pointerInside: false,
  };

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    input.pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onBlur() {
    keys.clear();
    input.mouseDown = false;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.pointerInside = true;
  }

  function onMouseDown(event) {
    if (event.button !== 0) return;
    onMouseMove(event);
    input.mouseDown = true;
    input.pressed.add('Mouse0');
  }

  function onMouseUp(event) {
    if (event.button !== 0) return;
    input.mouseDown = false;
  }

  function onMouseLeave() {
    input.pointerInside = false;
    input.mouseDown = false;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('mouseleave', onMouseLeave);
  canvas.addEventListener('contextmenu', onContextMenu);

  input.isDown = (codes) => codes.some((code) => keys.has(code));
  input.wasPressed = (codes) => codes.some((code) => input.pressed.has(code));
  input.endTick = () => input.pressed.clear();
  return input;
}
