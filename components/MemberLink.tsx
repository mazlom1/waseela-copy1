import { router } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import { ProfileAvatar } from './ProfileAvatar';
import { Copy } from './SocialShell';
import { memberHref } from '@/lib/member';

export function MemberLink({ id, name, avatar, size }: {
  id: string;
  name: string;
  avatar?: string | null;
  size?: number;
}) {
  return (
    <PressableFeedback
      accessibilityRole="link"
      accessibilityLabel={`فتح الملف الشخصي: ${name}`}
      onPress={() => router.push(memberHref(id))}
      style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, minHeight: 44 }}
    >
      {size && <ProfileAvatar path={avatar} size={size} />}
      <Copy>{name}</Copy>
    </PressableFeedback>
  );
}
