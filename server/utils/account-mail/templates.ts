import type { AccountMailMessage } from './transport'

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export function verificationMail(to: string, code: string, locale: 'en' | 'ja', side: 'old' | 'new', requestId: string): AccountMailMessage {
  const subject = locale === 'ja' ? 'OZERO メールアドレス変更の確認コード' : 'OZERO email change verification code'
  const text = locale === 'ja'
    ? `${side === 'old' ? '現在' : '新しい'}メールアドレスの確認コード: ${code}\n有効期限は10分です。このコードを他の人に教えないでください。心当たりがない場合は、このメールを無視してください。`
    : `Your ${side === 'old' ? 'current' : 'new'} email verification code: ${code}\nThis code expires in 10 minutes. Do not share it. If you did not request this change, ignore this email.`
  return { to, subject, text, html: `<p>${escapeHtml(text).replace(/\n/g, '</p><p>')}</p>`, idempotencyKey: `email-change/${requestId}/${side}` }
}

export function emailChangedMail(to: string, locale: 'en' | 'ja', side: 'old' | 'new', requestId: string): AccountMailMessage {
  const subject = locale === 'ja' ? 'OZERO メールアドレスが変更されました' : 'Your OZERO email address has changed'
  const text = locale === 'ja'
    ? 'アカウントのメールアドレスが変更されました。新しいメールアドレスでログインしてください。心当たりがない場合は、OZERO サポートにお問い合わせください。'
    : 'Your account email address has changed. Sign in with your new email address. If you did not make this change, contact OZERO support.'
  return { to, subject, text, html: `<p>${escapeHtml(text)}</p>`, idempotencyKey: `email-change/${requestId}/notice-${side}` }
}
