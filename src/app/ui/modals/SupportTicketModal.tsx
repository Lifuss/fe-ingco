'use client';

import Modal from 'react-modal';
import { toast } from 'react-toastify';
import { X } from 'lucide-react';
import StatusBadge from '@/app/ui/dashboard/StatusBadge';
import { useUpdateSupportTicketMutation } from '@/lib/appState/api/dashboardApi';
import { SupportTicket } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';
import { customModalStyles } from './CategoryModal';
import { Button } from '../buttons/button';

type SupportTicketModalProps = {
  isOpen: boolean;
  closeModal: () => void;
  ticket: SupportTicket | null;
};

const responsiveModalStyles: Modal.Styles = {
  ...customModalStyles,
  content: {
    ...customModalStyles.content,
    width: '95vw',
    maxWidth: '672px',
    padding: 0,
    overflow: 'hidden',
  },
};

const SupportTicketModal = ({ isOpen, closeModal, ticket }: SupportTicketModalProps) => {
  const [updateSupportTicket, { isLoading }] = useUpdateSupportTicketMutation();

  if (ticket === null) return null;

  const { name, email, createdAt, updatedAt, message, isAnswered, ticketNumber, id, phone } =
    ticket;

  const cleanPhone = phone?.trim() || '';
  const cleanEmail = email?.trim() || '';

  const handleToggleArchive = () => {
    updateSupportTicket({
      ticketId: id,
      isAnswered: !isAnswered,
      ticketNumber,
    })
      .unwrap()
      .then(() => {
        toast.success(isAnswered ? 'Звернення витягнуто з архіву' : 'Звернення успішно виконано');
        closeModal();
      })
      .catch(() => {
        toast.error('Виникла помилка на сервері');
      });
  };

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={closeModal}
      style={responsiveModalStyles}
      ariaHideApp={false}
    >
      <div className="max-h-[90vh] overflow-y-auto bg-white p-5 font-sans text-neutral-800 sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-3 border-b border-neutral-100 pb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-bold text-neutral-900 sm:text-xl">
              Звернення №{ticketNumber}
            </h2>
            <StatusBadge variant={isAnswered ? 'success' : 'warning'}>
              {isAnswered ? 'Опрацьовано' : 'Очікує'}
            </StatusBadge>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Закрити модальне вікно"
            className="shrink-0 cursor-pointer rounded-full p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X size={20} />
          </button>
        </div>

        <dl className="mb-6 grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-[140px_1fr]">
          <dt className="font-semibold text-neutral-500">Дата</dt>
          <dd className="font-medium text-neutral-900 tabular-nums">
            {formatDateTime(createdAt || updatedAt)}
          </dd>

          <dt className="font-semibold text-neutral-500">Ім&apos;я</dt>
          <dd className="font-semibold text-neutral-900">{name?.trim() || '—'}</dd>

          <dt className="font-semibold text-neutral-500">E-mail</dt>
          <dd>
            {cleanEmail ? (
              <a
                href={`mailto:${cleanEmail}`}
                className="font-medium break-all text-blue-600 hover:underline"
              >
                {cleanEmail}
              </a>
            ) : (
              <span className="text-neutral-400">—</span>
            )}
          </dd>

          <dt className="font-semibold text-neutral-500">Телефон</dt>
          <dd>
            {cleanPhone ? (
              <a
                href={`tel:${cleanPhone.replace(/[^\d+]/g, '')}`}
                className="font-medium text-blue-600 tabular-nums hover:underline"
              >
                {cleanPhone}
              </a>
            ) : (
              <span className="text-neutral-400">—</span>
            )}
          </dd>

          <dt className="font-semibold text-neutral-500 sm:pt-2">Повідомлення</dt>
          <dd className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-neutral-800">
            {message?.trim() || '—'}
          </dd>
        </dl>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-neutral-100 pt-4">
          <button
            type="button"
            onClick={closeModal}
            className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-50"
          >
            Закрити
          </button>
          <Button
            type="button"
            className="cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            onClick={handleToggleArchive}
            disabled={isLoading}
          >
            {isLoading
              ? 'Збереження...'
              : isAnswered
                ? 'Витягти з архіву'
                : 'Виконано (Архівувати)'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default SupportTicketModal;
