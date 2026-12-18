import { z } from 'zod';

const nameRegex = /^(?=.*[A-Za-zА-Яа-яЁёІіЇїЄєҐґ])[A-Za-zА-Яа-яЁёІіЇїЄєҐґ'`\u2019-]+$/;
export const edrpouOrIpnRegex = /^(?:\d{8}|\d{10})$/;

const normalizePhone = (value: string): string => {
  const cleaned = value.replace(/[\s\-()]/g, '');
  if (/^0\d{9}$/.test(cleaned)) {
    return `+380${cleaned.slice(1)}`;
  }
  if (/^380\d{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return cleaned;
};

export const basePasswordSchema = z
  .string()
  .min(8, 'Пароль повинен містити від 8 до 20 символів')
  .max(20, 'Пароль повинен містити від 8 до 20 символів')
  .regex(/[A-Z]/, 'Пароль повинен містити хоча б одну велику літеру (A-Z)')
  .regex(/[a-z]/, 'Пароль повинен містити хоча б одну малу літеру (a-z)')
  .regex(/[0-9\W_]/, 'Пароль повинен містити хоча б одну цифру або спецсимвол');
const baseEmailSchema = z.string().trim().email('Некоректний формат email');
const basePhoneSchema = z
  .string()
  .transform(normalizePhone)
  .pipe(
    z
      .string()
      .regex(
        /^\+[1-9]\d{6,14}$/,
        'Введіть коректний номер телефону, наприклад +380671234567 або 0671234567',
      ),
  );
const baseNameSchema = z
  .string()
  .trim()
  .min(2, 'Поле повинно містити принаймні 2 символи')
  .max(60, 'Поле не повинно перевищувати 60 символів');

const optionalSurNameSchema = z
  .string()
  .trim()
  .superRefine((val, ctx) => {
    if (val === '') return;
    if (val.length < 2) {
      ctx.addIssue({
        code: 'custom',
        message: 'Поле повинно містити принаймні 2 символи',
      });
      return;
    }
    if (val.length > 60) {
      ctx.addIssue({
        code: 'custom',
        message: 'Поле не повинно перевищувати 60 символів',
      });
      return;
    }
    if (!nameRegex.test(val)) {
      ctx.addIssue({
        code: 'custom',
        message: 'По батькові може містити тільки літери',
      });
    }
  })
  .optional();

// -----SCHEMAS------
export const registerPartnerSchema = z.object({
  lastName: baseNameSchema.regex(nameRegex, 'Прізвище може містити тільки літери'),
  firstName: baseNameSchema.regex(nameRegex, 'Ім’я може містити тільки літери'),
  surName: optionalSurNameSchema,
  phone: basePhoneSchema,
  edrpou: z
    .string()
    .trim()
    .regex(
      edrpouOrIpnRegex,
      'Введіть коректний код ЄДРПОУ (8 цифр) або ІПН / РНОКПП для ФОП (10 цифр)',
    ),
  email: baseEmailSchema,
  about: z.string().default('').optional(),
});

export const registerClientSchema = z
  .object({
    lastName: baseNameSchema.regex(nameRegex, 'Прізвище може містити тільки літери'),
    firstName: baseNameSchema.regex(nameRegex, 'Ім’я може містити тільки літери'),
    surName: optionalSurNameSchema,
    phone: basePhoneSchema,
    email: baseEmailSchema,
    password: basePasswordSchema,
    checkPassword: z.string(),
  })
  .refine((data) => data.password === data.checkPassword, {
    message: 'Паролі повинні збігатися',
    path: ['checkPassword'],
  });

const baseDeliverySchema = z.object({
  city: z.string().min(1, 'Оберіть населений пункт'),
  warehouse: z.string().min(1, 'Оберіть відділення Нової Пошти'),
  comment: z.string().optional(),
});

export const retailCheckoutSchema = baseDeliverySchema.extend({
  firstName: baseNameSchema.regex(nameRegex, 'Ім’я може містити тільки літери'),
  lastName: baseNameSchema.regex(nameRegex, 'Прізвище може містити тільки літери'),
  surName: optionalSurNameSchema,
  phone: basePhoneSchema,
  email: baseEmailSchema,
  paymentMethod: z.enum(['CARD', 'CASH', 'ENTERPRISE']),
});

export type RetailCheckoutFormValues = z.infer<typeof retailCheckoutSchema>;

export const b2bCheckoutSchema = baseDeliverySchema.extend({
  paymentMethod: z.enum(['ENTERPRISE', 'CASH']),
});

export type B2bCheckoutFormValues = z.infer<typeof b2bCheckoutSchema>;
