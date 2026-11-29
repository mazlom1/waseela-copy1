import { useCallback, useState, type ReactNode } from 'react';
import { router, useFocusEffect, type Href } from 'expo-router';
import {
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { PressableFeedback, Skeleton } from 'heroui-native';
import {
  Bell,
  Bookmark,
  ChevronDown,
  Gamepad2,
  Headphones,
  History,
  House,
  Images,
  MessageCircle,
  Search,
  Settings,
  ShoppingCart,
  SquarePen,
  UserPlus,
  Users,
  UsersRound,
  Video,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { ProfileAvatar } from './ProfileAvatar';
import { memberHref } from '@/lib/member';
import { bilt } from '@/lib/bilt';
import type { Section } from '@/lib/social';

export const homeColor = {
  blue: '#0754d5',
  header: '#073da6',
  navy: '#0a3184',
  ink: '#12234b',
  muted: '#44587b',
  paper: '#fff',
  ground: '#e8effc',
  line: '#e4ebf8',
  tint: '#edf3ff',
  gold: '#ffb52e',
  photo: '#08763b',
  video: '#7416c6',
};
const artwork = require('../assets/waseela-home-artwork.jpg');
export const sectionHref = (section: Section): Href => ({
  pathname: '/section',
  params: { section },
});
export const groupsHref = (params: { group?: string; create?: string } = {}): Href => ({
  pathname: '/groups',
  params,
});
export const signInHref = (mode: 'login' | 'register' = 'login'): Href => ({
  pathname: '/auth',
  params: { mode },
});

// Only the brand artwork is drawn from the reference, never its sample interface or user data.
function Artwork({ width, logo = false }: { width: number; logo?: boolean }) {
  const crop = logo ? { x: 1224, y: 0, w: 341, h: 127 } : { x: 271, y: 137, w: 1329, h: 301 };
  const scale = width / crop.w;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={logo ? 'واصله' : 'واصله — تواصل، تعرّف، شارك'}
      style={{
        width,
        height: crop.h * scale,
        borderRadius: logo ? 0 : 15,
        overflow: 'hidden',
        backgroundColor: homeColor.navy,
      }}
    >
      <Image
        accessible={false}
        source={artwork}
        resizeMode="stretch"
        style={{
          position: 'absolute',
          width: 1600 * scale,
          height: 928 * scale,
          left: -crop.x * scale,
          top: -crop.y * scale,
        }}
      />
    </View>
  );
}
export function HomeBanner({ width }: { width: number }) {
  return <Artwork width={width} />;
}

export function HomeLabel({
  children,
  tone = 'ink',
  size = 14,
  strong = false,
  lines,
}: {
  children: ReactNode;
  tone?: keyof typeof homeColor;
  size?: number;
  strong?: boolean;
  lines?: number;
}) {
  return (
    <Text
      numberOfLines={lines}
      style={{
        color: homeColor[tone],
        fontSize: size,
        fontWeight: strong ? '700' : '500',
        textAlign: 'right',
        writingDirection: 'rtl',
      }}
    >
      {children}
    </Text>
  );
}
export function HomeCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}
export function HomeControl({
  label,
  icon: Icon,
  onPress,
  tone = 'ink',
  iconTone,
  filled,
  selected,
  style,
  disabled,
  size = 14,
}: {
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
  tone?: keyof typeof homeColor;
  iconTone?: keyof typeof homeColor;
  filled?: keyof typeof homeColor;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  size?: number;
}) {
  return (
    <PressableFeedback
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      isDisabled={disabled}
      onPress={onPress}
      style={[
        styles.control,
        filled && { backgroundColor: homeColor[filled] },
        disabled && { opacity: 0.65 },
        style,
      ]}
    >
      {Icon && <Icon size={size + 5} strokeWidth={2.25} color={homeColor[iconTone ?? tone]} />}
      <HomeLabel tone={tone} strong size={size} lines={1}>
        {label}
      </HomeLabel>
    </PressableFeedback>
  );
}
const nav = [
  ['/', 'الرئيسية', House],
  ['/friends', 'الأصدقاء', Users],
  ['/groups', 'المجموعات', UsersRound],
  [sectionHref('photos'), 'الصور والفيديوهات', Video],
  ['/notifications', 'الإشعارات', Bell],
] as const;
export function HomeHeader({
  desktop,
  mobile,
  name,
  avatar,
  userId,
  onHome,
}: {
  desktop: boolean;
  mobile: boolean;
  name: string;
  avatar?: string | null;
  userId?: string;
  onHome: () => void;
}) {
  const signedIn = Boolean(userId);
  const account = (
    <PressableFeedback
      accessibilityRole="button"
      accessibilityLabel={signedIn ? 'فتح الملف الشخصي' : 'تسجيل الدخول'}
      onPress={() => router.push(userId ? memberHref(userId) : signInHref())}
      style={styles.account}
    >
      <ProfileAvatar path={avatar} size={desktop ? 52 : 32} />
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <HomeLabel size={mobile ? 12 : 14} tone="paper" strong lines={1}>
          {signedIn ? name : 'تسجيل الدخول'}
        </HomeLabel>
      </View>
      <ChevronDown color={homeColor.paper} size={14} />
    </PressableFeedback>
  );
  const logo = (
    <PressableFeedback
      accessibilityRole="button"
      accessibilityLabel="واصله — الرئيسية"
      onPress={onHome}
    >
      <Artwork logo width={desktop ? 245 : 124} />
    </PressableFeedback>
  );
  const links = (
    <View style={[styles.nav, mobile && styles.smallNav]}>
      {nav.map(([href, label, icon], index) => (
        <HomeControl
          key={label}
          label={mobile && index === 3 ? 'الوسائط' : label}
          icon={icon}
          tone="paper"
          selected={index === 0}
          filled={index === 0 ? 'blue' : undefined}
          size={mobile ? 11 : 14}
          style={mobile ? styles.smallNavItem : undefined}
          onPress={index === 0 ? onHome : () => router.push(href)}
        />
      ))}
    </View>
  );
  return (
    <View style={styles.header}>
      <View style={[styles.headerInner, desktop && { minHeight: 92 }]}>
        {logo}
        {!mobile && links}
        {account}
      </View>
      {mobile && links}
    </View>
  );
}
const shortcuts: { label: string; icon: LucideIcon; href: Href; tone?: keyof typeof homeColor }[] =
  [
    { label: 'إنشاء مجموعة', icon: UsersRound, href: groupsHref({ create: '1' }) },
    { label: 'البحث عن أصدقاء', icon: Search, href: sectionHref('search') },
    { label: 'الذكريات', icon: History, href: sectionHref('memories') },
    { label: 'الصور', icon: Images, href: sectionHref('photos'), tone: 'photo' },
    { label: 'الفيديوهات', icon: Video, href: '/videos', tone: 'video' },
    { label: 'الألعاب', icon: Gamepad2, href: sectionHref('games') },
    { label: 'الأسواق', icon: ShoppingCart, href: sectionHref('marketplace') },
    { label: 'المنشورات المحفوظة', icon: Bookmark, href: '/saved' },
    { label: 'الرسائل الخاصة', icon: MessageCircle, href: sectionHref('messages') },
    { label: 'الإعدادات', icon: Settings, href: sectionHref('settings') },
  ];
export function HomeShortcuts({ desktop, compose }: { desktop: boolean; compose: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const content = (
    <>
      <HomeCard style={{ padding: 0, gap: 0 }}>
        {desktop ? (
          <View style={[styles.heading, styles.panelHeading]}>
            <Zap color={homeColor.paper} size={22} />
            <HomeLabel tone="paper" strong size={16}>
              اختصارات سريعة
            </HomeLabel>
          </View>
        ) : (
          <HomeControl
            label="اختصارات سريعة"
            icon={expanded ? ChevronDown : Zap}
            filled="blue"
            tone="paper"
            style={{ borderRadius: 14 }}
            onPress={() => setExpanded(!expanded)}
          />
        )}
        {(desktop || expanded) && (
          <View style={desktop ? styles.shortcutList : styles.wrapped}>
            <HomeControl
              label="إنشاء منشور"
              icon={SquarePen}
              iconTone="blue"
              style={styles.shortcut}
              onPress={compose}
            />
            {shortcuts.map(({ label, icon, href, tone }) => (
              <HomeControl
                key={label}
                label={label}
                icon={icon}
                iconTone={tone ?? 'blue'}
                style={styles.shortcut}
                onPress={() => router.push(href)}
              />
            ))}
            {!desktop && (
              <HomeControl
                label="مركز المساعدة"
                icon={Headphones}
                iconTone="blue"
                onPress={() => router.push(sectionHref('help'))}
              />
            )}
          </View>
        )}
      </HomeCard>
      {desktop && (
        <HomeCard style={{ backgroundColor: homeColor.tint }}>
          <View style={styles.heading}>
            <Headphones color={homeColor.blue} size={25} />
            <HomeLabel strong size={16}>
              مركز المساعدة
            </HomeLabel>
          </View>
          <HomeControl
            label="فتح مركز المساعدة"
            filled="blue"
            tone="paper"
            onPress={() => router.push(sectionHref('help'))}
          />
        </HomeCard>
      )}
    </>
  );
  return desktop ? (
    <ScrollView
      contentContainerStyle={{ gap: 14, paddingBottom: 14 }}
      showsVerticalScrollIndicator={false}
    >
      {content}
    </ScrollView>
  ) : (
    content
  );
}

async function loadSuggestions(id: string) {
  const memberships = await bilt.from('group_members').select('group_id').eq('owner_id', id);
  if (memberships.error) throw new Error(memberships.error.message);
  const excluded = memberships.data.map((row) => row.group_id);
  const query = bilt
    .from('groups')
    .select('id,name')
    .eq('private', false)
    .neq('owner_id', id)
    .order('name')
    .order('id')
    .limit(3);
  const result = await (excluded.length ? query.not('id', 'in', `(${excluded.join(',')})`) : query);
  if (result.error) throw new Error(result.error.message);
  return result.data;
}
export function HomeSuggestions({ id, name }: { id?: string; name: string }) {
  const [groups, setGroups] = useState<Awaited<ReturnType<typeof loadSuggestions>>>();
  const [{ attempt, error }, setRequest] = useState({ attempt: 0, error: '' });
  const [pending, setPending] = useState<string>();
  useFocusEffect(
    useCallback(() => {
      if (!id) return undefined;
      let active = true;
      void loadSuggestions(id)
        .then((rows) => {
          if (active) setGroups(rows);
        })
        .catch((e: Error) => {
          if (active) {
            setRequest((current) =>
              current.attempt === attempt ? { ...current, error: e.message } : current,
            );
          }
        });
      return () => {
        active = false;
      };
    }, [id, attempt]),
  );
  async function join(group: string) {
    if (!id || pending) return;
    setPending(group);
    setRequest((current) => ({ ...current, error: '' }));
    try {
      const profile = await bilt.from('profiles').upsert({ id, name }, { ignoreDuplicates: true });
      if (profile.error) throw new Error(profile.error.message);
      const result = await bilt.from('group_members').insert({ group_id: group, owner_id: id });
      if (result.error) throw new Error(result.error.message);
      setGroups((current) => current?.filter((row) => row.id !== group));
      setRequest((current) => ({ ...current, attempt: current.attempt + 1 }));
      router.push(groupsHref({ group }));
    } catch (e) {
      const message = e instanceof Error ? e.message : 'تعذر الانضمام إلى المجموعة.';
      setRequest((current) => ({ ...current, error: message }));
    } finally {
      setPending(undefined);
    }
  }
  return (
    <HomeCard>
      <View style={styles.heading}>
        <UsersRound size={23} color={homeColor.blue} />
        <HomeLabel strong size={17}>
          المجموعات المقترحة
        </HomeLabel>
      </View>
      {!id ? (
        <HomeLabel tone="muted">سجّل الدخول للعثور على مجموعات والانضمام إليها.</HomeLabel>
      ) : error ? (
        <>
          <HomeLabel>{error}</HomeLabel>
          <HomeControl
            label="إعادة المحاولة"
            tone="blue"
            onPress={() => setRequest((current) => ({ attempt: current.attempt + 1, error: '' }))}
          />
        </>
      ) : !groups ? (
        <>
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-11 rounded-xl" />
          ))}
        </>
      ) : groups.length ? (
        groups.map((group) => (
          <View key={group.id} style={styles.groupRow}>
            <HomeControl
              label={group.name}
              icon={UsersRound}
              iconTone="blue"
              style={styles.groupName}
              onPress={() => router.push(groupsHref({ group: group.id }))}
            />
            <HomeControl
              label={pending === group.id ? 'جارٍ الانضمام…' : 'انضمام'}
              disabled={Boolean(pending)}
              size={12}
              filled="blue"
              tone="paper"
              style={{ paddingHorizontal: 8 }}
              onPress={() => void join(group.id)}
            />
          </View>
        ))
      ) : (
        <HomeLabel tone="muted">لا توجد مجموعات جديدة مقترحة الآن.</HomeLabel>
      )}
      <HomeControl
        label="عرض المجموعات"
        icon={ChevronDown}
        tone="blue"
        onPress={() => router.push('/groups')}
      />
    </HomeCard>
  );
}
export function HomeInvitation() {
  return (
    <HomeCard style={{ backgroundColor: homeColor.header, borderColor: homeColor.header }}>
      <HomeLabel tone="paper" size={17} strong>
        كن جزءًا من مجتمع واصله
      </HomeLabel>
      <HomeControl
        icon={UserPlus}
        label="إنشاء حساب جديد"
        filled="gold"
        onPress={() => router.push(signInHref('register'))}
      />
    </HomeCard>
  );
}
const styles = StyleSheet.create({
  header: {
    backgroundColor: homeColor.header,
    zIndex: 1,
    shadowColor: homeColor.navy,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  headerInner: {
    minHeight: 60,
    marginHorizontal: 'auto',
    width: '100%',
    maxWidth: 1640,
    paddingHorizontal: 12,
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  nav: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flex: 1,
  },
  smallNav: {
    height: 58,
    flexGrow: 0,
    flexShrink: 0,
    alignItems: 'stretch',
    justifyContent: 'space-evenly',
    gap: 0,
    padding: 4,
  },
  smallNavItem: {
    flexBasis: 0,
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    flexDirection: 'column',
    gap: 0,
    paddingHorizontal: 0,
    minHeight: 44,
  },
  account: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '48%', minHeight: 44 },
  card: {
    padding: 14,
    gap: 10,
    backgroundColor: homeColor.paper,
    borderWidth: 1,
    borderColor: homeColor.line,
    borderRadius: 15,
    ...Platform.select({ web: { boxShadow: '0 3px 12px rgba(32, 60, 115, 0.09)' } }),
  },
  control: {
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 13,
    flexDirection: 'row-reverse',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  heading: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  panelHeading: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: homeColor.header,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
  },
  shortcutList: { paddingHorizontal: 6, paddingVertical: 5 },
  shortcut: { justifyContent: 'flex-start' },
  wrapped: { flexDirection: 'row-reverse', flexWrap: 'wrap', padding: 4 },
  groupRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  groupName: { paddingHorizontal: 0, justifyContent: 'flex-start', flex: 1, minWidth: 0 },
});
