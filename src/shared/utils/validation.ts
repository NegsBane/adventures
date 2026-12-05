/**
 * Validation utility functions
 */

/** A validator inspects a field value and returns an error message, or undefined if valid. */
export type Validator<T = unknown> = (value: T) => string | undefined;

export const validators = {
  required: (value: unknown): string | undefined => {
    if (!value || (typeof value === 'string' && !value.trim())) {
      return 'This field is required';
    }
    return undefined;
  },

  minLength: (min: number) => (value: string): string | undefined => {
    if (value && value.length < min) {
      return `Must be at least ${min} characters`;
    }
    return undefined;
  },

  maxLength: (max: number) => (value: string): string | undefined => {
    if (value && value.length > max) {
      return `Must be no more than ${max} characters`;
    }
    return undefined;
  },

  number: (value: unknown): string | undefined => {
    if (value !== undefined && value !== null && value !== '' && isNaN(Number(value))) {
      return 'Must be a valid number';
    }
    return undefined;
  },

  positiveNumber: (value: unknown): string | undefined => {
    const num = Number(value);
    if (!isNaN(num) && num <= 0) {
      return 'Must be a positive number';
    }
    return validators.number(value);
  },

  email: (value: string): string | undefined => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (value && !emailRegex.test(value)) {
      return 'Must be a valid email address';
    }
    return undefined;
  }
};

/**
 * Compose multiple validators
 */
// The parameter is named validatorFns so it does not shadow the exported
// `validators` object above.
export const composeValidators = <T,>(...validatorFns: Array<Validator<T>>): Validator<T> =>
  (value: T): string | undefined => {
    for (const validator of validatorFns) {
      const error = validator(value);
      if (error) return error;
    }
    return undefined;
  };
