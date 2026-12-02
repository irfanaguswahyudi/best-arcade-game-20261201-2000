import { WIDTH, HEIGHT } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BOMB = 4;
export const ACTION_MUTE = 8;
export const ACTION_CONTINUE = 16;
export const ACTION_PICK_1 = 32;
export const ACTION_PICK_2 = 64;
export const ACTION_CLICK = 128;
export const ACTION_DEFER = 256;
export const ACTION_OPEN_FORGE = 512;

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: WIDTH / 2, y: HEIGHT / 2, down: false, moved: false, clickX: WIDTH / 2, clickY: HEIGHT / 2 };
  let actions = 0;

  const fallbackCodes = {
    ' ': 'Space',
    Spacebar: 'Space',
    Enter: 'Enter',
    Escape: 'Escape',
    ArrowUp: 'ArrowUp',
    ArrowDown: 'ArrowDown',
    ArrowLeft: 'ArrowLeft',
    ArrowRight: 'ArrowRight'
  };

  function codeOf(event) {
    if (event.code) return event.code;
    if (fallbackCodes[event.key]) return fallbackCodes[event.key];
    const key = String(event.key || '').toUpperCase();
    return key.length === 1 ? `Key${key}` : key;
  }

  function preventScrolling(event, code) {
    if (code === 'Space' || code.startsWith('Arrow')) {
      event.preventDefault();
    }
  }

  function onKeyDown(event) {
    const code = codeOf(event);
    preventScrolling(event, code);
    if (event.repeat || keys.has(code)) return;
    keys.add(code);

    if (code === 'Enter' || code === 'NumpadEnter') {
      actions |= ACTION_CONFIRM;
    } else if (code === 'Space') {
      // Main chooses confirm on menus and bomb during play.
      actions |= ACTION_CONFIRM | ACTION_BOMB;
    } else if (code === 'KeyP' || code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (code === 'KeyM') {
      actions |= ACTION_MUTE;
    } else if (code === 'KeyC') {
      actions |= ACTION_CONTINUE;
    } else if (code === 'Digit1' || code === 'Numpad1') {
      actions |= ACTION_PICK_1;
    } else if (code === 'Digit2' || code === 'Numpad2') {
      actions |= ACTION_PICK_2;
    } else if (code === 'KeyX') {
      actions |= ACTION_DEFER;
    } else if (code === 'KeyF') {
      actions |= ACTION_OPEN_FORGE;
    }
  }

  function onKeyUp(event) {
    const code = codeOf(event);
    preventScrolling(event, code);
    keys.delete(code);
  }

  function updateMouse(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const width = canvas.width || WIDTH;
    const height = canvas.height || HEIGHT;
    mouse.x = Math.max(0, Math.min(width,
      (event.clientX - rect.left) * width / rect.width));
    mouse.y = Math.max(0, Math.min(height,
      (event.clientY - rect.top) * height / rect.height));
    mouse.moved = true;
  }

  function onPointerDown(event) {
    if (event.button !== 0 || event.isPrimary === false) return;
    updateMouse(event);
    mouse.down = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
    actions |= ACTION_CONFIRM | ACTION_CLICK;
    event.preventDefault();
  }

  function onPointerUp(event) {
    if (event.button === 0 || event.type === 'pointercancel') {
      mouse.down = false;
    }
  }

  function onBlur() {
    keys.clear();
    mouse.down = false;
    actions = 0;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function direction() {
    let x = Number(keys.has('KeyD') || keys.has('ArrowRight')) -
      Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    let y = Number(keys.has('KeyS') || keys.has('ArrowDown')) -
      Number(keys.has('KeyW') || keys.has('ArrowUp'));
    const length = Math.hypot(x, y);
    if (length > 0) {
      x /= length;
      y /= length;
    }
    return { x, y };
  }

  function takeActions() {
    const result = actions;
    actions = 0;
    return result;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', updateMouse);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    keys,
    mouse,
    get mouseDown() { return mouse.down; },
    direction,
    takeActions,
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointermove', updateMouse);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
      onBlur();
    }
  };
}
