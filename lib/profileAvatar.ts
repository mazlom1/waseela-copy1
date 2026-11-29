import { decode } from 'base64-arraybuffer';
import * as Picker from 'expo-image-picker';
import { Platform } from 'react-native';
import { bilt } from '@/lib/bilt';

const imageBucket = bilt.storage.from('profile-images');
const maxImageBytes = 5 * 1024 * 1024;

export async function chooseProfileImage() {
  const result = await Picker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    base64: Platform.OS !== 'web',
    quality: 0.8,
  });
  return result.canceled ? null : result.assets[0];
}

function imageFormat(buffer: ArrayBuffer) {
  const head = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 12));
  const matches = (signature: number[], offset = 0) =>
    signature.every((byte, index) => head[offset + index] === byte);

  if (matches([0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', extension: 'jpg' };
  if (matches([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: 'image/png', extension: 'png' };
  }
  if (matches([0x52, 0x49, 0x46, 0x46]) && matches([0x57, 0x45, 0x42, 0x50], 8)) {
    return { mime: 'image/webp', extension: 'webp' };
  }
  throw new Error('اختر صورة JPG أو PNG أو WebP.');
}

async function readImage(asset: Picker.ImagePickerAsset) {
  const file = asset.file;
  const base64 = asset.base64;
  const size = file?.size ?? (base64
    ? (base64.length * 3) / 4 - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0)
    : 0);
  if (!size) throw new Error('تعذّر قراءة الصورة. جرّب اختيارها من جديد.');
  if (size > maxImageBytes) throw new Error('اختر صورة لا يتجاوز حجمها ٥ ميغابايت.');
  return file ? file.arrayBuffer() : decode(base64!);
}

export async function saveProfileImage(
  id: string,
  asset: Picker.ImagePickerAsset,
  field: 'avatar_path' | 'cover_path' = 'avatar_path',
) {
  const bytes = await readImage(asset);
  const { mime, extension } = imageFormat(bytes);
  const { data: profile, error: profileError } = await bilt
    .from('profiles')
    .select('avatar_path,cover_path')
    .eq('id', id)
    .single();
  if (profileError) throw new Error(profileError.message);

  const previous = profile[field];
  const path = `${id}/${field}-${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
  const { error: uploadError } = await imageBucket.upload(path, bytes, { contentType: mime });
  if (uploadError) throw new Error(uploadError.message);

  const values = field === 'avatar_path' ? { avatar_path: path } : { cover_path: path };
  const update = bilt.from('profiles').update(values).eq('id', id);
  const { error: saveError } = await (previous ? update.eq(field, previous) : update.is(field, null))
    .select('id')
    .single();
  if (saveError) {
    // If the response was lost, confirm the new file isn't referenced before removing it.
    const { data: current } = await bilt.from('profiles').select('avatar_path,cover_path').eq('id', id).maybeSingle();
    if (current?.[field] !== path) {
      if (current) await imageBucket.remove([path]);
      throw new Error(saveError.message);
    }
  }
  if (previous && previous.startsWith(`${id}/`)) await imageBucket.remove([previous]);
}
