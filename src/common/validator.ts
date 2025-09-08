import { BadRequestException } from '@nestjs/common';

export class Validator {
  /**
   * Validates email format
   * @param email - Email to validate
   * @returns true if valid, throws BadRequestException if invalid
   */
  static validateEmail(email: string): boolean {
    if (!email || typeof email !== 'string') {
      throw new BadRequestException('Email is required and must be a string');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new BadRequestException('Invalid email format');
    }

    if (email.length > 100) {
      throw new BadRequestException('Email is too long (max 100 characters)');
    }

    return true;
  }

  /**
   * Validates password strength
   * @param password - Password to validate
   * @returns true if valid, throws BadRequestException if invalid
   */
  static validatePassword(password: string): boolean {
    if (!password || typeof password !== 'string') {
      throw new BadRequestException('Password is required and must be a string');
    }

    if (password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters long');
    }

    if (password.length > 30) {
      throw new BadRequestException('Password is too long (max 30 characters)');
    }

    // Check for at least one uppercase letter, one lowercase letter, one number, and one special character
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);
    const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);

    if (!hasUpperCase || !hasLowerCase || !hasNumbers || !hasSpecialChar) {
      throw new BadRequestException(
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
      );
    }

    return true;
  }

  /**
   * Validates name (first name, last name, full name)
   * @param name - Name to validate
   * @returns true if valid, throws BadRequestException if invalid
   */
  static validateName(name: string): boolean {
    if (!name || typeof name !== 'string') {
      throw new BadRequestException('Name is required and must be a string');
    }

    if (name.trim().length < 2) {
      throw new BadRequestException('Name must be at least 2 characters long');
    }

    if (name.length > 100) {
      throw new BadRequestException('Name is too long (max 100 characters)');
    }

    // Check for valid characters (letters, spaces, hyphens, apostrophes)
    const nameRegex = /^[a-zA-Z\s\-'\.]+$/;
    if (!nameRegex.test(name)) {
      throw new BadRequestException('Name contains invalid characters');
    }

    return true;
  }

  /**
   * Validates role
   * @param role - Role to validate
   * @returns true if valid, throws BadRequestException if invalid
   */
  static validateRole(role: string): boolean {
    if (!role || typeof role !== 'string') {
      throw new BadRequestException('Role is required and must be a string');
    }

    const validRoles = ['user', 'admin', 'bishop', 'eq', 'rs', 'instructor', 'student'];
    if (!validRoles.includes(role.toLowerCase())) {
      throw new BadRequestException(`Invalid role. Must be one of: ${validRoles.join(', ')}`);
    }

    return true;
  }

  /**
   * Validates ward
   * @param ward - Ward to validate
   * @returns true if valid, throws BadRequestException if invalid
   */
  static validateWard(ward: string): boolean {
    if (!ward || typeof ward !== 'string') {
      throw new BadRequestException('Ward is required. Please enter a valid ward.');
    }

    if (ward.trim().length < 2) {
      throw new BadRequestException('Ward must be at least 2 characters long');
    }

    if (ward.length > 100) {
      throw new BadRequestException('Ward is too long (max 100 characters)');
    }

    // Check for valid characters (letters, numbers, spaces, hyphens)
    const wardRegex = /^[a-zA-Z0-9\s\-]+$/;
    if (!wardRegex.test(ward)) {
      throw new BadRequestException('Ward contains invalid characters');
    }

    return true;
  }

  /**
   * Validates phone number
   * @param phone - Phone number to validate
   * @returns true if valid, throws BadRequestException if invalid
   */
  static validatePhone(phone: string): boolean {
    if (!phone || typeof phone !== 'string') {
      throw new BadRequestException('Phone number is required and must be a string');
    }

    // Remove all non-digit characters
    const cleanPhone = phone.replace(/\D/g, '');

    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      throw new BadRequestException('Phone number must be between 10 and 15 digits');
    }

    return true;
  }

  /**
   * Validates URL
   * @param url - URL to validate
   * @returns true if valid, throws BadRequestException if invalid
   */
  static validateUrl(url: string): boolean {
    if (!url || typeof url !== 'string') {
      throw new BadRequestException('URL is required and must be a string');
    }

    try {
      new URL(url);
      return true;
    } catch {
      throw new BadRequestException('Invalid URL format');
    }
  }

  /**
   * Validates date string
   * @param date - Date string to validate
   * @returns true if valid, throws BadRequestException if invalid
   */
  static validateDate(date: string): boolean {
    if (!date || typeof date !== 'string') {
      throw new BadRequestException('Date is required and must be a string');
    }

    // Check if date is in DD-MM-YYYY format
    const dateRegex = /^\d{2}-\d{2}-\d{4}$/;
    if (!dateRegex.test(date)) {
      throw new BadRequestException('Invalid date format. Please use DD-MM-YYYY format');
    }

    // Check if date is in the past
    const today = new Date();
    const inputDate = new Date(date);
    if (inputDate < today) {
      throw new BadRequestException('Date cannot be in the past');
    }
    return true;
  }

  /**
   * Validates numeric range
   * @param value - Value to validate
   * @param min - Minimum value
   * @param max - Maximum value
   * @returns true if valid, throws BadRequestException if invalid
   */
  static validateNumericRange(value: number, min: number, max: number): boolean {
    if (typeof value !== 'number' || isNaN(value)) {
      throw new BadRequestException('Value must be a valid number');
    }

    if (value < min || value > max) {
      throw new BadRequestException(`Value must be between ${min} and ${max}`);
    }

    return true;
  }

  /**
   * Validates string length
   * @param value - String to validate
   * @param min - Minimum length
   * @param max - Maximum length
   * @returns true if valid, throws BadRequestException if invalid
   */
  static validateStringLength(value: string, min: number, max: number): boolean {
    if (!value || typeof value !== 'string') {
      throw new BadRequestException('Value is required and must be a string');
    }

    if (value.length < min || value.length > max) {
      throw new BadRequestException(`String length must be between ${min} and ${max} characters`);
    }

    return true;
  }

  /**
   * Validates required fields in an object
   * @param data - Object to validate
   * @param requiredFields - Array of required field names
   * @returns true if valid, throws BadRequestException if invalid
   */
  static validateRequiredFields(data: any, requiredFields: string[]): boolean {
    if (!data || typeof data !== 'object') {
      throw new BadRequestException('Data is required and must be an object');
    }

    for (const field of requiredFields) {
      if (data[field] === undefined || data[field] === null || data[field] === '') {
        throw new BadRequestException(`Field '${field}' is required`);
      }
    }

    return true;
  }

  /**
   * Sanitizes string input (removes dangerous characters)
   * @param input - String to sanitize
   * @returns Sanitized string
   */
  static sanitizeString(input: string): string {
    if (!input || typeof input !== 'string') {
      return '';
    }

    // Remove potentially dangerous characters
    return input
      .replace(/[<>]/g, '') // Remove < and >
      .replace(/javascript:/gi, '') // Remove javascript: protocol
      .replace(/on\w+=/gi, '') // Remove event handlers
      .trim();
  }
}
