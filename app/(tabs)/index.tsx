import { useCallback, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { FeedPost, type FeedRow } from '@/components/FeedPost';
import { Input } from 'heroui-native';
import { Platform, View } from 'react-native';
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
const pageSize = 15;
export default function Home() {
  const session = useSession();
  const user = session?.user;
  const id = user?.id;
  const name = String(user?.user_metadata.name || 'عضو واصله').slice(0, 80);
  const { post } = useLocalSearchParams<{ post?: string }>();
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
  async function pick() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        base64: Platform.OS !== 'web',
      });
      if (!result.canceled) {
        setAsset(result.assets[0]);
        E('');
      }
    } catch {
      E('تعذر فتح مكتبة الصور');
    }
  }
  async function publish() {
    if (!id || busy || (!body.trim() && !asset)) return;
    B(true);
    E('');
    const bucket = bilt.storage.from('feed-attachments');
    let path: string | null = null;
    try {
      const profile = await bilt.from('profiles').upsert({ id, name }, { ignoreDuplicates: true });
      if (profile.error) throw new Error(profile.error.message);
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
        body: body.trim(),
        attachment_path: path,
        attachment_kind: asset ? (asset.type === 'video' ? 'video' : 'photo') : null,
      });
      if (result.error) throw new Error(result.error.message);
      path = null;
      T('');
      setAsset(null);
      await refresh();
    } catch (err) {
      if (path) await bucket.remove([path]);
      E(err instanceof Error ? err.message : 'تعذر النشر');
    } finally {
      B(false);
    }
  }
  return (
    <Shell>
      <Brand />
      {session === undefined ? (
        <Loading />
      ) : session ? (
        <>
          {post ? (
            <Action secondary label="كل المنشورات" onPress={() => router.replace('/')} />
          ) : (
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
                secondary
                disabled={busy}
                label={asset ? 'تغيير المرفق' : 'إضافة صورة أو فيديو'}
                onPress={() => void pick()}
              />
              {asset && (
                <>
                  <Copy>{asset.fileName ?? (asset.type === 'video' ? 'فيديو' : 'صورة')}</Copy>
                  <Action
                    secondary
                    disabled={busy}
                    label="إزالة المرفق"
                    onPress={() => setAsset(null)}
                  />
                </>
              )}
              <Action
                label={busy ? 'جارٍ النشر…' : 'نشر'}
                disabled={busy || (!body.trim() && !asset)}
                onPress={() => void publish()}
              />
            </Panel>
          )}
          {feedError ? (
            <Panel>
              <Copy>{feedError}</Copy>
              <Action label="إعادة المحاولة" onPress={() => void refresh()} />
            </Panel>
          ) : loading ? (
            <Loading />
          ) : posts.length ? (
            posts.map((row) => (
              <FeedPost
                key={row.id}
                post={row}
                userId={session.user.id}
                changed={async () => {
                  const { data, error } = await bilt
                    .from('posts')
                    .select(
                      '*,profiles:profiles!posts_owner_id_fkey(name,avatar_path),likes(owner_id)',
                    )
                    .eq('id', row.id)
                    .maybeSingle();
                  if (error) throw new Error(error.message);
                  S((current) =>
                    current.flatMap((item) => (item.id === row.id ? (data ? [data] : []) : [item])),
                  );
                }}
              />
            ))
          ) : (
            <Panel>
              <Empty text={post ? 'هذا المنشور غير متاح.' : 'اكتب أول منشور ليظهر هنا.'} />
            </Panel>
          )}
          {!loading && !feedError && more && posts.length > 0 && (
            <Action
              secondary
              disabled={paging}
              label={paging ? 'جارٍ التحميل…' : 'عرض المزيد'}
              onPress={() => void refresh(posts[posts.length - 1])}
            />
          )}
        </>
      ) : (
        <Panel>
          <Copy large>أهلاً بك في واصله</Copy>
          <Action
            label="تسجيل الدخول"
            onPress={() =>
              router.push({
                pathname: '/auth',
                params: { mode: 'login', ...(post ? { post } : {}) },
              })
            }
          />
          <Action
            secondary
            label="إنشاء حساب"
            onPress={() =>
              router.push({
                pathname: '/auth',
                params: { mode: 'register', ...(post ? { post } : {}) },
              })
            }
          />
        </Panel>
      )}
      <Panel>
        <Copy large>اختصارات</Copy>
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
          {Object.keys(sections)
            .filter((key): key is Section => Object.hasOwn(sections, key))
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
