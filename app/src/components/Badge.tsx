import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import { useTheme } from '../theme';

const hex = (r: number, c: number) => Array.from({ length: 6 }, (_, i) => `${c + r * Math.cos(Math.PI / 3 * i + Math.PI / 6)},${c + r * Math.sin(Math.PI / 3 * i + Math.PI / 6)}`).join(' ');
const star = (r: number, c: number) => Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 5 * i - Math.PI / 2; const d = i % 2 ? r * 0.45 : r; return `${c + d * Math.cos(a)},${c + d * Math.sin(a)}`; }).join(' ');

/** Original vector badge; shape follows the challenge kind, grey until earned. */
export function Badge({ kind, earned, size = 56 }: { kind: string; earned?: boolean; size?: number }) {
  const t = useTheme();
  const color = !earned ? t.line : kind.startsWith('water') ? t.blue : kind.startsWith('fast') ? t.violet : kind.startsWith('steps') ? t.mint : kind.startsWith('protein') ? t.red : kind.startsWith('veggie') ? t.mint : t.amber;
  const ink = earned ? '#fff' : t.sub;
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56">
      {kind.startsWith('water') ? <Path d="M28 4 C40 20 48 28 48 36 a20 20 0 0 1 -40 0 C8 28 16 20 28 4Z" fill={color} />
        : kind.startsWith('steps') || kind.startsWith('veggie') ? <Polygon points={hex(25, 28)} fill={color} />
        : kind.startsWith('fast') ? <Circle cx="28" cy="28" r="25" fill={color} />
        : <Polygon points={star(26, 28)} fill={color} />}
      {kind.startsWith('water') ? <Circle cx="28" cy="36" r="6" fill={ink} opacity={0.9} />
        : kind.startsWith('fast') ? <Path d="M28 14 V28 L38 34" stroke={ink} strokeWidth="4" strokeLinecap="round" fill="none" />
        : <Circle cx="28" cy="29" r="6" fill={ink} opacity={0.9} />}
    </Svg>
  );
}
