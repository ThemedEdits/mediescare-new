'use client';

import { AuthProvider } from './AuthContext';
import { CartProvider } from './CartContext';
import { PageTransitionOverlay } from './PillLoader';
import Header from './Header';
import Footer from './Footer';
import CartDrawer from './CartDrawer';
import WhatsAppFloat from './WhatsAppFloat';
import BackToTopFloat from './BackToTopFloat';

export default function StorefrontShell({ pharmacy, categories, navProducts = [], children }) {
  return (
    <AuthProvider>
      <CartProvider deliveryConfig={pharmacy}>
        <PageTransitionOverlay />
        <div className="flex min-h-screen flex-col overflow-x-clip">
          <Header pharmacy={pharmacy} categories={categories} navProducts={navProducts} />
          <main className="flex-1 min-w-0">{children}</main>
          <Footer pharmacy={pharmacy} categories={categories} />
          <CartDrawer />
          <BackToTopFloat />
          <WhatsAppFloat pharmacy={pharmacy} />
        </div>
      </CartProvider>
    </AuthProvider>
  );
}
