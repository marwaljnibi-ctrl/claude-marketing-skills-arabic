import { useEffect, useState } from 'react';

export type Route =
  | { name: 'today' }
  | { name: 'flowers' }
  | { name: 'calendar' }
  | { name: 'journal' }
  | { name: 'flower'; id: string; tab?: string }
  | { name: 'settings'; section?: string }
  | { name: 'experiments'; id?: string };

export function parseHash(h: string): Route {
  const [, a, b, c] = h.replace(/^#/, '').split('/');
  switch (a) {
    case 'flowers': return { name: 'flowers' };
    case 'calendar': return { name: 'calendar' };
    case 'journal': return { name: 'journal' };
    case 'flower': return b ? { name: 'flower', id: decodeURIComponent(b), tab: c } : { name: 'flowers' };
    case 'settings': return { name: 'settings', section: b };
    case 'experiments': return { name: 'experiments', id: b };
    default: return { name: 'today' };
  }
}

export function routeHash(r: Route): string {
  switch (r.name) {
    case 'flower': return `#/flower/${encodeURIComponent(r.id)}${r.tab ? '/' + r.tab : ''}`;
    case 'settings': return `#/settings${r.section ? '/' + r.section : ''}`;
    case 'experiments': return `#/experiments${r.id ? '/' + r.id : ''}`;
    default: return `#/${r.name}`;
  }
}

export function navigate(r: Route, replace = false) {
  const h = routeHash(r);
  if (replace) history.replaceState(null, '', h);
  else history.pushState(null, '', h);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function goBack(fallback: Route = { name: 'today' }) {
  if (history.length > 1 && sessionStorage.getItem('hq-nav')) history.back();
  else navigate(fallback, true);
}

export function useRoute(): Route {
  const [r, setR] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => {
      sessionStorage.setItem('hq-nav', '1');
      setR(parseHash(location.hash));
    };
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    return () => {
      window.removeEventListener('hashchange', on);
      window.removeEventListener('popstate', on);
    };
  }, []);
  return r;
}

/** حفظ موضع التمرير لكل صفحة */
const scrolls = new Map<string, number>();
export function saveScroll(key: string) {
  scrolls.set(key, window.scrollY);
}
export function restoreScroll(key: string) {
  const y = scrolls.get(key) ?? 0;
  requestAnimationFrame(() => window.scrollTo(0, y));
}
