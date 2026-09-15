export interface AccountEmailStartInput { newEmail: string; locale?: 'en' | 'ja' | 'ko' }
export interface AccountEmailChallenge { requestId: string; expiresAt: number; resendAt: number }
export interface AccountEmailVerifyInput { requestId: string; oldCode: string; newCode: string }
export interface AccountEmailVerified { ok: true; requiresLogin: true }
