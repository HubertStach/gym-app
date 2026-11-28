import { randomUUID } from 'expo-crypto';

/** UUID v4 for all primary keys (keeps future sync possible). */
export function newId(): string {
  return randomUUID();
}
