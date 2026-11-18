import { useEffect, useState, type ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Button, Typography, Spinner } from 'heroui-native';
import { UsersRound } from 'lucide-react-native';
import { bilt } from '@/lib/bilt';
import type { Session } from '@biltme/backend';
export const blue = '#0645b5';
export const brand = require('../assets/waseela-icon.jpg');
export function useSession() {
  const [session, set] = useState<Session | null | undefined>();
  useEffect(() => {
    let active = true;
    const {
      data: { subscription },
    } = bilt.auth.onAuthStateChange((_event, value) => {
      if (active) set(value);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  return session;
}
export function Copy({
  children,
  large = false,
  white = false,
}: {
  children: ReactNode;
  large?: boolean;
  white?: boolean;
}) {
  return (
    <Typography
      style={{
        textAlign: 'right',
        writingDirection: 'rtl',
        color: white ? 'white' : '#112552',
        fontSize: large ? 26 : 15,
        fontWeight: large ? '800' : '500',
      }}
    >
      {children}
    </Typography>
  );
}
export function Action({
  label,
  onPress,
  disabled = false,
  secondary = false,
  compact = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  compact?: boolean;
}) {
  return (
    <Button
      isDisabled={disabled}
      variant={secondary ? 'secondary' : 'primary'}
      style={[
        secondary ? undefined : { backgroundColor: blue },
        compact && {
          flex: 1,
          minWidth: 0,
          minHeight: 48,
          height: 'auto',
          paddingHorizontal: 2,
          paddingVertical: 6,
        },
      ]}
      onPress={onPress}
    >
      <Button.Label
        style={compact ? { fontSize: 12, textAlign: 'center', flexShrink: 1 } : undefined}
      >
        {label}
      </Button.Label>
    </Button>
  );
}
export function Panel({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: 'white',
        padding: 16,
        borderRadius: 18,
        gap: 12,
        borderWidth: 1,
        borderColor: '#dce7fa',
      }}
    >
      {children}
    </View>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#edf3ff' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 16,
          gap: 14,
          width: '100%',
          maxWidth: 880,
          alignSelf: 'center',
        }}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export function Brand() {
  return (
    <View
      style={{
        backgroundColor: blue,
        borderRadius: 22,
        padding: 18,
        flexDirection: 'row-reverse',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
      }}
    >
      <Image
        source={brand}
        accessibilityLabel="شعار واصله"
        resizeMode="cover"
        style={{ width: 88, height: 88, borderRadius: 18 }}
      />
      <View style={{ flex: 1, gap: 6 }}>
        <Copy large white>
          واصله
        </Copy>
        <Copy white>تواصل.. تعرّف.. شارك</Copy>
      </View>
    </View>
  );
}
export function Empty({ text }: { text: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 24, gap: 12 }}>
      <UsersRound color={blue} size={30} />
      <Copy>{text}</Copy>
    </View>
  );
}
export function Loading() {
  return (
    <View style={{ alignItems: 'center', padding: 30 }}>
      <Spinner />
    </View>
  );
}
