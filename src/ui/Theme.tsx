import { useSyncExternalStore } from 'react';
import { Icon } from './Icon';

const device = matchMedia('(prefers-color-scheme: dark)');
const watchers = new Set<() => void>();

function saved() {
  try { return localStorage.getItem('theme'); } catch { return null; }
}

/** Follows the device until the person picks a side. */
let choice = saved();
const isDark = () => (choice === 'dark' || choice === 'light' ? choice === 'dark' : device.matches);

function apply() {
  const dark = isDark();
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  // Colours the browser's own bars on phones.
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => { m.content = dark ? '#121312' : '#ffffff'; });
  watchers.forEach((w) => w());
}
apply();
device.addEventListener('change', apply);

export function ThemeButton() {
  const dark = useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, isDark);
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
  return (
    <button
      type="button" className="theme" aria-label={label} title={label}
      onClick={() => {
        choice = dark ? 'light' : 'dark';
        try { localStorage.setItem('theme', choice); } catch { /* Lasts until the page is closed. */ }
        apply();
      }}
    ><Icon name={dark ? 'sun' : 'moon'} /></button>
  );
}
