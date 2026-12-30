// Жижиг tween систем: камер болон объектын хөдөлгөөнийг удирдана.
const items = [];

export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeOutBack = (t) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export function tween(opts) {
  const item = {
    from: 0,
    to: 1,
    duration: 1,
    ease: easeInOutCubic,
    onUpdate: null,
    onComplete: null,
    t: 0,
    dead: false,
    ...opts,
  };
  item.kill = () => {
    item.dead = true;
  };
  items.push(item);
  return item;
}

export function updateTweens(dt) {
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.dead) {
      items.splice(i, 1);
      continue;
    }
    it.t += dt;
    const k = Math.min(1, it.t / it.duration);
    const e = it.ease(k);
    if (it.onUpdate) it.onUpdate(it.from + (it.to - it.from) * e, e, k);
    if (k >= 1) {
      items.splice(i, 1);
      if (it.onComplete) it.onComplete();
    }
  }
}
