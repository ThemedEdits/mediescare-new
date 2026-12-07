'use client';

import { useEffect, useRef, useState } from 'react';
import { useBodyScrollLock } from '@/lib/scrollLock';
import { ChevronDownIcon, CloseIcon, InfoCircleIcon, CheckCircleIcon, TrashIcon } from '../Icons';

export function CustomCheckbox({ id, checked, onChange, label, description = '', className = '' }) {
  return (
    <label
      htmlFor={id}
      className={`group flex items-start gap-2.5 cursor-pointer select-none ${className}`}
    >
      <span className="relative mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center">
        <input
          id={id}
          type="checkbox"
          checked={Boolean(checked)}
          onChange={(e) => onChange?.(e.target.checked)}
          className="peer sr-only"
        />
        <span
          className={`flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border transition-colors ${
            checked
              ? 'mc-cb-box-checked'
              : 'border-slate-300 bg-white group-hover:border-[#8fc33e]'
          }`}
        >
          <svg
            viewBox="0 0 16 16"
            className={`w-3.5 h-3.5 fill-none ${checked ? 'mc-cb-tick-checked' : 'opacity-0'}`}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3.5 8.5 6.5 11.5 12.5 5" />
          </svg>
        </span>
      </span>
      <span className="text-sm text-slate-700 leading-snug">
        <span className="font-medium text-slate-800">{label}</span>
        {description ? <span className="block text-xs text-slate-500 mt-0.5">{description}</span> : null}
      </span>
    </label>
  );
}

export function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select option',
  label = '',
  className = '',
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const selected = options.find((opt) => String(opt.value) === String(value));

  useEffect(() => {
    function handleOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    if (open) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleEsc);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {label ? <label className="block text-xs font-semibold text-slate-600 mb-1.5">{label}</label> : null}
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-white px-3.5 py-2 text-left text-sm outline-none focus:outline-none focus-visible:outline-none transition-colors ${
          open ? 'border-[#3da6dd]' : 'border-slate-200 hover:border-slate-300 focus:border-[#3da6dd]'
        } ${disabled ? 'opacity-60 cursor-not-allowed bg-slate-50' : ''}`}
      >
        <span className={`truncate ${selected ? 'text-slate-900 font-medium' : 'text-slate-400'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDownIcon className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${open ? 'rotate-180 text-brand-500' : ''}`} />
      </button>

      {open ? (
        <ul
          role="listbox"
          className="mc-dropdown-slide absolute left-0 right-0 z-50 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
        >
          {options.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            return (
              <li key={String(opt.value)}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange?.(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    isSelected
                      ? 'bg-brand-50 text-brand-700 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected ? (
                    <span className="h-2 w-2 rounded-full bg-brand-400 shrink-0 ml-2" />
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export function CustomDialog({
  open,
  onClose,
  title = '',
  headerIcon = null,
  hideHeader = false,
  maxWidth = 'max-w-lg',
  children,
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  useBodyScrollLock(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }
    setVisible(false);
    const timer = setTimeout(() => setMounted(false), 230);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-[95] flex items-center justify-center p-4 transition-opacity duration-200 ease-out ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div
        className="fixed inset-0 bg-slate-900/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative z-10 w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden will-change-transform transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2'
        }`}
      >
        {!hideHeader ? (
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2.5 min-w-0">
              {headerIcon ? <span className="shrink-0">{headerIcon}</span> : null}
              <h2 className="text-base font-bold text-slate-900 truncate">{title}</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors shrink-0"
            >
              <CloseIcon className="w-5 h-5" />
            </button>
          </div>
        ) : null}
        <div className={hideHeader ? 'overflow-y-auto' : 'overflow-y-auto p-5'}>{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  description = '',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  icon = null,
  bareIcon = false,
  busy = false,
}) {
  const isDanger = variant === 'danger';
  const isWarning = variant === 'warning';
  const isDestructiveLayout = isDanger || isWarning;

  const confirmBtn = (
    <button
      type="button"
      disabled={busy}
      onClick={onConfirm}
      className={`w-full rounded-lg py-2.5 px-4 text-center text-sm font-bold text-white disabled:opacity-60 transition-colors ${
        isDestructiveLayout
          ? 'bg-rose-600 hover:bg-rose-700'
          : 'bg-[#3da6dd] hover:bg-[#2c93c9]'
      }`}
    >
      {busy ? 'Please wait...' : confirmLabel}
    </button>
  );

  const cancelBtn = (
    <button
      type="button"
      disabled={busy}
      onClick={onClose}
      className="w-full rounded-lg border border-slate-200 bg-white py-2.5 px-4 text-center text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors"
    >
      {cancelLabel}
    </button>
  );

  return (
    <CustomDialog
      open={open}
      onClose={busy ? undefined : onClose}
      hideHeader
      maxWidth="max-w-[400px]"
    >
      <div className="relative px-6 pt-8 pb-6 text-center space-y-5">
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-3.5 right-3.5 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 transition-colors"
        >
          <CloseIcon className="w-5 h-5" />
        </button>

        <div className="flex justify-center">
          {bareIcon && icon ? (
            icon
          ) : (
            <span
              className={`inline-flex h-14 w-14 items-center justify-center rounded-full ${
                isDestructiveLayout ? 'bg-rose-100/80' : 'bg-[#e1f3fc]'
              }`}
            >
              <span
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full text-white ${
                  isDestructiveLayout ? 'bg-rose-600' : 'bg-[#3da6dd]'
                }`}
              >
                {icon || (isDanger ? <TrashIcon className="w-4 h-4" /> : <CheckCircleIcon className="w-4 h-4" />)}
              </span>
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
          {description ? (
            <div className="text-sm text-slate-500 leading-relaxed max-w-[320px] mx-auto">
              {description}
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          {isDestructiveLayout ? (
            <>
              {confirmBtn}
              {cancelBtn}
            </>
          ) : (
            <>
              {cancelBtn}
              {confirmBtn}
            </>
          )}
        </div>
      </div>
    </CustomDialog>
  );
}

export function CustomPopover({ trigger, children, align = 'right', className = '' }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    function closeOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, [open]);

  return (
    <div ref={wrapRef} className={`relative inline-block ${className}`}>
      <div onClick={() => setOpen((o) => !o)}>{trigger({ open, setOpen })}</div>
      {open ? (
        <div
          className={`mc-dropdown-slide absolute z-50 mt-2 min-w-[230px] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {typeof children === 'function' ? children({ close: () => setOpen(false) }) : children}
        </div>
      ) : null}
    </div>
  );
}

export function CustomAlert({ variant = 'info', title = '', children, className = '' }) {
  const styles = {
    info: 'border-brand-200 bg-brand-50 text-brand-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-800',
    error: 'border-rose-200 bg-rose-50 text-rose-700',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  };

  return (
    <div role="alert" className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${styles[variant] || styles.info} ${className}`}>
      {variant === 'success' ? (
        <CheckCircleIcon className="w-5 h-5 shrink-0 mt-0.5" />
      ) : (
        <InfoCircleIcon className="w-5 h-5 shrink-0 mt-0.5" />
      )}
      <div className="min-w-0 flex-1">
        {title ? <p className="font-bold mb-0.5">{title}</p> : null}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
