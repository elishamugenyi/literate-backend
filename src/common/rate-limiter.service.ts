import { Injectable, Logger } from '@nestjs/common';

interface LoginAttempt {
  email: string;
  attempts: number;
  firstAttempt: number;
  blockedUntil: number | null;
}

@Injectable()
export class RateLimiterService {
  private readonly logger = new Logger(RateLimiterService.name);
  private readonly loginAttempts = new Map<string, LoginAttempt>();
  
  // Configuration
  private readonly MAX_ATTEMPTS = 3;
  private readonly BLOCK_DURATION = 15 * 60 * 1000; // 15 minutes in milliseconds
  private readonly CLEANUP_INTERVAL = 30 * 60 * 1000; // 30 minutes in milliseconds

  constructor() {
    // Clean up old entries every 30 minutes
    setInterval(() => this.cleanup(), this.CLEANUP_INTERVAL);
  }

  /**
   * Check if login is allowed for the given email
   * @param email - Email address to check
   * @returns true if login is allowed, false if blocked
   */
  canLogin(email: string): boolean {
    const attempt = this.loginAttempts.get(email);
    
    if (!attempt) {
      return true; // First time login, always allowed
    }

    // Check if still blocked
    if (attempt.blockedUntil && Date.now() < attempt.blockedUntil) {
      const remainingTime = Math.ceil((attempt.blockedUntil - Date.now()) / 1000 / 60);
      this.logger.warn(`Login blocked for ${email}. Try again in ${remainingTime} minutes.`);
      return false;
    }

    // Reset if block period has passed
    if (attempt.blockedUntil && Date.now() >= attempt.blockedUntil) {
      this.loginAttempts.delete(email);
      return true;
    }

    return true;
  }

  /**
   * Record a failed login attempt
   * @param email - Email address that failed login
   */
  recordFailedLogin(email: string): void {
    const now = Date.now();
    const existing = this.loginAttempts.get(email);

    if (!existing) {
      // First failed attempt
      this.loginAttempts.set(email, {
        email,
        attempts: 1,
        firstAttempt: now,
        blockedUntil: null
      });
      this.logger.warn(`First failed login attempt for ${email}`);
      return;
    }

    // Increment attempt count
    existing.attempts += 1;
    
    if (existing.attempts >= this.MAX_ATTEMPTS) {
      // Block the account
      existing.blockedUntil = now + this.BLOCK_DURATION;
      this.logger.warn(`Account ${email} blocked for ${this.BLOCK_DURATION / 1000 / 60} minutes due to ${existing.attempts} failed attempts`);
    } else {
      this.logger.warn(`Failed login attempt ${existing.attempts}/${this.MAX_ATTEMPTS} for ${email}`);
    }
  }

  /**
   * Record a successful login and reset attempts
   * @param email - Email address that successfully logged in
   */
  recordSuccessfulLogin(email: string): void {
    this.loginAttempts.delete(email);
    this.logger.log(`Successful login for ${email}, resetting failed attempts`);
  }

  /**
   * Get remaining attempts for an email
   * @param email - Email address to check
   * @returns Object with remaining attempts and block status
   */
  getLoginStatus(email: string): {
    remainingAttempts: number;
    isBlocked: boolean;
    blockedUntil?: number;
    timeUntilUnblock?: number;
  } {
    const attempt = this.loginAttempts.get(email);
    
    if (!attempt) {
      return {
        remainingAttempts: this.MAX_ATTEMPTS,
        isBlocked: false
      };
    }

    if (attempt.blockedUntil && Date.now() < attempt.blockedUntil) {
      return {
        remainingAttempts: 0,
        isBlocked: true,
        blockedUntil: attempt.blockedUntil,
        timeUntilUnblock: Math.ceil((attempt.blockedUntil - Date.now()) / 1000 / 60)
      };
    }

    return {
      remainingAttempts: Math.max(0, this.MAX_ATTEMPTS - attempt.attempts),
      isBlocked: false
    };
  }

  /**
   * Manually block an email address
   * @param email - Email address to block
   * @param duration - Duration to block in milliseconds (default: 15 minutes)
   */
  blockEmail(email: string, duration: number = this.BLOCK_DURATION): void {
    const now = Date.now();
    this.loginAttempts.set(email, {
      email,
      attempts: this.MAX_ATTEMPTS,
      firstAttempt: now,
      blockedUntil: now + duration
    });
    this.logger.warn(`Manually blocked ${email} for ${duration / 1000 / 60} minutes`);
  }

  /**
   * Manually unblock an email address
   * @param email - Email address to unblock
   */
  unblockEmail(email: string): void {
    this.loginAttempts.delete(email);
    this.logger.log(`Manually unblocked ${email}`);
  }

  /**
   * Get all blocked accounts
   * @returns Array of blocked account information
   */
  getBlockedAccounts(): Array<{
    email: string;
    attempts: number;
    firstAttempt: number;
    blockedUntil: number;
    timeUntilUnblock: number;
  }> {
    const now = Date.now();
    const blocked: Array<{
      email: string;
      attempts: number;
      firstAttempt: number;
      blockedUntil: number;
      timeUntilUnblock: number;
    }> = [];

    for (const [email, attempt] of this.loginAttempts.entries()) {
      if (attempt.blockedUntil && now < attempt.blockedUntil) {
        blocked.push({
          email,
          attempts: attempt.attempts,
          firstAttempt: attempt.firstAttempt,
          blockedUntil: attempt.blockedUntil,
          timeUntilUnblock: Math.ceil((attempt.blockedUntil - now) / 1000 / 60)
        });
      }
    }

    return blocked;
  }

  /**
   * Clean up expired entries
   */
  private cleanup(): void {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [email, attempt] of this.loginAttempts.entries()) {
      // Remove if block period has passed and no recent activity
      if (attempt.blockedUntil && now >= attempt.blockedUntil) {
        // Also remove if no activity for more than 1 hour
        const timeSinceFirstAttempt = now - attempt.firstAttempt;
        if (timeSinceFirstAttempt > 60 * 60 * 1000) { // 1 hour
          this.loginAttempts.delete(email);
          cleanedCount++;
        }
      }
    }

    if (cleanedCount > 0) {
      this.logger.log(`Cleaned up ${cleanedCount} expired login attempt records`);
    }
  }

  /**
   * Get statistics about the rate limiter
   * @returns Object with current statistics
   */
  getStats(): {
    totalTrackedEmails: number;
    blockedAccounts: number;
    activeAttempts: number;
  } {
    const now = Date.now();
    let blockedCount = 0;
    let activeCount = 0;

    for (const attempt of this.loginAttempts.values()) {
      if (attempt.blockedUntil && now < attempt.blockedUntil) {
        blockedCount++;
      } else {
        activeCount++;
      }
    }

    return {
      totalTrackedEmails: this.loginAttempts.size,
      blockedAccounts: blockedCount,
      activeAttempts: activeCount
    };
  }
}
