import { useEffect } from 'react';

/**
 * Synchronizes the document's `data-theme` attribute with the selected theme preference
 * and updates the PWA <meta name="theme-color"> for Android/iOS status bars.
 */
export function useTheme(themePreference = 'system') {
  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const resolved =
        themePreference === 'system'
          ? mediaQuery.matches
            ? 'dark'
            : 'light'
          : themePreference;

      root.setAttribute('data-theme', resolved);

      const metaThemeColor = document.querySelector('meta[name="theme-color"]');
      if (metaThemeColor) {
        metaThemeColor.setAttribute('content', resolved === 'dark' ? '#0b1117' : '#0f766e');
      }
    };

    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [themePreference]);
}
