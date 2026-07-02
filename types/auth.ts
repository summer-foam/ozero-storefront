export interface AuthUser {
  id: string
  email: string
}

export interface RememberedAccount {
  email: string
}

export interface AuthSession {
  token: string
  user: AuthUser
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  email: string
  passWord: string
  rePassWord: string
  eventId?: string | number
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ResetPasswordRequest {
  email: string
  securityCode: string
  password: string
}

export interface MessageResult {
  message: string
}
