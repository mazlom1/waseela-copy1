import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { FeedPost, type FeedRow } from '@/components/FeedPost';
import { Input, PressableFeedback, Skeleton, type InputRef } from 'heroui-native';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image as ImageIcon, MapPin, Smile, SquarePen, Video, X } from 'lucide-react-native';
import { Empty, Loading, useSession } from '@/components/SocialShell';
import {
  HomeBanner,
  HomeCard,
  HomeControl,
  HomeHeader,
  HomeInvitation,
  HomeLabel,
  HomeShortcuts,
  HomeSuggestions,
  homeColor,
} from '@/components/HomeLayout';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import { bilt } from '@/lib/bilt';
const pageSize = 15;
export default function Home() {
  const session = useSession();
  const user = session?.user;
  const id = user?.id;
  const defaultName = String(user?.user_metadata.name || 'عضو واصله').slice(0, 80);
  const [profile, setProfile] = useState<{
    id: string;
    name: string;
    avatar_path: string | null;
  }>();
  const currentProfile = profile?.id === id ? profile : undefined;
  const name = currentProfile?.name ?? defaultName;
  const { width } = useWindowDimensions();
  const desktop = width >= 1050;
  const web = Platform.OS === 'web';
  const pageWidth = Math.min(width, 1640);
  const leftWidth = desktop ? Math.round(pageWidth * 0.15) : 0;
  const rightWidth = desktop ? Math.round(pageWidth * 0.21) : 0;
  const mainWidth = pageWidth - leftWidth - (desktop ? 36 : 24);
  const input = useRef<InputRef>(null);
  const list = useRef<FlatList<FeedRow>>(null);
  useFocusEffect(
    useCallback(() => {
      if (!id) return undefined;
      let active = true;
      void bilt
        .from('profiles')
        .select('id,name,avatar_path')
        .eq('id', id)
        .maybeSingle()
        .then(({ data, error }) => {
          if (active && !error) setProfile(data ?? undefined);
        });
      return () => {
        active = false;
      };
    }, [id]),
  );
  const { post, compose: composeParam } = useLocalSearchParams<{
    post?: string;
    compose?: string;
  }>();
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [more, setMore] = useState(false);
  const [paging, setPaging] = useState(false);
  const [posts, S] = useState<FeedRow[]>([]),
    [body, T] = useState(''),
    [feedError, E] = useState(''),
    [busy, B] = useState(false),
    [loading, L] = useState(true);
  const refresh = useCallback(
    async (cursor?: FeedRow) => {
      if (!id) return;
      if (cursor) setPaging(true);
      else L(true);
      let query = bilt
        .from('posts')
        .select('*,profiles:profiles!posts_owner_id_fkey(name,avatar_path),likes(owner_id)')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(pageSize + 1);
      if (post) query = query.eq('id', post);
      if (cursor)
        query = query.or(
          `created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`,
        );
      const { data, error } = await query;
      if (data) {
        const page = data.slice(0, pageSize);
        S((current) =>
          cursor
            ? [
                ...current,
                ...page.filter((row) => !current.some((existing) => existing.id === row.id)),
              ]
            : page,
        );
        setMore(data.length > pageSize);
      } else if (!cursor) S([]);
      E(error?.message ?? '');
      L(false);
      setPaging(false);
    },
    [id, post],
  );
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  const [publishError, setPublishError] = useState('');
  const [annotation, setAnnotation] = useState<'feeling' | 'place'>();
  const [feeling, setFeeling] = useState('');
  const [place, setPlace] = useState('');
  const postBody = [
    body.trim(),
    feeling.trim() && `المشاعر والنشاط: ${feeling.trim()}`,
    place.trim() && `الموقع: ${place.trim()}`,
  ]
    .filter(Boolean)
    .join('\n');
  function editAnnotation(kind: 'feeling' | 'place') {
    if (!session) authenticate('login');
    else setAnnotation((current) => (current === kind ? undefined : kind));
  }
  async function pick(kind: 'images' | 'videos') {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: [kind],
        base64: Platform.OS !== 'web' && kind === 'images',
      });
      if (!result.canceled) {
        setAsset(result.assets[0]);
        setPublishError('');
      }
    } catch {
      setPublishError('تعذر فتح مكتبة الوسائط');
    }
  }
  async function publish() {
    if (!id || busy || (!postBody && !asset)) return;
    if (postBody.length > 3000) {
      setPublishError('اختصر المنشور إلى ٣٠٠٠ حرف أو أقل.');
      return;
    }
    B(true);
    setPublishError('');
    const bucket = bilt.storage.from('feed-attachments');
    let path: string | null = null;
    try {
      const profileResult = await bilt
        .from('profiles')
        .upsert({ id, name }, { ignoreDuplicates: true });
      if (profileResult.error) throw new Error(profileResult.error.message);
      if (asset) {
        const nativePhoto = Platform.OS !== 'web' && asset.type !== 'video';
        const encoded = nativePhoto ? asset.base64 : null;
        if (nativePhoto && !encoded) throw new Error('تعذرت قراءة الصورة. اخترها مرة أخرى.');
        const mime = encoded
          ? encoded.startsWith('iVBORw0KGgo')
            ? 'image/png'
            : encoded.startsWith('/9j/')
              ? 'image/jpeg'
              : /^UklGR.{6}XRUJQ/.test(encoded)
                ? 'image/webp'
                : 'application/octet-stream'
          : (asset.mimeType ?? (asset.type === 'video' ? 'video/mp4' : 'image/jpeg'));
        if (
          !['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime'].includes(mime)
        )
          throw new Error('اختر صورة JPEG أو PNG أو WebP، أو فيديو MP4 أو MOV.');
        if (
          encoded &&
          Math.floor((encoded.length * 3) / 4) -
            (encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0) >
            26214400
        )
          throw new Error('الحد الأقصى للمرفق 25 ميغابايت.');
        const file = encoded
          ? decode(encoded)
          : (asset.file ?? (await (await fetch(asset.uri)).arrayBuffer()));
        if ((file instanceof ArrayBuffer ? file.byteLength : file.size) > 26214400)
          throw new Error('الحد الأقصى للمرفق 25 ميغابايت.');
        const key = `${id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${mime.split('/')[1]}`;
        const upload = await bucket.upload(key, file, { contentType: mime });
        if (upload.error) throw new Error(upload.error.message);
        path = key;
      }
      const result = await bilt.from('posts').insert({
        owner_id: id,
        body: postBody,
        attachment_path: path,
        attachment_kind: asset ? (asset.type === 'video' ? 'video' : 'photo') : null,
      });
      if (result.error) throw new Error(result.error.message);
      path = null;
      T('');
      setFeeling('');
      setPlace('');
      setAnnotation(undefined);
      setAsset(null);
      await refresh();
    } catch (err) {
      if (path) await bucket.remove([path]);
      setPublishError(err instanceof Error ? err.message : 'تعذر النشر');
    } finally {
      B(false);
    }
  }
  const authenticate = (mode: 'login' | 'register') =>
    router.push({ pathname: '/auth', params: { mode, ...(post ? { post } : {}) } });
  function goHome() {
    if (post) router.replace('/');
    else {
      list.current?.scrollToOffset({ offset: 0, animated: false });
      void refresh();
    }
  }
  function compose() {
    if (!session) authenticate('login');
    else if (post) router.replace({ pathname: '/', params: { compose: '1' } });
    else {
      list.current?.scrollToOffset({ offset: 0, animated: false });
      input.current?.focus();
    }
  }
  const side = (
    <>
      <HomeSuggestions key={id ?? 'guest'} id={id} name={name} />
      {session === null && <HomeInvitation />}
    </>
  );
  const composer =
    session === undefined ? (
      <HomeCard>
        <Loading />
      </HomeCard>
    ) : (
      <HomeCard>
        {post ? (
          <HomeControl label="كل المنشورات" tone="blue" onPress={goHome} />
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <PressableFeedback
                accessibilityRole="button"
                accessibilityLabel={session ? 'فتح الملف الشخصي' : 'تسجيل الدخول'}
                onPress={() => (session ? router.push('/profile') : authenticate('login'))}
              >
                <ProfileAvatar path={currentProfile?.avatar_path} size={desktop ? 57 : 36} />
              </PressableFeedback>
              {session ? (
                <Input
                  ref={input}
                  value={body}
                  onChangeText={T}
                  maxLength={3000}
                  multiline
                  autoFocus={composeParam === '1'}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    minHeight: 48,
                    textAlign: 'right',
                    backgroundColor: homeColor.tint,
                    borderRadius: 16,
                  }}
                  placeholder="ما الذي يدور في ذهنك؟"
                  accessibilityLabel="نص المنشور"
                />
              ) : (
                <HomeControl
                  label="ما الذي يدور في ذهنك؟"
                  filled="tint"
                  tone="muted"
                  size={width < 370 ? 11 : 14}
                  style={{ flex: 1, paddingHorizontal: 4, justifyContent: 'flex-start' }}
                  onPress={() => authenticate('login')}
                />
              )}
              <HomeControl
                icon={desktop ? SquarePen : undefined}
                label={busy ? 'جارٍ النشر…' : 'نشر'}
                filled="blue"
                tone="paper"
                disabled={Boolean(session) && (busy || (!postBody && !asset))}
                onPress={() => (session ? void publish() : authenticate('login'))}
              />
            </View>
            <View
              style={{
                flexDirection: 'row-reverse',
                flexWrap: 'wrap',
                justifyContent: 'space-evenly',
                borderTopWidth: 1,
                borderTopColor: homeColor.line,
              }}
            >
              <HomeControl
                label="موقع"
                icon={MapPin}
                iconTone="video"
                size={desktop ? 14 : 12}
                style={desktop ? undefined : { width: '50%' }}
                disabled={busy}
                selected={annotation === 'place'}
                onPress={() => editAnnotation('place')}
              />
              <HomeControl
                label="مشاعر ونشاطات"
                icon={Smile}
                iconTone="blue"
                size={desktop ? 14 : 12}
                style={desktop ? undefined : { width: '50%' }}
                disabled={busy}
                selected={annotation === 'feeling'}
                onPress={() => editAnnotation('feeling')}
              />
              <HomeControl
                label="إضافة صورة"
                icon={ImageIcon}
                iconTone="photo"
                style={desktop ? undefined : { width: '50%' }}
                disabled={busy}
                onPress={() => (session ? void pick('images') : authenticate('login'))}
              />
              <HomeControl
                label="إضافة فيديو"
                icon={Video}
                iconTone="video"
                style={desktop ? undefined : { width: '50%' }}
                disabled={busy}
                onPress={() => (session ? void pick('videos') : authenticate('login'))}
              />
            </View>
            {annotation && session && (
              <Input
                key={annotation}
                value={annotation === 'place' ? place : feeling}
                onChangeText={annotation === 'place' ? setPlace : setFeeling}
                maxLength={120}
                accessibilityLabel={annotation === 'place' ? 'اسم المكان' : 'الشعور أو النشاط'}
                placeholder={annotation === 'place' ? 'اكتب اسم المكان' : 'اكتب شعورك أو نشاطك'}
                style={{ textAlign: 'right' }}
              />
            )}
            {asset && (
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <HomeLabel lines={1}>
                    {asset.fileName ?? (asset.type === 'video' ? 'فيديو مرفق' : 'صورة مرفقة')}
                  </HomeLabel>
                </View>
                <HomeControl
                  label="إزالة المرفق"
                  icon={X}
                  disabled={busy}
                  onPress={() => setAsset(null)}
                />
              </View>
            )}
            {publishError && <HomeLabel>{publishError}</HomeLabel>}
          </>
        )}
      </HomeCard>
    );
  const shown = Boolean(session) && !loading && !feedError;
  const renderFeed = (
    <FlatList
      ref={list}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 16, gap: 12 }}
      keyboardShouldPersistTaps="handled"
      data={shown ? posts : []}
      keyExtractor={(row) => row.id}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          {!desktop && !post && (
            <>
              <HomeBanner width={mainWidth} />
              <HomeShortcuts desktop={false} compose={compose} />
            </>
          )}
          {composer}
        </View>
      }
      ListEmptyComponent={
        session === null ? (
          <HomeCard>
            <HomeLabel strong size={18}>
              أهلًا بك في واصله
            </HomeLabel>
            <HomeControl
              label="تسجيل الدخول"
              filled="blue"
              tone="paper"
              onPress={() => authenticate('login')}
            />
            {post && (
              <HomeControl
                label="إنشاء حساب"
                tone="blue"
                onPress={() => authenticate('register')}
              />
            )}
          </HomeCard>
        ) : !session ? undefined : feedError ? (
          <HomeCard>
            <HomeLabel>{feedError}</HomeLabel>
            <HomeControl label="إعادة المحاولة" tone="blue" onPress={() => void refresh()} />
          </HomeCard>
        ) : loading ? (
          <HomeCard>
            <Skeleton className="h-10 rounded-lg" />
            <Skeleton className="h-20 rounded-lg" />
          </HomeCard>
        ) : (
          <HomeCard>
            <Empty text={post ? 'هذا المنشور غير متاح.' : 'اكتب أول منشور ليظهر هنا.'} />
            {!post && <HomeControl label="إنشاء منشور" tone="blue" onPress={compose} />}
          </HomeCard>
        )
      }
      renderItem={({ item }) => (
        <FeedPost
          post={item}
          userId={id ?? ''}
          changed={async () => {
            const { data, error } = await bilt
              .from('posts')
              .select('*,profiles:profiles!posts_owner_id_fkey(name,avatar_path),likes(owner_id)')
              .eq('id', item.id)
              .maybeSingle();
            if (error) throw new Error(error.message);
            S((current) =>
              current.flatMap((row) => (row.id === item.id ? (data ? [data] : []) : [row])),
            );
          }}
        />
      )}
      ListFooterComponent={
        <View style={{ gap: 12 }}>
          {shown && more && posts.length > 0 && (
            <HomeControl
              label={paging ? 'جارٍ التحميل…' : 'عرض المزيد'}
              filled="paper"
              tone="blue"
              disabled={paging}
              onPress={() => void refresh(posts[posts.length - 1])}
            />
          )}
          {!desktop && !post && side}
        </View>
      }
    />
  );
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: homeColor.ground }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {web && (
        <HomeHeader
          desktop={desktop}
          mobile={width < 800}
          name={name}
          avatar={currentProfile?.avatar_path}
          signedIn={Boolean(session)}
          onHome={goHome}
        />
      )}
      <View
        style={{
          flex: 1,
          width: pageWidth,
          alignSelf: 'center',
          paddingHorizontal: 12,
          paddingTop: 12,
          flexDirection: 'row',
          gap: 12,
        }}
      >
        {desktop && (
          <View style={{ width: leftWidth, paddingTop: 17 }}>
            <HomeShortcuts desktop compose={compose} />
          </View>
        )}
        <View style={{ flex: 1, minWidth: 0, gap: 14 }}>
          {desktop && !post && <HomeBanner width={mainWidth} />}
          <View style={{ flex: 1, flexDirection: 'row', gap: 14 }}>
            {renderFeed}
            {desktop && !post && (
              <View style={{ width: rightWidth }}>
                <ScrollView
                  contentContainerStyle={{ gap: 12, paddingBottom: 15 }}
                  showsVerticalScrollIndicator={false}
                >
                  {side}
                </ScrollView>
              </View>
            )}
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
