export function installParameterClock(win) {
  const setTimeout = win.setTimeout.bind(win);
  const clearTimeout = win.clearTimeout.bind(win);
  const timers = new Map();
  let now = 0, nextId = 0, autoAdvance = true;
  win.setTimeout = (callback, delay, ...args) => {
    if (delay !== 500) return setTimeout(callback,delay,...args);
    timers.set(--nextId,{at:now+delay,run:() => callback(...args)});
    return nextId;
  };
  win.clearTimeout = id => {
    if (id < 0) timers.delete(id);
    else clearTimeout(id);
  };
  function advance(ms) {
    now += ms;
    for (const [id,{at,run}] of timers) {
      if (at > now) continue;
      timers.delete(id);
      run();
    }
  }
  // Keep the existing synchronous fixtures fast without changing other app timers.
  for (const type of ['input','change']) win.addEventListener(type, () => {
    if (autoAdvance && timers.size) advance(500);
  });
  return {advance, pause:() => { autoAdvance = false; }};
}
