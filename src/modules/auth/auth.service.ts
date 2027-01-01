import { env } from '../../config/env.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import {
  CURRENT_PRIVACY_POLICY_VERSION,
  CURRENT_TERMS_VERSION,
} from '../../constants/legal.js';
import { ApiError } from '../../utils/ApiError.js';
import { isEmailOtpProviderConfigured } from '../../utils/emailDelivery.js';
import { createConsentToken } from '../../utils/legalConsent.js';
import { authRepository } from './auth.repository.js';
import type { ConsentPayloadInput } from './auth.validation.js';

function assertCurrentVersions(
  termsVersion: string,
  privacyPolicyVersion: string,
): void {
  if (
    termsVersion !== CURRENT_TERMS_VERSION ||
    privacyPolicyVersion !== CURRENT_PRIVACY_POLICY_VERSION
  ) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'The Terms & Conditions or Privacy Policy has been updated. Please review and accept the latest version.',
      'POLICY_VERSION_MISMATCH',
      {
        requiredTermsVersion: CURRENT_TERMS_VERSION,
        requiredPrivacyPolicyVersion: CURRENT_PRIVACY_POLICY_VERSION,
      },
    );
  }
}

export const authService = {
  getCapabilities() {
    const googleEnabled = Boolean(
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET,
    );
    const facebookEnabled = Boolean(
      env.FACEBOOK_CLIENT_ID && env.FACEBOOK_CLIENT_SECRET,
    );
    const emailOtpEnabled = isEmailOtpProviderConfigured();
    const forgotPasswordEnabled = isEmailOtpProviderConfigured();
    const mobileVerificationEnabled = Boolean(env.WHATSAPP_PROVIDER_API_KEY);

    return {
      googleEnabled,
      facebookEnabled,
      emailEnabled: true,
      emailOtpEnabled,
      forgotPasswordEnabled,
      mobileVerificationEnabled,
      termsVersion: CURRENT_TERMS_VERSION,
      privacyPolicyVersion: CURRENT_PRIVACY_POLICY_VERSION,
      missingIntegrations: {
        ...(googleEnabled
          ? {}
          : {
              google:
                'GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not configured on the backend.',
            }),
        ...(facebookEnabled
          ? {}
          : {
              facebook:
                'FACEBOOK_CLIENT_ID and FACEBOOK_CLIENT_SECRET are not configured on the backend.',
            }),
        ...(emailOtpEnabled
          ? {}
          : {
              emailOtp:
                'EMAIL_PROVIDER_API_KEY and EMAIL_FROM are not configured on the backend.',
            }),
        ...(mobileVerificationEnabled
          ? {}
          : {
              mobileVerification:
                'SMS/WhatsApp OTP provider credentials (WHATSAPP_PROVIDER_API_KEY) are not configured on the backend.',
            }),
      },
    };
  },

  acknowledgeConsent(input: ConsentPayloadInput) {
    assertCurrentVersions(input.termsVersion, input.privacyPolicyVersion);
    return createConsentToken(input.termsVersion, input.privacyPolicyVersion);
  },

  async getConsentStatus(userId: string) {
    const [upToDate, latestConsent] = await Promise.all([
      authRepository.hasCurrentConsent(userId),
      authRepository.getLatestConsent(userId),
    ]);

    return {
      upToDate,
      requiredTermsVersion: CURRENT_TERMS_VERSION,
      requiredPrivacyPolicyVersion: CURRENT_PRIVACY_POLICY_VERSION,
      latestConsent,
    };
  },

  async saveConsent(
    userId: string,
    input: ConsentPayloadInput,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    assertCurrentVersions(input.termsVersion, input.privacyPolicyVersion);

    await authRepository.persistConsent({
      userId,
      termsVersion: input.termsVersion,
      privacyPolicyVersion: input.privacyPolicyVersion,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      source: 'web',
    });

    const latestConsent = await authRepository.getLatestConsent(userId);
    return {
      upToDate: true,
      requiredTermsVersion: CURRENT_TERMS_VERSION,
      requiredPrivacyPolicyVersion: CURRENT_PRIVACY_POLICY_VERSION,
      latestConsent,
    };
  },

  async getVerificationStatus(userId: string) {
    const profile = await authRepository.findUserVerificationProfile(userId);
    if (!profile) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found', 'NOT_FOUND');
    }

    return {
      ...profile,
      emailOtpEnabled: isEmailOtpProviderConfigured(),
      mobileVerificationEnabled: Boolean(env.WHATSAPP_PROVIDER_API_KEY),
    };
  },

  async updateMobileNumber(userId: string, mobile: string) {
    const updated = await authRepository.saveUnverifiedMobile(userId, mobile);
    if (!updated) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found', 'NOT_FOUND');
    }

    return {
      ...updated,
      emailOtpEnabled: isEmailOtpProviderConfigured(),
      mobileVerificationEnabled: Boolean(env.WHATSAPP_PROVIDER_API_KEY),
    };
  },
};
