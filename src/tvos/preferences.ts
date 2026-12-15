import { useCallback, useState } from 'react';

const LARGER_TEXT_KEY = 'streamly_tvos_larger_text';
const SCREENSAVER_CATEGORY_KEY = 'streamly_tvos_screensaver';

function readBoolPref(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // Ignore storage unavailability (SSR / private browsing)
  }
  return fallback;
}

function readStringPref(key: string, fallback: string): string {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) return raw;
  } catch {
    // Ignore storage unavailability
  }
  return fallback;
}

function writePref(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota errors
  }
}

export function useTvosPreferences() {
  const [largerText, setLargerTextState] = useState<boolean>(() =>
    readBoolPref(LARGER_TEXT_KEY, false),
  );
  const [screenSaverCategory, setScreenSaverCategoryState] = useState<string>(() =>
    readStringPref(SCREENSAVER_CATEGORY_KEY, 'aerials'),
  );

  const toggleLargerText = useCallback(() => {
    setLargerTextState((prev) => {
      const next = !prev;
      writePref(LARGER_TEXT_KEY, String(next));
      return next;
    });
  }, []);

  const setScreenSaverCategory = useCallback((nextCategory: string) => {
    setScreenSaverCategoryState(nextCategory);
    writePref(SCREENSAVER_CATEGORY_KEY, nextCategory);
  }, []);

  return {
    largerText,
    toggleLargerText,
    screenSaverCategory,
    setScreenSaverCategory,
  };
}
