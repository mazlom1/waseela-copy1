import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Input } from 'heroui-native';
import { View } from 'react-native';
import {
  Action,
  Brand,
  Copy,
  Empty,
  Loading,
  Panel,
  Shell,
  useSession,
} from '@/components/SocialShell';
import { sections, type Section } from '@/lib/social';
import { bilt } from '@/lib/bilt';
import type { Tables } from '@biltme/backend';
export default function Home() {
  const session = useSession();
  const user = session?.user;
  const id = user?.id;
  const name = String(user?.user_metadata.name || 'عضو واصله').slice(0, 80);
  const [posts, S] = useState<(Tables<'posts'> & { profiles: { name: string } | null })[]>([]),
    [body, T] = useState(''),
    [error, E] = useState(''),
    [busy, B] = useState(false),
    [loading, L] = useState(true);
  const refresh = useCallback(async () => {
    if (!id) return;
    L(true);
    const { data, error } = await bilt
      .from('posts')
      .select('*,profiles(name)')
      .order('created_at', { ascending: false })
      .limit(40);
    S(data ?? []);
    E(error?.message ?? '');
    L(false);
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  async function publish() {
    if (!id || !body.trim()) return;
    B(true);
    E('');
    const profile = await bilt.from('profiles').upsert({ id, name }, { ignoreDuplicates: true });
    const result = profile.error
      ? profile
      : await bilt.from('posts').insert({ owner_id: id, body: body.trim() });
    if (result.error) E(result.error.message);
    else {
      T('');
      await refresh();
    }
    B(false);
  }
  return (
    <Shell>
      <Brand />
      {session === undefined ? (
        <Loading />
      ) : session ? (
        <>
          <Panel>
            <Copy large>آخر المنشورات</Copy>
            <Input
              value={body}
              onChangeText={T}
              maxLength={3000}
              style={{ textAlign: 'right' }}
              placeholder="ما الذي يدور في ذهنك؟"
              accessibilityLabel="نص المنشور"
            />
            <Action
              label={busy ? 'جارٍ النشر…' : 'نشر'}
              disabled={busy || !body.trim()}
              onPress={() => void publish()}
            />
          </Panel>
          {error ? (
            <Panel>
              <Copy>{error}</Copy>
              <Action label="إعادة المحاولة" onPress={() => void refresh()} />
            </Panel>
          ) : loading ? (
            <Loading />
          ) : posts.length ? (
            posts.map((post) => (
              <Panel key={post.id}>
                <Copy>{post.profiles?.name ?? 'عضو واصله'}</Copy>
                <Copy>{post.body}</Copy>
              </Panel>
            ))
          ) : (
            <Panel>
              <Empty text="اكتب أول منشور ليظهر هنا." />
            </Panel>
          )}
        </>
      ) : (
        <Panel>
          <Copy large>أهلاً بك في واصله</Copy>
          <Action
            label="تسجيل الدخول"
            onPress={() => router.push({ pathname: '/auth', params: { mode: 'login' } })}
          />
          <Action
            secondary
            label="إنشاء حساب"
            onPress={() => router.push({ pathname: '/auth', params: { mode: 'register' } })}
          />
        </Panel>
      )}
      <Panel>
        <Copy large>اختصارات</Copy>
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(sections) as Section[])
            .filter(
              (key) => !['friends', 'groups', 'videos', 'notifications', 'profile'].includes(key),
            )
            .map((key) => (
              <Action
                secondary
                key={key}
                label={sections[key]}
                onPress={() => router.push({ pathname: '/section', params: { section: key } })}
              />
            ))}
        </View>
      </Panel>
    </Shell>
  );
}
