import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';

import {
  ACCESS_COOKIE,
  ACCESS_TOKEN_TTL_MS,
  GOOGLE_OAUTH_COOKIE,
  GOOGLE_OAUTH_COOKIE_PATH,
  GOOGLE_OAUTH_STATE_TTL_MS,
  REFRESH_COOKIE,
  REFRESH_TOKEN_TTL_MS,
} from './auth.constants.js';
import { AuthOriginGuard } from './auth-origin.guard.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './current-user.decorator.js';
import { EmailDto } from './dto/email.dto.js';
import { GoogleAuthCallbackDto } from './dto/google-auth-callback.dto.js';
import { GoogleAuthStartDto } from './dto/google-auth-start.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { TokenDto } from './dto/token.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolesGuard } from './roles.guard.js';
import type { AuthenticatedUser, AuthSession } from './auth.types.js';

@Controller('auth')
@UseGuards(AuthOriginGuard)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('google')
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  startGoogle(
    @Query() input: GoogleAuthStartDto,
    @Res() response: Response,
  ) {
    const request = this.auth.beginGoogleLogin(input);
    response.cookie(GOOGLE_OAUTH_COOKIE, request.stateCookie, {
      ...this.googleCookieOptions(),
      maxAge: GOOGLE_OAUTH_STATE_TTL_MS,
    });
    return response.redirect(302, request.authorizationUrl);
  }

  @Post('google/callback')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  async completeGoogle(
    @Body() input: GoogleAuthCallbackDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      const result = await this.auth.completeGoogleLogin(
        input.code,
        input.state,
        request.cookies?.[GOOGLE_OAUTH_COOKIE],
      );
      this.setSessionCookies(response, result.session);
      return {
        user: result.session.user,
        redirectTo: result.redirectTo,
      };
    } finally {
      response.clearCookie(GOOGLE_OAUTH_COOKIE, this.googleCookieOptions());
    }
  }

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  register(@Body() input: RegisterDto) {
    return this.auth.register(input);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  async verifyEmail(
    @Body() input: TokenDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.auth.verifyEmail(input.token);
    this.setSessionCookies(response, session);
    return { user: session.user };
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  resendVerification(@Body() input: EmailDto) {
    return this.auth.resendVerification(input.email);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  async login(
    @Body() input: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.auth.login(input.email, input.password);
    this.setSessionCookies(response, session);
    return { user: session.user };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      const session = await this.auth.refresh(
        request.cookies?.[REFRESH_COOKIE],
      );
      this.setSessionCookies(response, session);
      return { user: session.user };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        this.clearSessionCookies(response);
      }

      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.auth.logout(
      request.cookies?.[REFRESH_COOKIE],
      request.cookies?.[ACCESS_COOKIE],
    );
    this.clearSessionCookies(response);
    return { message: 'Signed out.' };
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  forgotPassword(@Body() input: EmailDto) {
    return this.auth.forgotPassword(input.email);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  resetPassword(@Body() input: ResetPasswordDto) {
    return this.auth.resetPassword(input.token, input.password);
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @UseGuards(JwtAuthGuard, RolesGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  private setSessionCookies(
    response: Response,
    session: AuthSession,
  ): void {
    const shared = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/',
    };

    response.cookie(ACCESS_COOKIE, session.accessToken, {
      ...shared,
      maxAge: ACCESS_TOKEN_TTL_MS,
    });
    response.cookie(REFRESH_COOKIE, session.refreshToken, {
      ...shared,
      maxAge: REFRESH_TOKEN_TTL_MS,
    });
  }

  private clearSessionCookies(response: Response): void {
    const options = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/',
    };

    response.clearCookie(ACCESS_COOKIE, options);
    response.clearCookie(REFRESH_COOKIE, options);
  }

  private googleCookieOptions() {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: GOOGLE_OAUTH_COOKIE_PATH,
    };
  }
}
