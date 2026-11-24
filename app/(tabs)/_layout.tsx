import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { Bell, CircleUserRound, House, Users, UsersRound, Video } from 'lucide-react-native';
import { blue } from '@/components/SocialShell';
const tabs = [
  ['profile', 'حسابي', CircleUserRound],
  ['notifications', 'الإشعارات', Bell],
  ['videos', 'فيديو', Video],
  ['groups', 'المجموعات', UsersRound],
  ['friends', 'الأصدقاء', Users],
  ['index', 'الرئيسية', House],
] as const;

export const unstable_settings = { initialRouteName: 'index' };

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: blue },
        headerTintColor: '#fff',
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: 'NotoSansArabic_400Regular' },
        tabBarActiveTintColor: blue,
        tabBarInactiveTintColor: '#526587',
        tabBarStyle: Platform.OS === 'web' ? { height: 60, paddingBottom: 6 } : undefined,
        tabBarLabelStyle: { fontSize: 11, lineHeight: 16, fontFamily: 'NotoSansArabic_400Regular' },
      }}
    >
      {tabs.map(([name, title, Icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            headerTitle: name === 'index' ? 'واصله' : title,
            ...(name === 'index' && Platform.OS === 'web'
              ? { headerShown: false, tabBarStyle: { display: 'none' } }
              : {}),
            tabBarIcon: ({ color }) => <Icon size={21} color={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}
