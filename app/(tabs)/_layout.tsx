import { Tabs } from 'expo-router';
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
        tabBarActiveTintColor: blue,
        tabBarInactiveTintColor: '#526587',
        tabBarLabelStyle: { fontSize: 11 },
      }}
    >
      {tabs.map(([name, title, Icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            headerTitle: name === 'index' ? 'واصله' : title,
            tabBarIcon: ({ color }) => <Icon size={21} color={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}
