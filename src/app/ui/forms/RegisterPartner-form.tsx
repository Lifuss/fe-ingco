'use client';

import Link from 'next/link';
import { useAppDispatch, useAppSelector } from '@/lib/hooks';
import { useEffect, useState } from 'react';
import { redirect, useRouter } from 'next/navigation';
import { registerThunk } from '@/lib/appState/user/operation';
import { toast } from 'react-toastify';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerPartnerSchema } from '@/lib/validationSchema';
import { z } from 'zod';
import { Button } from '../buttons/button';
import Loader from '../utils/Loader';
import TurnstileWidget from '../utils/TurnstileWidget';

type RegisterFormData = z.infer<typeof registerPartnerSchema>;

export default function RegisterPartnerForm() {
  const { isAuthenticated } = useAppSelector((state) => state.persistedAuthReducer);
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [turnstileKey, setTurnstileKey] = useState<number>(0);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerPartnerSchema),
  });

  useEffect(() => {
    if (isAuthenticated) {
      redirect('/');
    }
  }, [isAuthenticated]);

  const onSubmit = async (data: RegisterFormData) => {
    try {
      const registerResponse = await dispatch(registerThunk({ ...data, turnstileToken }));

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
        toast.info(
          'Ми постараємося обробити інформацію як найскоріше, якщо уточнень для вашого акаунту буде не потрібно, всі реквізити для входу будуть надіслані на пошту',
          {
            autoClose: 15000,
          },
        );
        toast.info(
          <Link href={'/'}>
            Ознайомлення з продукцією INGCO можна розпочати в роздрібному каталозі
          </Link>,
          {
            autoClose: 15000,
          },
        );
        router.push('/');
        reset();
      }
    } catch (error) {
      setTurnstileKey((prev) => prev + 1);
      setTurnstileToken('');
      console.error(error);
      toast.error('Щось пішло не так, спробуйте ще раз.');
    }
  };

  const errorClassName = 'p-1 text-red-500 text-sm';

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
                className="border-input-border block w-full rounded-2xl border py-[16px] pr-4 pl-4 text-base outline-2 placeholder:text-gray-500"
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
                className="border-input-border block w-full rounded-2xl border py-[16px] pr-4 pl-4 text-base outline-2 placeholder:text-gray-500"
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
              className="border-input-border block w-full rounded-2xl border py-[16px] pr-4 pl-4 text-base outline-2 placeholder:text-gray-500"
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
                className="border-input-border block w-full rounded-2xl border py-[16px] pr-4 pl-4 text-base outline-2 placeholder:text-gray-500"
                id="phone"
                type="tel"
                placeholder="+380671234567"
                autoComplete="tel"
                {...register('phone')}
              />
              {errors.phone && <p className={errorClassName}>{errors.phone.message}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-base" htmlFor="edrpou">
                Код ЄДРПОУ або ІПН <span className="text-red-500">*</span>
              </label>
              <input
                className="border-input-border block w-full rounded-2xl border py-[16px] pr-4 pl-4 text-base outline-2 placeholder:text-gray-500"
                id="edrpou"
                type="text"
                inputMode="numeric"
                placeholder="8 або 10 цифр"
                {...register('edrpou')}
              />
              {errors.edrpou && <p className={errorClassName}>{errors.edrpou.message}</p>}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-base" htmlFor="email">
              Email <span className="text-red-500">*</span>
            </label>
            <input
              className="border-input-border block w-full rounded-2xl border py-[16px] pr-4 pl-4 text-base outline-2 placeholder:text-gray-500"
              id="email"
              type="email"
              placeholder="Ваш email"
              autoComplete="email"
              {...register('email')}
            />
            {errors.email && <p className={errorClassName}>{errors.email.message}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-base" htmlFor="about">
              Розкажіть про себе
            </label>
            <textarea
              className="border-input-border block max-h-56 w-full rounded-2xl border pt-[10px] pr-4 pb-[20px] pl-4 text-base outline-2 placeholder:text-gray-500"
              id="about"
              placeholder="Необов'язкове поле про свою діяльність..."
              {...register('about')}
            />
            {errors.about && <p className={errorClassName}>{errors.about.message}</p>}
          </div>
        </div>

        <TurnstileWidget
          key={turnstileKey}
          action="signup_partner"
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
          Вже зареєстровані та верифіковані?{' '}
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
