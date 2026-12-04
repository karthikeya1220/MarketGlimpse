'use server';

import { clerkClient } from '@clerk/nextjs/server';
import { logger } from '@/lib/logger';

/**
 * Returns all users with email/name for news email dispatch.
 * INTERNAL ONLY — called from Inngest server-side functions.
 * Must NOT be callable from client-side code.
 */
export const getAllUsersForNewsEmail = async () => {
  if (typeof window !== 'undefined') {
    throw new Error('getAllUsersForNewsEmail is server-only');
  }

  try {
    const client = await clerkClient();
    const { data: users } = await client.users.getUserList({ limit: 100 });

    return users
      .map((user) => {
        const email = user.emailAddresses[0]?.emailAddress;
        const name = user.fullName || user.firstName || user.username || email || '';
        return {
          id: user.id,
          email: email || '',
          name,
        };
      })
      .filter((user) => user.email && user.name);
  } catch (e) {
    logger.error('Failed to fetch users for news email', e instanceof Error ? e : new Error(String(e)));
    return [];
  }
};
