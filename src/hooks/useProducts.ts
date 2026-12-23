import { useEffect, useState } from 'react';
import {
  fetchProducts,
  fetchCategories,
  fetchBaskets,
  fetchShopSettings,
  DEFAULT_SHOP_SETTINGS,
  type ApiStatus,
  type ShopSettings
} from '../lib/api';
import {
  FALLBACK_PRODUCTS,
  FALLBACK_CATEGORIES,
  FALLBACK_BASKETS,
  type Product,
  type Category,
  type BasketPlan
} from '../data/veggies';
import { withQuantityDefaults } from '../lib/quantity';

export interface CatalogState {
  products: Product[];
  categories: Category[];
  baskets: BasketPlan[];
  settings: ShopSettings;
  status: ApiStatus;
  loading: boolean;
  refresh: () => void;
}

export function useCatalog(): CatalogState {
  const [products, setProducts] = useState<Product[]>(() => FALLBACK_PRODUCTS.map(p => withQuantityDefaults(p)));
  const [categories, setCategories] = useState<Category[]>(FALLBACK_CATEGORIES);
  const [baskets, setBaskets] = useState<BasketPlan[]>(FALLBACK_BASKETS);
  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SHOP_SETTINGS);
  const [status, setStatus] = useState<ApiStatus>('fallback');
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);

    Promise.all([fetchProducts(), fetchCategories(), fetchBaskets(), fetchShopSettings()])
      .then(([productResult, categoryList, basketList, shopSettings]) => {
        if (!alive) return;
        setProducts(productResult.products);
        setCategories(categoryList);
        setBaskets(basketList);
        setSettings(shopSettings);
        setStatus(productResult.status);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [tick]);

  return {
    products,
    categories,
    baskets,
    settings,
    status,
    loading,
    refresh: () => setTick(t => t + 1)
  };
}
