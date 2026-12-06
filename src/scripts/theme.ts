export type Theme = 'dark' | 'light';

export const DEFAULT_THEME: Theme = 'dark';
export const THEME_STORAGE_KEY = 'socram-manga-theme';

/** Browser chrome color per edition; mirrors `--page` in global.css. */
export const THEME_COLORS: Record<Theme, string> = {
	dark: '#0d0d10',
	light: '#f4f0e6'
};
