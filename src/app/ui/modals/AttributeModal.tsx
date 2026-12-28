'use client';

import { useState } from 'react';
import Modal from 'react-modal';
import { toast } from 'react-toastify';
import { Plus } from 'lucide-react';
import {
  useCreateAttributeMutation,
  useUpdateAttributeMutation,
} from '@/lib/appState/api/attributesApi';
import { ProductAttribute } from '@/lib/types';
import AttributeForm from '../forms/AttributeForm';
import { customModalStyles } from './CategoryModal';

interface AttributeModalCreateProps {
  onSuccess?: () => void;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const e = err as { data?: { message?: unknown }; message?: unknown };
    const msg = e.data?.message ?? e.message;
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (Array.isArray(msg) && msg.length > 0) return String(msg[0]);
  }
  return fallback;
}

export const AttributeModalCreate = ({ onSuccess }: AttributeModalCreateProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [createAttribute, { isLoading }] = useCreateAttributeMutation();

  const openModal = () => setIsOpen(true);
  const closeModal = () => setIsOpen(false);

  const handleSubmit = async (data: {
    code: string;
    name: string;
    unit?: string;
    options?: string[];
    isMultiple?: boolean;
  }) => {
    if (isLoading) return;
    try {
      await createAttribute(data).unwrap();
      toast.success(`Характеристику "${data.name}" успішно створено`);
      closeModal();
      onSuccess?.();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Помилка створення характеристики'));
    }
  };

  return (
    <>
      <button
        type="button"
        className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
        onClick={openModal}
      >
        <Plus size={16} />
        <span>Створити нову характеристику</span>
      </button>
      <Modal
        isOpen={isOpen}
        onRequestClose={closeModal}
        style={customModalStyles}
        ariaHideApp={false}
      >
        <AttributeForm handleSubmit={handleSubmit} />
      </Modal>
    </>
  );
};

interface AttributeModalEditProps {
  isOpen: boolean;
  closeModal: () => void;
  defaultValue: ProductAttribute | null;
  onSuccess?: () => void;
}

export const AttributeModalEdit = ({
  isOpen,
  closeModal,
  defaultValue,
  onSuccess,
}: AttributeModalEditProps) => {
  const [updateAttribute, { isLoading }] = useUpdateAttributeMutation();

  const handleSubmit = async (data: {
    code: string;
    name: string;
    unit?: string;
    options?: string[];
    isMultiple?: boolean;
  }) => {
    if (!defaultValue?.id || isLoading) return;
    const { code: _code, ...payload } = data;
    try {
      await updateAttribute({ id: defaultValue.id, ...payload }).unwrap();
      toast.success(`Характеристику "${data.name}" оновлено`);
      closeModal();
      onSuccess?.();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Помилка оновлення характеристики'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={closeModal}
      style={customModalStyles}
      ariaHideApp={false}
    >
      <AttributeForm handleSubmit={handleSubmit} defaultValue={defaultValue || undefined} />
    </Modal>
  );
};
