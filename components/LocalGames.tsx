import { useState } from 'react';
import { Action, Copy } from './SocialShell';

export function LocalGames() {
  const [target, setTarget] = useState(() => 1 + Math.floor(Math.random() * 9));
  const [guess, setGuess] = useState<number>();
  const [attempts, setAttempts] = useState(0);
  const won = guess === target;
  return (
    <>
      <Copy large>خمن الرقم</Copy>
      <Copy>
        {guess === undefined
          ? 'اختر رقماً من ١ إلى ٩.'
          : won
            ? `أحسنت! عدد المحاولات: ${attempts}`
            : guess < target
              ? 'جرّب رقماً أكبر.'
              : 'جرّب رقماً أصغر.'}
      </Copy>
      {!won &&
        Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
          <Action
            key={n}
            secondary
            label={n.toLocaleString('ar')}
            onPress={() => {
              setGuess(n);
              setAttempts((a) => a + 1);
            }}
          />
        ))}
      <Action
        label="لعبة جديدة"
        onPress={() => {
          setTarget(1 + Math.floor(Math.random() * 9));
          setGuess(undefined);
          setAttempts(0);
        }}
      />
    </>
  );
}
