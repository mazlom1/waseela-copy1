import { useState } from 'react';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Input } from 'heroui-native';
import { Action, Brand, Copy, Panel, Shell } from '@/components/SocialShell';
import { bilt } from '@/lib/bilt';
export default function Auth() {
  const { mode } = useLocalSearchParams<{ mode: string }>();
  const signup = mode === 'register';
  const [email, E] = useState(''),
    [password, P] = useState(''),
    [name, N] = useState(''),
    [token, T] = useState(''),
    [verify, V] = useState(false),
    [pending, B] = useState(false),
    [error, F] = useState('');
  const title = signup ? 'إنشاء حساب' : 'تسجيل الدخول';
  async function submit() {
    B(true);
    F('');
    try {
      const address = email.trim();
      const result = verify
        ? await bilt.auth.verifyOtp({ email: address, token, type: 'signup' })
        : signup
          ? await bilt.auth.signUp({
              email: address,
              password,
              options: { data: { name: name.trim() } },
            })
          : await bilt.auth.signInWithPassword({ email: address, password });
      if (result.error) throw result.error;
      if (result.data.session) {
        const user = result.data.session.user;
        const profile = await bilt
          .from('profiles')
          .upsert(
            { id: user.id, name: String(user.user_metadata.name || 'عضو واصله').slice(0, 80) },
            { ignoreDuplicates: true },
          );
        if (profile.error) throw new Error(profile.error.message);
        router.replace('/');
      } else if (signup) V(true);
    } catch (e) {
      F(e instanceof Error ? e.message : 'تعذّر إكمال الطلب.');
    } finally {
      B(false);
    }
  }
  return (
    <Shell>
      <Stack.Screen options={{ title }} />
      <Brand />
      <Panel>
        <Copy large>{verify ? 'تأكيد البريد الإلكتروني' : title}</Copy>
        {verify ? (
          <Input
            accessibilityLabel="رمز التحقق"
            placeholder="رمز التحقق"
            value={token}
            onChangeText={T}
            keyboardType="number-pad"
            maxLength={6}
          />
        ) : (
          <>
            {signup && (
              <Input
                accessibilityLabel="الاسم"
                placeholder="الاسم"
                value={name}
                onChangeText={N}
                style={{ textAlign: 'right' }}
                maxLength={80}
              />
            )}
            <Input
              accessibilityLabel="البريد الإلكتروني"
              placeholder="البريد الإلكتروني"
              value={email}
              onChangeText={E}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <Input
              accessibilityLabel="كلمة المرور"
              placeholder="كلمة المرور"
              value={password}
              onChangeText={P}
              secureTextEntry
            />
          </>
        )}
        {!!error && <Copy>{error}</Copy>}
        <Action
          label={pending ? 'جارٍ الإرسال…' : verify ? 'تأكيد' : title}
          disabled={
            pending ||
            (verify ? token.length !== 6 : !email.trim() || !password || (signup && !name.trim()))
          }
          onPress={() => void submit()}
        />
        <Action secondary label="العودة للرئيسية" onPress={() => router.replace('/')} />
      </Panel>
    </Shell>
  );
}
