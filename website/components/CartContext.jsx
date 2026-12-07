'use client';

import { createContext, useContext, useEffect, useState } from 'react';

const CartContext = createContext(null);
const STORAGE_KEY = 'mediescare_cart_v1';

export function CartProvider({ children, deliveryConfig }) {
  const [items, setItems] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [lastAddedAt, setLastAddedAt] = useState(0);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (Array.isArray(saved)) setItems(saved);
    } catch (_) {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (_) {}
  }, [items, hydrated]);

  function addItem(product, unit = null, qty = 1) {
    if (!product || !product.inStock) return;
    const chosenUnit = unit || product.units?.[0] || {
      id: `${product.id}-default`,
      name: product.packUnit || 'Pack',
      factor: product.packSize || 1,
      price: product.mrp,
    };
    const count = Math.max(1, Number(qty) || 1);
    setItems((prev) => {
      const idx = prev.findIndex((x) => x.productId === product.id && x.unitId === chosenUnit.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qtyUnits: copy[idx].qtyUnits + count };
        return copy;
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          label: product.label,
          genericName: product.genericName,
          manufacturer: product.manufacturer,
          unitId: chosenUnit.id,
          unitName: chosenUnit.name,
          unitFactor: chosenUnit.factor || 1,
          unitPrice: chosenUnit.price,
          discountPercent: product.discountPercent || 0,
          rxRequired: Boolean(product.rxRequired),
          coldChain: Boolean(product.coldChain),
          availableQty: product.availableQty,
          qtyUnits: count,
        },
      ];
    });
    setLastAddedAt(Date.now());
  }

  function updateQty(productId, unitId, qtyUnits) {
    const q = Math.floor(Number(qtyUnits) || 0);
    if (q <= 0) {
      removeItem(productId, unitId);
      return;
    }
    setItems((prev) => prev.map((x) => (x.productId === productId && x.unitId === unitId ? { ...x, qtyUnits: Math.min(q, 50) } : x)));
  }

  function removeItem(productId, unitId) {
    setItems((prev) => prev.filter((x) => !(x.productId === productId && x.unitId === unitId)));
  }

  function clearCart() {
    setItems([]);
  }

  const fee = deliveryConfig?.deliveryFee ?? 15000;
  const freeAbove = deliveryConfig?.freeDeliveryAbove ?? 250000;

  let gross = 0;
  let discount = 0;
  for (const item of items) {
    const lineGross = item.unitPrice * item.qtyUnits;
    const lineDisc = Math.round((lineGross * (item.discountPercent || 0)) / 100);
    gross += lineGross;
    discount += lineDisc;
  }
  const subtotal = gross - discount;
  const deliveryFee = items.length === 0 ? 0 : (freeAbove > 0 && subtotal >= freeAbove ? 0 : fee);
  const total = subtotal + deliveryFee;
  const totalCount = items.reduce((s, x) => s + x.qtyUnits, 0);
  const hasRxItem = items.some((x) => x.rxRequired);

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        itemCount: totalCount,
        lastAddedAt,
        gross,
        discount,
        subtotal,
        deliveryFee,
        freeAbove,
        total,
        hasRxItem,
        drawerOpen,
        setDrawerOpen,
        addItem,
        updateQty,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
