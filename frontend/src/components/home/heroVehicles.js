const HERO = '.home-hero';

// Scroll runs from bus-only (0) through all (0.5) to train-only (1).
// All keeps both vehicles at 0.7 of the max cover. Either side slides one
// vehicle out to 0 and the other in to 1, so the gap between them widens.
export const HERO_STOPS = { bus: 0, all: 0.5, train: 1 };
const ALL_AMOUNT = 0.7;

function lerp(from, to, t) {
  return from + (to - from) * t;
}

export function amountsForProgress(progress) {
  const s = Math.min(1, Math.max(0, progress));
  if (s <= 0.5) {
    const t = s / 0.5;
    return { bus: lerp(1, ALL_AMOUNT, t), train: lerp(0, ALL_AMOUNT, t) };
  }
  const t = (s - 0.5) / 0.5;
  return { bus: lerp(ALL_AMOUNT, 0, t), train: lerp(ALL_AMOUNT, 1, t) };
}

export function scrollProgress(scroller) {
  const max = scroller.scrollWidth - scroller.clientWidth;
  if (max <= 0) return HERO_STOPS.all;
  return scroller.scrollLeft / max;
}

export function modeForProgress(progress) {
  if (progress < 0.25) return 'bus';
  if (progress > 0.75) return 'train';
  return 'all';
}

export function applyHeroAmounts(hero, { bus, train }) {
  hero.style.setProperty('--bus-amount', bus.toFixed(4));
  hero.style.setProperty('--train-amount', train.toFixed(4));
}

export function scrollHeroTo(scroller, mode, behavior = 'smooth') {
  const max = scroller.scrollWidth - scroller.clientWidth;
  const left = max * (HERO_STOPS[mode] ?? HERO_STOPS.all);
  if (Math.abs(scroller.scrollLeft - left) < 1) return;
  scroller.scrollTo({ left, behavior });
}

function clampUnit(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.min(1, Math.max(0, number));
}

function readAmount(hero, name) {
  const raw = getComputedStyle(hero).getPropertyValue(name).trim();
  const number = Number(raw);
  return Number.isFinite(number) ? number : raw;
}

export function readHeroVehicles(hero = document.querySelector(HERO)) {
  if (!hero) return null;
  return {
    mode: hero.dataset.mode || 'all',
    max: readAmount(hero, '--vehicle-max-cover'),
    bus: readAmount(hero, '--bus-amount'),
    train: readAmount(hero, '--train-amount'),
  };
}

export function setHeroVehicles(options) {
  const hero = document.querySelector(HERO);
  if (!hero) {
    console.warn('setHeroVehicles: hero is not on the page.');
    return null;
  }

  if (options) {
    const apply = (name, value) => {
      if (value === undefined) return;
      if (value === null) {
        hero.style.removeProperty(name);
        return;
      }
      const next = clampUnit(value);
      if (next === null) return;
      hero.style.setProperty(name, String(next));
    };
    apply('--bus-amount', options.bus);
    apply('--train-amount', options.train);
    apply('--vehicle-max-cover', options.max);
  }

  const current = readHeroVehicles(hero);
  console.log('hero vehicles', current);
  return current;
}

export function installHeroVehicles() {
  window.setHeroVehicles = setHeroVehicles;
  return () => {
    if (window.setHeroVehicles === setHeroVehicles) delete window.setHeroVehicles;
  };
}
