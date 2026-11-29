import { bilt } from '@/lib/bilt';

export const memberHref = (id: string) => ({ pathname: '/member', params: { id } }) as const;
export const conversationHref = (id: string) => ({ pathname: '/conversation', params: { id } }) as const;
export const validMemberId = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id);

export const loadMember = (id: string) => bilt.rpc('member_header', { person: id }).maybeSingle();
export const profilePageSize = 20;

export function databaseMessage(error: unknown) {
  return error && typeof error === 'object' && 'message' in error ? String(error.message) : '';
}
