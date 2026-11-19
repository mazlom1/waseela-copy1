import * as Picker from 'expo-image-picker';
import { bilt } from '@/lib/bilt';

export async function chooseProfileImage() {
  const result = await Picker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    base64: true,
    quality: 0.8,
  });
  return result.canceled ? null : result.assets[0];
}

export async function saveProfileImage(
  id: string,
  asset: Picker.ImagePickerAsset,
  field: 'avatar_path' | 'cover_path' = 'avatar_path',
) {
  const mime = asset.mimeType;
  if (!asset.base64 || !mime || !['image/jpeg', 'image/png', 'image/webp'].includes(mime)) {
    throw new Error('اختر صورة JPG أو PNG أو WebP.');
  }
  const bytes = Uint8Array.from(atob(asset.base64), (char) => char.charCodeAt(0));
  if (bytes.byteLength > 5242880) throw new Error('اختر صورة لا يتجاوز حجمها ٥ ميغابايت.');
  const path = `${id}/${field}-${Date.now()}.${mime.split('/')[1]}`;
  const bucket = bilt.storage.from('profile-images');
  const uploaded = await bucket.upload(path, bytes.buffer, { contentType: mime });
  if (uploaded.error) throw new Error(uploaded.error.message);
  const update = field === 'avatar_path' ? { avatar_path: path } : { cover_path: path };
  const saved = await bilt.from('profiles').update(update).eq('id', id).select('id').single();
  if (saved.error) {
    await bucket.remove([path]);
    throw new Error(saved.error.message);
  }
}
