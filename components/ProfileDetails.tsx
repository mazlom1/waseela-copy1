import { useEffect, useState } from 'react';
import { ProfileAvatar } from './ProfileAvatar';
import { Image, Pressable } from 'react-native';
import { Input } from 'heroui-native';
import * as Haptics from 'expo-haptics';
import type { ImagePickerAsset } from 'expo-image-picker';
import type { Tables } from '@biltme/backend';
import { bilt } from '@/lib/bilt';
import { chooseProfileImage, saveProfileImage } from '@/lib/profileAvatar';
import { Action, Copy } from './SocialShell';

export async function loadProfile(id: string) {
  const { data, error } = await bilt.from('profiles').select('*').eq('id', id).single();
  if (error) throw error;
  const cover = data.cover_path
    ? await bilt.storage.from('profile-images').createSignedUrl(data.cover_path, 300)
    : null;
  return { data, cover: cover?.data?.signedUrl, coverFailed: !!cover?.error };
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
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setBusy(false);
    }
  }
  const [draftAvatar, setDraftAvatar] = useState<ImagePickerAsset | null>(null);
  useEffect(() => {
    if (!draftAvatar?.file) return undefined;
    return () => URL.revokeObjectURL(draftAvatar.uri);
  }, [draftAvatar]);
  function pickAvatar() {
    void run(async () => {
      const asset = await chooseProfileImage();
      if (asset) setDraftAvatar(asset);
    });
  }
  async function changeCover() {
    const asset = await chooseProfileImage();
    if (!asset) return;
    try {
      await saveProfileImage(profile.data.id, asset, 'cover_path');
      await refresh();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } finally {
      if (asset.file) URL.revokeObjectURL(asset.uri);
    }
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
      {profile.coverFailed && <Copy>تعذّر تحميل صورة الغلاف.</Copy>}
      <Pressable
        className="self-end"
        disabled={!editing || busy}
        accessibilityRole={editing ? 'button' : undefined}
        accessibilityLabel={editing ? 'اختيار صورة شخصية' : undefined}
        onPress={pickAvatar}
      >
        {draftAvatar ? (
          <Image
            accessibilityLabel="معاينة الصورة الشخصية"
            source={{ uri: draftAvatar.uri }}
            resizeMode="cover"
            style={{ width: 80, height: 80, borderRadius: 40 }}
          />
        ) : (
          <ProfileAvatar path={profile.data.avatar_path} size={80} />
        )}
      </Pressable>
      {editing ? (
        <>
          <Action secondary disabled={busy} label="اختيار صورة شخصية" onPress={pickAvatar} />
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
                if (draftAvatar) await saveProfileImage(profile.data.id, draftAvatar);
                await refresh();
                setDraftAvatar(null);
                edit(false);
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              })
            }
          />
          <Action
            secondary
            disabled={busy}
            label="إلغاء"
            onPress={() => {
              setError('');
              setDraftAvatar(null);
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
            label={busy ? 'جارٍ تحديث الغلاف…' : 'تغيير صورة الغلاف'}
            onPress={() => void run(changeCover)}
          />
        </>
      )}
      {!!error && <Copy>{error}</Copy>}
    </>
  );
}
