import { useColorScheme } from 'react-native';

export const brand = {
  coral: '#FF6B4A', navy: '#1F2A44', mint: '#3CCB9A', amber: '#FFB547', violet: '#8C7BFF', blue: '#4DA3FF', red: '#E5484D',
};

const light = {
  dark: false, bg: '#F7F7FA', card: '#FFFFFF', cardAlt: '#EFF0F6', text: '#1F2A44', sub: '#6B7390',
  line: '#E4E6EF', input: '#F1F2F8', primary: brand.coral, onPrimary: '#FFFFFF', track: '#E9EBF3',
};
const dark: typeof light = {
  dark: true, bg: '#0F1423', card: '#1A2138', cardAlt: '#232B47', text: '#F2F4FA', sub: '#98A1C0',
  line: '#2A3354', input: '#232B47', primary: brand.coral, onPrimary: '#FFFFFF', track: '#2A3354',
};

export type Theme = typeof light & typeof brand;
export function useTheme(): Theme {
  const s = useColorScheme();
  return { ...(s === 'dark' ? dark : light), ...brand };
}

export const radius = 20;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const fonts = { regular: undefined as string | undefined }; // system font stack
export const macroColor = { protein: brand.mint, carbs: brand.amber, fat: brand.violet } as const;
