// Mouse and keyboard, translated into plain events the game understands.
// The canvas is always 1280x720 inside; CSS may scale it, so clicks are
// mapped back into that space before anyone sees them.

export function attachInput(canvas, handlers) {
  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toGameCoords(event);
    handlers.onHover(p.x, p.y);
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = toGameCoords(event);
    handlers.onClick(p.x, p.y);
  });

  canvas.addEventListener('mouseleave', () => handlers.onHover(-1, -1));

  window.addEventListener('keydown', (event) => {
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '];
    if (keys.includes(event.key)) event.preventDefault();
    handlers.onKey(event.key);
  });
}
