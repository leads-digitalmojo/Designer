/** The first admin. Fixed in code so the team can never be locked out; other admins are added on the Team page. */
export const SUPER_ADMIN_EMAIL = 'abiram@digitalmojo.in';

/** Only accounts on these domains, with a confirmed email, may use the app. Mirrored in firestore.rules (member). */
export const COMPANY_DOMAINS = ['digitalmojo.in', 'gmail.com'];
export const isCompanyEmail = (email?: string | null) => !!email && COMPANY_DOMAINS.some(d => email.toLowerCase().endsWith('@' + d));

/** Account managers and the designer Nagaraj may change task dates. Matched on the name, so "Nagaraj" and "Nagaraju" both count. */
export const canChangeTaskDates = (kind?: string, name?: string | null) => kind === 'manager' || (kind === 'designer' && !!name && /nagaraj/i.test(name));

/** These accounts can always mark leaves; every admin can too. Firestore rules enforce the same. */
export const LEAVE_ADMIN_EMAILS = ['abiram@digitalmojo.in', 'nagaraju@digitalmojo.in'];
