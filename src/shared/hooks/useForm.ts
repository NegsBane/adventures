import { useState, useCallback, useRef } from 'react';

// Maps each field to a validator that receives that field's own value type.
type FieldValidators<T> = {
  [K in keyof T]?: (value: T[K]) => string | undefined;
};

interface UseFormState<T> {
  values: T;
  errors: Partial<Record<keyof T, string>>;
  setValue: <K extends keyof T>(field: K, value: T[K]) => void;
  setError: (field: keyof T, error: string) => void;
  clearError: (field: keyof T) => void;
  clearErrors: () => void;
  reset: (initialValues?: T) => void;
  validate: (validators: FieldValidators<T>) => boolean;
}

export const useForm = <T extends object>(
  initialValues: T
): UseFormState<T> => {
  const initialValuesRef = useRef(initialValues);
  const [values, setValues] = useState<T>(initialValues);
  const [errors, setErrors] = useState<Partial<Record<keyof T, string>>>({});

  const setValue = useCallback(<K extends keyof T>(field: K, value: T[K]) => {
    setValues(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    setErrors(prev => {
      if (prev[field]) {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      }
      return prev;
    });
  }, []);

  const setError = useCallback((field: keyof T, error: string) => {
    setErrors(prev => ({ ...prev, [field]: error }));
  }, []);

  const clearError = useCallback((field: keyof T) => {
    setErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[field];
      return newErrors;
    });
  }, []);

  const clearErrors = useCallback(() => {
    setErrors({});
  }, []);

  const reset = useCallback((newInitialValues?: T) => {
    const valuesToUse = newInitialValues || initialValuesRef.current;
    setValues(valuesToUse);
    setErrors({});
  }, []); // No dependencies needed since we use ref

  const validate = useCallback((
    fieldValidators: FieldValidators<T>
  ): boolean => {
    const newErrors: Partial<Record<keyof T, string>> = {};
    let isValid = true;

    (Object.keys(fieldValidators) as Array<keyof T>).forEach(field => {
      const validator = fieldValidators[field];
      if (validator) {
        const error = validator(values[field]);
        if (error) {
          newErrors[field] = error;
          isValid = false;
        }
      }
    });

    setErrors(newErrors);
    return isValid;
  }, [values]);

  return {
    values,
    errors,
    setValue,
    setError,
    clearError,
    clearErrors,
    reset,
    validate
  };
};
