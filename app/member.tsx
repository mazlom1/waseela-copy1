import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Tabs } from 'heroui-native';
import { ImageIcon, LockKeyhole, MapPin } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Action, blue, Copy, Empty, Loading, Panel, Shell, useSession } from '@/components/SocialShell';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import { FeedPost } from '@/components/FeedPost';
import { MemberLink } from '@/components/MemberLink';
import { bilt } from '@/lib/bilt';
import { feedPostFields, type FeedRow } from '@/lib/feedPost';
import { conversationHref, databaseMessage, loadMember, profilePageSize, validMemberId } from '@/lib/member';
import { goBackOrReplace } from '@/lib/navigation';

type Member = NonNullable<Awaited<ReturnType<typeof loadMember>>['data']>;
type Friend = { id: string; name: string; avatar_path: string | null };
type Item = { kind: 'friend'; row: Friend } | { kind: 'post'; row: FeedRow };
const tabKeys = ['posts', 'photos', 'videos', 'friends'] as const;
type Tab = (typeof tabKeys)[number];
const tabs: Record<Tab, string> = { posts: 'المنشورات', photos: 'الصور', videos: 'الفيديوهات', friends: 'الأصدقاء' };
const empty = { posts: 'لا توجد منشورات بعد.', photos: 'لا توجد صور بعد.', videos: 'لا توجد فيديوهات بعد.', friends: 'لا يوجد أصدقاء بعد.' };
const number = new Intl.NumberFormat('ar');

export default function MemberScreen() {
  const params = useLocalSearchParams<{ id?: string; userId?: string }>();
  const id = params.userId ?? params.id;
  const session = useSession();
  return (
    <>
      <Stack.Screen options={{ title: 'الملف الشخصي', headerRight: router.canGoBack() ? undefined : () => <Action secondary label="رجوع" onPress={() => goBackOrReplace('/')} /> }} />
      {!validMemberId(id) ? <Shell><Empty text="الملف الشخصي غير متاح." /></Shell>
        : session === undefined ? <Shell><Loading /></Shell>
        : !session ? <Shell><Empty text="سجّل الدخول لعرض الملف الشخصي." /><Action label="تسجيل الدخول" onPress={() => router.push('/auth')} /></Shell>
        : <MemberPage key={`${session.user.id}:${id}`} id={id} viewer={session.user.id} />}
    </>
  );
}

function MemberPage({ id, viewer }: { id: string; viewer: string }) {
  const [member, setMember] = useState<Member | null>();
  const [headerError, setHeaderError] = useState('');
  const [tab, setTab] = useState<Tab>('posts');
  const [actionError, setActionError] = useState('');
  const [pending, setPending] = useState(false);
  const reload = useCallback(async () => {
    const result = await loadMember(id);
    if (result.error) throw result.error;
    return result.data;
  }, [id]);
  const retry = useRef<() => void>(undefined);
  useFocusEffect(useCallback(() => {
    let live = true;
    const refresh = () => {
      setHeaderError('');
      void reload().then((data) => { if (live) setMember(data); }, (error: unknown) => {
        if (!live) return;
        setHeaderError(`تعذّر تحميل الملف الشخصي. ${databaseMessage(error)}`);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      });
    };
    retry.current = refresh;
    refresh();
    return () => { live = false; retry.current = undefined; };
  }, [reload]));

  if (headerError) return <Shell><Panel><Copy>{headerError}</Copy><Action label="إعادة المحاولة" onPress={() => retry.current?.()} /></Panel></Shell>;
  if (member === undefined) return <Shell><Loading /></Shell>;
  if (!member) return <Shell><Empty text="الملف الشخصي غير متاح." /></Shell>;
  const profile = member;
  const self = viewer === id;

  async function toggleFollow() {
    if (pending) return;
    setPending(true);
    setActionError('');
    try {
      const pair = { owner_id: viewer, target_id: id };
      const { error } = profile.following
        ? await bilt.from('follows').delete().match(pair)
        : await bilt.from('follows').upsert(pair, { ignoreDuplicates: true });
      if (error) throw error;
      setMember(await reload());
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      setActionError(`تعذّر تحديث المتابعة. ${databaseMessage(error)}`);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally { setPending(false); }
  }

  const header = (
    <View style={styles.header}>
      <Cover key={profile.cover_path ?? 'placeholder'} path={profile.cover_path} />
      <View style={styles.identity}>
        <View style={styles.avatar}><ProfileAvatar path={profile.avatar_path} size={96} /></View>
        <Copy large>{profile.name}</Copy>
        {profile.visible && <Copy>المتابعون {number.format(profile.follower_count ?? 0)} · الأصدقاء {number.format(profile.friend_count ?? 0)}</Copy>}
        {self ? <Action secondary label="تعديل الملف الشخصي" onPress={() => router.push('/profile')} /> : (
          <View style={styles.actions}>
            <Action compact secondary={profile.following === true} label={pending ? 'جارٍ التحديث…' : profile.following ? 'إلغاء المتابعة' : 'متابعة'} disabled={pending} onPress={() => void toggleFollow()} />
            {profile.visible && <Action compact secondary label="مراسلة" onPress={() => router.push(conversationHref(id))} />}
          </View>
        )}
        {!!actionError && <Copy>{actionError}</Copy>}
      </View>
      {profile.visible && (
        <Tabs value={tab} variant="secondary" onValueChange={(value) => {
          const next = tabKeys.find((key) => key === value);
          if (!next || next === tab) return;
          setTab(next);
          void Haptics.selectionAsync();
        }}>
          <Tabs.List background={null} style={styles.tabs}>
            {tabKeys.map((value) => (
              <Tabs.Trigger key={value} value={value} style={styles.trigger}>
                {({ isSelected }) => <Tabs.Label numberOfLines={1} style={[styles.tabText, isSelected && styles.activeTab]}>{tabs[value]}</Tabs.Label>}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs>
      )}
      {!profile.visible && <View style={styles.lock}><LockKeyhole color={blue} size={23} /><Copy>هذا الملف الشخصي خاص.</Copy></View>}
    </View>
  );

  if (!profile.visible) return <Shell>{header}</Shell>;
  return <MemberContent key={tab} id={id} viewer={viewer} tab={tab} header={header} profile={profile} />;
}

function MemberContent({ id, viewer, tab, header, profile }: { id: string; viewer: string; tab: Tab; header: React.ReactElement; profile: Member }) {
  const [rows, setRows] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [paging, setPaging] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const serial = useRef(0);
  const load = useCallback(async (offset = 0) => {
    const ticket = ++serial.current;
    setError('');
    if (offset) setPaging(true);
    else setPaging(false);
    try {
      const end = offset + profilePageSize;
      let page: Item[];
      if (tab === 'friends') {
        const result = await bilt.rpc('member_friends', { person: id }).range(offset, end);
        if (result.error) throw result.error;
        page = result.data.flatMap(({ id: friendId, name, avatar_path }) =>
          friendId && name !== null ? [{ kind: 'friend', row: { id: friendId, name, avatar_path } }] : [],
        );
      } else {
        let query = bilt.from('posts').select(feedPostFields).eq('owner_id', id)
          .order('created_at', { ascending: false }).order('id', { ascending: false }).range(offset, end);
        if (tab !== 'posts') query = query.eq('attachment_kind', tab === 'photos' ? 'photo' : 'video');
        const result = await query;
        if (result.error) throw result.error;
        page = result.data.map((row) => ({ kind: 'post', row }));
      }
      if (ticket !== serial.current) return;
      page = page.slice(0, profilePageSize + 1);
      setMore(page.length > profilePageSize);
      setRows((current) => {
        const first = page.slice(0, profilePageSize);
        if (!offset) return first;
        const seen = new Set(current.map((item) => item.row.id));
        return [...current, ...first.filter((item) => !seen.has(item.row.id))];
      });
    } catch (failure) {
      if (ticket !== serial.current) return;
      setError(`تعذّر تحميل ${tabs[tab]}. ${databaseMessage(failure)}`);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      if (ticket === serial.current) { setLoading(false); setPaging(false); }
    }
  }, [id, tab]);
  useFocusEffect(useCallback(() => {
    void load();
    return () => { serial.current++; };
  }, [load]));

  async function updatePost(postId: string) {
    const { data, error: failure } = await bilt.from('posts').select(feedPostFields).eq('owner_id', id).eq('id', postId).maybeSingle();
    if (failure) throw failure;
    setRows((current) => current.flatMap((item) => item.row.id !== postId ? [item] : data ? [{ kind: 'post' as const, row: data }] : []));
  }

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <FlatList
      contentContainerStyle={styles.list}
      data={rows}
      keyExtractor={(item) => item.row.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={<View style={styles.section}>{header}{tab === 'posts' && (profile.bio || profile.city) ? <Panel><Copy large>نبذة</Copy>{!!profile.bio && <Copy>{profile.bio}</Copy>}{!!profile.city && <View style={styles.detail}><MapPin color={blue} size={18} /><Copy>{profile.city}</Copy></View>}</Panel> : null}</View>}
      ListEmptyComponent={loading ? <Panel><Loading /></Panel> : error ? undefined : <Panel><Empty text={empty[tab]} /></Panel>}
      renderItem={({ item }) => item.kind === 'friend'
        ? <Panel><MemberLink id={item.row.id} name={item.row.name} avatar={item.row.avatar_path} size={42} /></Panel>
        : <FeedPost post={item.row} userId={viewer} changed={() => updatePost(item.row.id)} />}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListFooterComponent={error ? <Panel><Copy>{error}</Copy><Action label="إعادة المحاولة" onPress={() => void load(rows.length)} /></Panel> : more ? <Action secondary label={paging ? 'جارٍ التحميل…' : 'عرض المزيد'} disabled={paging} onPress={() => void load(rows.length)} /> : undefined}
    />
    </KeyboardAvoidingView>
  );
}

function Cover({ path }: { path?: string | null }) {
  const [uri, setUri] = useState('');
  useEffect(() => {
    let live = true;
    if (path) {
      void bilt.storage.from('profile-images').createSignedUrl(path, 300).then(({ data }) => {
        if (live && data) setUri(data.signedUrl);
      });
    }
    return () => { live = false; };
  }, [path]);
  return <View style={styles.cover}>{uri ? <Image accessibilityLabel="صورة الغلاف" source={{ uri }} resizeMode="cover" style={{ width: '100%', height: '100%' }} onError={() => setUri('')} /> : <ImageIcon size={32} color={blue} strokeWidth={1.5} />}</View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#edf3ff' },
  list: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 12, paddingBottom: 28 },
  section: { gap: 12, marginBottom: 12 },
  separator: { height: 10 },
  header: { backgroundColor: 'white', borderRadius: 18, overflow: 'hidden', borderColor: '#dce7fa', borderWidth: 1 },
  cover: { width: '100%', aspectRatio: 2.55, maxHeight: 245, alignItems: 'center', justifyContent: 'center', backgroundColor: '#d7e7ff' },
  identity: { paddingHorizontal: 14, paddingBottom: 12, gap: 8 },
  avatar: { alignSelf: 'flex-end', marginTop: -44, backgroundColor: 'white', padding: 4, borderRadius: 52 },
  actions: { flexDirection: 'row-reverse', gap: 8, paddingTop: 3 },
  tabs: { flexDirection: 'row-reverse', borderTopWidth: 1, borderColor: '#dce7fa', paddingHorizontal: 4 },
  trigger: { flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center', paddingHorizontal: 0 },
  tabText: { color: '#354c72', fontSize: 12, textAlign: 'center' },
  activeTab: { color: blue, fontWeight: '800', borderBottomWidth: 2, borderColor: blue, paddingVertical: 6 },
  lock: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, padding: 16, borderTopWidth: 1, borderColor: '#dce7fa' },
  detail: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
});
