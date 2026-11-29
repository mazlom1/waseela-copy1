import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Action, Copy, Empty, Loading, Panel } from './SocialShell';
import { MemberLink } from './MemberLink';
import { bilt } from '@/lib/bilt';
import { conversationHref, profilePageSize } from '@/lib/member';

type Thread = { id: string; name: string; avatar_path: string | null; body: string };
export function MessageInbox() {
  const [rows, setRows] = useState<Thread[]>([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const [request, setRequest] = useState({ offset: 0 });
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setError('');
    void bilt.rpc('message_threads').range(request.offset, request.offset + profilePageSize).then(({ data, error: failure }) => {
      if (!active) return;
      if (failure) {
        setError(`تعذّر تحميل الرسائل. ${failure.message}`);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } else {
        setMore(data.length > profilePageSize);
        const page = data.slice(0, profilePageSize).flatMap(({ id, name, body, avatar_path }) =>
          id && name !== null && body !== null ? [{ id, name, body, avatar_path }] : [],
        );
        setRows((current) => [...current.slice(0, request.offset), ...page]);
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [request]));
  return <FlatList
    style={{ flex: 1, backgroundColor: '#edf3ff' }}
    contentContainerStyle={{ padding: 16, width: '100%', maxWidth: 740, alignSelf: 'center', gap: 10 }}
    data={rows}
    keyExtractor={(row) => row.id}
    ListHeaderComponent={<Copy large>الرسائل الخاصة</Copy>}
    ListEmptyComponent={loading ? <Loading /> : error ? undefined : <Panel><Empty text="لا توجد رسائل بعد." /><Action label="البحث عن عضو" onPress={() => router.push({ pathname: '/section', params: { section: 'search' } })} /></Panel>}
    renderItem={({ item }) => <Panel><MemberLink id={item.id} name={item.name} avatar={item.avatar_path} size={42} /><View><Copy>{item.body.length > 110 ? `${item.body.slice(0, 110)}…` : item.body}</Copy></View><Action secondary label="فتح المحادثة" onPress={() => { setRequest({ offset: 0 }); router.push(conversationHref(item.id)); }} /></Panel>}
    ListFooterComponent={error ? <Panel><Copy>{error}</Copy><Action label="إعادة المحاولة" onPress={() => setRequest({ offset: request.offset })} /></Panel> : more ? <Action secondary label={loading ? 'جارٍ التحميل…' : 'عرض المزيد'} disabled={loading} onPress={() => setRequest({ offset: rows.length })} /> : undefined}
  />;
}
