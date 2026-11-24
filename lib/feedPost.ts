import type { Tables } from '@biltme/backend';

export const feedPostFields =
  '*,profiles:profiles!posts_owner_id_fkey(name,avatar_path),likes(owner_id,reaction),comments(id),post_shares(id)' as const;

export type FeedRow = Tables<'posts'> & {
  profiles: Pick<Tables<'profiles'>, 'name' | 'avatar_path'> | null;
  likes: Pick<Tables<'likes'>, 'owner_id' | 'reaction'>[];
  comments: Pick<Tables<'comments'>, 'id'>[];
  post_shares: Pick<Tables<'post_shares'>, 'id'>[];
};
