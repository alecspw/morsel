import { ReactNode, useState } from 'react';
import { LayoutChangeEvent, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { brand, macroColor, useTheme } from '../theme';

export function Ring({ size = 200, stroke = 16, progress, color, children, track }: {
  size?: number; stroke?: number; progress: number; color?: string; children?: ReactNode; track?: string;
}) {
  const t = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? t.track} strokeWidth={stroke} fill="none" />
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={color ?? brand.coral} strokeWidth={stroke} fill="none"
            strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} />
        </G>
      </Svg>
      {children}
    </View>
  );
}

export function MacroBar({ label, value, goal, color, unit = 'g' }: { label: string; value: number; goal: number; color: string; unit?: string }) {
  const t = useTheme();
  const p = goal > 0 ? Math.min(1, value / goal) : 0;
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={{ color: t.sub, fontSize: 12, fontWeight: '600' }}>{label}</Text>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: t.track, overflow: 'hidden' }}>
        <View style={{ width: `${p * 100}%`, height: 8, borderRadius: 4, backgroundColor: color }} />
      </View>
      <Text style={{ color: t.text, fontSize: 12.5, fontWeight: '600' }}>{Math.round(value)} / {Math.round(goal)} {unit}</Text>
    </View>
  );
}

export function MacroDots({ p, c, f }: { p: number; c: number; f: number }) {
  const t = useTheme();
  const Dot = ({ v, col, l }: { v: number; col: string; l: string }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: col }} />
      <Text style={{ color: t.sub, fontSize: 12 }}>{l} {Math.round(v)}g</Text>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Dot v={p} col={macroColor.protein} l="P" /><Dot v={c} col={macroColor.carbs} l="C" /><Dot v={f} col={macroColor.fat} l="F" />
    </View>
  );
}

function useWidth(initial = 320) {
  const [w, setW] = useState(initial);
  return [w, (e: LayoutChangeEvent) => setW(Math.max(100, e.nativeEvent.layout.width))] as const;
}

export type Pt = { x: number; y: number; label?: string };
export function LineChart({ points, height = 190, goal, color, fmt = (n: number) => String(Math.round(n * 10) / 10) }: {
  points: Pt[]; height?: number; goal?: number; color?: string; fmt?: (n: number) => string;
}) {
  const t = useTheme();
  const [w, onLayout] = useWidth();
  const padL = 40, padR = 12, padT = 12, padB = 24;
  if (points.length === 0) return <View onLayout={onLayout} style={{ height }} />;
  const ys = points.map((p) => p.y).concat(goal != null ? [goal] : []);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (hi - lo < 1) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.1; lo -= pad; hi += pad;
  const x0 = points[0].x, x1 = points[points.length - 1].x;
  const X = (x: number) => padL + (x1 === x0 ? (w - padL - padR) / 2 : ((x - x0) / (x1 - x0)) * (w - padL - padR));
  const Y = (y: number) => padT + (1 - (y - lo) / (hi - lo)) * (height - padT - padB);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad];
  const col = color ?? brand.coral;
  return (
    <View onLayout={onLayout}>
      <Svg width={w} height={height}>
        {ticks.map((v, i) => (
          <G key={i}>
            <Line x1={padL} x2={w - padR} y1={Y(v)} y2={Y(v)} stroke={t.line} strokeWidth={1} />
            <SvgText x={padL - 6} y={Y(v) + 4} fontSize={11} fill={t.sub} textAnchor="end">{fmt(v)}</SvgText>
          </G>
        ))}
        {goal != null ? <Line x1={padL} x2={w - padR} y1={Y(goal)} y2={Y(goal)} stroke={brand.mint} strokeWidth={2} strokeDasharray="6 5" /> : null}
        <Path d={d} stroke={col} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        {points.length <= 40 ? points.map((p, i) => <Circle key={i} cx={X(p.x)} cy={Y(p.y)} r={3.5} fill={t.card} stroke={col} strokeWidth={2} />) : null}
        <SvgText x={padL} y={height - 6} fontSize={11} fill={t.sub}>{points[0].label}</SvgText>
        <SvgText x={w - padR} y={height - 6} fontSize={11} fill={t.sub} textAnchor="end">{points[points.length - 1].label}</SvgText>
      </Svg>
    </View>
  );
}

export type Bar = { label: string; value: number };
export function BarChart({ bars, height = 170, goal, color, maxLabels = 7 }: { bars: Bar[]; height?: number; goal?: number; color?: string; maxLabels?: number }) {
  const t = useTheme();
  const [w, onLayout] = useWidth();
  const padB = 22, padT = 8;
  const max = Math.max(1, goal ?? 0, ...bars.map((b) => b.value)) * 1.1;
  const slot = w / Math.max(1, bars.length);
  const bw = Math.min(28, slot * 0.6);
  const Y = (v: number) => padT + (1 - v / max) * (height - padT - padB);
  const every = Math.ceil(bars.length / maxLabels);
  return (
    <View onLayout={onLayout}>
      <Svg width={w} height={height}>
        {bars.map((b, i) => (
          <G key={i}>
            <Rect x={i * slot + (slot - bw) / 2} y={Y(b.value)} width={bw} height={Math.max(0, height - padB - Y(b.value))} rx={Math.min(8, bw / 2)} fill={color ?? brand.coral} opacity={b.value ? 1 : 0.15} />
            {i % every === 0 ? <SvgText x={i * slot + slot / 2} y={height - 6} fontSize={11} fill={t.sub} textAnchor="middle">{b.label}</SvgText> : null}
          </G>
        ))}
        {goal ? <Line x1={0} x2={w} y1={Y(goal)} y2={Y(goal)} stroke={brand.mint} strokeWidth={2} strokeDasharray="6 5" /> : null}
      </Svg>
    </View>
  );
}
