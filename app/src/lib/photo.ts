import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export const canUseCamera = Platform.OS !== 'web';
/** Returns a local image URI, or undefined when cancelled or permission was refused. JPEG at quality 0.7 keeps uploads small. */
export async function pickPhoto(source: 'library' | 'camera'): Promise<string | undefined> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [3, 2] };
  if (source === 'camera') {
    if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) return undefined;
    const r = await ImagePicker.launchCameraAsync(opts);
    return r.canceled ? undefined : r.assets[0].uri;
  }
  const r = await ImagePicker.launchImageLibraryAsync(opts);
  return r.canceled ? undefined : r.assets[0].uri;
}
