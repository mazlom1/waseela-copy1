import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Input } from 'heroui-native';
import * as Haptics from 'expo-haptics';
import type { Tables } from '@biltme/backend';
import { Action, Copy, Empty, Loading, Panel, Shell, useSession } from '@/components/SocialShell';
import { MemberLink } from '@/components/MemberLink';
import { bilt } from '@/lib/bilt';
import { databaseMessage, loadMember, profilePageSize, validMemberId } from '@/lib/member';
import { goBackOrReplace } from '@/lib/navigation';

const inbox = { pathname: '/section', params: { section: 'messages' } } as const;
type Message = Pick<Tables<'messages'>, 'id' | 'body' | 'sender_id' | 'created_at'>;
type Peer = NonNullable<Awaited<ReturnType<typeof loadMember>>['data']>;

export default function Conversation() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const session = useSession();
  return <>
    <Stack.Screen options={{ title: 'المحادثة', headerRight: router.canGoBack() ? undefined : () => <Action secondary label="رجوع" onPress={() => goBackOrReplace(inbox)} /> }} />
    {!validMemberId(id) || session?.user.id === id ? <Shell><Empty text="المحادثة غير متاحة." /></Shell>
      : session === undefined ? <Shell><Loading /></Shell>
      : !session ? <Shell><Empty text="سجّل الدخول لعرض المحادثة." /><Action label="تسجيل الدخول" onPress={() => router.push('/auth')} /></Shell>
      : <Chat key={`${session.user.id}:${id}`} viewer={session.user.id} id={id} />}
  </>;
}

function Chat({ viewer, id }: { viewer: string; id: string }) {
  const [peer, setPeer] = useState<Peer | null>();
  const [rows, setRows] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [paging, setPaging] = useState(false);
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [sendError, setSendError] = useState('');
  const list = useRef<FlatList<Message>>(null);
  const serial = useRef(0);
  const load = useCallback(async (cursor?: Message) => {
    const ticket = ++serial.current;
    if (cursor) setPaging(true);
    setLoadError('');
    try {
      const pair = `or(and(sender_id.eq.${viewer},recipient_id.eq.${id}),and(sender_id.eq.${id},recipient_id.eq.${viewer}))`;
      const scope = cursor
        ? `and(${pair},or(created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})))`
        : pair;
      const query = bilt.from('messages').select('id,body,sender_id,created_at')
        .or(scope).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(profilePageSize + 1);
      const [messages, member] = await Promise.all([query, cursor ? null : loadMember(id)]);
      if (messages.error || member?.error) throw messages.error ?? member?.error;
      if (ticket !== serial.current) return;
      if (member) setPeer(member.data);
      const page = messages.data.slice(0, profilePageSize);
      setMore(messages.data.length > profilePageSize);
      setRows((current) => cursor ? [...current, ...page.filter((item) => !current.some((row) => item.id === row.id))] : page);
    } catch (error) {
      if (ticket !== serial.current) return;
      setLoadError(`تعذّر تحميل المحادثة. ${databaseMessage(error)}`);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      if (ticket === serial.current) { setLoading(false); setPaging(false); }
    }
  }, [id, viewer]);
  useFocusEffect(useCallback(() => {
    void load();
    return () => { serial.current++; };
  }, [load]));

  async function send() {
    const body = draft.trim();
    if (!peer?.visible || !body || sending) return;
    setSending(true);
    setSendError('');
    const { error } = await bilt.from('messages').insert({ sender_id: viewer, recipient_id: id, body });
    if (error) {
      setSendError(`تعذّر إرسال الرسالة. ${error.message}`);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } else {
      setDraft('');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await load();
      list.current?.scrollToOffset({ offset: 0, animated: false });
    }
    setSending(false);
  }

  if (loading) return <Shell><Loading /></Shell>;
  if (!peer && !loadError) return <Shell><Empty text="المحادثة غير متاحة." /></Shell>;
  return <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={styles.column}>
      {peer && <Panel><MemberLink id={id} name={peer.name ?? 'عضو واصله'} avatar={peer.avatar_path} size={38} /></Panel>}
      {!!loadError && <Panel><Copy>{loadError}</Copy><Action secondary label="إعادة المحاولة" onPress={() => void load()} /></Panel>}
      <FlatList
        ref={list}
        inverted={rows.length > 0}
        style={{ flex: 1 }}
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.history}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={!loadError ? <Empty text={peer?.visible ? 'ابدأ المحادثة برسالة.' : 'لا توجد رسائل بعد.'} /> : undefined}
        ListFooterComponent={more ? <Action secondary label={paging ? 'جارٍ التحميل…' : 'رسائل أقدم'} disabled={paging} onPress={() => void load(rows[rows.length - 1])} /> : undefined}
        renderItem={({ item }) => <View style={[styles.bubble, item.sender_id === viewer ? styles.outgoing : styles.incoming]}>
          <Copy>{item.body}</Copy>
          <Copy>{new Date(item.created_at).toLocaleString('ar')}</Copy>
        </View>}
      />
      {!!sendError && <Copy>{sendError}</Copy>}
      {peer?.visible ? <View style={styles.composer}>
        <Input value={draft} onChangeText={setDraft} maxLength={2000} editable={!sending} multiline placeholder="اكتب رسالة" accessibilityLabel="نص الرسالة" style={styles.input} />
        <Action label={sending ? 'جارٍ الإرسال…' : 'إرسال'} disabled={sending || !draft.trim()} onPress={() => void send()} />
      </View> : peer && <Copy>لا يمكنك إرسال رسائل لهذا الحساب حالياً.</Copy>}
    </View>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#edf3ff' },
  column: { flex: 1, gap: 8, width: '100%', maxWidth: 740, alignSelf: 'center', padding: 12 },
  history: { gap: 8, paddingVertical: 6 },
  bubble: { maxWidth: '86%', borderRadius: 16, padding: 10, gap: 3 },
  outgoing: { alignSelf: 'flex-end', backgroundColor: '#d7e7ff' },
  incoming: { alignSelf: 'flex-start', backgroundColor: 'white' },
  composer: { flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, minWidth: 0, minHeight: 48, maxHeight: 118, textAlign: 'right', backgroundColor: 'white' },
});
