import { Outlet } from 'react-router-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigation } from '@/shared/components/Navigation';

export function MainLayout() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const column = useRef<HTMLDivElement | null>(null);
  const menuToggle = useRef<HTMLButtonElement | null>(null);
  const wasOpen = useRef(false);

  // The menu is a tablet/mobile panel: if the window grows past that width while it is open, close it so the page is not left locked.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const wide = window.matchMedia('(min-width: 821px)');
    const onChange = (event: MediaQueryListEvent) => { if (event.matches) closeMenu(); };
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, [closeMenu]);

  // While the tablet/mobile menu is open the page behind it cannot scroll or take focus, and focus returns to the
  // menu button when it closes.
  useEffect(() => {
    const page = column.current;
    if (menuOpen) {
      document.body.style.overflow = 'hidden';
      page?.setAttribute('inert', '');
    } else {
      document.body.style.overflow = '';
      page?.removeAttribute('inert');
      if (wasOpen.current) menuToggle.current?.focus();
    }
    wasOpen.current = menuOpen;
    return () => { document.body.style.overflow = ''; page?.removeAttribute('inert'); };
  }, [menuOpen]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
  };

  return (
    <div className="shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Navigation open={menuOpen} onClose={closeMenu} />
      {menuOpen ? <div className="side-backdrop" aria-hidden="true" onClick={closeMenu} /> : null}
      <div className="col" ref={column}>
        <header className="top top--compact">
          <div className="top__brand" aria-hidden="true">
            <b>B</b>
            <span>Bold IDP</span>
          </div>
          <div className="top__actions">
            <button type="button" className="ibtn top__theme-toggle" onClick={toggleTheme} aria-label="Toggle theme" title="Toggle theme">
              <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
                {theme === 'light'
                  ? <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" />
                  : <><path d="M12 3v2.5M12 18.5V21M21 12h-2.5M5.5 12H3M18.36 5.64l-1.77 1.77M7.41 16.59l-1.77 1.77M18.36 18.36l-1.77-1.77M7.41 7.41 5.64 5.64M16 12a4 4 0 1 1-8 0 4 4 0 1 0 8 0z" /></>
                }
              </svg>
            </button>
            <button
              type="button"
              ref={menuToggle}
              className="ibtn top__menu-toggle"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="main-navigation"
            >
              <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
                {menuOpen
                  ? <path d="M6 6l12 12M18 6L6 18" />
                  : <path d="M3 6h18M3 12h18M3 18h18" />
                }
              </svg>
            </button>
          </div>
        </header>
        <main id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
