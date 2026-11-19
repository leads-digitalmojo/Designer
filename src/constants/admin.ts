/** The first admin. Fixed in code so the team can never be locked out; other admins are added on the Team page. */
export const SUPER_ADMIN_EMAIL = 'abiram@digitalmojo.in';

/** Only accounts on this domain, with a confirmed email, may use the app. Mirrored in firestore.rules (inCompany). */
export const COMPANY_DOMAIN = 'digitalmojo.in';
export const isCompanyEmail = (email?: string | null) => !!email && email.toLowerCase().endsWith('@' + COMPANY_DOMAIN);
