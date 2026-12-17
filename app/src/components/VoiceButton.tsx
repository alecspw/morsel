import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { useState } from 'react';
import { Platform } from 'react-native';
import { useT } from '../i18n';
import { transcribe } from '../lib/api';
import { errMsg } from '../lib/pb';
import { Button } from './ui';

/** True when this runtime can record (native, or a browser with MediaRecorder). */
export const canRecord = Platform.OS !== 'web' || (typeof MediaRecorder !== 'undefined' && !!globalThis.navigator?.mediaDevices?.getUserMedia);

/** Tap to record, tap again to stop; the transcript goes to onText. */
export function VoiceButton({ onText, onError }: { onText: (text: string) => void; onError: (msg: string) => void }) {
  const tr = useT();
  const rec = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    try {
      if (!(await requestRecordingPermissionsAsync()).granted) return onError(tr('voice.denied'));
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await rec.prepareToRecordAsync();
      rec.record();
      setOn(true);
    } catch (e) { onError(errMsg(e)); }
  };
  const stop = async () => {
    setOn(false); setBusy(true);
    try {
      await rec.stop();
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      if (!rec.uri) throw new Error(tr('voice.failed'));
      const text = (await transcribe(rec.uri)).trim();
      if (!text) onError(tr('voice.empty')); else onText(text);
    } catch (e) {
      const st = (e as { status?: number }).status;
      onError(st === 503 ? tr('voice.notConfigured') : st === 413 ? tr('voice.tooLong') : st === 415 ? tr('voice.unsupported') : errMsg(e));
    } finally { setBusy(false); }
  };
  return <Button kind={on ? 'danger' : 'soft'} icon={on ? 'stop-circle' : 'mic-outline'} title={on ? tr('voice.stop') : tr('voice.start')} onPress={on ? stop : start} loading={busy} />;
}
