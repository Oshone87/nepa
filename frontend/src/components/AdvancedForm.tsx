import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';

interface ValidationRule {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  customValidator?: (value: unknown) => string | null;
  message?: string;
}

interface FormField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url' | 'date' | 'select' | 'textarea' | 'checkbox' | 'radio';
  placeholder?: string;
  options?: { value: string; label: string }[];
  validation?: ValidationRule;
  disabled?: boolean;
  className?: string;
  showPasswordToggle?: boolean;
  autoComplete?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
}

interface FormConfig {
  fields: FormField[];
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  initialValues?: { [key: string]: unknown };
  submitButtonText?: string;
  submitButtonClassName?: string;
  className?: string;
  realTimeValidation?: boolean;
  showValidationSummary?: boolean;
  accessibilityMode?: boolean;
}

interface ValidationError {
  field: string;
  message: string;
  type: 'error' | 'warning' | 'info';
}

interface FormState {
  values: { [key: string]: unknown };
  errors: { [key: string]: string[] };
  touched: { [key: string]: boolean };
  isValid: boolean;
  isSubmitting: boolean;
  isDirty: boolean;
}

export const AdvancedForm: React.FC<FormConfig> = ({
  fields,
  onSubmit,
  initialValues = {},
  submitButtonText = 'Submit',
  submitButtonClassName = '',
  className = '',
  realTimeValidation = true,
  showValidationSummary = true,
  accessibilityMode = false
}) => {
  const [formState, setFormState] = useState<FormState>({
    values: { ...initialValues },
    errors: {},
    touched: {},
    isValid: false,
    isSubmitting: false,
    isDirty: false
  });

  const [showPasswords, setShowPasswords] = useState<{ [key: string]: boolean }>({});
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [validationSummary, setValidationSummary] = useState<ValidationError[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const fieldRefs = useRef<{ [key: string]: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement }>({});

  // Validate a single field
  const validateField = useCallback((fieldName: string, value: unknown, allValues?: Record<string, unknown>): string[] => { // eslint-disable-line @typescript-eslint/no-unused-vars
    const field = fields.find(f => f.name === fieldName);
    if (!field?.validation) return [];

    const errors: string[] = [];
    const validation = field.validation;

    // Required validation
    if (validation.required && (!value || value.toString().trim() === '')) {
      errors.push(validation.message || `${field.label} is required`);
    }

    // Skip other validations if field is empty and not required
    if (!value || value.toString().trim() === '') return errors;

    // Length validations
    if (validation.minLength && value.toString().length < validation.minLength) {
      errors.push(validation.message || `${field.label} must be at least ${validation.minLength} characters`);
    }

    if (validation.maxLength && value.toString().length > validation.maxLength) {
      errors.push(validation.message || `${field.label} must not exceed ${validation.maxLength} characters`);
    }

    // Number validations
    if (field.type === 'number') {
      const numValue = parseFloat(value);
      if (validation.min !== undefined && numValue < validation.min) {
        errors.push(validation.message || `${field.label} must be at least ${validation.min}`);
      }
      if (validation.max !== undefined && numValue > validation.max) {
        errors.push(validation.message || `${field.label} must not exceed ${validation.max}`);
      }
    }

    // Pattern validation
    if (validation.pattern && !validation.pattern.test(value.toString())) {
      errors.push(validation.message || `${field.label} format is invalid`);
    }

    // Email validation
    if (field.type === 'email') {
      const emailPattern = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
      if (!emailPattern.test(value.toString())) {
        errors.push(validation.message || `${field.label} must be a valid email address`);
      }
    }

    // Password validation
    if (field.type === 'password') {
      const password = value.toString();
      if (password.length < 8) {
        errors.push('Password must be at least 8 characters');
      }
      if (!/(?=.*[a-z])/.test(password)) {
        errors.push('Password must contain at least one lowercase letter');
      }
      if (!/(?=.*[A-Z])/.test(password)) {
        errors.push('Password must contain at least one uppercase letter');
      }
      if (!/(?=.*\\d)/.test(password)) {
        errors.push('Password must contain at least one number');
      }
      if (!/(?=.*[@$!%*?&])/.test(password)) {
        errors.push('Password must contain at least one special character');
      }
    }

    // Phone validation
    if (field.type === 'tel') {
      const phonePattern = /^[+]?[\\d\\s\\-()]+$/;
      if (!phonePattern.test(value.toString())) {
        errors.push(validation.message || `${field.label} must be a valid phone number`);
      }
    }

    // URL validation
    if (field.type === 'url') {
      try {
        new URL(value.toString());
      } catch {
        errors.push(validation.message || `${field.label} must be a valid URL`);
      }
    }

    // Custom validator
    if (validation.customValidator) {
      const customError = validation.customValidator(value);
      if (customError) {
        errors.push(customError);
      }
    }

    return errors;
  }, [fields]);

  // Validate entire form
  const validateForm = useCallback((values: Record<string, unknown>): { [key: string]: string[] } => {
    const errors: { [key: string]: string[] } = {};
    
    fields.forEach(field => {
      const fieldErrors = validateField(field.name, values[field.name], values);
      if (fieldErrors.length > 0) {
        errors[field.name] = fieldErrors;
      }
    });

    return errors;
  }, [fields, validateField]);

  // Update validation summary
  useEffect(() => {
    const summary: ValidationError[] = [];
    Object.entries(formState.errors).forEach(([field, errors]) => {
      errors.forEach(error => {
        summary.push({ field, message: error, type: 'error' });
      });
    });
    setValidationSummary(summary);
  }, [formState.errors]);

  // Handle field value change
  const handleFieldChange = useCallback((fieldName: string, value: unknown) => {
    setFormState(prev => {
      const newValues = { ...prev.values, [fieldName]: value };
      const newTouched = { ...prev.touched, [fieldName]: true };
      
      const newErrors = { ...prev.errors };
      
      if (realTimeValidation && newTouched[fieldName]) {
        const fieldErrors = validateField(fieldName, value, newValues);
        if (fieldErrors.length > 0) {
          newErrors[fieldName] = fieldErrors;
        } else {
          delete newErrors[fieldName];
        }
      }

      const isValid = Object.keys(newErrors).length === 0;
      const isDirty = JSON.stringify(newValues) !== JSON.stringify(initialValues);

      return {
        ...prev,
        values: newValues,
        errors: newErrors,
        touched: newTouched,
        isValid,
        isDirty
      };
    });
  }, [realTimeValidation, validateField, initialValues]);

  // Handle field blur
  const handleFieldBlur = useCallback((fieldName: string) => {
    setFormState(prev => {
      const newTouched = { ...prev.touched, [fieldName]: true };
      const fieldErrors = validateField(fieldName, prev.values[fieldName], prev.values);
      const newErrors = { ...prev.errors };
      
      if (fieldErrors.length > 0) {
        newErrors[fieldName] = fieldErrors;
      } else {
        delete newErrors[fieldName];
      }

      const isValid = Object.keys(newErrors).length === 0;

      return {
        ...prev,
        errors: newErrors,
        touched: newTouched,
        isValid
      };
    });
    setFocusedField(null);
  }, [validateField]);

  // Handle form submission
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate all fields
    const errors = validateForm(formState.values);
    
    if (Object.keys(errors).length > 0) {
      setFormState(prev => ({
        ...prev,
        errors,
        touched: fields.reduce((acc, field) => ({ ...acc, [field.name]: true }), {})
      }));
      
      // Focus first error field
      const firstErrorField = Object.keys(errors)[0];
      if (firstErrorField && fieldRefs.current[firstErrorField]) {
        fieldRefs.current[firstErrorField].focus();
      }
      
      return;
    }

    setFormState(prev => ({ ...prev, isSubmitting: true }));

    try {
      await onSubmit(formState.values);
      // Reset form on successful submission
      setFormState({
        values: { ...initialValues },
        errors: {},
        touched: {},
        isValid: false,
        isSubmitting: false,
        isDirty: false
      });
    } catch {
      setFormState(prev => ({ ...prev, isSubmitting: false }));
    }
  }, [formState.values, validateForm, fields, onSubmit, initialValues]);

  // Toggle password visibility
  const togglePasswordVisibility = useCallback((fieldName: string) => {
    setShowPasswords(prev => ({ ...prev, [fieldName]: !prev[fieldName] }));
  }, []);

  // Render form field
  const renderField = useCallback((field: FormField) => {
    const value = formState.values[field.name] || '';
    const errors = formState.errors[field.name] || [];
    const isTouched = formState.touched[field.name];
    const hasError = isTouched && errors.length > 0;
    const isFocused = focusedField === field.name;
    const showPassword = showPasswords[field.name];

    const baseInputClasses = `
      w-full px-3 py-2 border rounded-md transition-colors
      ${hasError ? 'border-red-500 focus:border-red-500' : 'border-gray-300 focus:border-blue-500'}
      ${field.disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'}
      ${accessibilityMode ? 'text-lg' : ''}
      ${field.className || ''}
    `;

    const fieldId = `field-${field.name}`;
    const errorId = `error-${field.name}`;

    return (
      <div key={field.name} className="mb-4">
        <label 
          htmlFor={fieldId}
          className={`block text-sm font-medium mb-1 ${
            hasError ? 'text-red-700' : 'text-gray-700'
          } ${accessibilityMode ? 'text-base' : ''}`}
        >
          {field.label}
          {field.validation?.required && (
            <span className="text-red-500 ml-1" aria-label="required">*</span>
          )}
        </label>

        <div className="relative">
          {field.type === 'textarea' ? (
            <textarea
              id={fieldId}
              ref={el => fieldRefs.current[field.name] = el as HTMLTextAreaElement}
              value={value}
              onChange={(e) => handleFieldChange(field.name, e.target.value)}
              onBlur={() => handleFieldBlur(field.name)}
              onFocus={() => setFocusedField(field.name)}
              disabled={field.disabled}
              placeholder={field.placeholder}
              className={baseInputClasses}
              aria-invalid={hasError}
              aria-describedby={hasError ? errorId : field.ariaDescribedBy}
              rows={4}
            />
          ) : field.type === 'select' ? (
            <select
              id={fieldId}
              ref={el => fieldRefs.current[field.name] = el as HTMLSelectElement}
              value={value}
              onChange={(e) => handleFieldChange(field.name, e.target.value)}
              onBlur={() => handleFieldBlur(field.name)}
              onFocus={() => setFocusedField(field.name)}
              disabled={field.disabled}
              className={baseInputClasses}
              aria-invalid={hasError}
              aria-describedby={hasError ? errorId : field.ariaDescribedBy}
            >
              <option value="">Select an option</option>
              {field.options?.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : field.type === 'checkbox' ? (
            <div className="flex items-center">
              <input
                id={fieldId}
                ref={el => fieldRefs.current[field.name] = el as HTMLInputElement}
                type="checkbox"
                checked={value}
                onChange={(e) => handleFieldChange(field.name, e.target.checked)}
                onBlur={() => handleFieldBlur(field.name)}
                onFocus={() => setFocusedField(field.name)}
                disabled={field.disabled}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                aria-invalid={hasError}
                aria-describedby={hasError ? errorId : field.ariaDescribedBy}
              />
              <label htmlFor={fieldId} className="ml-2 text-sm text-gray-700">
                {field.placeholder}
              </label>
            </div>
          ) : (
            <input
              id={fieldId}
              ref={el => fieldRefs.current[field.name] = el as HTMLInputElement}
              type={showPassword ? 'text' : field.type}
              value={value}
              onChange={(e) => handleFieldChange(field.name, e.target.value)}
              onBlur={() => handleFieldBlur(field.name)}
              onFocus={() => setFocusedField(field.name)}
              disabled={field.disabled}
              placeholder={field.placeholder}
              autoComplete={field.autoComplete}
              className={baseInputClasses}
              aria-invalid={hasError}
              aria-describedby={hasError ? errorId : field.ariaDescribedBy}
              aria-label={field.ariaLabel}
            />
          )}

          {field.type === 'password' && field.showPasswordToggle && (
            <button
              type="button"
              onClick={() => togglePasswordVisibility(field.name)}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Field errors */}
        {hasError && (
          <div id={errorId} className="mt-1" role="alert" aria-live="polite">
            {errors.map((error, index) => (
              <div key={index} className="flex items-center text-sm text-red-600">
                <AlertCircle className="w-4 h-4 mr-1 flex-shrink-0" />
                <span>{error}</span>
              </div>
            ))}
          </div>
        )}

        {/* Field hint for accessibility */}
        {accessibilityMode && !hasError && isFocused && (
          <div className="mt-1 text-sm text-gray-500">
            {field.type === 'email' && 'Enter a valid email address'}
            {field.type === 'password' && 'Password must be at least 8 characters with uppercase, lowercase, number, and special character'}
            {field.type === 'tel' && 'Enter your phone number with country code'}
            {field.type === 'url' && 'Enter a complete URL including http:// or https://'}
          </div>
        )}
      </div>
    );
  }, [formState, focusedField, showPasswords, accessibilityMode, handleFieldChange, handleFieldBlur, togglePasswordVisibility]);

  return (
    <form 
      ref={formRef}
      onSubmit={handleSubmit} 
      className={`space-y-4 ${className}`}
      noValidate
    >
      {/* Validation Summary */}
      {showValidationSummary && validationSummary.length > 0 && (
        <div 
          className="bg-red-50 border border-red-200 rounded-md p-4" 
          role="alert" 
          aria-live="assertive"
        >
          <h3 className="text-sm font-medium text-red-800 mb-2">
            Please fix the following errors:
          </h3>
          <ul className="list-disc list-inside space-y-1">
            {validationSummary.map((error, index) => (
              <li key={index} className="text-sm text-red-700">
                <strong>{error.field}:</strong> {error.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Form Fields */}
      {fields.map(renderField)}

      {/* Submit Button */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-500">
          {formState.isDirty && (
            <span>You have unsaved changes</span>
          )}
        </div>
        
        <button
          type="submit"
          disabled={formState.isSubmitting || !formState.isValid}
          className={`
            px-6 py-2 rounded-md font-medium transition-colors
            ${formState.isSubmitting || !formState.isValid
              ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
              : 'bg-blue-600 text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2'
            }
            ${submitButtonClassName}
            ${accessibilityMode ? 'text-lg px-8 py-3' : ''}
          `}
          aria-label={formState.isSubmitting ? 'Submitting form' : submitButtonText}
        >
          {formState.isSubmitting ? (
            <div className="flex items-center">
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Submitting...
            </div>
          ) : (
            submitButtonText
          )}
        </button>
      </div>

      {/* Form Status for Screen Readers */}
      <div className="sr-only" role="status" aria-live="polite">
        Form is {formState.isValid ? 'valid' : 'invalid'}.
        {formState.isSubmitting && 'Submitting form.'}
      </div>
    </form>
  );
};
