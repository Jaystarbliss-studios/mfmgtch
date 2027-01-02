/**
 * Biometric Verification Device Adapter Interface
 *
 * Security & Hardware Compliance:
 * - Ordinary browser JavaScript cannot enrol 5 fingerprints into generic hardware scanners.
 * - Raw fingerprint images and biometric templates are NEVER stored in Firestore or browser storage.
 * - Vendor hardware scanners must integrate via their official local bridge/SDK implementing BiometricDeviceAdapter.
 */

export type BiometricAdapterMode =
  | 'dev_biometric_adapter'
  | 'vendor_sdk_adapter'
  | 'manual_id_fallback';

export interface BiometricVerificationRequest {
  participantProfileId: string;
  eventId: string;
  station: string;
}

export interface BiometricVerificationOutcome {
  method: BiometricAdapterMode;
  result: 'verified' | 'flagged' | 'denied';
  adapterLabel: string;
  message: string;
  verifiedAt: string;
}

export interface BiometricDeviceAdapter {
  readonly mode: BiometricAdapterMode;
  readonly label: string;
  readonly hardwareRequired: boolean;
  isAvailable(): Promise<boolean>;
  verifyParticipant(request: BiometricVerificationRequest): Promise<BiometricVerificationOutcome>;
}

export class DevelopmentBiometricAdapter implements BiometricDeviceAdapter {
  readonly mode: BiometricAdapterMode = 'dev_biometric_adapter';
  readonly label = 'Development / Testing Adapter (Non-Production)';
  readonly hardwareRequired = false;

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async verifyParticipant(
    request: BiometricVerificationRequest
  ): Promise<BiometricVerificationOutcome> {
    const validId = /^GTCH-[0-9]{4}-[A-Z0-9]{4,8}$/.test(request.participantProfileId);
    return {
      method: this.mode,
      result: validId ? 'verified' : 'flagged',
      adapterLabel: this.label,
      message: validId
        ? `Simulated local scanner match confirmed for ${request.participantProfileId} at ${request.station}. No biometric template transmitted or stored.`
        : 'Profile ID format did not match expected GTCH identity pattern.',
      verifiedAt: new Date().toISOString(),
    };
  }
}

export class VendorScannerSdkAdapter implements BiometricDeviceAdapter {
  readonly mode: BiometricAdapterMode = 'vendor_sdk_adapter';
  readonly label = 'Vendor Hardware Scanner Bridge (Local SDK)';
  readonly hardwareRequired = true;

  async isAvailable(): Promise<boolean> {
    // Hardware SDK local bridge must be explicitly installed at the Prayer City check-in workstation
    return false;
  }

  async verifyParticipant(): Promise<BiometricVerificationOutcome> {
    return {
      method: this.mode,
      result: 'flagged',
      adapterLabel: this.label,
      message:
        'No physical fingerprint scanner SDK bridge detected on this workstation. Switch to Manual Identity Verification Fallback or connect the approved vendor scanner service.',
      verifiedAt: new Date().toISOString(),
    };
  }
}

export class ManualIdentityFallbackAdapter implements BiometricDeviceAdapter {
  readonly mode: BiometricAdapterMode = 'manual_id_fallback';
  readonly label = 'Manual Identity & Passport Photo Verification';
  readonly hardwareRequired = false;

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async verifyParticipant(
    request: BiometricVerificationRequest
  ): Promise<BiometricVerificationOutcome> {
    return {
      method: this.mode,
      result: 'verified',
      adapterLabel: this.label,
      message: `Visual passport & Profile ID verification logged by authorised operator at ${request.station} for ${request.participantProfileId}.`,
      verifiedAt: new Date().toISOString(),
    };
  }
}

export function getBiometricAdapter(mode: BiometricAdapterMode): BiometricDeviceAdapter {
  switch (mode) {
    case 'vendor_sdk_adapter':
      return new VendorScannerSdkAdapter();
    case 'manual_id_fallback':
      return new ManualIdentityFallbackAdapter();
    case 'dev_biometric_adapter':
    default:
      return new DevelopmentBiometricAdapter();
  }
}
