import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Input } from 'heroui-native';
import { Action, Copy, Empty, Loading, Panel, Shell, useSession } from './SocialShell';
import { ProfileDetails, loadProfile } from './ProfileDetails';
import { bilt } from '@/lib/bilt';
import { loadSection, sections, type Section } from '@/lib/social';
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
  const id = session?.user.id;
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof loadProfile>>>();
  const [rows, R] = useState<{ label: string }[]>([]),
    [term, T] = useState(''),
    [error, E] = useState(''),
    [loading, L] = useState(true),
    [busy, B] = useState(false),
    [privacy, P] = useState(false);
  const refresh = useCallback(
    async (query = '') => {
      if (!id) return;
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
    const { error } = await bilt
      .from('profiles')
      .update({ private: !privacy })
      .eq('id', id)
      .select('id')
      .single();
    if (error) E(error.message);
    else P(!privacy);
    B(false);
  }
  return (
    <Shell>
      <Panel>
        <Copy large>{sections[section]}</Copy>
        {section === 'help' ? (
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
        ) : (
          <>
            {section === 'search' && (
              <>
                <Input
                  value={term}
                  onChangeText={T}
                  placeholder="اسم العضو"
                  accessibilityLabel="اسم العضو"
                  style={{ textAlign: 'right' }}
                />
                <Action
                  label="بحث"
                  disabled={!term.trim() || loading}
                  onPress={() => void refresh(term.trim())}
                />
              </>
            )}
            {error ? (
              <>
                <Copy>{error}</Copy>
                <Action label="إعادة المحاولة" onPress={() => void refresh(term.trim())} />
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
                    void bilt.auth.signOut().then(({ error }) => {
                      B(false);
                      if (error) E(error.message);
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
            ) : rows.length ? (
              rows.map((row, index) => <Copy key={`${index}:${row.label}`}>{row.label}</Copy>)
            ) : (
              <Empty
                text={
                  empty[section] ??
                  (section === 'search' ? 'لا توجد نتائج لعرضها.' : 'هذا القسم غير متاح بعد.')
                }
              />
            )}
          </>
        )}
      </Panel>
    </Shell>
  );
}
