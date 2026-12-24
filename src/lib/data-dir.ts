import path from 'node:path';

/**
 * Returns the root directory for local JSON and file persistence.
 * Tests can override this via REALHOUZ_DATA_DIR so they never pollute `.data/`.
 */
export function getDataRoot(): string {
  const override = process.env.REALHOUZ_DATA_DIR?.trim();
  if (override) {
    return path.resolve(override);
  }
  return path.join(process.cwd(), '.data');
}

/**
 * Identifies synthetic test/automated-verification accounts that must never
 * appear in production admin dashboards or user directories.
 */
export function isSyntheticTestUser(email?: string | null, name?: string | null): boolean {
  const normalizedEmail = (email || '').trim().toLowerCase();
  const normalizedName = (name || '').trim().toLowerCase();

  if (
    /^(unconfigured|reset-flow|auth-test|test-user)-\d+@example\.com$/.test(normalizedEmail) ||
    /^google-user-\d+@gmail\.com$/.test(normalizedEmail) ||
    normalizedEmail.endsWith('@example.com') && /^(unconfigured|reset-flow|auth-test)-/.test(normalizedEmail)
  ) {
    return true;
  }

  if (
    (normalizedName === 'mailer check' || normalizedName === 'reset tester' || normalizedName === 'kiran google') &&
    (normalizedEmail.endsWith('@example.com') || /^google-user-\d+@gmail\.com$/.test(normalizedEmail))
  ) {
    return true;
  }

  return false;
}
