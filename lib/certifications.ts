export type Certification = {
  name: string;
  issuer: string;
  year?: string;
  note?: string;
};

/**
 * Vendor and professional certifications shown on the public profile.
 * Add an entry only when that credential is already documented in this repository
 * (résumé, profile copy, or another checked-in source). Do not add practice
 * material from the Certification Academy.
 */
export const certifications: Certification[] = [];
