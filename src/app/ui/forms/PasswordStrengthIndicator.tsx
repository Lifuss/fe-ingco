'use client';

import React, { useMemo } from 'react';
import { Check } from 'lucide-react';
import { clsx } from 'clsx';

export interface PasswordCriterion {
  id: string;
  label: string;
  isValid: boolean;
  required?: boolean;
}

export interface PasswordStrengthIndicatorProps {
  password?: string;
  className?: string;
}

export function getPasswordCriteria(password: string = ''): PasswordCriterion[] {
  return [
    {
      id: 'length',
      label: 'Мінімум 8 символів',
      isValid: password.length >= 8 && password.length <= 64,
      required: true,
    },
    {
      id: 'uppercase',
      label: 'Велика літера (A-Z)',
      isValid: /[A-Z]/.test(password),
    },
    {
      id: 'lowercase',
      label: 'Мала літера (a-z)',
      isValid: /[a-z]/.test(password),
    },
    {
      id: 'numberOrSymbol',
      label: 'Цифра або спецсимвол (0-9, #, $...)',
      isValid: /[0-9\W_]/.test(password),
    },
  ];
}

export default function PasswordStrengthIndicator({
  password = '',
  className,
}: PasswordStrengthIndicatorProps) {
  const criteria = useMemo(() => getPasswordCriteria(password), [password]);
  const requiredCriteria = useMemo(() => criteria.filter((c) => c.required), [criteria]);
  const optionalCriteria = useMemo(() => criteria.filter((c) => !c.required), [criteria]);
  const hasMinLength = password.length >= 8 && password.length <= 64;
  const rawScore = useMemo(() => criteria.filter((c) => c.isValid).length, [criteria]);
  const displayScore = password.length > 0 && !hasMinLength ? 1 : rawScore;

  const strengthConfig = useMemo(() => {
    if (!password) {
      return {
        label: 'Введіть пароль',
        barColor: 'bg-gray-200',
        textColor: 'text-gray-400',
      };
    }
    if (password.length > 64) {
      return {
        label: 'Задовгий (макс. 64)',
        barColor: 'bg-red-400',
        textColor: 'text-red-500',
      };
    }
    if (!hasMinLength) {
      return {
        label: 'Короткий (мін. 8)',
        barColor: 'bg-red-400',
        textColor: 'text-red-500',
      };
    }
    switch (displayScore) {
      case 1:
        return {
          label: 'Слабкий',
          barColor: 'bg-red-500',
          textColor: 'text-red-500',
        };
      case 2:
        return {
          label: 'Посередній',
          barColor: 'bg-amber-500',
          textColor: 'text-amber-500',
        };
      case 3:
        return {
          label: 'Достатній',
          barColor: 'bg-blue-500',
          textColor: 'text-blue-600',
        };
      case 4:
        return {
          label: 'Надійний',
          barColor: 'bg-emerald-500',
          textColor: 'text-emerald-600',
        };
      default:
        return {
          label: 'Дуже слабкий',
          barColor: 'bg-red-400',
          textColor: 'text-red-400',
        };
    }
  }, [password, hasMinLength, displayScore]);

  return (
    <div
      className={clsx(
        'mt-2 w-full space-y-2.5 rounded-xl border border-gray-100 bg-gray-50/80 p-3',
        className,
      )}
    >
      {/* Progress Bar Header */}
      <div className="flex items-center justify-between text-xs">
        <span className="text-gray-500">Надійність паролю:</span>
        <span
          className={clsx('font-semibold transition-colors duration-200', strengthConfig.textColor)}
        >
          {strengthConfig.label}
        </span>
      </div>

      {/* Segmented Progress Bar */}
      <div
        className="grid grid-cols-4 gap-1.5"
        role="progressbar"
        aria-valuenow={displayScore}
        aria-valuemin={0}
        aria-valuemax={4}
      >
        {[1, 2, 3, 4].map((step) => {
          const isFilled = password.length > 0 && displayScore >= step;
          return (
            <div
              key={step}
              className={clsx(
                'h-1.5 rounded-full transition-all duration-300',
                isFilled ? strengthConfig.barColor : 'bg-gray-200',
              )}
            />
          );
        })}
      </div>

      {/* Required rule */}
      <div className="space-y-1.5 pt-0.5 text-xs">
        {requiredCriteria.map((item) => (
          <div
            key={item.id}
            className={clsx(
              'flex items-center gap-1.5 transition-colors duration-200',
              item.isValid ? 'font-medium text-emerald-700' : 'text-gray-600',
            )}
          >
            <span
              className={clsx(
                'flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-colors duration-200',
                item.isValid ? 'bg-emerald-100 text-emerald-600' : 'bg-gray-200 text-gray-400',
              )}
            >
              <Check size={11} strokeWidth={item.isValid ? 3 : 2} />
            </span>
            <span>
              {item.label}{' '}
              <span className="text-[11px] font-normal text-gray-400">(обов&apos;язково)</span>
            </span>
          </div>
        ))}
      </div>

      {/* Optional strength recommendations */}
      <div className="border-t border-gray-200/70 pt-2">
        <p className="mb-1.5 text-[11px] text-gray-400">
          Рекомендації для надійності (необов&apos;язково):
        </p>
        <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
          {optionalCriteria.map((item) => (
            <div
              key={item.id}
              className={clsx(
                'flex items-center gap-1.5 transition-colors duration-200',
                item.isValid ? 'font-medium text-emerald-700' : 'text-gray-500',
              )}
            >
              <span
                className={clsx(
                  'flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-colors duration-200',
                  item.isValid ? 'bg-emerald-100 text-emerald-600' : 'bg-gray-200 text-gray-400',
                )}
              >
                <Check size={11} strokeWidth={item.isValid ? 3 : 2} />
              </span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
