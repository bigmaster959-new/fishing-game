// Lantern Tide — pointer, touch and keyboard input, normalised to game actions.

import { VIEW } from './config.js';
import { BUTTONS } from './render.js';

// Convert a client-space pointer position into logical 1280x720 game space,
// accounting for the letterboxed canvas fit.
export function toGameCoords(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
  const offsetX = (rect.width - VIEW.width * scale) / 2;
  const offsetY = (rect.height - VIEW.height * scale) / 2;
  return {
    x: (clientX - rect.left - offsetX) / scale,
    y: (clientY - rect.top - offsetY) / scale,
  };
}

function inside(point, box) {
  return point.x >= box.x && point.x <= box.x + box.w
    && point.y >= box.y && point.y <= box.y + box.h;
}

// handlers: { onAim(x,y), onPress(), onRelease(), onLog(), onMute(), onAnyGesture() }
export function attachInput(canvas, handlers) {
  let pointerDown = false;

  canvas.addEventListener('pointermove', (event) => {
    const p = toGameCoords(canvas, event.clientX, event.clientY);
    handlers.onAim(p.x, p.y);
  });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.setPointerCapture?.(event.pointerId);
    const p = toGameCoords(canvas, event.clientX, event.clientY);
    handlers.onAim(p.x, p.y);
    handlers.onAnyGesture();
    if (inside(p, BUTTONS.log)) { handlers.onLog(); return; }
    if (inside(p, BUTTONS.sound)) { handlers.onMute(); return; }
    pointerDown = true;
    handlers.onPress();
  });

  const release = (event) => {
    if (!pointerDown) return;
    pointerDown = false;
    const p = toGameCoords(canvas, event.clientX, event.clientY);
    handlers.onAim(p.x, p.y);
    handlers.onRelease();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      handlers.onAnyGesture();
      pointerDown = true;
      handlers.onPress();
    } else if (key === 'l' || key === 'tab') {
      event.preventDefault();
      handlers.onLog();
    } else if (key === 'escape') {
      handlers.onCloseLog();
    } else if (key === 'm') {
      handlers.onMute();
    } else if (key === 'arrowleft' || key === 'a') {
      handlers.onNudgeAim(-46, 0);
    } else if (key === 'arrowright' || key === 'd') {
      handlers.onNudgeAim(46, 0);
    } else if (key === 'arrowup' || key === 'w') {
      handlers.onNudgeAim(0, -30);
    } else if (key === 'arrowdown' || key === 's') {
      handlers.onNudgeAim(0, 30);
    }
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      if (pointerDown) {
        pointerDown = false;
        handlers.onRelease();
      }
    }
  });
}
