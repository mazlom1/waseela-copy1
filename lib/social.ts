import { bilt } from '@/lib/bilt';
export const sections = {
  friends: 'الأصدقاء',
  groups: 'المجموعات',
  photos: 'الصور',
  videos: 'الفيديوهات',
  notifications: 'الإشعارات',
  messages: 'الرسائل الخاصة',
  memories: 'الذكريات',
  games: 'الألعاب',
  marketplace: 'السوق',
  search: 'البحث',
  settings: 'الإعدادات',
  help: 'مركز المساعدة',
  profile: 'الملف الشخصي',
} as const;
export type Section = keyof typeof sections;
function rows(result: {
  data: { id: string; label: string }[] | null;
  error: { message: string } | null;
}) {
  if (result.error) throw new Error(result.error.message);
  return result.data ?? [];
}

export async function loadSection(section: Section, id: string, term: string) {
  switch (section) {
    case 'groups':
      return rows(await bilt.from('groups').select('id,label:name').limit(50));
    case 'messages':
      return rows(
        await bilt
          .from('messages')
          .select('id,label:body')
          .order('created_at', { ascending: false })
          .limit(50),
      );
    case 'notifications': {
      const result = await bilt
        .from('notifications')
        .select('id,label:body,created_at')
        .eq('owner_id', id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (result.error) throw new Error(result.error.message);
      return result.data.map((row) => ({ ...row, timestamp: row.created_at }));
    }
    case 'profile':
      return rows(await bilt.from('profiles').select('id,label:name').eq('id', id));
    case 'friends': {
      const { data, error } = await bilt
        .from('friendships')
        .select('owner_id,target_id')
        .eq('accepted', true)
        .limit(50);
      if (error) throw error;
      return rows(
        await bilt
          .from('profiles')
          .select('id,label:name')
          .in(
            'id',
            (data ?? []).map((row) => (row.owner_id === id ? row.target_id : row.owner_id)),
          ),
      );
    }
    case 'search':
      return term
        ? rows(
            await bilt
              .from('profiles')
              .select('id,label:name')
              .ilike('name', `%${term}%`)
              .limit(50),
          )
        : [];
    default:
      return [];
  }
}
