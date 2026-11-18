import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Action, Copy, Loading, Panel, Shell } from '@/components/SocialShell';
import { bilt } from '@/lib/bilt';
import { goBackOrReplace } from '@/lib/navigation';

type Member = { name: string; bio: string; city: string; private: boolean };
export default function MemberScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [member, setMember] = useState<Member | null>();
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    if (id)
      void bilt
        .from('profiles')
        .select('name,bio,city,private')
        .eq('id', id)
        .maybeSingle()
        .then(({ data, error: failure }) => {
          if (!active) return;
          setError(Boolean(failure));
          setMember(data);
        });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react/exhaustive-effect-dependencies -- A retry must refetch even when the member ID is unchanged.
  }, [id, attempt]);
  return (
    <Shell>
      <Stack.Screen options={{ title: 'الملف الشخصي' }} />
      <Action secondary label="عودة" onPress={() => goBackOrReplace('/')} />
      {!id ? (
        <Copy>الملف الشخصي غير متاح</Copy>
      ) : error ? (
        <Panel>
          <Copy>تعذر تحميل الملف الشخصي</Copy>
          <Action
            label="إعادة المحاولة"
            onPress={() => {
              setError(false);
              setMember(undefined);
              retry(attempt + 1);
            }}
          />
        </Panel>
      ) : member === undefined ? (
        <Loading />
      ) : member ? (
        <Panel>
          <Copy>{member.name}</Copy>
          {!member.private && (
            <>
              <Copy>{member.bio}</Copy>
              <Copy>{member.city}</Copy>
            </>
          )}
        </Panel>
      ) : (
        <Copy>الملف الشخصي غير متاح</Copy>
      )}
    </Shell>
  );
}
