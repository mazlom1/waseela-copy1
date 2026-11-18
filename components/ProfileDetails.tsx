import { useState } from 'react';
import { Image } from 'react-native';
import { Input } from 'heroui-native';
import * as Picker from 'expo-image-picker';
import type { Tables } from '@biltme/backend';
import { bilt } from '@/lib/bilt';
import { Action, Copy } from './SocialShell';

const bucket = bilt.storage.from('profile-images');
export async function loadProfile(id: string) {
  const { data, error } = await bilt.from('profiles').select('*').eq('id', id).single();
  if (error) throw error;
  async function sign(path: string | null) {
    if (!path) return null;
    const result = await bucket.createSignedUrl(path, 300);
    if (result.error) throw result.error;
    return result.data.signedUrl;
  }
  const [avatar, cover] = await Promise.all([sign(data.avatar_path), sign(data.cover_path)]);
  return { data, avatar, cover };
}

export function ProfileDetails({
  profile,
  refresh,
}: {
  profile: Awaited<ReturnType<typeof loadProfile>>;
  refresh: () => Promise<void>;
}) {
  const [editing, edit] = useState(false);
  const [name, setName] = useState(profile.data.name);
  const [bio, setBio] = useState(profile.data.bio);
  const [city, setCity] = useState(profile.data.city);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(
        e && typeof e === 'object' && 'message' in e ? String(e.message) : 'تعذّر حفظ التغييرات.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function upload(field: 'avatar_path' | 'cover_path') {
    const result = await Picker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.8,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    const mime = asset.mimeType;
    if (
      !asset.base64 ||
      !mime ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(mime) ||
      asset.base64.length * 0.75 > 5242880
    )
      throw new Error('اختر صورة JPG أو PNG أو WebP بحجم لا يتجاوز ٥ ميغابايت.');
    const bytes = Uint8Array.from(atob(asset.base64), (char) => char.charCodeAt(0));
    const path = `${profile.data.id}/${field}-${Date.now()}.${mime.split('/')[1]}`;
    const uploaded = await bucket.upload(path, bytes.buffer, { contentType: mime });
    if (uploaded.error) throw uploaded.error;
    const saved = await bilt
      .from('profiles')
      .update(field === 'avatar_path' ? { avatar_path: path } : { cover_path: path })
      .eq('id', profile.data.id)
      .select('id')
      .single();
    if (saved.error) {
      await bucket.remove([path]);
      throw saved.error;
    }
    const old = profile.data[field];
    if (old) await bucket.remove([old]);
    await refresh();
  }
  const fields: {
    label: string;
    key: keyof Pick<Tables<'profiles'>, 'name' | 'bio' | 'city'>;
    value: string;
    change: (s: string) => void;
    limit: number;
  }[] = [
    { label: 'الاسم', key: 'name', value: name, change: setName, limit: 80 },
    { label: 'النبذة', key: 'bio', value: bio, change: setBio, limit: 500 },
    { label: 'المدينة', key: 'city', value: city, change: setCity, limit: 100 },
  ];
  return (
    <>
      {profile.cover && (
        <Image
          accessibilityLabel="صورة الغلاف"
          source={{ uri: profile.cover }}
          resizeMode="cover"
          style={{ width: '100%', height: 140, borderRadius: 12 }}
        />
      )}
      {profile.avatar && (
        <Image
          accessibilityLabel="الصورة الشخصية"
          source={{ uri: profile.avatar }}
          resizeMode="cover"
          style={{
            width: 80,
            height: 80,
            alignSelf: 'flex-end',
            borderRadius: 40,
          }}
        />
      )}
      {editing ? (
        <>
          {fields.map((f) => (
            <Input
              key={f.key}
              accessibilityLabel={f.label}
              placeholder={f.label}
              value={f.value}
              onChangeText={f.change}
              maxLength={f.limit}
              multiline={f.key === 'bio'}
              editable={!busy}
              style={{ textAlign: 'right' }}
            />
          ))}
          <Action
            disabled={busy || !name.trim()}
            label={busy ? 'جارٍ الحفظ…' : 'حفظ الملف الشخصي'}
            onPress={() =>
              void run(async () => {
                const { error: saveError } = await bilt
                  .from('profiles')
                  .update({ name: name.trim(), bio: bio.trim(), city: city.trim() })
                  .eq('id', profile.data.id)
                  .select('id')
                  .single();
                if (saveError) throw saveError;
                edit(false);
                await refresh();
              })
            }
          />
          <Action
            secondary
            disabled={busy}
            label="إلغاء"
            onPress={() => {
              setError('');
              edit(false);
            }}
          />
        </>
      ) : (
        <>
          <Copy>{profile.data.name}</Copy>
          {!!profile.data.bio && <Copy>{profile.data.bio}</Copy>}
          {!!profile.data.city && <Copy>{profile.data.city}</Copy>}
          <Action
            disabled={busy}
            label="تعديل الملف الشخصي"
            onPress={() => {
              setName(profile.data.name);
              setBio(profile.data.bio);
              setCity(profile.data.city);
              edit(true);
            }}
          />
          <Action
            secondary
            disabled={busy}
            label={busy ? 'جارٍ رفع الصورة…' : 'تغيير الصورة الشخصية'}
            onPress={() => void run(() => upload('avatar_path'))}
          />
          <Action
            secondary
            disabled={busy}
            label="تغيير صورة الغلاف"
            onPress={() => void run(() => upload('cover_path'))}
          />
        </>
      )}
      {!!error && <Copy>{error}</Copy>}
    </>
  );
}
