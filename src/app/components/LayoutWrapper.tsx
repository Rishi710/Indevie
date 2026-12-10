"use client";

import React from "react";
import { usePathname } from "next/navigation";
import Header from "./Header";
import Footer from "./Footer";
import { CartProvider } from "../context/CartContext";
import CartDrawer from "./CartDrawer";

interface LayoutWrapperProps {
  children: React.ReactNode;
}

export default function LayoutWrapper({ children }: LayoutWrapperProps) {
  const pathname = usePathname();

  const authRoutes = ["/login", "/register", "/forgot-password"];
  const isAuthPage = authRoutes.includes(pathname) || pathname.startsWith("/account/activate") || pathname.startsWith("/account/reset");

  if (isAuthPage) {
    return <>{children}</>;
  }

  return (
    <CartProvider>
      <Header />
      <CartDrawer />
      {children}
      <Footer />
    </CartProvider>
  );
}
