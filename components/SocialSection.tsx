import { useCallback, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams, usePathname } from 'expo-router';
import { Action, Copy, Empty, Loading, Panel, Shell, useSession } from './SocialShell';
import { People } from './People';
import { LocalGames } from './LocalGames';
import { GroupSpace } from './GroupSpace';
import { ProfileDetails, loadProfile } from './ProfileDetails';
import { bilt } from '@/lib/bilt';
import { loadSection, sections, type Section } from '@/lib/social';
import { PostCollection } from './PostCollection';
import { MessageInbox } from './MessageInbox';
import { goBackOrReplace } from '@/lib/navigation';
const empty: Partial<Record<Section, string>> = {
  photos: 'لا توجد صور بعد.',
  videos: 'لا توجد فيديوهات بعد.',
  messages: 'لا توجد رسائل بعد.',
  notifications: 'لا توجد إشعارات بعد.',
  memories: 'لا توجد ذكريات بعد.',
  friends: 'لا يوجد أصدقاء بعد.',
  groups: 'لا توجد مجموعات بعد.',
};
export function SocialSection({ section }: { section: Section }) {
  const session = useSession();
  const directSection = usePathname() === '/section';
  const { group, create, notification } = useLocalSearchParams<{
    group?: string;
    create?: string;
    notification?: string;
  }>();
  const id = session?.user.id;
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof loadProfile>>>();
  const [rows, R] = useState<Awaited<ReturnType<typeof loadSection>>>([]),
    [error, E] = useState(''),
    [loading, L] = useState(true),
    [busy, B] = useState(false),
    [privacy, P] = useState(false);
  const refresh = useCallback(
    async (query = '') => {
      if (!id || section === 'messages') return;
      L(true);
      E('');
      try {
        if (section === 'settings') {
          const result = await bilt.from('profiles').select('private').eq('id', id).maybeSingle();
          if (result.error) throw result.error;
          P(result.data?.private ?? false);
        } else if (section === 'profile') setProfile(await loadProfile(id));
        else R(await loadSection(section, id, query));
      } catch (e) {
        E(typeof e === 'object' && e && 'message' in e ? String(e.message) : 'تعذّر تحميل الصفحة.');
      } finally {
        L(false);
      }
    },
    [id, section],
  );
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  async function toggle() {
    if (!id) return;
    B(true);
    const { error: updateError } = await bilt
      .from('profiles')
      .update({ private: !privacy })
      .eq('id', id)
      .select('id')
      .single();
    if (updateError) E(updateError.message);
    else P(!privacy);
    B(false);
  }
  const selectedNote = rows.find((row) => row.id === notification);
  if (id && section === 'messages') return <MessageInbox key={id} />;
  if (id && (section === 'photos' || section === 'videos' || section === 'memories')) {
    return <PostCollection key={`${section}:${id}`} id={id} kind={section} />;
  }
  return (
    <Shell>
      <Panel>
        <Copy large>{sections[section]}</Copy>
        {section === 'marketplace' ? (
          <Empty text="السوق غير متاح حاليًا." />
        ) : section === 'games' ? (
          <LocalGames />
        ) : section === 'help' ? (
          <Copy>
            للمساعدة في الوصول إلى حسابك، تأكد من البريد الإلكتروني وابحث عن رمز التحقق في البريد غير
            المرغوب فيه.
          </Copy>
        ) : session === undefined ? (
          <Loading />
        ) : !session ? (
          <>
            <Empty text="سجّل الدخول للوصول إلى هذه الصفحة." />
            <Action label="تسجيل الدخول" onPress={() => router.push('/auth')} />
          </>
        ) : section === 'friends' || section === 'search' ? (
          <People key={`${id}:${section}`} id={session.user.id} search={section === 'search'} />
        ) : section === 'groups' ? (
          <GroupSpace
            key={`${id}:${group ?? ''}:${create ?? ''}`}
            id={session.user.id}
            initialGroup={group}
            create={create === '1'}
          />
        ) : (
          <>
            {error ? (
              <>
                <Copy>{error}</Copy>
                <Action label="إعادة المحاولة" onPress={() => void refresh()} />
              </>
            ) : loading ? (
              <Loading />
            ) : section === 'settings' ? (
              <>
                <Copy>{privacy ? 'الحساب خاص' : 'الحساب عام'}</Copy>
                <Action
                  label={privacy ? 'جعل الحساب عاماً' : 'جعل الحساب خاصاً'}
                  disabled={busy}
                  onPress={() => void toggle()}
                />
                <Action
                  secondary
                  label="تسجيل الخروج"
                  disabled={busy}
                  onPress={() => {
                    B(true);
                    void bilt.auth.signOut().then(({ error: signOutError }) => {
                      B(false);
                      if (signOutError) E(signOutError.message);
                      else router.replace('/');
                    });
                  }}
                />
              </>
            ) : section === 'profile' ? (
              <>
                {profile?.data.id === id && profile && (
                  <ProfileDetails profile={profile} refresh={refresh} />
                )}
                <Action
                  secondary
                  label="الإعدادات"
                  onPress={() =>
                    router.push({ pathname: '/section', params: { section: 'settings' } })
                  }
                />
              </>
            ) : section === 'notifications' && notification ? (
              <>
                <Action
                  secondary
                  label="كل الإشعارات"
                  onPress={() => router.setParams({ notification: '' })}
                />
                {selectedNote ? (
                  <>
                    <Copy>{selectedNote.label}</Copy>
                    {'timestamp' in selectedNote && (
                      <Copy>{new Date(String(selectedNote.timestamp)).toLocaleString('ar')}</Copy>
                    )}
                  </>
                ) : (
                  <Empty text="هذا الإشعار غير متاح." />
                )}
              </>
            ) : rows.length ? (
              rows.map((row) =>
                section === 'notifications' ? (
                  <Action
                    key={row.id}
                    secondary
                    label={row.label.length > 95 ? `${row.label.slice(0, 95)}…` : row.label}
                    onPress={() => router.setParams({ notification: row.id })}
                  />
                ) : (
                  <Copy key={row.id}>{row.label}</Copy>
                ),
              )
            ) : (
              <Empty text={empty[section] ?? 'هذا القسم غير متاح بعد.'} />
            )}
          </>
        )}
      </Panel>
      {directSection && <Action secondary label="رجوع" onPress={() => goBackOrReplace('/')} />}
    </Shell>
  );
}
