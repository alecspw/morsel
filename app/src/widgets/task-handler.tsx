import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { readSnapshot } from '../lib/widgets';
import { renderWidget } from './render';

const EMPTY = { kcalEaten: 0, kcalGoal: 2000, fast: null };

/** Runs headless when Android refreshes a widget (add, resize, periodic update). */
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget: draw }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED') return;
  draw(renderWidget(widgetInfo.widgetName, (await readSnapshot()) ?? EMPTY));
}
