import { Platform } from 'react-native';
import { isStandaloneWebApp, syncWebThemeChrome } from '../webChrome';

describe('webChrome utilities', () => {
  const originalOS = Platform.OS;
  const originalWindow = (globalThis as any).window;
  const originalDocument = (globalThis as any).document;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    if (originalWindow === undefined) {
      delete (globalThis as any).window;
    } else {
      (globalThis as any).window = originalWindow;
    }
    if (originalDocument === undefined) {
      delete (globalThis as any).document;
    } else {
      (globalThis as any).document = originalDocument;
    }
  });

  describe('isStandaloneWebApp', () => {
    it('returns false when Platform.OS is not web', () => {
      Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
      (globalThis as any).window = { navigator: { standalone: true } };
      expect(isStandaloneWebApp()).toBe(false);
    });

    it('returns true when navigator.standalone is true on web', () => {
      Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
      (globalThis as any).window = {
        navigator: { standalone: true },
        matchMedia: () => ({ matches: false }),
      };
      expect(isStandaloneWebApp()).toBe(true);
    });

    it('returns true when display-mode: standalone media query matches on web', () => {
      Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
      (globalThis as any).window = {
        navigator: {},
        matchMedia: (q: string) => ({ matches: q === '(display-mode: standalone)' }),
      };
      expect(isStandaloneWebApp()).toBe(true);
    });

    it('returns true when display-mode: fullscreen media query matches on web', () => {
      Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
      (globalThis as any).window = {
        navigator: {},
        matchMedia: (q: string) => ({ matches: q === '(display-mode: fullscreen)' }),
      };
      expect(isStandaloneWebApp()).toBe(true);
    });

    it('returns false in a regular browser tab on web', () => {
      Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
      (globalThis as any).window = {
        navigator: { standalone: false },
        matchMedia: () => ({ matches: false }),
      };
      expect(isStandaloneWebApp()).toBe(false);
    });
  });

  describe('syncWebThemeChrome', () => {
    it('updates html, body, theme-color meta, and #ios-statusbar-anchor on web', () => {
      Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
      const setAttribute = jest.fn();
      const statusBarAnchor = { style: { backgroundColor: '#064e3b' } };
      const mockDoc = {
        documentElement: { style: { backgroundColor: '#064e3b' } },
        body: { style: { backgroundColor: '#064e3b' } },
        querySelector: jest.fn((selector: string) =>
          selector === 'meta[name="theme-color"]' ? { setAttribute } : null
        ),
        getElementById: jest.fn((id: string) =>
          id === 'ios-statusbar-anchor' ? statusBarAnchor : null
        ),
      };
      (globalThis as any).document = mockDoc;

      syncWebThemeChrome('#0c2d57');

      expect(mockDoc.documentElement.style.backgroundColor).toBe('#0c2d57');
      expect(mockDoc.body.style.backgroundColor).toBe('#0c2d57');
      expect(setAttribute).toHaveBeenCalledWith('content', '#0c2d57');
      expect(statusBarAnchor.style.backgroundColor).toBe('#0c2d57');
    });

    it('is a safe no-op when document is undefined or elements are absent', () => {
      Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
      delete (globalThis as any).document;
      expect(() => syncWebThemeChrome('#4c0519')).not.toThrow();

      (globalThis as any).document = {
        documentElement: { style: {} },
        body: { style: {} },
        querySelector: () => null,
        getElementById: () => null,
      };
      expect(() => syncWebThemeChrome('#4c0519')).not.toThrow();
      expect((globalThis as any).document.documentElement.style.backgroundColor).toBe('#4c0519');
      expect((globalThis as any).document.body.style.backgroundColor).toBe('#4c0519');
    });

    it('does nothing on native platforms', () => {
      Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
      const mockDoc = {
        documentElement: { style: { backgroundColor: '#064e3b' } },
        body: { style: { backgroundColor: '#064e3b' } },
        querySelector: jest.fn(),
        getElementById: jest.fn(),
      };
      (globalThis as any).document = mockDoc;

      syncWebThemeChrome('#0c2d57');

      expect(mockDoc.documentElement.style.backgroundColor).toBe('#064e3b');
      expect(mockDoc.body.style.backgroundColor).toBe('#064e3b');
      expect(mockDoc.querySelector).not.toHaveBeenCalled();
      expect(mockDoc.getElementById).not.toHaveBeenCalled();
    });
  });
});
