import { useCallback, useState } from 'react';
import { useFocusEffect, router } from 'expo-router';
import { Input } from 'heroui-native';
import { Action, Copy, Empty, Loading } from './SocialShell';
import { bilt } from '@/lib/bilt';
import { MemberLink } from './MemberLink';
export function People({ id, search }: { id: string; search: boolean }) {
  const [term, T] = useState(''),
    [query, Q] = useState(''),
    [error, E] = useState(''),
    [busy, B] = useState(true);
  const [people, P] = useState<{ id: string | null; name: string | null; avatar_path?: string | null }[]>([]);
  const [friends, F] = useState<{ owner_id: string; target_id: string; accepted: boolean }[]>([]);
  const run = useCallback(
    async (write?: () => PromiseLike<{ error: { message: string } | null }>) => {
      B(true);
      E('');
      try {
        if (write) {
          const r = await write();
          if (r.error) throw r.error;
        }
        const [p, f] = await Promise.all([
          bilt.rpc('find_people', { q: query }),
          bilt
            .from('friendships')
            .select('owner_id,target_id,accepted')
            .or(`owner_id.eq.${id},target_id.eq.${id}`),
        ]);
        if (p.error || f.error) throw p.error ?? f.error;
        P(p.data ?? []);
        F(f.data ?? []);
      } catch (e) {
        E(
          e && typeof e === 'object' && 'message' in e && typeof e.message === 'string'
            ? e.message
            : 'تعذر إكمال العملية',
        );
      } finally {
        B(false);
      }
    },
    [id, query],
  );
  useFocusEffect(
    useCallback(() => {
      void run();
    }, [run]),
  );
  return (
    <>
      {search && (
        <>
          <Input
            value={term}
            onChangeText={T}
            placeholder="اسم العضو"
            accessibilityLabel="اسم العضو"
          />
          <Action
            label="بحث"
            disabled={busy || !term.trim()}
            onPress={() => {
              if (query === term.trim()) void run();
              else Q(term.trim());
            }}
          />
        </>
      )}
      {error && (
        <>
          <Copy>{error}</Copy>
          <Action label="إعادة المحاولة" onPress={() => void run()} />
        </>
      )}
      {busy ? (
        <Loading />
      ) : search && !query ? (
        <Empty text="ابحث عن عضو بالاسم." />
      ) : !people.length ? (
        <>
          <Empty text={search ? 'لا توجد نتائج.' : 'لا يوجد أصدقاء أو طلبات بعد.'} />
          <Action
            label={search ? 'مسح البحث' : 'البحث عن أعضاء'}
            onPress={() => {
              if (search) {
                T('');
                Q('');
              } else router.push({ pathname: '/section', params: { section: 'search' } });
            }}
          />
        </>
      ) : (
        people.map((p) => {
          const person = p.id;
          if (!person) return null;
          const f = friends.find((r) => r.owner_id === person || r.target_id === person);
          const incoming = f?.target_id === id;
          return (
            <CopyRow key={person}>
              <MemberLink id={person} name={p.name ?? 'عضو'} avatar={p.avatar_path} size={40} />
              {f?.accepted ? (
                <Copy>صديق</Copy>
              ) : f ? (
                <>
                  {incoming && (
                    <Action
                      label="قبول الطلب"
                      onPress={() => void run(() => bilt.rpc('accept_friend', { person }))}
                    />
                  )}
                  <Action
                    secondary
                    label={incoming ? 'رفض الطلب' : 'إلغاء الطلب'}
                    onPress={() =>
                      void run(() =>
                        bilt
                          .from('friendships')
                          .delete()
                          .eq('owner_id', f.owner_id)
                          .eq('target_id', f.target_id),
                      )
                    }
                  />
                </>
              ) : (
                <Action
                  label="إرسال طلب صداقة"
                  onPress={() =>
                    void run(() =>
                      bilt.from('friendships').insert({ owner_id: id, target_id: person }),
                    )
                  }
                />
              )}
            </CopyRow>
          );
        })
      )}
    </>
  );
}
import { View } from 'react-native';
import type { ReactNode } from 'react';
function CopyRow({ children }: { children: ReactNode }) {
  return (
    <View className="border-border gap-2 border-t py-3">
      {children}
    </View>
  );
}
