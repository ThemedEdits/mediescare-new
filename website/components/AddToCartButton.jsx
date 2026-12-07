'use client';

import { useEffect, useRef, useState } from 'react';
import { PlusIcon } from './Icons';

export default function AddToCartButton({
  disabled = false,
  label = 'Add to cart',
  disabledLabel = 'Out of stock',
  onAdd,
  className = '',
}) {
  const [loading, setLoading] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function handleClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (disabled || loading) return;

    setLoading(true);
    onAdd?.();

    timerRef.current = setTimeout(() => {
      setLoading(false);
    }, 3250);
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={handleClick}
      className={`mc-cart-btn ${loading ? 'loading' : ''} ${className}`}
      aria-label={disabled ? disabledLabel : label}
    >
      <span>
        {!disabled && <PlusIcon className="w-4 h-4 shrink-0" />}
        <span>{disabled ? disabledLabel : label}</span>
      </span>
      <div className="cart" aria-hidden="true">
        <svg viewBox="0 0 36 26">
          <polyline points="1 2.5 6 2.5 10 18.5 25.5 18.5 28.5 7.5 7.5 7.5" />
          <polyline points="15 13.5 17 15.5 22 10.5" />
        </svg>
      </div>
    </button>
  );
}
