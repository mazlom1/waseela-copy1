import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Input } from 'heroui-native';
import { Action, Copy, Empty, Loading } from './SocialShell';
import { MemberLink } from './MemberLink';
import { bilt } from '@/lib/bilt';
import type { Tables } from '@biltme/backend';
export function GroupSpace({
  id,
  initialGroup = '',
  create = false,
}: {
  id: string;
  initialGroup?: string;
  create?: boolean;
}) {
  const [groups, G] = useState<Tables<'groups'>[]>([]),
    [selected, S] = useState(initialGroup),
    [editing, D] = useState(create),
    [name, N] = useState(''),
    [privacy, V] = useState(false),
    [busy, B] = useState(true),
    [error, E] = useState('');
  const [members, M] = useState<Tables<'group_members'>[]>([]),
    [posts, P] = useState<Tables<'group_posts'>[]>([]),
    [comments, C] = useState<Tables<'group_comments'>[]>([]),
    [names, A] = useState<{ id: string | null; name: string | null }[]>([]);
  const [draft, T] = useState(''),
    [reply, R] = useState(''),
    [person, H] = useState(''),
    [results, J] = useState<typeof names>([]);
  const group = groups.find((g) => g.id === selected),
    owner = group?.owner_id === id,
    member = owner || members.some((m) => m.owner_id === id);
  const run = useCallback(
    async (write?: () => PromiseLike<{ error: { message: string } | null }>) => {
      B(true);
      E('');
      try {
        if (write) {
          const r = await write();
          if (r.error) throw r.error;
        }
        const g = await bilt.from('groups').select().order('name');
        if (g.error) throw g.error;
        G(g.data);
        if (selected && g.data.some((row) => row.id === selected)) {
          const [m, p, n] = await Promise.all([
            bilt.from('group_members').select().eq('group_id', selected),
            bilt
              .from('group_posts')
              .select()
              .eq('group_id', selected)
              .order('created_at', { ascending: false }),
            bilt.rpc('group_names', { gid: selected }),
          ]);
          if (m.error || p.error || n.error) throw m.error ?? p.error ?? n.error;
          M(m.data ?? []);
          P(p.data ?? []);
          A(n.data ?? []);
          const ids = (p.data ?? []).map((row) => row.id);
          if (ids.length) {
            const c = await bilt
              .from('group_comments')
              .select()
              .in('post_id', ids)
              .order('created_at');
            if (c.error) throw c.error;
            C(c.data);
          } else C([]);
        } else if (selected) S('');
        return true;
      } catch (e) {
        E(
          e && typeof e === 'object' && 'message' in e && typeof e.message === 'string'
            ? e.message
            : 'تعذر إكمال العملية',
        );
        return false;
      } finally {
        B(false);
      }
    },
    [selected],
  );
  useFocusEffect(
    useCallback(() => {
      void run();
    }, [run]),
  );
  const author = (uid: string) => names.find((n) => n.id === uid)?.name ?? 'عضو';
  const open = (gid: string) => {
    S(gid);
    M([]);
    P([]);
    C([]);
    A([]);
    R('');
    T('');
    J([]);
    H('');
    D(false);
  };
  const edit = () => {
    N(group?.name ?? '');
    V(group?.private ?? false);
    D(true);
  };
  return (
    <>
      {error && (
        <>
          <Copy>{error}</Copy>
          <Action label="إعادة المحاولة" onPress={() => void run()} />
        </>
      )}
      {busy ? (
        <Loading />
      ) : editing ? (
        <>
          <Input
            value={name}
            onChangeText={N}
            placeholder="اسم المجموعة"
            accessibilityLabel="اسم المجموعة"
            maxLength={100}
          />
          <Action
            secondary
            label={privacy ? 'خاصة — تغيير إلى عامة' : 'عامة — تغيير إلى خاصة'}
            onPress={() => V(!privacy)}
          />
          <Action
            label="حفظ"
            disabled={!name.trim()}
            onPress={() =>
              void run(() =>
                group
                  ? bilt
                      .from('groups')
                      .update({ name: name.trim(), private: privacy })
                      .eq('id', group.id)
                  : bilt
                      .from('groups')
                      .insert({ name: name.trim(), private: privacy, owner_id: id }),
              ).then((ok) => {
                if (ok) D(false);
              })
            }
          />
          <Action secondary label="إلغاء" onPress={() => D(false)} />
        </>
      ) : !group ? (
        <>
          <Action label="إنشاء مجموعة" onPress={edit} />
          {groups.length ? (
            groups.map((g) => (
              <Action
                key={g.id}
                secondary
                label={`${g.name} · ${g.private ? 'خاصة' : 'عامة'}`}
                onPress={() => open(g.id)}
              />
            ))
          ) : (
            <Empty text="لا توجد مجموعات بعد." />
          )}
        </>
      ) : (
        <>
          <Action secondary label="كل المجموعات" onPress={() => open('')} />
          <Copy large>{group.name}</Copy>
          <Copy>{group.private ? 'مجموعة خاصة' : 'مجموعة عامة'}</Copy>
          {owner ? (
            <>
              <Action secondary label="تعديل المجموعة" onPress={edit} />
              <Copy>إدارة الأعضاء</Copy>
              <Input
                value={person}
                onChangeText={H}
                placeholder="اسم العضو"
                accessibilityLabel="اسم العضو"
              />
              <Action
                secondary
                label="البحث عن عضو لإضافته"
                disabled={!person.trim()}
                onPress={() =>
                  void run(async () => {
                    const r = await bilt.rpc('find_people', { q: person.trim() });
                    J(r.data ?? []);
                    return r;
                  })
                }
              />
              {results
                .filter((n) => !members.some((m) => m.owner_id === n.id))
                .map((n) => {
                  const uid = n.id;
                  return uid ? (
                    <Action
                      key={uid}
                      secondary
                      label={`إضافة ${n.name ?? 'عضو'}`}
                      onPress={() =>
                        void run(() =>
                          bilt.from('group_members').insert({ group_id: group.id, owner_id: uid }),
                        )
                      }
                    />
                  ) : null;
                })}
              {members
                .filter((m) => m.owner_id !== id)
                .map((m) => (
                  <Action
                    key={m.owner_id}
                    secondary
                    label={`إزالة ${author(m.owner_id)}`}
                    onPress={() =>
                      void run(() =>
                        bilt
                          .from('group_members')
                          .delete()
                          .eq('group_id', group.id)
                          .eq('owner_id', m.owner_id),
                      )
                    }
                  />
                ))}
            </>
          ) : (
            <Action
              label={member ? 'مغادرة المجموعة' : 'انضمام إلى المجموعة'}
              onPress={() =>
                void run(() =>
                  member
                    ? bilt
                        .from('group_members')
                        .delete()
                        .eq('group_id', group.id)
                        .eq('owner_id', id)
                    : bilt.from('group_members').insert({ group_id: group.id, owner_id: id }),
                )
              }
            />
          )}
          {member && (
            <>
              <Copy large>النقاش</Copy>
              <Input
                value={draft}
                onChangeText={T}
                placeholder={reply ? 'اكتب تعليقاً' : 'اكتب منشوراً'}
                accessibilityLabel={reply ? 'التعليق' : 'المنشور'}
                multiline
                maxLength={reply ? 2000 : 5000}
              />
              <Action
                label={reply ? 'إرسال التعليق' : 'نشر'}
                disabled={!draft.trim()}
                onPress={() =>
                  void run(() =>
                    reply
                      ? bilt
                          .from('group_comments')
                          .insert({ post_id: reply, owner_id: id, body: draft.trim() })
                      : bilt
                          .from('group_posts')
                          .insert({ group_id: group.id, owner_id: id, body: draft.trim() }),
                  ).then((ok) => {
                    if (ok) {
                      T('');
                      R('');
                    }
                  })
                }
              />
              {reply && (
                <Action
                  secondary
                  label="إلغاء التعليق"
                  onPress={() => {
                    R('');
                    T('');
                  }}
                />
              )}
              {posts.length ? (
                posts.map((p) => (
                  <Post key={p.id}>
                    <MemberLink id={p.owner_id} name={author(p.owner_id)} />
                    <Copy>{p.body}</Copy>
                    <Action
                      secondary
                      label={reply === p.id ? 'التعليق على هذا المنشور' : 'تعليق'}
                      onPress={() => {
                        R(p.id);
                        T('');
                      }}
                    />
                    {comments
                      .filter((c) => c.post_id === p.id)
                      .map((c) => (
                        <View key={c.id}>
                          <MemberLink id={c.owner_id} name={author(c.owner_id)} />
                          <Copy>{c.body}</Copy>
                        </View>
                      ))}
                  </Post>
                ))
              ) : (
                <Empty text="لا توجد منشورات في المجموعة بعد." />
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
import { View } from 'react-native';
import type { ReactNode } from 'react';
function Post({ children }: { children: ReactNode }) {
  return <View className="border-border gap-2 border-t py-3">{children}</View>;
}
