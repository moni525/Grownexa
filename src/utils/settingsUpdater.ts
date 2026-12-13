import { GLOBAL_LANGUAGES } from '../data/linguaCatalog';
import type { OrganizationProfile, UserProfile } from '../types/domain';

export interface SettingsFormPayload {
  fullName: string;
  jobTitle: string;
  orgName: string;
  currency: string;
  languageTag: string;
  plan: OrganizationProfile['plan'];
}

export async function saveSettingsWithSync(
  payload: SettingsFormPayload,
  actions: {
    updateUserProfile: (patch: Partial<UserProfile>) => Promise<void>;
    updateOrganization: (patch: Partial<OrganizationProfile>) => Promise<void>;
    updateLanguagePreference?: (languageTag: string, languageName: string) => Promise<void>;
  },
  options?: { userRole?: UserProfile['role'] },
): Promise<{ languageName: string; languageTag: string }> {
  const isOrgAdmin =
    !options?.userRole || options.userRole === 'Owner' || options.userRole === 'Admin';
  if (payload.fullName.trim().length < 2 || (isOrgAdmin && payload.orgName.trim().length < 2)) {
    throw new Error('Full name and organization name must each be at least 2 characters.');
  }

  const matchedLanguage =
    GLOBAL_LANGUAGES.find((l) => l.bcp47 === payload.languageTag) ??
    GLOBAL_LANGUAGES[0];

  await actions.updateUserProfile({
    fullName: payload.fullName.trim(),
    jobTitle: payload.jobTitle.trim(),
    preferredLanguageTag: matchedLanguage.bcp47,
    preferredLanguageName: matchedLanguage.englishName,
  });

  if (isOrgAdmin) {
    await actions.updateOrganization({
      name: payload.orgName.trim(),
      currency: payload.currency,
      languageTag: matchedLanguage.bcp47,
      languageName: matchedLanguage.englishName,
      plan: payload.plan,
    });
  } else if (actions.updateLanguagePreference) {
    await actions.updateLanguagePreference(
      matchedLanguage.bcp47,
      matchedLanguage.englishName,
    );
  }

  return {
    languageTag: matchedLanguage.bcp47,
    languageName: matchedLanguage.englishName,
  };
}
