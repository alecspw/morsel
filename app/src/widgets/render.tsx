import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { t } from '../i18n';
import type { WidgetSnapshot } from '../lib/widgets';

const theme = {
  light: { bg: '#FFFFFF', text: '#1F2A44', sub: '#6B7390', accent: '#FF6B4A', track: '#E9EBF3' },
  dark: { bg: '#1A2138', text: '#F2F4FA', sub: '#98A1C0', accent: '#FF6B4A', track: '#2A3354' },
};

function Calories({ s, c }: { s: WidgetSnapshot; c: typeof theme.light }) {
  const left = Math.round(s.kcalGoal - s.kcalEaten + (s.kcalBurned ?? 0));
  const pct = Math.max(0, Math.min(1, s.kcalGoal ? s.kcalEaten / s.kcalGoal : 0));
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', backgroundColor: c.bg as never, borderRadius: 24, padding: 16, justifyContent: 'space-between' }}>
      <TextWidget text="Morsel" style={{ fontSize: 13, color: c.accent as never, fontWeight: '700' }} />
      <FlexWidget>
        <TextWidget text={String(Math.abs(left))} style={{ fontSize: 34, color: c.text as never, fontWeight: '800' }} />
        <TextWidget text={left >= 0 ? t('widget.left') : t('widget.over')} style={{ fontSize: 13, color: c.sub as never }} />
      </FlexWidget>
      <FlexWidget style={{ height: 8, width: 'match_parent', backgroundColor: c.track as never, borderRadius: 4 }}>
        <FlexWidget style={{ height: 8, width: Math.max(8, Math.round(pct * 140)), backgroundColor: c.accent as never, borderRadius: 4 }} />
      </FlexWidget>
      <TextWidget text={`${t('widget.eaten')} ${Math.round(s.kcalEaten)} / ${t('widget.goal')} ${Math.round(s.kcalGoal)}`} style={{ fontSize: 12, color: c.sub as never }} />
    </FlexWidget>
  );
}

function Fasting({ s, c }: { s: WidgetSnapshot; c: typeof theme.light }) {
  const f = s.fast;
  const mins = f ? Math.max(0, Math.floor((Date.now() - new Date(f.start).getTime()) / 60000)) : 0;
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', backgroundColor: c.bg as never, borderRadius: 24, padding: 16, justifyContent: 'space-between' }}>
      <TextWidget text={t('widget.fasting')} style={{ fontSize: 13, color: c.accent as never, fontWeight: '700' }} />
      <TextWidget text={f ? `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m` : t('widget.notFasting')} style={{ fontSize: f ? 32 : 20, color: c.text as never, fontWeight: '800' }} />
      <TextWidget text={f ? t('widget.of', { h: f.targetHours }) : t('widget.open')} style={{ fontSize: 13, color: c.sub as never }} />
    </FlexWidget>
  );
}

export const renderWidget = (name: string, s: WidgetSnapshot) => {
  const C = name === 'FastingWidget' ? Fasting : Calories;
  return { light: <C s={s} c={theme.light} />, dark: <C s={s} c={theme.dark} /> };
};
