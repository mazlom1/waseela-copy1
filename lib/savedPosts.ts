import AsyncStorage from '@react-native-async-storage/async-storage';

const storageKey = (id: string) => `waseela:saved-posts:${id}`;
export async function readSavedPosts(id: string): Promise<string[]> {
  const value = await AsyncStorage.getItem(storageKey(id));
  if (!value) return [];
  const parsed: unknown = JSON.parse(value);
  return Array.isArray(parsed)
    ? parsed.filter((item): item is string => typeof item === 'string')
    : [];
}
let writes = Promise.resolve();
export function toggleSavedPost(id: string, postId: string) {
  const change = writes.then(async () => {
    const saved = await readSavedPosts(id);
    const next = saved.includes(postId)
      ? saved.filter((item) => item !== postId)
      : [postId, ...saved];
    await AsyncStorage.setItem(storageKey(id), JSON.stringify(next));
    return next.includes(postId);
  });
  writes = change.then(
    () => undefined,
    () => undefined,
  );
  return change;
}
