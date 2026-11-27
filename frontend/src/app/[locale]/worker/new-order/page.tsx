"use client";

import DashboardLayout from "@/components/shared/DashboardLayout";
import ProtectedRoute from "@/components/shared/ProtectedRoute";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import HolidayDayNotice from "@/components/worker/HolidayDayNotice";
import {
  OrderCartPanel,
  OrderItem,
} from "@/components/worker/new-order/OrderCartPanel";
import { CartShortcutBar } from "@/components/worker/new-order/CartShortcutBar";
import {
  groupProductsByCategory,
  matchesProductSearch,
  ProductPicker,
} from "@/components/worker/new-order/ProductPicker";
import { ProductPickRow } from "@/components/worker/new-order/ProductPickRow";
import { QuantityStepper } from "@/components/worker/new-order/QuantityStepper";
import {
  isProductAvailable,
  sortProductsAvailableFirst,
} from "@/components/worker/productAvailability";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "@/i18n/navigation";
import { ordersApi, productsApi } from "@/lib/api";
import { getLocalToday } from "@/lib/localDate";
import { getCategoryDisplayName } from "@/lib/orderCategories";
import { getWorkerBranch } from "@/lib/workerBranch";
import { Product } from "@/types";
import { AlertCircle, Loader2, Package, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

/** Products shown per category in the "forgotten items" dialog before searching. */
const SUGGESTIONS_PER_CATEGORY = 4;

function getApiErrorMessage(err: unknown): string {
  const error = err as {
    response?: {
      data?: {
        message?: string;
        details?: Array<{ field: string; message: string }>;
      };
    };
  };
  const details = error.response?.data?.details;
  if (Array.isArray(details) && details.length > 0) {
    return `Validation failed: ${details
      .map((d) => `${d.field}: ${d.message}`)
      .join(", ")}`;
  }
  return error.response?.data?.message || "Failed to create order";
}

const NewOrder: React.FC = () => {
  const { user } = useAuth();
  const router = useRouter();
  const tp = useTranslations("worker.products");
  const orderBranch = getWorkerBranch(user);
  const cartRef = useRef<HTMLElement>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [requestedDate, setRequestedDate] = useState(getLocalToday);
  const [orderNotes, setOrderNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showSuggestionsModal, setShowSuggestionsModal] = useState(false);
  const [suggestedProducts, setSuggestedProducts] = useState<Product[]>([]);
  const [modalSearchTerm, setModalSearchTerm] = useState("");
  const [modalQuantities, setModalQuantities] = useState<
    Record<string, number>
  >({});

  // Only the first load shows the full-page spinner; focus refreshes update
  // availability in place so the worker keeps their scroll position.
  const fetchProducts = useCallback(async () => {
    try {
      const response = await productsApi.getProducts({ active: "all" });
      // Products with suppliers belong to the purchase catalog only.
      const workerProducts = sortProductsAvailableFirst(
        (response.products || []).filter(
          (product) => !product.supplier || product.supplier.trim() === "",
        ),
      );
      setProducts(workerProducts);
      setError("");
    } catch (err) {
      setError("Failed to load products. Check the connection and try again.");
      console.error("Products fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Refresh availability when the POS tab regains focus.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") fetchProducts();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [fetchProducts]);

  // Drop items that sold out since they were added.
  useEffect(() => {
    if (products.length === 0) return;
    setOrderItems((prev) =>
      prev.filter((item) => {
        const latest = products.find((p) => p._id === item.product._id);
        return latest ? isProductAvailable(latest) : false;
      }),
    );
  }, [products]);

  const quantityById = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of orderItems) map.set(item.product._id, item.quantity);
    return map;
  }, [orderItems]);

  const addProductToOrder = (product: Product, quantity = 1) => {
    if (!isProductAvailable(product)) {
      toast.error(tp("outOfStockToast"));
      return;
    }
    setOrderItems((prev) => {
      const existing = prev.find((item) => item.product._id === product._id);
      if (existing) {
        return prev.map((item) =>
          item.product._id === product._id
            ? { ...item, quantity: item.quantity + quantity }
            : item,
        );
      }
      return [...prev, { product, quantity }];
    });
  };

  const updateItemQuantity = (productId: string, quantity: number) => {
    setOrderItems((prev) =>
      quantity <= 0
        ? prev.filter((item) => item.product._id !== productId)
        : prev.map((item) =>
            item.product._id === productId ? { ...item, quantity } : item,
          ),
    );
  };

  const clearOrder = () => setOrderItems([]);

  const blockedReason = !orderBranch
    ? "Your account has no branch — contact an admin"
    : !requestedDate
      ? "Choose a delivery date"
      : orderItems.length === 0
        ? "Add at least one product"
        : null;

  const submitOrderDirectly = async () => {
    try {
      setSubmitting(true);
      setShowSuggestionsModal(false);
      // Same payload shape as before; `branch` is not in OrderFormData.
      const orderData = {
        requestedDate,
        branch: orderBranch,
        items: orderItems.map((item) => ({
          product: item.product._id,
          quantity: item.quantity,
        })),
        notes: orderNotes || undefined,
      };
      await ordersApi.createOrder(orderData);
      toast.success("Order submitted");
      router.push("/worker/orders");
    } catch (err: unknown) {
      console.error("Order submission error:", err);
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  // Offer "anything you forgot?" before submitting, unless nothing is left.
  const handleSubmitOrder = () => {
    if (blockedReason) {
      toast.error(blockedReason);
      return;
    }
    const inOrder = new Set(orderItems.map((item) => item.product._id));
    const suggestions = products.filter(
      (p) => isProductAvailable(p) && !inOrder.has(p._id),
    );
    if (suggestions.length === 0) {
      submitOrderDirectly();
      return;
    }
    setSuggestedProducts(suggestions);
    setModalSearchTerm("");
    setModalQuantities(Object.fromEntries(suggestions.map((p) => [p._id, 1])));
    setShowSuggestionsModal(true);
  };

  const addProductFromModal = (product: Product) => {
    const quantity = modalQuantities[product._id] || 1;
    addProductToOrder(product, quantity);
    setSuggestedProducts((prev) => prev.filter((p) => p._id !== product._id));
    toast.success(`Added ${quantity} ${product.unit} of ${product.name}`);
  };

  const totalUnits = orderItems.reduce((sum, item) => sum + item.quantity, 0);

  const filteredSuggestions = suggestedProducts.filter((p) =>
    matchesProductSearch(p, modalSearchTerm),
  );

  if (loading) {
    return (
      <ProtectedRoute requiredRole="worker">
        <DashboardLayout>
          <div className="flex h-64 items-center justify-center gap-3 text-gray-600">
            <Loader2 className="size-6 animate-spin" />
            Loading products…
          </div>
        </DashboardLayout>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute requiredRole="worker">
      <DashboardLayout>
        <div className="space-y-4 pb-24 lg:pb-0">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-gray-900">New order</h1>
              <p className="truncate text-sm text-gray-500">
                {orderBranch || "No branch"} · {user?.username ?? "worker"}
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => router.push("/worker/orders")}
              className="h-11 shrink-0 px-4"
            >
              Cancel
            </Button>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <AlertCircle className="size-5 shrink-0 text-red-500" />
              <p className="flex-1">{error}</p>
              <Button
                variant="outline"
                onClick={() => fetchProducts()}
                className="h-10 bg-white"
              >
                Retry
              </Button>
            </div>
          )}

          <HolidayDayNotice requestedDate={requestedDate} />

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[minmax(0,1fr)_380px]">
            <ProductPicker
              products={products}
              quantityById={quantityById}
              onAdd={(product) => addProductToOrder(product)}
              onQuantityChange={updateItemQuantity}
            />

            <OrderCartPanel
              ref={cartRef}
              items={orderItems}
              requestedDate={requestedDate}
              minDate={getLocalToday()}
              notes={orderNotes}
              submitting={submitting}
              blockedReason={blockedReason}
              onRequestedDateChange={setRequestedDate}
              onNotesChange={setOrderNotes}
              onQuantityChange={updateItemQuantity}
              onClear={clearOrder}
              onSubmit={handleSubmitOrder}
            />
          </div>
        </div>

        <CartShortcutBar
          productCount={orderItems.length}
          totalUnits={totalUnits}
          onReview={() =>
            cartRef.current?.scrollIntoView({ behavior: "smooth" })
          }
        />

        <Dialog
          open={showSuggestionsModal}
          onOpenChange={setShowSuggestionsModal}
        >
          <DialogContent className="flex h-[90dvh] max-w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl lg:max-w-3xl">
            <DialogHeader className="border-b px-4 py-4 pr-12 text-left sm:px-6">
              <DialogTitle className="text-lg">Anything you forgot?</DialogTitle>
              <DialogDescription>
                Add missing products, or submit the order as it is.
              </DialogDescription>
            </DialogHeader>

            <div className="border-b px-4 py-3 sm:px-6">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-gray-400" />
                <Input
                  type="search"
                  placeholder="Search products"
                  value={modalSearchTerm}
                  onChange={(e) => setModalSearchTerm(e.target.value)}
                  className="h-11 pl-10 text-base"
                  aria-label="Search suggested products"
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {filteredSuggestions.length === 0 ? (
                <div className="px-4 py-12 text-center">
                  <Package className="mx-auto mb-3 size-10 text-gray-300" />
                  <p className="font-medium text-gray-900">
                    {modalSearchTerm
                      ? "No matching products"
                      : "Every available product is already in your order"}
                  </p>
                </div>
              ) : (
                groupProductsByCategory(filteredSuggestions).map(([category, list]) => {
                  const visible = modalSearchTerm
                    ? list
                    : list.slice(0, SUGGESTIONS_PER_CATEGORY);
                  return (
                    <div key={category}>
                      <h3 className="flex items-baseline justify-between gap-2 border-b border-gray-200 bg-gray-50 px-4 py-2 text-sm font-semibold text-gray-700 sm:px-6">
                        {getCategoryDisplayName(category)}
                        {visible.length < list.length && (
                          <span className="font-normal text-gray-400">
                            {visible.length} of {list.length} · search for more
                          </span>
                        )}
                      </h3>
                      <ul className="divide-y divide-gray-100">
                        {visible.map((product) => (
                          <ProductPickRow
                            key={product._id}
                            product={product}
                            available
                            controls={
                              <>
                                <QuantityStepper
                                  value={modalQuantities[product._id] || 1}
                                  min={1}
                                  label={product.name}
                                  onChange={(q) =>
                                    setModalQuantities((prev) => ({
                                      ...prev,
                                      [product._id]: q,
                                    }))
                                  }
                                />
                                <Button
                                  variant="outline"
                                  onClick={() => addProductFromModal(product)}
                                  className="h-11 border-blue-600 px-4 text-base text-blue-700 hover:bg-blue-50"
                                >
                                  Add
                                </Button>
                              </>
                            }
                          />
                        ))}
                      </ul>
                    </div>
                  );
                })
              )}
            </div>

            <DialogFooter className="flex-row items-center gap-2 border-t px-4 py-3 sm:px-6">
              <p className="mr-auto hidden text-sm text-gray-500 sm:block">
                {orderItems.length}{" "}
                {orderItems.length === 1 ? "product" : "products"} in your
                order
              </p>
              <Button
                variant="outline"
                onClick={() => setShowSuggestionsModal(false)}
                className="h-12 flex-1 text-base sm:flex-none"
              >
                Back to order
              </Button>
              <Button
                onClick={submitOrderDirectly}
                disabled={submitting}
                className="h-12 flex-1 bg-blue-600 text-base text-white hover:bg-blue-700 sm:flex-none sm:px-6"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-5 animate-spin" />
                    Submitting…
                  </>
                ) : (
                  "Submit order"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DashboardLayout>
    </ProtectedRoute>
  );
};

export default NewOrder;
