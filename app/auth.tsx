import { useState } from 'react';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Input } from 'heroui-native';
import { Action, Brand, Copy, Panel, Shell } from '@/components/SocialShell';
import { bilt } from '@/lib/bilt';
import { chooseProfileImage, saveProfileImage } from '@/lib/profileAvatar';
export default function Auth() {
  const { mode, post } = useLocalSearchParams<{ mode: string; post?: string }>();
  const signup = mode === 'register';
  const [recovery, setRecovery] = useState(false);
  const [verified, setVerified] = useState(false);
  const [email, E] = useState(''),
    [password, P] = useState(''),
    [name, N] = useState(''),
    [token, T] = useState(''),
    [verify, V] = useState(false),
    [pending, B] = useState(false),
    [error, F] = useState('');
  const [notice, setNotice] = useState('');
  const [newUser, setNewUser] = useState<string>();
  function finish() {
    router.replace(post ? { pathname: '/', params: { post } } : '/');
  }
  async function addAvatar(id: string) {
    B(true);
    F('');
    try {
      const asset = await chooseProfileImage();
      if (!asset) return;
      await saveProfileImage(id, asset);
      finish();
    } catch (e) {
      F(e instanceof Error ? e.message : 'تعذّر حفظ الصورة.');
    } finally {
      B(false);
    }
  }
  const title = signup ? 'إنشاء حساب' : 'تسجيل الدخول';
  async function submit() {
    B(true);
    F('');
    setNotice('');
    try {
      const address = email.trim();
      if (recovery) {
        if (verified) {
          const changed = await bilt.auth.updateUser({ password });
          if (changed.error) throw changed.error;
          setNotice('تم تغيير كلمة المرور.');
          const logout = await bilt.auth.signOut();
          if (logout.error) F(`تعذّر تسجيل الخروج: ${logout.error.message}`);
          setRecovery(false);
          setVerified(false);
          V(false);
          P('');
          T('');
          return;
        }
        const response = verify
          ? await bilt.auth.verifyOtp({ email: address, token, type: 'recovery' })
          : await bilt.auth.resetPasswordForEmail(address);
        if (response.error) throw response.error;
        if (verify) {
          setVerified(true);
          P('');
        } else V(true);
        return;
      }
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
        if (signup) setNewUser(user.id);
        else finish();
      } else if (signup) V(true);
    } catch (e) {
      F(e instanceof Error ? e.message : 'تعذّر إكمال الطلب.');
    } finally {
      B(false);
    }
  }
  if (newUser)
    return (
      <Shell>
        <Stack.Screen options={{ title: 'الصورة الشخصية' }} />
        <Brand />
        <Panel>
          <Copy large>الصورة الشخصية</Copy>
          {!!error && <Copy>{error}</Copy>}
          <Action
            label={pending ? 'جارٍ حفظ الصورة…' : 'اختيار صورة'}
            disabled={pending}
            onPress={() => void addAvatar(newUser)}
          />
          <Action secondary label="تخطي" disabled={pending} onPress={finish} />
        </Panel>
      </Shell>
    );
  return (
    <Shell>
      <Stack.Screen options={{ title }} />
      <Brand />
      <Panel>
        <Copy large>
          {verified
            ? 'كلمة مرور جديدة'
            : verify
              ? 'تأكيد البريد الإلكتروني'
              : recovery
                ? 'إعادة تعيين كلمة المرور'
                : title}
        </Copy>
        {verified ? (
          <Input
            accessibilityLabel="كلمة مرور جديدة"
            placeholder="كلمة مرور جديدة"
            value={password}
            onChangeText={P}
            secureTextEntry
            autoComplete="new-password"
          />
        ) : verify ? (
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
            {!recovery && (
              <Input
                accessibilityLabel="كلمة المرور"
                placeholder="كلمة المرور"
                value={password}
                onChangeText={P}
                secureTextEntry
              />
            )}
          </>
        )}
        {!!notice && <Copy>{notice}</Copy>}
        {!!error && <Copy>{error}</Copy>}
        <Action
          label={
            pending
              ? 'جارٍ الإرسال…'
              : verified
                ? 'حفظ كلمة المرور'
                : verify
                  ? 'تأكيد'
                  : recovery
                    ? 'إرسال الرمز'
                    : title
          }
          disabled={
            pending ||
            (verified
              ? password.length < 8
              : verify
                ? !/^\d{6}$/.test(token)
                : !email.trim() ||
                  (!recovery && (!password || (signup && (!name.trim() || password.length < 8)))))
          }
          onPress={() => void submit()}
        />
        {!signup && !verify && !recovery && (
          <Action
            secondary
            disabled={pending}
            label="نسيت كلمة المرور؟"
            onPress={() => {
              setRecovery(true);
              F('');
              P('');
            }}
          />
        )}
        {!verified && (
          <Action
            secondary
            disabled={pending}
            label="العودة للرئيسية"
            onPress={() => router.replace('/')}
          />
        )}
      </Panel>
    </Shell>
  );
}
