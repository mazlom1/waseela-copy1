import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Linking, Platform, Share, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Pressable } from 'react-native';

import { Dialog, Input } from 'heroui-native';
import * as Haptics from 'expo-haptics';
import { Action, Copy } from '@/components/SocialShell';
import { bilt } from '@/lib/bilt';
import type { FeedRow } from '@/lib/feedPost';
import type { Tables } from '@biltme/backend';
import { PostReactionBar, type Reaction } from './PostReactionBar';
import { ProfileAvatar } from './ProfileAvatar';
import { HomeCard, HomeControl, HomeLabel, homeColor } from './HomeLayout';
import { Bookmark } from 'lucide-react-native';
import { readSavedPosts, toggleSavedPost } from '@/lib/savedPosts';
type Comment = Tables<'comments'> & { profiles: FeedRow['profiles'] };
export function FeedPost({
  post,
  userId,
  changed,
  onSaveChanged,
}: {
  post: FeedRow;
  userId: string;
  changed: () => Promise<void>;
  onSaveChanged?: () => void;
}) {
  const [actionError, setError] = useState('');
  const [saved, setSaved] = useState<boolean>();
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void readSavedPosts(userId)
        .then((ids) => {
          if (active) setSaved(ids.includes(post.id));
        })
        .catch(() => {
          if (active) setSaved(false);
        });
      return () => {
        active = false;
      };
    }, [userId, post.id]),
  );
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const profileHref = { pathname: '/member', params: { id: post.owner_id } } as const;
  const [draft, setDraft] = useState(post.body);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [reply, setReply] = useState<Comment | null>(null);
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [photoError, setPhotoError] = useState(false);
  const [photoAttempt, setPhotoAttempt] = useState(0);
  const { photoDiagnostic } = useLocalSearchParams<{ photoDiagnostic?: string }>();
  const diagnostics =
    photoDiagnostic === '1' ||
    (typeof window !== 'undefined' &&
      new URLSearchParams(window.location?.search ?? '').get('photoDiagnostic') === '1');
  const [photoLog, setPhotoLog] = useState<{ id: number; line: string }[]>([]);
  const nextPhotoLogId = useRef(0);
  const reportPhoto = useCallback(
    (
      stage: string,
      details?: { status?: number | null; contentType?: string | null; reason?: string },
    ) => {
      console.info(`[feed-photo] ${stage}`, ...(details ? [details] : []));
      if (diagnostics) {
        const line = `[feed-photo] ${stage}${details ? ` ${JSON.stringify(details)}` : ''}`;
        const id = nextPhotoLogId.current++;
        setPhotoLog((previous) => [...previous.slice(-7), { id, line }]);
      }
    },
    [diagnostics],
  );
  const photoPath = post.attachment_kind === 'photo' ? post.attachment_path : null;
  useEffect(() => {
    if (!photoPath) return undefined;
    let active = true;
    async function downloadPhoto(path: string) {
      const { data, error } = await bilt.storage.from('feed-attachments').download(path);
      if (error) {
        reportPhoto('authenticated download failed', {
          status: 'status' in error ? Number(error.status) || null : null,
        });
        if (active) setPhotoError(true);
        return;
      }
      const reader = new FileReader();
      reader.addEventListener(
        'error',
        () => {
          reportPhoto('image decoding failed');
          if (active) setPhotoError(true);
        },
        { once: true },
      );
      reader.addEventListener(
        'load',
        () => {
          if (!active) return;
          if (typeof reader.result === 'string') setUrl(reader.result);
          else setPhotoError(true);
        },
        { once: true },
      );
      reader.readAsDataURL(data);
    }
    async function loadPhoto(path: string) {
      try {
        if (photoAttempt % 2 === 1) {
          await downloadPhoto(path);
          return;
        }
        const { data, error: signingError } = await bilt.storage
          .from('feed-attachments')
          .createSignedUrl(path, 300);
        if (signingError) {
          reportPhoto('signing failed', {
            status: 'status' in signingError ? Number(signingError.status) || null : null,
            reason:
              signingError.name === 'StorageApiError'
                ? 'storage-api-error'
                : 'storage-request-failed',
          });
          if (active) setPhotoError(true);
          return;
        }
        if (!data.signedUrl) {
          reportPhoto('signing failed', { reason: 'missing-signed-url' });
          if (active) setPhotoError(true);
          return;
        }
        reportPhoto('signing succeeded');
        if (active) setUrl(data.signedUrl);
      } catch {
        reportPhoto('signing failed', { reason: 'unexpected-exception' });
        if (active) setPhotoError(true);
      }
    }
    void loadPhoto(photoPath);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react/exhaustive-effect-dependencies -- Retrying must re-sign the same path.
  }, [photoPath, photoAttempt, reportPhoto]);
  const currentReaction = post.likes.find((like) => like.owner_id === userId)?.reaction;
  const selected =
    currentReaction === 'like' || currentReaction === 'love' ? currentReaction : undefined;
  const [shareOpen, setShareOpen] = useState(false);
  const postLink = `https://9eb7fefd-14de-4c48-a02f-d697207a9102.web.bilt.me/?post=${encodeURIComponent(post.id)}`;
  const shareText = 'شاهد هذا المنشور على واصله';
  const shareMessage = `${shareText}\n${postLink}`;
  const canWebShare =
    Platform.OS === 'web' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function';
  async function recordShare() {
    const { error } = await bilt.rpc('record_post_share', { target_post: post.id });
    if (error) throw new Error(error.message);
    await changed();
  }
  function openShare() {
    if (Platform.OS === 'web') {
      setShareOpen(true);
      return;
    }
    void run(async () => {
      const result = await Share.share({ message: shareMessage });
      // Android reports sharedAction when presenting the chooser, even on dismissal.
      if (Platform.OS === 'ios' && result.action === Share.sharedAction) await recordShare();
    });
  }
  function shareOnWeb() {
    void run(async () => {
      try {
        await navigator.share({ text: shareText, url: postLink });
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
        throw new Error('تعذرت المشاركة. يمكنك نسخ رابط المنشور.', { cause: error });
      }
      setShareOpen(false);
      await recordShare();
    });
  }
  function copyShareLink() {
    void run(async () => {
      try {
        await navigator.clipboard.writeText(postLink);
        window.alert('تم نسخ رابط المنشور.');
      } catch {
        window.prompt('انسخ رابط المنشور:', postLink);
      }
      setShareOpen(false);
    });
  }
  function react(reaction: Reaction) {
    void run(async () => {
      const key = { post_id: post.id, owner_id: userId };
      const result =
        selected === reaction
          ? await bilt.from('likes').delete().match(key)
          : selected
            ? await bilt.from('likes').update({ reaction }).match(key)
            : await bilt.from('likes').insert({ ...key, reaction });
      if (result.error) throw new Error(result.error.message);
      await changed();
      void Haptics.selectionAsync();
    });
  }
  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إكمال العملية');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setBusy(false);
    }
  }
  async function loadComments() {
    const { data, error } = await bilt
      .from('comments')
      .select('*, profiles(name,avatar_path)')
      .eq('post_id', post.id)
      .order('created_at')
      .order('id');
    if (error) throw new Error(error.message);
    setComments(data);
  }
  return (
    <HomeCard>
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="فتح الملف الشخصي"
          onPress={() => router.push(profileHref)}
          style={{ borderColor: homeColor.blue, borderWidth: 1, borderRadius: 25 }}
        >
          <ProfileAvatar path={post.profiles?.avatar_path} size={48} />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}>
          <HomeControl
            label={post.profiles?.name ?? 'عضو واصله'}
            style={{ minHeight: 31, paddingHorizontal: 0 }}
            size={16}
            onPress={() => router.push(profileHref)}
          />
          <HomeLabel tone="muted" size={12}>
            {new Date(post.created_at).toLocaleString('ar')}
          </HomeLabel>
        </View>
        <HomeControl
          label={saved ? 'إزالة الحفظ' : 'حفظ'}
          icon={Bookmark}
          size={12}
          tone="blue"
          disabled={busy || saved === undefined}
          onPress={() =>
            void run(async () => {
              const next = await toggleSavedPost(userId, post.id);
              setSaved(next);
              onSaveChanged?.();
            })
          }
        />
      </View>
      {editing ? (
        <Input
          multiline
          value={draft}
          onChangeText={setDraft}
          maxLength={3000}
          accessibilityLabel="تعديل المنشور"
        />
      ) : (
        <Copy>{post.body}</Copy>
      )}
      {diagnostics &&
        Boolean(photoPath) &&
        (photoLog.length ? (
          photoLog.map(({ id, line }) => <Copy key={id}>{line}</Copy>)
        ) : (
          <Copy>[feed-photo] waiting for image</Copy>
        ))}
      {Boolean(photoPath) && photoError && (
        <>
          <Copy>تعذر تحميل صورة المنشور.</Copy>
          <Action
            secondary
            label="إعادة المحاولة"
            onPress={() => {
              setUrl('');
              setPhotoError(false);
              setPhotoAttempt((attempt) => attempt + 1);
            }}
          />
        </>
      )}
      {Boolean(photoPath) && Boolean(url) && !photoError && (
        <Image
          source={{ uri: url }}
          accessibilityLabel="صورة المنشور"
          style={{ width: '100%', height: 240 }}
          resizeMode="contain"
          onLoad={() => reportPhoto('image rendered')}
          onError={() => {
            setPhotoError(true);
            reportPhoto('image render failed');
            if (photoAttempt === 0) {
              setUrl('');
              setPhotoError(false);
              setPhotoAttempt(1);
            }
            if (!diagnostics || !url.startsWith('https://')) return;
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 10000);
            void fetch(url, { signal: controller.signal, credentials: 'omit' })
              .then((response) => {
                const mime = response.headers.get('content-type')?.split(';')[0]?.trim();
                reportPhoto('diagnostic GET', {
                  status: response.status,
                  contentType: mime && /^[\w.+-]+\/[\w.+-]+$/.test(mime) ? mime : null,
                  reason: response.ok ? 'http-ok-image-render-failed' : 'http-error',
                });
                controller.abort();
              })
              .catch(() => {
                reportPhoto('diagnostic GET failed', {
                  reason: controller.signal.aborted ? 'timeout' : 'network-or-browser-block',
                });
              })
              .finally(() => clearTimeout(timeout));
          }}
        />
      )}
      {Boolean(post.attachment_path) && post.attachment_kind === 'video' && (
        <Action
          secondary
          disabled={busy}
          label="تشغيل الفيديو"
          onPress={() =>
            void run(async () => {
              const { data, error } = await bilt.storage
                .from('feed-attachments')
                .createSignedUrl(post.attachment_path ?? '', 60);
              if (error) throw new Error(error.message);
              await Linking.openURL(data.signedUrl);
            })
          }
        />
      )}
      {post.owner_id === userId && (
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 4 }}>
          <Action
            compact
            secondary
            disabled={busy || (editing && !draft.trim() && !post.attachment_path)}
            label={editing ? 'حفظ' : 'تعديل'}
            onPress={() => {
              if (!editing) {
                setDraft(post.body);
                setEditing(true);
                return;
              }
              void run(async () => {
                const { error } = await bilt
                  .from('posts')
                  .update({ body: draft.trim() })
                  .eq('id', post.id)
                  .eq('owner_id', userId);
                if (error) throw new Error(error.message);
                setEditing(false);
                await changed();
              });
            }}
          />
          {editing && (
            <Action
              compact
              secondary
              disabled={busy}
              label="إلغاء"
              onPress={() => setEditing(false)}
            />
          )}
          <Action
            compact
            secondary
            disabled={busy}
            label={confirm ? 'تأكيد الحذف' : 'حذف'}
            onPress={() => {
              if (!confirm) {
                setConfirm(true);
                return;
              }
              void run(async () => {
                const { error } = await bilt
                  .from('posts')
                  .delete()
                  .eq('id', post.id)
                  .eq('owner_id', userId);
                if (error) throw new Error(error.message);
                if (post.attachment_path) {
                  const result = await bilt.storage
                    .from('feed-attachments')
                    .remove([post.attachment_path]);
                  if (result.error) {
                    await changed();
                    throw new Error(result.error.message);
                  }
                }
                await changed();
              });
            }}
          />
          {confirm && (
            <Action
              compact
              secondary
              disabled={busy}
              label="تراجع"
              onPress={() => setConfirm(false)}
            />
          )}
        </View>
      )}
      <PostReactionBar
        selected={selected}
        likes={post.likes.filter(({ reaction }) => reaction === 'like').length}
        loves={post.likes.filter(({ reaction }) => reaction === 'love').length}
        shares={post.post_shares.length}
        comments={post.comments.length}
        busy={busy}
        commentsOpen={comments !== null}
        onReact={react}
        onComments={() => (comments ? setComments(null) : void run(loadComments))}
        onShare={openShare}
      />
      {Platform.OS === 'web' && shareOpen && (
        <Dialog isOpen={shareOpen} onOpenChange={setShareOpen}>
          <Dialog.Portal>
            <Dialog.Overlay />
            <Dialog.Content>
              <Dialog.Title style={{ textAlign: 'right' }}>مشاركة المنشور</Dialog.Title>
              <View style={{ gap: 8 }}>
                {canWebShare && (
                  <Action label="مشاركة عبر تطبيق" disabled={busy} onPress={shareOnWeb} />
                )}
                <Action
                  secondary={canWebShare}
                  label="نسخ الرابط"
                  disabled={busy}
                  onPress={copyShareLink}
                />
                <Action secondary label="إغلاق" onPress={() => setShareOpen(false)} />
                {Boolean(actionError) && <Copy>{actionError}</Copy>}
              </View>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog>
      )}
      {comments && (
        <>
          {!comments.length && <Copy>اكتب أول تعليق.</Copy>}
          {comments.map((comment) => (
            <View key={comment.id} style={{ paddingRight: comment.parent_id ? 16 : 0 }}>
              <View className="flex-row items-center gap-2">
                <ProfileAvatar path={comment.profiles?.avatar_path} size={28} />
                <Copy>
                  {comment.profiles?.name ?? 'عضو واصله'} ·{' '}
                  {new Date(comment.created_at).toLocaleString('ar')}
                </Copy>
              </View>
              {comment.parent_id && (
                <Copy>
                  رد على{' '}
                  {comments.find((item) => item.id === comment.parent_id)?.profiles?.name ??
                    'تعليق'}
                </Copy>
              )}
              <Copy>{comment.body}</Copy>
              <Action secondary disabled={busy} label="رد" onPress={() => setReply(comment)} />
            </View>
          ))}
          {reply && <Action secondary label="إلغاء الرد" onPress={() => setReply(null)} />}
          <Input
            value={text}
            maxLength={2000}
            onChangeText={setText}
            placeholder={reply ? 'اكتب ردًا' : 'اكتب تعليقًا'}
            accessibilityLabel="نص التعليق"
          />
          <Action
            disabled={busy || !text.trim()}
            label={busy ? 'جارٍ الإرسال…' : 'إرسال'}
            onPress={() =>
              void run(async () => {
                const { error } = await bilt.from('comments').insert({
                  post_id: post.id,
                  owner_id: userId,
                  body: text.trim(),
                  parent_id: reply?.id,
                });
                if (error) throw new Error(error.message);
                setText('');
                setReply(null);
                await Promise.all([loadComments(), changed()]);
              })
            }
          />
        </>
      )}
      {Boolean(actionError) && <Copy>{actionError}</Copy>}
    </HomeCard>
  );
}
