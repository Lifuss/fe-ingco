'use no memo';
'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-toastify';
import { useAppSelector } from '@/lib/hooks';
import { useCreateRetailOrderMutation } from '@/lib/appState/api/ordersApi';
import TurnstileWidget from '@/app/ui/utils/TurnstileWidget';
import NovaPoshtaDelivery from './NovaPoshtaDelivery';
import PaymentMethodSelector, { PaymentMethod } from './PaymentMethodSelector';
import { retailCheckoutSchema, RetailCheckoutFormValues } from '@/lib/validationSchema';
import { UnifiedCartItem } from '@/lib/useCart';
import { CompletedOrderSummary } from './OrderSuccessView';

interface RetailCheckoutFormProps {
  items: UnifiedCartItem[];
  clearCart: () => void;
  onOrderSuccess?: (order: CompletedOrderSummary) => void;
}

export default function RetailCheckoutForm({
  items,
  clearCart,
  onOrderSuccess,
}: RetailCheckoutFormProps) {
  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [turnstileKey, setTurnstileKey] = useState<number>(0);

  const userState = useAppSelector((state) => state.persistedAuthReducer.user);
  const [createRetailOrder, { isLoading: isSubmitting }] = useCreateRetailOrderMutation();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<RetailCheckoutFormValues>({
    resolver: zodResolver(retailCheckoutSchema),
    defaultValues: {
      firstName: userState?.firstName || '',
      lastName: userState?.lastName || '',
      surName: userState?.surName || '',
      phone: userState?.phone || '',
      email: userState?.email || '',
      city: '',
      warehouse: '',
      comment: '',
      paymentMethod: 'CARD',
    },
  });

  const selectedPaymentMethod = watch('paymentMethod');

  const onSubmit = async (values: RetailCheckoutFormValues) => {
    if (!turnstileToken) {
      toast.error('Будь ласка, підтвердіть, що ви не робот');
      return;
    }

    const orderPayload = {
      items: items.map((item) => ({
        productId: item.productId.id,
        quantity: item.quantity,
      })),
      shippingAddress: `${values.city}, ${values.warehouse}`,
      firstName: values.firstName,
      lastName: values.lastName,
      surName: values.surName,
      phone: values.phone,
      email: values.email,
      comment: values.comment || '',
      paymentMethod: values.paymentMethod,
      turnstileToken,
    };

    try {
      const data = await createRetailOrder(orderPayload).unwrap();
      clearCart();
      reset();

      const orderSummary: CompletedOrderSummary = {
        orderCode: data.orderCode,
        email: values.email,
        totalPrice: Number(data.totalPrice),
        recipientName: `${values.firstName} ${values.lastName}`.trim(),
        phone: values.phone,
        shippingAddress: `${values.city}, ${values.warehouse}`,
        products: items.map((item, idx) => {
          const p = data.products?.[idx];
          return {
            id: p?.product?.id || item.productId.id,
            name: p?.product?.name || item.productId.name,
            article: item.productId.article,
            gtin: p?.product?.barcode || item.productId.barcode || null,
            price: p?.price ?? item.unitPrice,
            quantity: p?.quantity ?? item.quantity,
          };
        }),
      };

      if (values.paymentMethod === 'CARD' && data.paymentUrl) {
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('lastRetailOrder', JSON.stringify(orderSummary));
        }
        toast.info(`Замовлення #${data.orderCode} створено! Перенаправляємо на сторінку оплати...`);
        window.location.href = data.paymentUrl;
      } else {
        toast.success(`Замовлення #${data.orderCode} успішно оформлено`);
        onOrderSuccess?.(orderSummary);
      }
    } catch (err: unknown) {
      const error = err as { data?: { message?: string }; message?: string };
      const errMsg = error?.data?.message || error?.message || 'Помилка при оформленні замовлення';
      toast.error(errMsg);
    } finally {
      setTurnstileKey((prev) => prev + 1);
      setTurnstileToken('');
    }
  };

  return (
    <form id="retail-checkout-form" className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs md:p-6">
        <h3 className="mb-4 text-base font-bold text-neutral-900 md:text-lg">1. Контактні дані</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col text-sm">
            <span className="mb-1 font-medium text-neutral-700">
              Ім&apos;я<span className="text-red-600">*</span>
            </span>
            <input
              type="text"
              placeholder="Іван"
              autoComplete="given-name"
              {...register('firstName')}
              className="rounded-lg border border-gray-300 p-2.5 transition-colors outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
            {errors.firstName && (
              <span className="mt-1 text-xs text-rose-600">{errors.firstName.message}</span>
            )}
          </label>
          <label className="flex flex-col text-sm">
            <span className="mb-1 font-medium text-neutral-700">
              Прізвище<span className="text-red-600">*</span>
            </span>
            <input
              type="text"
              placeholder="Петренко"
              autoComplete="family-name"
              {...register('lastName')}
              className="rounded-lg border border-gray-300 p-2.5 transition-colors outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
            {errors.lastName && (
              <span className="mt-1 text-xs text-rose-600">{errors.lastName.message}</span>
            )}
          </label>
          <label className="flex flex-col text-sm">
            <span className="mb-1 font-medium text-neutral-700">
              Телефон<span className="text-red-600">*</span>
            </span>
            <input
              type="tel"
              placeholder="+380..."
              autoComplete="tel"
              {...register('phone')}
              className="rounded-lg border border-gray-300 p-2.5 transition-colors outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
            {errors.phone && (
              <span className="mt-1 text-xs text-rose-600">{errors.phone.message}</span>
            )}
          </label>
          <label className="flex flex-col text-sm">
            <span className="mb-1 font-medium text-neutral-700">
              Email<span className="text-red-600">*</span>
            </span>
            <input
              type="email"
              placeholder="example@mail.com"
              autoComplete="email"
              {...register('email')}
              className="rounded-lg border border-gray-300 p-2.5 transition-colors outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
            {errors.email && (
              <span className="mt-1 text-xs text-rose-600">{errors.email.message}</span>
            )}
          </label>
        </div>
        <div className="mt-4">
          <label className="flex flex-col text-sm">
            <span className="mb-1 font-medium text-neutral-700">
              По батькові{' '}
              <span className="text-xs font-normal text-neutral-400">(необов&apos;язково)</span>
            </span>
            <input
              type="text"
              placeholder="Олександрович"
              autoComplete="additional-name"
              {...register('surName')}
              className="rounded-lg border border-gray-300 p-2.5 transition-colors outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
            {errors.surName && (
              <span className="mt-1 text-xs text-rose-600">{errors.surName.message}</span>
            )}
          </label>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs md:p-6">
        <h3 className="mb-4 text-base font-bold text-neutral-900 md:text-lg">
          2. Доставка Новою Поштою
        </h3>
        <NovaPoshtaDelivery
          onCityChange={(city) => setValue('city', city, { shouldValidate: true })}
          onWarehouseChange={(warehouse) =>
            setValue('warehouse', warehouse, { shouldValidate: true })
          }
          cityError={errors.city?.message}
          warehouseError={errors.warehouse?.message}
        />
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs md:p-6">
        <h3 className="mb-4 text-base font-bold text-neutral-900 md:text-lg">3. Спосіб оплати</h3>
        <PaymentMethodSelector
          value={selectedPaymentMethod}
          onChange={(method: PaymentMethod) =>
            setValue('paymentMethod', method, { shouldValidate: true })
          }
          errorMessage={errors.paymentMethod?.message}
        />
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs md:p-6">
        <h3 className="mb-4 text-base font-bold text-neutral-900 md:text-lg">
          4. Коментар до замовлення
        </h3>
        <label className="flex flex-col text-sm">
          <textarea
            {...register('comment')}
            className="h-24 w-full rounded-lg border border-gray-300 p-2.5 transition-colors outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            placeholder="Вкажіть побажання щодо замовлення чи доставки..."
          />
        </label>
      </div>

      <div className="flex flex-col items-end gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs md:p-6">
        <TurnstileWidget
          key={turnstileKey}
          action="checkout_retail"
          onVerify={setTurnstileToken}
          onExpire={() => setTurnstileToken('')}
          className="my-1 flex w-full justify-end"
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full cursor-pointer items-center justify-center rounded-xl bg-amber-500 px-8 py-3.5 text-base font-bold text-white shadow-md transition-all hover:bg-amber-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {isSubmitting ? 'Оформлення...' : 'Підтвердити замовлення'}
        </button>
      </div>
    </form>
  );
}
