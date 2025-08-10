// lib/auth.ts
import { supabase } from './supabase';

export type Result =
  | { success: true }
  | { success: false; error?: string };

export type OTPChannel = 'sms' | 'whatsapp';
export type RequestOTPOptions = {
  /** 'sms' varsayılan; Twilio/Verify ile WhatsApp OTP kullanıyorsan 'whatsapp' ver */
  channel?: OTPChannel;
  /** Supabase Auth → Bot Detection açıksa zorunlu olabilir */
  captchaToken?: string;
  /**
   * Kullanıcı yoksa oluşturulsun mu?
   * Login-only senaryoda false kalsın (varsayılan).
   */
  createIfMissing?: boolean;
};

function mapAuthError(e?: any): string {
  const code = e?.code || e?.status || e?.name;
  const msg = String(e?.message || e) || 'Unknown error';

  // Sık karşılaşılanlar
  if (code === 'over_request_rate_limit' || code === 429) {
    return 'Çok sık istek yapıldı. Lütfen biraz sonra tekrar deneyin.';
  }
  if (code === 'otp_expired') return 'Kodun süresi doldu. Yeniden kod isteyin.';
  if (code === 'otp_disabled') return 'OTP şu an devre dışı.';
  if (code === 'invalid_credentials') return 'Kod hatalı. Lütfen tekrar deneyin.';
  if (code === 'captcha_verification_failed') return 'Güvenlik doğrulaması başarısız. Lütfen tekrar deneyin.';
  if (msg.includes('Unsupported phone provider')) return 'SMS sağlayıcısı ayarlı değil. Lütfen daha sonra tekrar deneyin.';
  return msg;
}

export const AuthService = {
  /**
   * Kullanıcı VARSA OTP gönderir (Supabase → Phone Provider).
   * Login-only için `createIfMissing:false` kullan.
   * WhatsApp OTP gerekiyorsa channel='whatsapp' ver.
   */
  async requestOTP(phoneE164: string, opts?: RequestOTPOptions): Promise<Result> {
    try {
      const { error } = await supabase.auth.signInWithOtp({
        phone: phoneE164,
        options: {
          channel: opts?.channel ?? 'sms',
          shouldCreateUser: !!opts?.createIfMissing, // default: false (login-only)
          // Bot Detection açıksa bu token’ı geç
          ...(opts?.captchaToken ? { captchaToken: opts.captchaToken } : {}),
        },
      });
      if (error) return { success: false, error: mapAuthError(error) };
      return { success: true };
    } catch (e: any) {
      return { success: false, error: mapAuthError(e) };
    }
  },

  /** OTP doğrula ve session oluştur (type: 'sms' veya WhatsApp için yine 'sms') */
  async verifyOTP(phoneE164: string, code: string): Promise<Result> {
    try {
      const { error } = await supabase.auth.verifyOtp({
        phone: phoneE164,
        token: code,
        type: 'sms',
      });
      if (error) return { success: false, error: mapAuthError(error) };
      return { success: true };
    } catch (e: any) {
      return { success: false, error: mapAuthError(e) };
    }
  },

  /** Yeniden kod yolla (rate-limit’e dikkat) */
  async resendOTP(phoneE164: string, opts?: RequestOTPOptions): Promise<Result> {
    return this.requestOTP(phoneE164, opts);
  },

  /** (İsteğe bağlı) O anki oturum bilgisini hızlıca okuma */
  async getSession() {
    return supabase.auth.getSession();
  },

  /** (İsteğe bağlı) Çıkış */
  async signOut() {
    return supabase.auth.signOut();
  },
};
