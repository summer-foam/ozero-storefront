import type {
  AuthSession,
  ForgotPasswordRequest,
  LoginRequest,
  MessageResult,
  RegisterRequest,
  ResetPasswordRequest,
} from '~~/types/auth'
import { mapLoginResponse, mapMessageResult, mapVerifyTokenResponse } from '~~/services/adapters/auth.adapter'
import { createApiClient } from './client'

export async function login(request: LoginRequest): Promise<AuthSession> {
  const raw = await createApiClient()('/account/login', {
    method: 'POST',
    body: {
      Account: request.email,
      PassWord: request.password,
    },
  })

  return mapLoginResponse(raw)
}

export async function verifyToken(token: string): Promise<AuthSession> {
  const raw = await createApiClient()('/Account/VerifyToken', {
    method: 'GET',
    query: { token },
  })

  return mapVerifyTokenResponse(raw, token)
}

export async function logout(): Promise<MessageResult> {
  const raw = await createApiClient()('/Account/Logout', {
    method: 'GET',
  })

  return mapMessageResult(raw, 'Logged out.')
}

export async function register(request: RegisterRequest): Promise<MessageResult> {
  const raw = await createApiClient()('/Account/Register', {
    method: 'POST',
    body: {
      email: request.email,
      passWord: request.passWord,
      rePassWord: request.rePassWord,
      eventId: request.eventId ?? '',
    },
  })

  return mapMessageResult(raw, 'Registered.')
}

export async function forgotPassword(request: ForgotPasswordRequest): Promise<MessageResult> {
  const raw = await createApiClient()('/Account/ForgotPassWord', {
    method: 'POST',
    body: { email: request.email },
  })

  return mapMessageResult(raw, 'Password reset instructions sent.')
}

export async function resetPassword(request: ResetPasswordRequest): Promise<MessageResult> {
  const raw = await createApiClient()('/Account/ResetPass', {
    method: 'GET',
    query: {
      email: request.email,
      securityCode: request.securityCode,
      password: request.password,
    },
  })

  return mapMessageResult(raw, 'Password reset complete.')
}
