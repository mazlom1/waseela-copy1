import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SocialSection } from '@/components/SocialSection';
import { Action, Shell } from '@/components/SocialShell';
import { sections, type Section } from '@/lib/social';
export default function SectionRoute() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const key = Object.hasOwn(sections, section ?? '') ? (section as Section) : null;
  return (
    <>
      <Stack.Screen options={{ title: key ? sections[key] : 'واصله' }} />
      {key ? (
        <SocialSection key={key} section={key} />
      ) : (
        <Shell>
          <Action label="الرئيسية" onPress={() => router.replace('/')} />
        </Shell>
      )}
    </>
  );
}
