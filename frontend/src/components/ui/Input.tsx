import { useState } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  leftIcon?: ReactNode;
  error?: string;
  helperText?: string;
  showPasswordToggle?: boolean;
}

export function Input({
  id,
  label,
  leftIcon,
  error,
  helperText,
  showPasswordToggle = false,
  type = 'text',
  className = '',
  disabled,
  ...props
}: InputProps) {
  const [showPassword, setShowPassword] = useState(false);

  const isPasswordType = type === 'password' && showPasswordToggle;
  const resolvedType = isPasswordType ? (showPassword ? 'text' : 'password') : type;

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-1"
      >
        {label}
      </label>

      <div className="relative">
        {leftIcon && (
          <span className="text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            {leftIcon}
          </span>
        )}

        <input
          id={id}
          type={resolvedType}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : helperText ? `${id}-helper` : undefined}
          className={`w-full ${leftIcon ? 'pl-9' : 'pl-3'} ${
            isPasswordType ? 'pr-10' : 'pr-3'
          } py-2 bg-[var(--bg-app)] border ${
            error
              ? 'border-[var(--color-danger)] focus:ring-[var(--color-danger)]'
              : 'border-[var(--border-subtle)] focus:ring-[var(--color-primary)]'
          } rounded-[var(--radius-md)] text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 disabled:opacity-60 transition-colors ${className}`}
          {...props}
        />

        {isPasswordType && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            disabled={disabled}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-main)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:opacity-60 cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>

      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-[var(--color-danger)]">
          {error}
        </p>
      )}

      {!error && helperText && (
        <p id={`${id}-helper`} className="mt-1 text-xs text-[var(--text-muted)]">
          {helperText}
        </p>
      )}
    </div>
  );
}
