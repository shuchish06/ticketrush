import { PAGE_SIZE } from '../components/common/Pagination';

/** Persists homepage UI across client-side navigation (any route away and back). */
export const homePageCache = {
  origin: '',
  destination: '',
  date: '',
  mode: '',
  minPrice: '',
  maxPrice: '',
  sort: '',
  searched: false,
  trips: [],
  tripTotal: 0,
  tripPage: 1,
  tripLimit: PAGE_SIZE,
  tripError: '',
  scrollTop: 0,
};

export function updateHomeScroll(scrollTop) {
  if (typeof scrollTop === 'number' && scrollTop >= 0) {
    homePageCache.scrollTop = scrollTop;
  }
}

/** Scroll past hero snap — restore whenever user had left the hero. */
export function shouldRestoreHomeScroll(scrollTop = homePageCache.scrollTop) {
  return scrollTop > 2;
}

export function snapHomeSearchTarget(scroller, slot, marginTop = 24) {
  if (!scroller || !slot) return 0;
  return Math.max(0, slot.offsetTop - scroller.offsetTop - marginTop);
}

export function restoreHomeScroll(scroller, slot, savedScroll) {
  if (!scroller || savedScroll <= 2) return;
  const target = snapHomeSearchTarget(scroller, slot);
  const top = savedScroll >= target - 2 && target > 0 ? Math.max(savedScroll, target) : savedScroll;
  scroller.style.scrollSnapType = 'none';
  scroller.scrollTop = top;
  updateHomeScroll(top);
  requestAnimationFrame(() => {
    if (!scroller.isConnected) return;
    const nextTarget = snapHomeSearchTarget(scroller, slot);
    const nextTop =
      savedScroll >= nextTarget - 2 && nextTarget > 0 ? Math.max(top, nextTarget) : savedScroll;
    scroller.scrollTop = nextTop;
    updateHomeScroll(nextTop);
  });
}

export function persistHomePage(view, scrollTop) {
  Object.assign(homePageCache, view);
  if (typeof scrollTop !== 'number' || scrollTop < 0) return;
  if (scrollTop > 0 || homePageCache.scrollTop <= 2) {
    homePageCache.scrollTop = scrollTop;
  }
}