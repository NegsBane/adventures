import { renderHook, act } from '@testing-library/react';
import { useForm } from '../useForm';

describe('useForm Hook', () => {
    describe('Initialization', () => {
        it('should initialize with provided values', () => {
            const initialValues = { name: 'test', email: 'test@example.com' };
            const { result } = renderHook(() => useForm(initialValues));

            expect(result.current.values).toEqual(initialValues);
            expect(result.current.errors).toEqual({});
        });
    });

    describe('setValue', () => {
        it('should update field value', () => {
            const { result } = renderHook(() => useForm({ name: 'initial' }));

            act(() => {
                result.current.setValue('name', 'updated');
            });

            expect(result.current.values.name).toBe('updated');
        });

        it('should clear field error when value changes', () => {
            const { result } = renderHook(() => useForm({ name: '' }));

            // Set an error first
            act(() => {
                result.current.setError('name', 'Required field');
            });

            expect(result.current.errors.name).toBe('Required field');

            // Change the value - should clear the error
            act(() => {
                result.current.setValue('name', 'new value');
            });

            expect(result.current.errors.name).toBeUndefined();
        });
    });

    describe('setError', () => {
        it('should set error for specific field', () => {
            const { result } = renderHook(() => useForm({ name: '' }));

            act(() => {
                result.current.setError('name', 'This field is required');
            });

            expect(result.current.errors.name).toBe('This field is required');
        });

        it('should update existing error', () => {
            const { result } = renderHook(() => useForm({ name: '' }));

            act(() => {
                result.current.setError('name', 'First error');
            });

            act(() => {
                result.current.setError('name', 'Second error');
            });

            expect(result.current.errors.name).toBe('Second error');
        });
    });

    describe('clearError', () => {
        it('should clear error for specific field', () => {
            const { result } = renderHook(() => useForm({ name: '', email: '' }));

            // Set multiple errors
            act(() => {
                result.current.setError('name', 'Name error');
                result.current.setError('email', 'Email error');
            });

            // Clear only name error
            act(() => {
                result.current.clearError('name');
            });

            expect(result.current.errors.name).toBeUndefined();
            expect(result.current.errors.email).toBe('Email error');
        });
    });

    describe('clearErrors', () => {
        it('should clear all errors', () => {
            const { result } = renderHook(() => useForm({ name: '', email: '' }));

            // Set multiple errors
            act(() => {
                result.current.setError('name', 'Name error');
                result.current.setError('email', 'Email error');
            });

            expect(result.current.errors).toEqual({
                name: 'Name error',
                email: 'Email error',
            });

            // Clear all errors
            act(() => {
                result.current.clearErrors();
            });

            expect(result.current.errors).toEqual({});
        });
    });

    describe('validate', () => {
        const validationRules = {
            name: (value: string) => !value ? 'Name is required' : undefined,
            email: (value: string) => !value.includes('@') ? 'Invalid email' : undefined,
        };

        it('should validate all fields with provided rules', () => {
            const { result } = renderHook(() => useForm({ name: '', email: 'invalid' }));

            act(() => {
                result.current.validate(validationRules);
            });

            expect(result.current.errors).toEqual({
                name: 'Name is required',
                email: 'Invalid email',
            });
        });

        it('should return true when all validations pass', () => {
            const { result } = renderHook(() => useForm({ name: 'John', email: 'john@example.com' }));

            let isValid: boolean;
            act(() => {
                isValid = result.current.validate(validationRules);
            });

            expect(isValid!).toBe(true);
            expect(result.current.errors).toEqual({});
        });

        it('should return false when validations fail', () => {
            const { result } = renderHook(() => useForm({ name: '', email: 'invalid' }));

            let isValid: boolean;
            act(() => {
                isValid = result.current.validate(validationRules);
            });

            expect(isValid!).toBe(false);
        });

        it('should handle validation with empty rules', () => {
            const { result } = renderHook(() => useForm({ name: 'test' }));

            let isValid: boolean;
            act(() => {
                isValid = result.current.validate({});
            });

            expect(isValid!).toBe(true);
            expect(result.current.errors).toEqual({});
        });
    });

    describe('reset', () => {
        it('should reset to initial values', () => {
            const initialValues = { name: 'initial', email: 'initial@example.com' };
            const { result } = renderHook(() => useForm(initialValues));

            // Modify the form
            act(() => {
                result.current.setValue('name', 'modified');
                result.current.setError('name', 'Some error');
            });

            // Reset the form
            act(() => {
                result.current.reset();
            });

            expect(result.current.values).toEqual(initialValues);
            expect(result.current.errors).toEqual({});
        });

        it('should reset to new values when provided', () => {
            const initialValues = { name: 'initial' };
            const newValues = { name: 'new' };
            const { result } = renderHook(() => useForm(initialValues));

            act(() => {
                result.current.reset(newValues);
            });

            expect(result.current.values).toEqual(newValues);
        });
    });
});
