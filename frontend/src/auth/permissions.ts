/*
 * Grants are `area:action` strings, e.g. customer:create. A `*` on either side matches anything, so the
 * superuser grant `*:*` allows everything. The backend sends each user's grants at sign-in.
 *
 * This only decides what the UI shows. It is a convenience, not security: the real check belongs to
 * the backend and SAP, and the browser can always be tampered with.
 */
export interface HasGrants {
  grants?: string[];
}

export function can(user: HasGrants | null | undefined, area: string, action: string): boolean {
  return (user?.grants ?? []).some((grant) => {
    const [gArea, gAction] = grant.split(':');
    return (gArea === '*' || gArea === area) && (gAction === '*' || gAction === action);
  });
}

export const isSuperuser = (user: HasGrants | null | undefined): boolean => (user?.grants ?? []).includes('*:*');
