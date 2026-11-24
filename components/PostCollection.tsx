import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { FlatList, KeyboardAvoidingView, Platform, View } from 'react-native';
import { FeedPost, type FeedRow } from './FeedPost';
import { Action, Copy, Empty, Loading, Panel } from './SocialShell';
import { bilt } from '@/lib/bilt';
import { goBackOrReplace } from '@/lib/navigation';
import { readSavedPosts } from '@/lib/savedPosts';

const postFields =
  '*,profiles:profiles!posts_owner_id_fkey(name,avatar_path),likes(owner_id)' as const;
const titles = {
  photos: 'الصور',
  videos: 'الفيديوهات',
  memories: 'الذكريات',
  saved: 'المنشورات المحفوظة',
} as const;
export type CollectionKind = keyof typeof titles;
const size = 12;
export function PostCollection({ id, kind }: { id: string; kind: CollectionKind }) {
  const [posts, setPosts] = useState<FeedRow[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const load = useCallback(
    async (start = 0) => {
      setLoading(true);
      setError('');
      try {
        if (kind === 'saved') {
          const ids = await readSavedPosts(id);
          const page = ids.slice(start, start + size);
          const { data, error: issue } = page.length
            ? await bilt.from('posts').select(postFields).in('id', page)
            : { data: [], error: null };
          if (issue) throw new Error(issue.message);
          const ordered = page.flatMap((key) => data.filter((post) => post.id === key));
          setPosts((current) => (start ? [...current, ...ordered] : ordered));
          setMore(start + size < ids.length);
        } else {
          const query = bilt
            .from('posts')
            .select(postFields)
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .range(start, start + size);
          if (kind === 'memories') {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            query.eq('owner_id', id).lt('created_at', today.toISOString());
          } else
            query
              .eq('attachment_kind', kind === 'photos' ? 'photo' : 'video')
              .not('attachment_path', 'is', null);
          const { data, error: issue } = await query;
          if (issue) throw new Error(issue.message);
          setPosts((current) =>
            start
              ? [
                  ...current,
                  ...data
                    .slice(0, size)
                    .filter((row) => !current.some((item) => item.id === row.id)),
                ]
              : data.slice(0, size),
          );
          setMore(data.length > size);
        }
        setOffset(start + size);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'تعذر تحميل المنشورات.');
      } finally {
        setLoading(false);
      }
    },
    [id, kind],
  );
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#edf3ff' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <FlatList
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: '100%',
          maxWidth: 880,
          alignSelf: 'center',
          padding: 16,
          gap: 12,
        }}
        data={posts}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <Panel>
            <Copy large>{titles[kind]}</Copy>
            {kind === 'saved' && (
              <Copy>تُحفظ المنشورات في هذا المتصفح ولا تتزامن مع أجهزتك الأخرى.</Copy>
            )}
            {kind === 'photos' && (
              <Action secondary label="عرض الفيديوهات" onPress={() => router.push('/videos')} />
            )}
            {kind === 'videos' && (
              <Action
                secondary
                label="عرض الصور"
                onPress={() => router.push({ pathname: '/section', params: { section: 'photos' } })}
              />
            )}
            <Action secondary label="رجوع" onPress={() => goBackOrReplace('/')} />
          </Panel>
        }
        ListEmptyComponent={
          !loading && !error ? (
            <Panel>
              <Empty
                text={
                  kind === 'saved'
                    ? 'احفظ منشورًا من الرئيسية لتجده هنا.'
                    : kind === 'memories'
                      ? 'ستظهر هنا منشوراتك من الأيام الماضية.'
                      : kind === 'photos'
                        ? 'لا توجد منشورات بصور لعرضها.'
                        : 'لا توجد منشورات بفيديو لعرضها.'
                }
              />
              <Action secondary label="الرئيسية" onPress={() => router.navigate('/')} />
            </Panel>
          ) : undefined
        }
        renderItem={({ item }) => (
          <FeedPost
            post={item}
            userId={id}
            onSaveChanged={kind === 'saved' ? () => void load() : undefined}
            changed={async () => {
              const { data, error: issue } = await bilt
                .from('posts')
                .select(postFields)
                .eq('id', item.id)
                .maybeSingle();
              if (issue) throw new Error(issue.message);
              setPosts((current) =>
                current.flatMap((row) => (row.id === item.id ? (data ? [data] : []) : [row])),
              );
            }}
          />
        )}
        ListFooterComponent={
          <View style={{ gap: 10 }}>
            {error ? (
              <>
                <Copy>{error}</Copy>
                <Action label="إعادة المحاولة" onPress={() => void load()} />
              </>
            ) : loading ? (
              <Loading />
            ) : more ? (
              <Action secondary label="عرض المزيد" onPress={() => void load(offset)} />
            ) : null}
          </View>
        }
      />
    </KeyboardAvoidingView>
  );
}
