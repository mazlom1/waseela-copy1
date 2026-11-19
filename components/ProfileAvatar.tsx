import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { UserRound } from 'lucide-react-native';
import { bilt } from '@/lib/bilt';

export function ProfileAvatar({ path, size }: { path?: string | null; size: number }) {
  const [image, setImage] = useState<{ path: string; uri: string }>();
  useEffect(() => {
    if (!path) return undefined;
    let active = true;
    void bilt.storage
      .from('profile-images')
      .createSignedUrl(path, 300)
      .then(({ data }) => {
        if (active && data) setImage({ path, uri: data.signedUrl });
      });
    return () => {
      active = false;
    };
  }, [path]);
  const style = { width: size, height: size, borderRadius: size / 2 };
  return image && image.path === path ? (
    <Image
      accessibilityLabel="الصورة الشخصية"
      source={{ uri: image.uri }}
      style={{ width: size, height: size, borderRadius: size / 2 }}
      resizeMode="cover"
      onError={() => setImage((current) => (current === image ? undefined : current))}
    />
  ) : (
    <View className="bg-default items-center justify-center" style={style}>
      <UserRound size={size / 2} color="#52525b" />
    </View>
  );
}
