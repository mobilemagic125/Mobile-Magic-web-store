import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { CartProvider } from "@/contexts/CartContext";
import { WishlistProvider } from "@/contexts/WishlistContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import CartDrawer from "@/components/CartDrawer";
import ScrollToTop from "@/components/ScrollToTop";
import OfflineNotice from "@/components/OfflineNotice";
import Index from "./pages/Index";

const Shop = lazy(() => import("./pages/Shop"));
const ProductPage = lazy(() => import("./pages/ProductPage"));
const Checkout = lazy(() => import("./pages/Checkout"));
const Admin = lazy(() => import("./pages/Admin"));
const NotFound = lazy(() => import("./pages/NotFound"));
const About = lazy(() => import("./pages/About"));
const Returns = lazy(() => import("./pages/Returns"));
const Contact = lazy(() => import("./pages/Contact"));
const ChatBot = lazy(() => import("@/components/ChatBot"));

const queryClient = new QueryClient();

const PageLoader = () => (
  <div className="min-h-[55vh] flex items-center justify-center px-4">
    <div className="flex flex-col items-center gap-3">
      <div className="w-10 h-10 rounded-full border-[3px] border-primary/20 border-t-primary animate-spin" />
      <span className="text-xs font-bold text-muted-foreground">جاري التحميل...</span>
    </div>
  </div>
);

/** The storefront: header, footer, cart drawer and the shop assistant. */
const StoreLayout = () => (
  <div className="flex flex-col min-h-screen">
    <Header />
    <OfflineNotice />
    <main className="flex-grow">
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/category/:slug" element={<Shop />} />
          <Route path="/product/:id" element={<ProductPage />} />
          <Route path="/checkout" element={<Checkout />} />
          {/* The cart lives at /checkout; /cart is the URL people guess, so send it there. */}
          <Route path="/cart" element={<Navigate to="/checkout" replace />} />
          <Route path="/about" element={<About />} />
          <Route path="/returns" element={<Returns />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </main>
    <Footer />
    <BottomNav />
    <CartDrawer />
    <Suspense fallback={null}>
      <ChatBot />
    </Suspense>
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <WishlistProvider>
        <CartProvider>
          <Toaster />
          <Sonner position="top-center" dir="rtl" richColors />
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <ScrollToTop />
            <Routes>
              {/* The order desk is its own screen, without the shop chrome. */}
              <Route
                path="/admin"
                element={
                  <Suspense fallback={<PageLoader />}>
                    <Admin />
                  </Suspense>
                }
              />
              <Route path="*" element={<StoreLayout />} />
            </Routes>
          </BrowserRouter>
        </CartProvider>
      </WishlistProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
