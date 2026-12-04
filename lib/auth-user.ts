import { auth, currentUser } from '@clerk/nextjs/server';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

/**
 * Returns the currently signed-in Clerk user, or null when unauthenticated.
 */
export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const user = await currentUser();
  const email = user?.emailAddresses?.[0]?.emailAddress ?? '';
  const name = user?.fullName || user?.firstName || user?.username || email || 'Investor';

  return {
    id: userId,
    email,
    name,
  };
}
