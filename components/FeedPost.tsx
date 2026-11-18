import { useState } from 'react';
import { Image, Linking, Platform, Share, View } from 'react-native';
import { createURL } from 'expo-linking';
import { Input } from 'heroui-native';
import { Action, Copy, Panel } from '@/components/SocialShell';
import { bilt } from '@/lib/bilt';
import type { Tables } from '@biltme/backend';

export type FeedRow = Tables<'posts'> & {
  profiles: { name: string; bio: string; city: string } | null;
  likes: { owner_id: string }[];
};
type Comment = Tables<'comments'> & { profiles: { name: string } | null };
export function FeedPost({
  post,
  userId,
  changed,
}: {
  post: FeedRow;
  userId: string;
  changed: () => Promise<void>;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [profile, setProfile] = useState(false);
  const [draft, setDraft] = useState(post.body);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [reply, setReply] = useState<Comment | null>(null);
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const liked = post.likes.some((like) => like.owner_id === userId);
  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إكمال العملية');
    } finally {
      setBusy(false);
    }
  }
  async function loadComments() {
    const { data, error } = await bilt
      .from('comments')
      .select('*, profiles(name)')
      .eq('post_id', post.id)
      .order('created_at')
      .order('id');
    if (error) throw new Error(error.message);
    setComments(data);
  }
  return (
    <Panel>
      <Action
        secondary
        label={post.profiles?.name ?? 'عضو واصله'}
        onPress={() => setProfile(!profile)}
      />
      {profile && post.profiles && (
        <>
          <Copy>{post.profiles.bio}</Copy>
          <Copy>{post.profiles.city}</Copy>
        </>
      )}
      <Copy>{new Date(post.created_at).toLocaleString('ar')}</Copy>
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
      {post.attachment_path &&
        (url && post.attachment_kind === 'photo' ? (
          <Image
            source={{ uri: url }}
            accessibilityLabel="صورة المنشور"
            style={{ width: '100%', height: 240 }}
            resizeMode="contain"
          />
        ) : (
          <Action
            secondary
            disabled={busy}
            label={post.attachment_kind === 'video' ? 'تشغيل الفيديو' : 'عرض الصورة'}
            onPress={() =>
              void run(async () => {
                const { data, error } = await bilt.storage
                  .from('feed-attachments')
                  .createSignedUrl(post.attachment_path ?? '', 60);
                if (error) throw new Error(error.message);
                if (post.attachment_kind === 'video') await Linking.openURL(data.signedUrl);
                else setUrl(data.signedUrl);
              })
            }
          />
        ))}
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
        <Action
          secondary
          disabled={busy}
          label={`${liked ? 'إلغاء الإعجاب' : 'إعجاب'} (${post.likes.length})`}
          onPress={() =>
            void run(async () => {
              const result = liked
                ? await bilt.from('likes').delete().eq('post_id', post.id).eq('owner_id', userId)
                : await bilt.from('likes').insert({ post_id: post.id, owner_id: userId });
              if (result.error) throw new Error(result.error.message);
              await changed();
            })
          }
        />
        <Action
          secondary
          disabled={busy}
          label={comments ? 'إخفاء التعليقات' : 'التعليقات'}
          onPress={() => (comments ? setComments(null) : void run(loadComments))}
        />
        <Action
          secondary
          disabled={busy}
          label="مشاركة"
          onPress={() =>
            void run(async () => {
              const message = createURL('/', { queryParams: { post: post.id } });
              if (Platform.OS === 'web') await navigator.clipboard.writeText(message);
              else await Share.share({ message });
            })
          }
        />
      </View>
      {post.owner_id === userId && (
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
          <Action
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
            <Action secondary disabled={busy} label="إلغاء" onPress={() => setEditing(false)} />
          )}
          <Action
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
            <Action secondary disabled={busy} label="تراجع" onPress={() => setConfirm(false)} />
          )}
        </View>
      )}
      {comments && (
        <>
          {!comments.length && <Copy>اكتب أول تعليق.</Copy>}
          {comments.map((comment) => (
            <View key={comment.id} style={{ paddingRight: comment.parent_id ? 16 : 0 }}>
              <Copy>
                {comment.profiles?.name ?? 'عضو واصله'} ·{' '}
                {new Date(comment.created_at).toLocaleString('ar')}
              </Copy>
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
                await loadComments();
              })
            }
          />
        </>
      )}
      {error && <Copy>{error}</Copy>}
    </Panel>
  );
}
