import { pb } from './pb';
import type { Household } from './types';

/** The household I belong to (rules only return mine), with member names expanded when the server allows it. */
export const myHousehold = async (): Promise<Household | null> => {
  try {
    const list = await pb.collection('households').getFullList<Household>({ expand: 'members' });
    return list[0] ?? null;
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null; // older server without households
    throw e;
  }
};
export const createHousehold = (name: string) => pb.send<Household>('/api/morsel/household', { method: 'POST', body: { name } });
export const joinHousehold = (code: string) => pb.send<Household>('/api/morsel/household/join', { method: 'POST', body: { code: code.trim().toUpperCase() } });
export const leaveHousehold = (id: string) => pb.send(`/api/morsel/household/${id}/leave`, { method: 'POST' });
export const rotateCode = (id: string) => pb.send<Household>(`/api/morsel/household/${id}/rotate-code`, { method: 'POST' });
