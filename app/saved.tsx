import { router, Stack } from 'expo-router';
import { PostCollection } from '@/components/PostCollection';
import { Action, Shell, useSession } from '@/components/SocialShell';
import { goBackOrReplace } from '@/lib/navigation';

export default function SavedPosts() {
  const session = useSession();
  return (
    <>
      <Stack.Screen options={{ title: 'المنشورات المحفوظة' }} />
      {session ? (
        <PostCollection key={session.user.id} id={session.user.id} kind="saved" />
      ) : (
        <Shell>
          <Action secondary label="الرئيسية" onPress={() => goBackOrReplace('/')} />
          {session === null && <Action label="تسجيل الدخول" onPress={() => router.push('/auth')} />}
        </Shell>
      )}
    </>
  );
}
