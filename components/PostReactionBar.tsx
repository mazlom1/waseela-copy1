import { PressableFeedback } from 'heroui-native';
import { Forward, Heart, MessageCircle, ThumbsUp, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { HomeLabel, homeColor } from './HomeLayout';

export type Reaction = 'like' | 'love';
const number = new Intl.NumberFormat('ar-EG');
const loveColor = '#cf254e';

function ReactionAction({
  Icon,
  label,
  count,
  onPress,
  disabled,
  active,
  expanded,
}: {
  Icon: LucideIcon;
  label: string;
  count: number;
  onPress: () => void;
  disabled: boolean;
  active?: boolean;
  expanded?: boolean;
}) {
  const value = number.format(count);
  return (
    <PressableFeedback
      accessibilityRole="button"
      accessibilityLabel={`${label}، ${value}`}
      accessibilityState={{ selected: active, expanded, disabled }}
      isDisabled={disabled}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: 4,
        minHeight: 44,
        minWidth: 44,
        paddingHorizontal: 4,
      }}
    >
      <Icon size={20} strokeWidth={1.8} color={active ? homeColor.blue : homeColor.muted} />
      <HomeLabel tone={active ? 'blue' : 'muted'} size={12}>
        {value}
      </HomeLabel>
    </PressableFeedback>
  );
}

export function PostReactionBar({
  selected,
  likes,
  loves,
  comments,
  shares,
  commentsOpen,
  busy,
  onReact,
  onComments,
  onShare,
}: {
  selected?: Reaction;
  likes: number;
  loves: number;
  comments: number;
  shares: number;
  commentsOpen: boolean;
  busy: boolean;
  onReact: (reaction: Reaction) => void;
  onComments: () => void;
  onShare: () => void;
}) {
  return (
    <View
      style={{
        direction: 'rtl',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          flexWrap: 'wrap',
          flexShrink: 1,
          columnGap: 2,
        }}
      >
        <ReactionAction
          Icon={ThumbsUp}
          label={selected === 'like' ? 'إلغاء الإعجاب' : 'إعجاب'}
          count={likes}
          active={selected === 'like'}
          disabled={busy}
          onPress={() => onReact('like')}
        />
        <ReactionAction
          Icon={MessageCircle}
          label={commentsOpen ? 'إخفاء التعليقات' : 'عرض التعليقات'}
          count={comments}
          expanded={commentsOpen}
          disabled={busy}
          onPress={onComments}
        />
        <ReactionAction
          Icon={Forward}
          label="مشاركة المنشور"
          count={shares}
          disabled={busy}
          onPress={onShare}
        />
      </View>
      <View style={{ direction: 'ltr', flexDirection: 'row', alignItems: 'center' }}>
        <PressableFeedback
          accessibilityRole="button"
          accessibilityLabel={`${selected === 'love' ? 'إلغاء القلب' : 'تفاعل بالقلب'}، ${number.format(loves)}`}
          accessibilityState={{ selected: selected === 'love', disabled: busy }}
          isDisabled={busy}
          onPress={() => onReact('love')}
          style={{
            minWidth: 44,
            minHeight: 44,
            justifyContent: 'center',
            alignItems: 'flex-start',
          }}
        >
          <View
            style={{
              width: 19,
              height: 19,
              borderRadius: 10,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: loves ? loveColor : homeColor.tint,
            }}
          >
            <Heart
              size={12}
              strokeWidth={1.8}
              color={loves ? homeColor.paper : loveColor}
              fill={loves ? homeColor.paper : 'none'}
            />
          </View>
        </PressableFeedback>
        {likes > 0 && (
          <View
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 19,
              width: 19,
              height: 19,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: homeColor.paper,
              backgroundColor: homeColor.blue,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ThumbsUp size={11} strokeWidth={1.8} color={homeColor.paper} />
          </View>
        )}
      </View>
    </View>
  );
}
