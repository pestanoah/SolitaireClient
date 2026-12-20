import { Platform } from 'react-native';

/**
 * Returns true when running inside an installed standalone/fullscreen PWA on web.
 */
export function isStandaloneWebApp(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return false;
  }

  const nav = window.navigator as (Navigator & { standalone?: boolean }) | undefined;
  if (nav?.standalone === true) {
    return true;
  }

  if (typeof window.matchMedia === 'function') {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches
    );
  }

  return false;
}

/**
 * Synchronizes web browser / PWA chrome (`<html>`, `<body>`, `<meta name="theme-color">`,
 * and `#ios-statusbar-anchor`) with the active felt background color so changing felt
 * themes updates safe areas, overscroll regions, and the iOS standalone status bar cleanly.
 */
export function syncWebThemeChrome(backgroundColor: string): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return;
  }

  if (document.documentElement?.style) {
    document.documentElement.style.backgroundColor = backgroundColor;
  }
  if (document.body?.style) {
    document.body.style.backgroundColor = backgroundColor;
  }

  const themeColorMeta = document.querySelector?.('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', backgroundColor);
  }

  const statusBarAnchor = document.getElementById?.('ios-statusbar-anchor');
  if (statusBarAnchor?.style) {
    statusBarAnchor.style.backgroundColor = backgroundColor;
  }
}
