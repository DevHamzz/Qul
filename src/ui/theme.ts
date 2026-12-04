export const colors = {
  emerald: '#164B3C',
  ivory: '#FFF7E8',
  turquoise: '#69D5C5',
  yellow: '#F6D66B',
  lavender: '#C8B8F0',
  ink: '#171717',
  white: '#FFFFFF',
} as const;

export const border = { width: 3, color: colors.ink } as const;
export const radius = 10;
export const shadowOffset = 4;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const type = {
  display: { fontSize: 32, fontWeight: '900' as const, color: colors.ink },
  title: { fontSize: 22, fontWeight: '800' as const, color: colors.ink },
  label: { fontSize: 13, fontWeight: '800' as const, letterSpacing: 0.6, textTransform: 'uppercase' as const, color: colors.ink },
  body: { fontSize: 16, fontWeight: '500' as const, color: colors.ink },
  small: { fontSize: 13, fontWeight: '500' as const, color: colors.ink },
};

/** Minimum touch target (dp) for accessibility. */
export const MIN_TOUCH = 48;

/** Reading surfaces only; the surrounding UI keeps the Neubrutalist palette. */
export const READER_THEMES = {
  light: { name: 'Light', bg: '#FFFFFF', fg: '#171717' },
  sepia: { name: 'Sepia', bg: '#F4ECD8', fg: '#3B2F1E' },
  dark: { name: 'Dark', bg: '#1B1B1B', fg: '#EDEDED' },
} as const;
export type ReaderTheme = keyof typeof READER_THEMES;
