'use client';

import { Button } from '../buttons/button';
import Link from 'next/link';
import { useAppDispatch, useAppSelector } from '@/lib/hooks';
import { useEffect, useState } from 'react';
import { redirect, useRouter } from 'next/navigation';
import { registerClientThunk } from '@/lib/appState/user/operation';
import { toast } from 'react-toastify';
import { CircleHelp } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerClientSchema } from '@/lib/validationSchema';
import { z } from 'zod';
import Loader from '../utils/Loader';
import TurnstileWidget from '../utils/TurnstileWidget';
import { PasswordInput } from './PasswordInput';
import PasswordStrengthIndicator from './PasswordStrengthIndicator';

type RegisterFormData = z.infer<typeof registerClientSchema>;

export const inputStyle =
  'block w-full rounded-2xl border border-input-border py-[16px] pr-4 pl-4 text-base outline-2 placeholder:text-gray-500';
const errorClassName = 'max-w-[22em] p-1 text-red-500 text-sm';

export default function RegisterClientForm() {
  const { isAuthenticated } = useAppSelector((state) => state.persistedAuthReducer);
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [turnstileKey, setTurnstileKey] = useState<number>(0);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerClientSchema),
    mode: 'onTouched',
  });

  const passwordValue = useWatch({ control, name: 'password' }) || '';

  useEffect(() => {
    if (isAuthenticated) {
      redirect('/');
    }
  }, [isAuthenticated]);

  const onSubmit = async (data: RegisterFormData) => {
    try {
      const { checkPassword: _checkPassword, ...registerData } = data;
      const registerResponse = await dispatch(
        registerClientThunk({ ...registerData, turnstileToken }),
      );

      if (registerResponse.meta.requestStatus === 'rejected') {
        setTurnstileKey((prev) => prev + 1);
        setTurnstileToken('');
        const payload = registerResponse.payload as
          | { status?: number; message?: string }
          | null
          | undefined;
        if (payload?.status === 409 || payload?.message?.includes('already exists')) {
          toast.error('Користувач з таким email або номером телефону вже існує');
        } else if (payload?.message?.includes('CAPTCHA') || payload?.message?.includes('безпеки')) {
          toast.error(payload.message);
        } else {
          toast.error('Помилка авторизації');
        }
      } else {
        toast.success('Ви успішно зареєструвалися');
        router.push('/auth/login');
        reset();
      }
    } catch (error) {
      setTurnstileKey((prev) => prev + 1);
      setTurnstileToken('');
      console.error(error);
      toast.error('Щось пішло не так, спробуйте ще раз.');
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <div className="flex-1 rounded-lg pb-4">
        <div className="flex w-full flex-col gap-2.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-base" htmlFor="lastName">
                Прізвище <span className="text-red-500">*</span>
              </label>
              <input
                className={inputStyle}
                id="lastName"
                type="text"
                placeholder="Прізвище"
                autoComplete="family-name"
                {...register('lastName')}
              />
              {errors.lastName && <p className={errorClassName}>{errors.lastName.message}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-base" htmlFor="firstName">
                Ім&apos;я <span className="text-red-500">*</span>
              </label>
              <input
                className={inputStyle}
                id="firstName"
                type="text"
                placeholder="Ім'я"
                autoComplete="given-name"
                {...register('firstName')}
              />
              {errors.firstName && <p className={errorClassName}>{errors.firstName.message}</p>}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-base" htmlFor="surName">
              По батькові
            </label>
            <input
              className={inputStyle}
              id="surName"
              type="text"
              placeholder="По батькові (необов'язково)"
              autoComplete="additional-name"
              {...register('surName')}
            />
            {errors.surName && <p className={errorClassName}>{errors.surName.message}</p>}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-base" htmlFor="phone">
                Номер телефону <span className="text-red-500">*</span>
              </label>
              <input
                className={inputStyle}
                id="phone"
                type="tel"
                placeholder="+380671234567"
                autoComplete="tel"
                {...register('phone')}
              />
              {errors.phone && <p className={errorClassName}>{errors.phone.message}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-base" htmlFor="email">
                <div className="inline-flex w-full items-center justify-between">
                  <div>
                    Email <span className="text-red-500">*</span>
                  </div>
                  <span
                    className="cursor-help text-gray-400 hover:text-gray-600"
                    title="Ваш email буде логіном для входу"
                  >
                    <CircleHelp size={16} />
                  </span>
                </div>
              </label>
              <input
                className={inputStyle}
                id="email"
                type="email"
                placeholder="Ваш email"
                autoComplete="email"
                {...register('email')}
              />
              {errors.email && <p className={errorClassName}>{errors.email.message}</p>}
            </div>
          </div>
          <div>
            <label className="mb-2 block text-base" htmlFor="password">
              Пароль <span className="text-red-500">*</span>
            </label>
            <PasswordInput
              id="password"
              placeholder="Пароль"
              autoComplete="new-password"
              error={!!errors.password}
              {...register('password')}
            />
            <PasswordStrengthIndicator password={passwordValue} />
            {errors.password && <p className={errorClassName}>{errors.password.message}</p>}
          </div>
          <div>
            <label className="mb-2 block text-base" htmlFor="checkPassword">
              Повторіть пароль <span className="text-red-500">*</span>
            </label>
            <PasswordInput
              id="checkPassword"
              placeholder="Повторіть пароль"
              autoComplete="new-password"
              error={!!errors.checkPassword}
              {...register('checkPassword')}
            />
            {errors.checkPassword && (
              <p className={errorClassName}>{errors.checkPassword.message}</p>
            )}
          </div>
        </div>

        <TurnstileWidget
          key={turnstileKey}
          action="signup_client"
          onVerify={setTurnstileToken}
          onExpire={() => setTurnstileToken('')}
          className="my-2 flex justify-center"
        />

        <Button
          className="text-2x bg-orange-light mt-4 w-full text-2xl hover:bg-orange-400"
          type="submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? <Loader className="mx-auto" size={32} /> : 'Зареєструватися'}
        </Button>
        <p className="mt-8 text-center">
          Вже зареєстровані?{' '}
          <Link
            className="hover:text-orange-light w-fit text-base underline transition-all duration-200 ease-out"
            href={'/auth/login'}
          >
            Ввійти в акаунт
          </Link>
        </p>
        <div className="flex h-8 items-end space-x-1" aria-live="polite" aria-atomic="true"></div>
      </div>
    </form>
  );
}
