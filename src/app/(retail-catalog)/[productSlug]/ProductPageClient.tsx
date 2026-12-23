'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';

import Image from 'next/image';
import Modal from 'react-modal';
import { toast } from 'react-toastify';
import Link from 'next/link';
import {
  Heart,
  ShoppingCart,
  Truck,
  ShieldCheck,
  RotateCcw,
  CreditCard,
  Play,
  Info,
  Plus,
  Minus,
  Pencil,
  Phone,
  Copy,
  Check,
  Star,
  Send,
  MessageCircle,
  Bell,
  CheckCircle2,
} from 'lucide-react';
import { getSpecIcon, shouldShowBatteryWarning } from '@/lib/productUtils';
import { isProductOnSale, normalizeProduct, getYoutubeEmbedUrl } from '@/lib/utils';
import { CONTACTS, SOCIAL_LINKS } from '@/lib/constants';

import { useGetCategoriesQuery } from '@/lib/appState/api/categoriesApi';
import { useGetProductBySlugQuery, useGetProductsQuery } from '@/lib/appState/api/productsApi';
import { useAppDispatch, useAppSelector, useIsB2B } from '@/lib/hooks';
import { selectUSDRate } from '@/lib/appState/main/selectors';

import { useAddToCartMutation, useGetCartQuery } from '@/lib/appState/api/cartApi';
import { useAddFavoriteMutation, useDeleteFavoriteMutation } from '@/lib/appState/api/favoritesApi';
import { addProductToLocalStorageCart } from '@/lib/appState/user/slice';
import Breadcrumbs from '~/ui/Breadcrumbs';
import { ProductReviewsSection, getReviewWord } from '~/ui/product/ProductReviewsSection';
import ConsultationModal from '~/ui/modals/ConsultationModal';
import ProductSkeleton from '~/ui/skeletons/ProductSkeleton';
import ProductCard from '@/app/ui/product/ProductCard';
import ProductImageMagnifier from '~/ui/product/ProductImageMagnifier';
import ProductLightboxModal from '~/ui/product/ProductLightboxModal';
import { Product, ReviewStats } from '@/lib/types';

type ProductPageClientProps = {
  initialProduct: Product;
  initialRelatedProducts?: Product[];
  productSlug: string;
  isAdminServer?: boolean;
};

export default function ProductPageClient({
  initialProduct,
  initialRelatedProducts = [],
  productSlug,
  isAdminServer = false,
}: ProductPageClientProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();

  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  // Redux & Auth state
  const isB2b = useIsB2B();

  const user = useAppSelector((state) => state.persistedAuthReducer.user);
  const isAdminClient = isClient && (user?.role === 'ADMIN' || user?.role === 'admin');
  const isAdmin = Boolean(isAdminServer || isAdminClient);

  const { data: queriedProduct } = useGetProductBySlugQuery(productSlug, {
    skip: !isB2b && Boolean(initialProduct),
  });
  // Use initialProduct as fallback to ensure zero layout shift during SSR/Hydration
  const product = queriedProduct || normalizeProduct(initialProduct);

  const { data: categories = [] } = useGetCategoriesQuery('');
  const isAuth = useAppSelector((state) => state.persistedAuthReducer.isAuthenticated);
  const localStorageCart = useAppSelector((state) => state.persistedAuthReducer.localStorageCart);
  const { data: serverCart = [] } = useGetCartQuery({ isRetail: !isB2b }, { skip: !isAuth });
  const favoritesState = useAppSelector(
    (state) => state.persistedAuthReducer.user?.favorites || [],
  );
  const favoritesIdList = favoritesState.map((p: unknown) =>
    typeof p === 'object' && p !== null ? (p as { id: number }).id : Number(p),
  );
  const usdRate = useAppSelector(selectUSDRate);

  // Client-side B2B related products query
  const { data: b2bRelatedData } = useGetProductsQuery(
    {
      page: 1,
      limit: 5,
      isRetail: false,
      category: product?.category?.id ? String(product.category.id) : undefined,
      sortValue: 'default',
    },
    { skip: !isB2b || !product?.category?.id },
  );

  // UI state
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState<number | ''>(1);
  const [activeSection, setActiveSection] = useState('about-product');
  const [isConsultModalOpen, setIsConsultModalOpen] = useState(false);
  const [consultDefaultMessage, setConsultDefaultMessage] = useState<string | undefined>(undefined);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [copiedArticle, setCopiedArticle] = useState(false);
  const [justAddedToCart, setJustAddedToCart] = useState(false);
  const [reviewStats, setReviewStats] = useState<ReviewStats | null>(null);
  const [isBuyBoxCtaVisible, setIsBuyBoxCtaVisible] = useState(true);
  const buyBoxCtaRef = useRef<HTMLDivElement | null>(null);

  const [addToCart, { isLoading: isAddingToCart }] = useAddToCartMutation();
  const [addFavorite] = useAddFavoriteMutation();
  const [deleteFavorite] = useDeleteFavoriteMutation();

  // Filter out the current product from recommendations
  const baseRelated =
    (isB2b && b2bRelatedData?.products ? b2bRelatedData.products : null) ?? initialRelatedProducts;
  const relatedProducts =
    product && baseRelated && baseRelated.length > 0
      ? baseRelated.filter((p) => p.id !== product.id).slice(0, 4)
      : [];
  const hasRelatedProducts = relatedProducts.length > 0;

  // ScrollSpy using IntersectionObserver
  useEffect(() => {
    if (!product) return;
    const sections = ['about-product', 'specifications', 'description', 'reviews'];
    if (hasRelatedProducts) {
      sections.push('cross-sell');
    }

    const observerCallback = (entries: IntersectionObserverEntry[]) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setActiveSection(entry.target.id);
        }
      });
    };

    const observer = new IntersectionObserver(observerCallback, {
      rootMargin: '-60px 0px -50% 0px',
      threshold: 0.1,
    });

    sections.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
    };
  }, [product, hasRelatedProducts]);

  // Track primary Buy Box CTA position via passive scroll/resize for the sticky mobile buy bar
  useEffect(() => {
    const target = buyBoxCtaRef.current;
    if (!target) return;

    const updateVisibility = () => {
      const shouldHideSticky = target.getBoundingClientRect().bottom > 0;
      setIsBuyBoxCtaVisible((prev) => (prev === shouldHideSticky ? prev : shouldHideSticky));
    };

    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    window.addEventListener('resize', updateVisibility, { passive: true });

    return () => {
      window.removeEventListener('scroll', updateVisibility);
      window.removeEventListener('resize', updateVisibility);
    };
  }, [product?.id]);

  if (!product || !product.id) {
    return (
      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 bg-white px-4 pt-8 pb-20 md:px-8 lg:pb-12 xl:px-[60px]">
        <div className="min-h-[550px] w-full">
          <ProductSkeleton />
        </div>
      </main>
    );
  }

  const wholesalePriceUah = Math.ceil((product.price || 0) * usdRate);
  const isOnSale = isProductOnSale(product);
  const stockCount = product.countInStock ?? 0;
  const inStock = stockCount > 0;
  const isLowStock = inStock && stockCount <= 5;

  const hasValidPrice = isB2b
    ? wholesalePriceUah > 0 && (product.price || 0) > 0
    : (isOnSale && product.rrcSale ? product.rrcSale : product.priceRetailRecommendation || 0) > 0;

  const hasRetailSavings =
    !isB2b &&
    isOnSale &&
    Boolean(product.rrcSale && product.rrcSale > 0) &&
    product.priceRetailRecommendation > (product.rrcSale ?? 0);
  const discountPercent = hasRetailSavings
    ? Math.round(
        ((product.priceRetailRecommendation - (product.rrcSale ?? 0)) /
          product.priceRetailRecommendation) *
          100,
      )
    : 0;
  const savingsAmount = hasRetailSavings
    ? Math.round(product.priceRetailRecommendation - (product.rrcSale ?? 0))
    : 0;

  const cartItem = isClient
    ? isAuth
      ? serverCart.find((item) => item.productId?.id === product.id)
      : localStorageCart.find((item) => item.productId?.id === product.id || item.id === product.id)
    : undefined;
  const isInCart = Boolean(cartItem) || justAddedToCart;

  const totalReviews = reviewStats?.totalCount ?? product.reviewCount ?? 0;
  const avgRating = reviewStats?.averageRating ?? product.averageRating ?? 0;

  const openConsultationModal = (customMessage?: string) => {
    setConsultDefaultMessage(customMessage);
    setIsConsultModalOpen(true);
  };

  const handleCopyArticle = async () => {
    if (!product.article) return;
    try {
      await navigator.clipboard.writeText(product.article);
      setCopiedArticle(true);
      toast.success('Артикул скопійовано');
      setTimeout(() => setCopiedArticle(false), 2000);
    } catch {
      toast.error('Не вдалося скопіювати артикул');
    }
  };

  // Favorite toggle
  const isFavorite = favoritesIdList.includes(product.id);
  const handleFavoriteClick = async () => {
    if (!isAuth) {
      toast.info('Будь ласка, увійдіть, щоб додавати товари до обраного.');
      return;
    }
    try {
      if (isFavorite) {
        await deleteFavorite(product.id).unwrap();
        toast.success('Товар вилучено з обраного');
      } else {
        await addFavorite(product.id).unwrap();
        toast.success('Товар додано до обраного');
      }
    } catch {
      toast.error('Не вдалося оновити обране');
    }
  };

  // Add to cart with custom quantity clamped to available stock
  const handleAddToCart = async () => {
    if (!inStock || isAddingToCart) return;
    const requestedQty = typeof quantity === 'number' ? quantity : 1;
    const existingQty = cartItem?.quantity ?? 0;
    const maxAddable = Math.max(0, stockCount - existingQty);
    if (maxAddable <= 0) {
      toast.info(`У кошику вже максимальна доступна кількість (${stockCount} шт.)`);
      return;
    }
    const qty = Math.min(requestedQty, maxAddable);

    if (isAuth) {
      try {
        await addToCart({
          productId: product.id,
          quantity: qty,
          isRetail: !isB2b,
        }).unwrap();
        setJustAddedToCart(true);
        toast.success(`Товар додано до кошика (${qty} шт.)`);
      } catch {
        toast.error('Не вдалося додати товар до кошика');
      }
    } else {
      const { price: _price, priceBulk: _priceBulk, ...normalizedProd } = product;
      dispatch(
        addProductToLocalStorageCart({
          productId: normalizedProd,
          quantity: qty,
          id: product.id,
        }),
      );
      setJustAddedToCart(true);
      toast.success(`Товар додано до кошика (${qty} шт.)`);
    }
  };

  // Qty helpers clamped to stockCount
  const incrementQty = () =>
    setQuantity((prev) => {
      const current = typeof prev === 'number' ? prev : 1;
      if (!inStock) return 1;
      return current < stockCount ? current + 1 : stockCount;
    });
  const decrementQty = () =>
    setQuantity((prev) => (typeof prev === 'number' && prev > 1 ? prev - 1 : 1));
  const handleQtyInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, '');
    if (val === '') {
      setQuantity('');
    } else {
      const num = Number(val);
      const clamped = inStock ? Math.min(num, stockCount) : 1;
      setQuantity(clamped < 1 ? 1 : clamped);
    }
  };
  const handleQtyBlur = () => {
    if (quantity === '') {
      setQuantity(1);
    } else if (inStock && quantity > stockCount) {
      setQuantity(stockCount);
    }
  };

  // Breadcrumbs
  const breadcrumbsItems: { label: string; href?: string }[] = [
    { label: isB2b ? 'Каталог партнера' : 'Головна', href: '/' },
  ];

  const getCategoryHref = (cat: { id: number; slug?: string | null }) =>
    cat.slug ? `/categories/${cat.slug}` : `/?category=${cat.id}`;

  const categoryTrail: { id: number; name: string; slug?: string | null }[] = [];
  if (product.category?.id && categories?.length > 0) {
    let current = categories.find((c) => c.id === product.category?.id);
    const visited = new Set<number>();
    while (current && !visited.has(current.id)) {
      visited.add(current.id);
      categoryTrail.unshift(current);
      current = current.parentId ? categories.find((c) => c.id === current?.parentId) : undefined;
    }
  } else if (product.category?.id && product.category?.name) {
    categoryTrail.push(product.category);
  }

  if (categoryTrail.length > 0) {
    categoryTrail.forEach((cat) => {
      breadcrumbsItems.push({
        label: cat.name,
        href: getCategoryHref(cat),
      });
    });
  } else {
    breadcrumbsItems.push({ label: 'Каталог', href: '/?catalog=true' });
  }
  breadcrumbsItems.push({ label: product.article || product.name });

  const galleryImages: { type: 'image' | 'video'; url: string; className: string }[] = [];

  if (product.images && product.images.length > 0) {
    product.images.forEach((img) => {
      galleryImages.push({
        type: 'image',
        url: img.startsWith('http') ? img : process.env.NEXT_PUBLIC_API + img,
        className: 'object-contain',
      });
    });
  } else if (product.image) {
    galleryImages.push({
      type: 'image',
      url: product.image.startsWith('http')
        ? product.image
        : process.env.NEXT_PUBLIC_API + product.image,
      className: 'object-contain',
    });
  } else {
    galleryImages.push({
      type: 'image',
      url: '/placeholder.webp',
      className: 'object-contain',
    });
  }

  if (product.videoUrl) {
    galleryImages.push({
      type: 'video',
      url: product.videoUrl,
      className: '',
    });
  }

  const imageCount = galleryImages.filter((item) => item.type === 'image').length;

  const handleSwipeNext = () => {
    if (imageCount <= 1) return;
    setActiveImageIndex((prev) => (prev + 1) % imageCount);
  };

  const handleSwipePrev = () => {
    if (imageCount <= 1) return;
    setActiveImageIndex((prev) => (prev - 1 + imageCount) % imageCount);
  };

  // Smooth scroll helper
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      const offset = 60; // Account for sticky menu
      const bodyRect = document.body.getBoundingClientRect().top;
      const elementRect = el.getBoundingClientRect().top;
      const elementPosition = elementRect - bodyRect;
      const offsetPosition = elementPosition - offset;

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth',
      });
    }
  };

  const scrollSpyTabs = [
    { id: 'about-product', label: 'Про товар' },
    { id: 'specifications', label: 'Характеристики' },
    { id: 'description', label: 'Опис' },
    { id: 'reviews', label: 'Відгуки покупців' },
    ...(hasRelatedProducts ? [{ id: 'cross-sell', label: 'Схожі товари' }] : []),
  ];

  return (
    <>
      <main className="flex min-h-[600px] flex-col gap-4 bg-neutral-50 pt-8">
        {/* Dynamic breadcrumbs */}
        <div className="mx-auto w-full max-w-[1440px] px-4 md:px-8 xl:px-[60px]">
          <Breadcrumbs items={breadcrumbsItems} />
        </div>

        {/* ScrollSpy Tabs navigation */}
        <div className="sticky top-0 z-40 w-full border-b border-neutral-200 bg-white shadow-sm">
          <div className="scrollbar-none mx-auto flex max-w-[1440px] gap-6 overflow-x-auto px-4 py-3.5 md:gap-10 md:px-8 xl:px-[60px]">
            {scrollSpyTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => scrollToSection(tab.id)}
                className={`font-display relative cursor-pointer border-b-2 pb-1 text-sm font-semibold whitespace-nowrap transition-all md:text-base ${
                  activeSection === tab.id
                    ? 'text-primary border-primary font-bold'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-10 px-4 pt-6 pb-20 md:px-8 lg:pb-12 xl:px-[60px]">
          <div className="flex w-full flex-col gap-10">
            {/* Section 1: Hero Block (Hero & Buy Box) */}
            <section
              id="about-product"
              className="grid scroll-mt-24 grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8"
            >
              {/* Unified Product Title Header for ALL viewports */}
              <div className="flex items-start justify-between gap-4 lg:col-span-12">
                <div className="flex flex-col gap-1.5">
                  <h1 className="font-display text-xl leading-tight font-bold text-neutral-900 md:text-2xl lg:text-3xl">
                    {product.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="inline-flex items-center gap-1 rounded bg-neutral-200 px-2 py-0.5 font-mono text-[11px] text-neutral-700">
                      <span>Артикул: {product.article}</span>
                      {product.article && (
                        <button
                          type="button"
                          onClick={handleCopyArticle}
                          aria-label="Скопіювати артикул"
                          title="Скопіювати артикул"
                          className="ml-0.5 inline-flex cursor-pointer items-center rounded p-0.5 text-neutral-500 transition-colors hover:bg-neutral-300/70 hover:text-neutral-900"
                        >
                          {copiedArticle ? (
                            <Check size={12} className="text-green-600" />
                          ) : (
                            <Copy size={12} />
                          )}
                        </button>
                      )}
                    </div>
                    {totalReviews > 0 ? (
                      <button
                        type="button"
                        onClick={() => scrollToSection('reviews')}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-neutral-700 transition-colors hover:bg-amber-50 hover:text-amber-700"
                      >
                        <Star size={14} className="fill-amber-400 text-amber-400" />
                        <span>{avgRating.toFixed(1)}</span>
                        <span className="font-normal text-neutral-500">
                          ({totalReviews} {getReviewWord(totalReviews)})
                        </span>
                      </button>
                    ) : (
                      reviewStats !== null && (
                        <button
                          type="button"
                          onClick={() => scrollToSection('reviews')}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-neutral-500 transition-colors hover:text-neutral-800"
                        >
                          <Star size={13} className="text-neutral-300" />
                          <span>Немає відгуків · Залишити відгук</span>
                        </button>
                      )
                    )}
                    {isAdmin && (
                      <Link
                        href={`/dashboard/product/edit/${product.id}`}
                        className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 font-sans text-xs font-bold text-amber-800 transition-colors hover:bg-amber-200"
                        title="Редагувати в адмінці"
                      >
                        <Pencil size={12} />
                        <span>Редагувати в адмінці</span>
                      </Link>
                    )}
                  </div>
                </div>

                {/* Favorite button on desktop */}
                <button
                  onClick={handleFavoriteClick}
                  className={`hidden cursor-pointer rounded-full border p-2.5 transition-all lg:flex ${
                    isFavorite
                      ? 'border-red-200 bg-red-50 text-red-500 shadow-sm'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700'
                  }`}
                  title={isFavorite ? 'Вилучити з обраного' : 'Додати в обране'}
                >
                  <Heart size={20} className={isFavorite ? 'fill-current' : ''} />
                </button>
              </div>

              {/* Left Column: Gallery & Micro Features */}
              <div className="flex flex-col gap-6 lg:col-span-6">
                {/* Main Media Box */}
                {galleryImages[activeImageIndex].type === 'image' ? (
                  <ProductImageMagnifier
                    src={galleryImages[activeImageIndex].url || '/placeholder-image.jpg'}
                    alt={product.name}
                    badges={product.badges}
                    priority
                    className={galleryImages[activeImageIndex].className}
                    onOpenLightbox={() => setIsLightboxOpen(true)}
                    onSwipeNext={handleSwipeNext}
                    onSwipePrev={handleSwipePrev}
                    currentIndex={activeImageIndex}
                    totalCount={imageCount}
                  />
                ) : (
                  <div className="relative mx-auto flex aspect-square w-full max-w-[580px] items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm select-none md:p-4">
                    <div
                      onClick={() => setIsVideoModalOpen(true)}
                      className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-xl bg-neutral-100/50 transition-colors hover:bg-neutral-100"
                    >
                      <div className="bg-primary-500 shadow-primary-500/20 flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition-transform duration-300 hover:scale-105">
                        <Play size={28} fill="currentColor" className="ml-1" />
                      </div>
                      <span className="font-display text-sm font-semibold text-neutral-800">
                        Дивитися відеоогляд
                      </span>
                    </div>
                  </div>
                )}

                {/* Thumbnails row */}
                <div className="mx-auto grid w-full max-w-[580px] grid-cols-4 gap-3 select-none">
                  {galleryImages.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        if (item.type === 'video') {
                          setIsVideoModalOpen(true);
                        } else {
                          setActiveImageIndex(idx);
                        }
                      }}
                      className={`flex aspect-square w-full cursor-pointer items-center justify-center rounded-xl border bg-white p-2 transition-all ${
                        item.type !== 'video' && activeImageIndex === idx
                          ? 'border-primary bg-primary-50/20 ring-primary shadow-sm ring-1'
                          : 'border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      {item.type === 'image' ? (
                        <Image
                          src={item.url || '/placeholder-image.jpg'}
                          alt={`${product.name} — фото ${idx + 1}`}
                          width={80}
                          height={80}
                          className={`max-h-full w-auto object-contain ${item.className}`}
                        />
                      ) : (
                        <div className="hover:text-primary flex flex-col items-center justify-center gap-1 text-neutral-500">
                          <Play size={24} className="stroke-[2.5]" />
                          <span className="text-[10px] font-bold tracking-wider uppercase">
                            Відео
                          </span>
                        </div>
                      )}
                    </button>
                  ))}
                </div>

                {/* Specific layout short badges */}
                {product.characteristics && product.characteristics.length > 0 && (
                  <div
                    className={`mx-auto grid w-full max-w-[580px] gap-3 text-center ${
                      product.characteristics.slice(0, 3).length === 1
                        ? 'max-w-[180px] grid-cols-1'
                        : product.characteristics.slice(0, 3).length === 2
                          ? 'max-w-[360px] grid-cols-2'
                          : 'grid-cols-3'
                    }`}
                  >
                    {product.characteristics.slice(0, 3).map((char, index) => (
                      <div
                        key={char.code || index}
                        className="bg-primary-50/40 border-primary-100/60 flex min-h-[90px] flex-col items-center justify-center gap-1.5 rounded-xl border p-3 shadow-sm"
                      >
                        {getSpecIcon(char.name, char.code)}
                        <span
                          className="max-w-full truncate text-[10px] font-semibold text-neutral-500 uppercase"
                          title={char.name}
                        >
                          {char.name}
                        </span>
                        <span
                          className="font-display max-w-full truncate text-xs font-bold text-neutral-900 md:text-sm"
                          title={Array.isArray(char.value) ? char.value.join(', ') : char.value}
                        >
                          {Array.isArray(char.value) ? char.value.join(', ') : char.value}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column: Buy Box Card */}
              <div className="relative lg:col-span-6">
                <div className="flex flex-col gap-5 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm lg:sticky lg:top-[128px]">
                  {/* Stock Availability */}
                  <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
                    {!inStock ? (
                      <>
                        <span className="flex h-2.5 w-2.5 items-center justify-center rounded-full bg-red-500">
                          <span className="h-1 w-1 rounded-full bg-white"></span>
                        </span>
                        <span className="text-xs font-semibold text-red-600 md:text-sm">
                          Немає в наявності
                        </span>
                      </>
                    ) : isLowStock ? (
                      <>
                        <span className="flex h-2.5 w-2.5 items-center justify-center rounded-full bg-amber-500">
                          <span className="h-1 w-1 rounded-full bg-white"></span>
                        </span>
                        <span className="text-xs font-semibold text-amber-600 md:text-sm">
                          Залишилось {stockCount} шт.
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="flex h-2.5 w-2.5 items-center justify-center rounded-full bg-green-500">
                          <span className="h-1 w-1 rounded-full bg-white"></span>
                        </span>
                        <span className="text-xs font-semibold text-green-600 md:text-sm">
                          В наявності ({stockCount > 50 ? '>50 шт.' : `${stockCount} шт.`})
                        </span>
                      </>
                    )}
                  </div>

                  {/* P20S Solo Battery Warning in Buy Box */}
                  {shouldShowBatteryWarning(product) && (
                    <button
                      type="button"
                      onClick={() => scrollToSection('specifications')}
                      className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-left transition-colors hover:bg-amber-100/70"
                    >
                      <Info size={16} className="mt-0.5 shrink-0 text-amber-600" />
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-amber-900">
                          Без АКБ та ЗП (P20S)
                        </span>
                        <span className="text-[11px] text-amber-700">
                          Постачається без акумулятора та зарядного пристрою · Детальніше ↓
                        </span>
                      </div>
                    </button>
                  )}

                  {/* Price and Counter Row */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-2">
                    <div className="flex flex-col">
                      {isB2b ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs font-semibold text-neutral-400 uppercase">
                            Ціна партнера
                          </span>
                          {wholesalePriceUah > 0 && (product.price || 0) > 0 ? (
                            <>
                              <div className="flex items-baseline gap-2">
                                <span className="font-display text-2xl font-bold text-neutral-900">
                                  {Math.round(wholesalePriceUah).toLocaleString('uk-UA')} ₴
                                </span>
                              </div>
                              <span className="text-xs font-bold tracking-wide text-neutral-400">
                                ${Number(product.price || 0).toFixed(2)} / од.
                              </span>
                              <div className="mt-2 flex flex-col gap-1 text-[11px] font-semibold text-neutral-500">
                                <span>
                                  РРЦ:{' '}
                                  {Math.round(
                                    product.priceRetailRecommendation || 0,
                                  ).toLocaleString('uk-UA')}{' '}
                                  ₴
                                  {product.priceRetailRecommendation > wholesalePriceUah && (
                                    <span className="ml-1.5 font-bold text-teal-600">
                                      (Маржа:{' '}
                                      {Math.ceil(
                                        ((product.priceRetailRecommendation - wholesalePriceUah) /
                                          product.priceRetailRecommendation) *
                                          100,
                                      )}
                                      % / +
                                      {Math.round(
                                        product.priceRetailRecommendation - wholesalePriceUah,
                                      ).toLocaleString('uk-UA')}{' '}
                                      ₴)
                                    </span>
                                  )}
                                </span>
                                {isOnSale &&
                                  product.rrcSale &&
                                  product.rrcSale > wholesalePriceUah && (
                                    <span className="font-bold text-red-500">
                                      РРЦ Акція:{' '}
                                      {Math.round(product.rrcSale).toLocaleString('uk-UA')} ₴
                                      <span className="ml-1.5 font-bold text-teal-600">
                                        (Маржа:{' '}
                                        {Math.ceil(
                                          ((product.rrcSale - wholesalePriceUah) /
                                            product.rrcSale) *
                                            100,
                                        )}
                                        % / +
                                        {Math.round(
                                          product.rrcSale - wholesalePriceUah,
                                        ).toLocaleString('uk-UA')}{' '}
                                        ₴)
                                      </span>
                                    </span>
                                  )}
                              </div>
                            </>
                          ) : (
                            <div className="flex flex-col gap-1 py-1">
                              <span className="font-display text-2xl font-bold text-amber-600">
                                Ціна за запитом
                              </span>
                              {product.priceRetailRecommendation > 0 && (
                                <span className="text-xs font-semibold text-neutral-500">
                                  РРЦ:{' '}
                                  {Math.round(product.priceRetailRecommendation).toLocaleString(
                                    'uk-UA',
                                  )}{' '}
                                  ₴
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <>
                          <span className="text-xs font-semibold text-neutral-400 uppercase">
                            Ціна
                          </span>
                          <div className="flex flex-wrap items-baseline gap-2">
                            {isOnSale && product.rrcSale && product.rrcSale > 0 ? (
                              <>
                                <span className="font-display text-primary text-2xl font-bold">
                                  {Math.round(product.rrcSale).toLocaleString('uk-UA')} ₴
                                </span>
                                {product.priceRetailRecommendation > 0 && (
                                  <span className="text-sm text-neutral-400 line-through">
                                    {Math.round(
                                      product.priceRetailRecommendation || 0,
                                    ).toLocaleString('uk-UA')}{' '}
                                    ₴
                                  </span>
                                )}
                              </>
                            ) : product.priceRetailRecommendation > 0 ? (
                              <span className="font-display text-2xl font-bold text-neutral-900">
                                {Math.round(product.priceRetailRecommendation || 0).toLocaleString(
                                  'uk-UA',
                                )}{' '}
                                ₴
                              </span>
                            ) : (
                              <span className="font-display text-2xl font-bold text-amber-600">
                                Ціна за запитом
                              </span>
                            )}
                          </div>
                          {hasRetailSavings && discountPercent > 0 && savingsAmount > 0 && (
                            <span className="mt-1 inline-flex w-fit items-center rounded-md bg-red-50 px-2 py-0.5 text-xs font-bold text-red-600 ring-1 ring-red-200/70">
                              -{discountPercent}% · Економія {savingsAmount.toLocaleString('uk-UA')}{' '}
                              ₴
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {/* Quantity counter */}
                    {hasValidPrice && inStock && (
                      <div className="flex flex-col items-end gap-1">
                        <span className="mr-1 text-xs font-semibold text-neutral-400 uppercase">
                          Кількість
                        </span>
                        <div className="flex h-10 w-[120px] items-center overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50 shadow-inner">
                          <button
                            onClick={decrementQty}
                            disabled={typeof quantity === 'number' && quantity <= 1}
                            aria-label="Зменшити кількість товару"
                            className="flex h-full w-10 cursor-pointer items-center justify-center text-neutral-500 transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
                            type="button"
                          >
                            <Minus size={14} />
                          </button>
                          <input
                            id="product-quantity-input"
                            name="quantity"
                            type="text"
                            value={quantity}
                            onChange={handleQtyInputChange}
                            onBlur={handleQtyBlur}
                            aria-label="Кількість товару"
                            className="h-full w-10 border-none bg-transparent p-0 text-center font-sans text-sm font-semibold text-neutral-900 outline-none focus:ring-0"
                          />
                          <button
                            onClick={incrementQty}
                            disabled={typeof quantity === 'number' && quantity >= stockCount}
                            aria-label="Збільшити кількість товару"
                            className="flex h-full w-10 cursor-pointer items-center justify-center text-neutral-500 transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
                            type="button"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Primary CTA */}
                  <div ref={buyBoxCtaRef}>
                    {!inStock ? (
                      <button
                        onClick={() =>
                          openConsultationModal(
                            `Цікавить поява або підбір аналога для товару: ${product.name} (Артикул: ${product.article}).`,
                          )
                        }
                        className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-neutral-100 px-5 py-3.5 text-sm font-bold text-neutral-800 transition-all select-none hover:border-neutral-400 hover:bg-neutral-200/70 md:text-base"
                      >
                        <Bell size={18} />
                        <span>Повідомити про появу / Підібрати аналог</span>
                      </button>
                    ) : !hasValidPrice ? (
                      <button
                        onClick={() =>
                          openConsultationModal(
                            `Уточнити ціну на товар: ${product.name} (Артикул: ${product.article}).`,
                          )
                        }
                        className="font-display flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-amber-500 bg-amber-500 px-6 py-3.5 text-base font-bold text-white shadow-lg transition-all select-none hover:bg-amber-600 active:bg-amber-700"
                      >
                        <Phone size={20} />
                        <span>Уточнити ціну</span>
                      </button>
                    ) : isInCart ? (
                      <div className="flex flex-col gap-2">
                        <Link
                          href="/cart"
                          className="font-display flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-600/15 transition-all select-none hover:bg-emerald-700"
                        >
                          <CheckCircle2 size={20} />
                          <span>
                            У кошику{cartItem?.quantity ? ` (${cartItem.quantity} шт.)` : ''} ·
                            Оформити
                          </span>
                        </Link>
                        <button
                          onClick={handleAddToCart}
                          type="button"
                          disabled={isAddingToCart}
                          className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <ShoppingCart size={14} />
                          <span>{isAddingToCart ? 'Додавання...' : 'Додати ще'}</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={handleAddToCart}
                        disabled={isAddingToCart}
                        className="bg-primary-500 hover:bg-primary-600 active:bg-primary-700 font-display shadow-primary-500/10 hover:shadow-primary-500/20 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl px-6 py-3.5 text-base font-bold text-white shadow-lg transition-all select-none disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <ShoppingCart size={20} fill="currentColor" />
                        <span>{isAddingToCart ? 'Додавання...' : 'Додати до кошика'}</span>
                      </button>
                    )}
                  </div>

                  {/* Wishlist toggle for mobile */}
                  <button
                    onClick={handleFavoriteClick}
                    className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border py-2.5 font-sans text-sm font-semibold transition-all lg:hidden ${
                      isFavorite
                        ? 'border-red-200 bg-red-50 text-red-500'
                        : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                    }`}
                  >
                    <Heart size={16} className={isFavorite ? 'fill-current' : ''} />
                    <span>{isFavorite ? 'В обраному' : 'Додати в обране'}</span>
                  </button>

                  {/* Trust triggers */}
                  <div className="flex flex-col gap-3 border-t border-neutral-100 pt-4">
                    <div className="flex items-start gap-3">
                      <Truck className="text-brand-cyan mt-0.5 shrink-0 stroke-[2.2]" size={18} />
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-neutral-800 md:text-sm">
                          Доставка Новою Поштою
                        </span>
                        <span className="text-[11px] text-neutral-500">
                          Відділення, поштомат, кур&apos;єр · За тарифами перевізника. Відправка
                          сьогодні до {CONTACTS.SHIPPING_CUTOFF_TIME}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <CreditCard
                        className="text-brand-cyan mt-0.5 shrink-0 stroke-[2.2]"
                        size={18}
                      />
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-neutral-800 md:text-sm">
                          Зручна оплата
                        </span>
                        <span className="text-[11px] text-neutral-500">
                          Післяплата при отриманні, картка онлайн, безготівка з ПДВ
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <ShieldCheck
                        className="text-brand-cyan mt-0.5 shrink-0 stroke-[2.2]"
                        size={18}
                      />
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-neutral-800 md:text-sm">
                          {product.warranty === 0
                            ? 'Без гарантії (витратний матеріал)'
                            : `Гарантія ${product.warranty ?? 24} міс.`}
                        </span>
                        <span className="text-[11px] text-neutral-500">
                          Офіційний сервісний центр
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <RotateCcw
                        className="text-brand-cyan mt-0.5 shrink-0 stroke-[2.2]"
                        size={18}
                      />
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-neutral-800 md:text-sm">
                          Повернення 14 днів
                        </span>
                        <span className="text-[11px] text-neutral-500">
                          Безпроблемний обмін згідно закону
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Consultation trigger & direct channels */}
                  <div className="flex flex-col gap-2.5 border-t border-neutral-100 pt-3">
                    <button
                      onClick={() => openConsultationModal()}
                      className="flex w-full cursor-pointer items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 py-2.5 font-sans text-sm font-semibold text-neutral-700 transition-all hover:border-neutral-500"
                    >
                      Отримати консультацію
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <a
                        href={CONTACTS.PHONES[0].href}
                        className="inline-flex items-center gap-1.5 font-semibold text-neutral-700 transition-colors hover:text-neutral-900"
                      >
                        <Phone size={13} className="text-primary-500" />
                        <span>{CONTACTS.PHONES[0].label}</span>
                      </a>

                      <div className="flex items-center gap-2">
                        {SOCIAL_LINKS.TELEGRAM && (
                          <a
                            href={SOCIAL_LINKS.TELEGRAM}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-sky-700 transition-colors hover:bg-sky-100"
                          >
                            <Send size={12} />
                            <span>Telegram</span>
                          </a>
                        )}
                        {SOCIAL_LINKS.VIBER && (
                          <a
                            href={SOCIAL_LINKS.VIBER}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 font-semibold text-purple-700 transition-colors hover:bg-purple-100"
                          >
                            <MessageCircle size={12} />
                            <span>Viber</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: Detailed Specifications */}
            <section id="specifications" className="scroll-mt-24">
              <h2 className="font-display mb-6 border-b border-neutral-200 pb-2 text-xl font-bold text-neutral-900 md:text-2xl">
                Детальні технічні характеристики
              </h2>

              <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
                {/* Table Left */}
                <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm lg:col-span-7">
                  <div className="flex flex-col divide-y divide-neutral-100">
                    {product.characteristics?.length > 0 ? (
                      product.characteristics.map((char, index) => (
                        <div
                          key={`${char.name}-${index}`}
                          className={`flex items-start justify-between gap-4 px-4 py-2 text-sm md:px-5 md:py-2.5 ${
                            index % 2 === 0 ? 'bg-neutral-50/50' : 'bg-white'
                          }`}
                        >
                          <span className="max-w-[40%] shrink-0 pr-4 font-sans font-medium text-neutral-500">
                            {char.name}
                          </span>
                          {Array.isArray(char.value) ? (
                            <ul className="flex flex-col items-start gap-1.5 text-left">
                              {char.value.map((item, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2 font-sans font-semibold text-neutral-900"
                                >
                                  <span className="bg-primary-500 mt-2 h-1.5 w-1.5 shrink-0 rounded-full" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          ) : typeof char.value === 'string' &&
                            (char.value.includes('\n') || char.value.includes(';')) ? (
                            <ul className="flex flex-col items-start gap-1.5 text-left">
                              {char.value
                                .split(/[;\n]/)
                                .map((s) => s.trim())
                                .filter(Boolean)
                                .map((item, idx) => (
                                  <li
                                    key={idx}
                                    className="flex items-start gap-2 font-sans font-semibold text-neutral-900"
                                  >
                                    <span className="bg-primary-500 mt-2 h-1.5 w-1.5 shrink-0 rounded-full" />
                                    <span>{item}</span>
                                  </li>
                                ))}
                            </ul>
                          ) : (
                            <span className="text-right font-sans font-semibold text-neutral-900">
                              {char.value}
                            </span>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="p-6 text-center text-neutral-400">
                        Характеристики відсутні
                      </div>
                    )}
                  </div>
                </div>

                {/* Configuration Alert Banner Right */}
                {shouldShowBatteryWarning(product) && (
                  <div className="flex flex-col gap-4 rounded-2xl border border-amber-200/50 bg-amber-50/60 p-6 shadow-sm lg:col-span-5">
                    <div className="flex items-center gap-3">
                      <div className="shrink-0 rounded-full border border-amber-200 bg-amber-100 p-2 text-amber-600">
                        <Info size={20} className="stroke-[2.5]" />
                      </div>
                      <h3 className="font-display text-base leading-tight font-bold text-neutral-900">
                        Комплектація (Без АКБ та ЗП)
                      </h3>
                    </div>

                    <p className="font-sans text-xs leading-relaxed text-neutral-600 md:text-sm">
                      Увага! Дана модель інструменту постачається{' '}
                      <strong>без акумуляторної батареї та зарядного пристрою</strong>. Ви можете
                      використовувати сумісні АКБ INGCO серії <strong>P20S</strong>, які є у вашому
                      арсеналі, або придбати їх окремо.
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Section 3: Product Description */}
            <section id="description" className="scroll-mt-24">
              <h2 className="font-display mb-6 border-b border-neutral-200 pb-2 text-xl font-bold text-neutral-900 md:text-2xl">
                Опис
              </h2>
              <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
                {product.description ? (
                  <div
                    className="font-sans text-sm leading-relaxed whitespace-pre-line text-neutral-700 md:text-base"
                    dangerouslySetInnerHTML={{
                      __html: product.description.includes('<p>')
                        ? product.description
                        : product.description.replace(/\r\n|\n/g, '<br />'),
                    }}
                  />
                ) : (
                  <p className="text-center text-sm font-semibold text-neutral-400">
                    Опис для даного товару відсутній
                  </p>
                )}
              </div>
            </section>

            {/* Section 4: Reviews Section */}
            <ProductReviewsSection product={product} onStatsLoaded={setReviewStats} />

            {/* Section 5: Related Products */}
            {hasRelatedProducts && (
              <section id="cross-sell" className="scroll-mt-24">
                <h2 className="font-display mb-6 border-b border-neutral-200 pb-2 text-xl font-bold text-neutral-900 md:text-2xl">
                  Схожі товари
                </h2>

                <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 md:grid-cols-4">
                  {relatedProducts.map((item) => (
                    <ProductCard
                      key={item.id}
                      product={item}
                      listType={isB2b ? 'partner' : 'retail'}
                      favoritesIdList={favoritesIdList}
                      handleDirectToProduct={(id, slug) => router.push(`/${slug}`)}
                    />
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </main>

      {/* Sticky Mobile Buy Bar */}
      <div
        aria-hidden={isBuyBoxCtaVisible}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lg backdrop-blur-sm transition-all duration-300 ease-out lg:hidden ${
          isBuyBoxCtaVisible
            ? 'pointer-events-none translate-y-full opacity-0'
            : 'translate-y-0 opacity-100'
        }`}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
          {/* Price Summary */}
          <div className="flex min-w-0 flex-col">
            {isB2b ? (
              hasValidPrice ? (
                <>
                  <span className="font-display text-lg leading-tight font-bold text-neutral-900">
                    {Math.round(wholesalePriceUah).toLocaleString('uk-UA')} ₴
                  </span>
                  <span className="text-[11px] font-semibold text-neutral-400">
                    ${Number(product.price || 0).toFixed(2)} / од.
                  </span>
                </>
              ) : (
                <span className="font-display text-base font-bold text-amber-600">
                  Ціна за запитом
                </span>
              )
            ) : isOnSale && product.rrcSale && product.rrcSale > 0 ? (
              <>
                <span className="font-display text-primary text-lg leading-tight font-bold">
                  {Math.round(product.rrcSale).toLocaleString('uk-UA')} ₴
                </span>
                {product.priceRetailRecommendation > 0 && (
                  <span className="text-xs leading-tight text-neutral-400 line-through">
                    {Math.round(product.priceRetailRecommendation).toLocaleString('uk-UA')} ₴
                  </span>
                )}
              </>
            ) : product.priceRetailRecommendation > 0 ? (
              <span className="font-display text-lg leading-tight font-bold text-neutral-900">
                {Math.round(product.priceRetailRecommendation).toLocaleString('uk-UA')} ₴
              </span>
            ) : (
              <span className="font-display text-base font-bold text-amber-600">
                Ціна за запитом
              </span>
            )}
          </div>

          {/* Action CTA */}
          <div className="shrink-0">
            {!inStock ? (
              <button
                type="button"
                tabIndex={isBuyBoxCtaVisible ? -1 : undefined}
                onClick={() =>
                  openConsultationModal(
                    `Цікавить поява або підбір аналога для товару: ${product.name} (Артикул: ${product.article}).`,
                  )
                }
                className="font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-neutral-100 px-4 py-2.5 text-sm font-bold text-neutral-800 transition-colors hover:bg-neutral-200/70"
              >
                <Bell size={16} />
                <span>Немає в наявності</span>
              </button>
            ) : !hasValidPrice ? (
              <button
                type="button"
                tabIndex={isBuyBoxCtaVisible ? -1 : undefined}
                onClick={() =>
                  openConsultationModal(
                    `Уточнити ціну на товар: ${product.name} (Артикул: ${product.article}).`,
                  )
                }
                className="font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white shadow-md transition-colors hover:bg-amber-600"
              >
                <Phone size={16} />
                <span>Уточнити ціну</span>
              </button>
            ) : isInCart ? (
              <Link
                href="/cart"
                tabIndex={isBuyBoxCtaVisible ? -1 : undefined}
                className="font-display flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/15 transition-colors hover:bg-emerald-700"
              >
                <CheckCircle2 size={16} />
                <span>У кошику{cartItem?.quantity ? ` (${cartItem.quantity})` : ''}</span>
              </Link>
            ) : (
              <button
                type="button"
                disabled={isAddingToCart}
                tabIndex={isBuyBoxCtaVisible ? -1 : undefined}
                onClick={handleAddToCart}
                className="bg-primary-500 hover:bg-primary-600 active:bg-primary-700 font-display flex cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-md transition-colors disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ShoppingCart size={16} fill="currentColor" />
                <span>{isAddingToCart ? 'Додавання...' : 'Купити'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Consultation Request Modal */}
      <ConsultationModal
        isOpen={isConsultModalOpen}
        closeModal={() => {
          setIsConsultModalOpen(false);
          setConsultDefaultMessage(undefined);
        }}
        productName={product.name}
        productArticle={product.article}
        defaultMessage={consultDefaultMessage}
      />

      {/* Video Modal Overlay */}
      <Modal
        isOpen={isVideoModalOpen}
        onRequestClose={() => setIsVideoModalOpen(false)}
        style={{
          overlay: {
            backgroundColor: 'rgba(15, 15, 14, 0.85)',
            zIndex: 99999,
          },
          content: {
            top: '50%',
            left: '50%',
            right: 'auto',
            bottom: 'auto',
            transform: 'translate(-50%, -50%)',
            width: '95%',
            maxWidth: '800px',
            aspectRatio: '16/9',
            padding: '0',
            backgroundColor: '#000',
            border: 'none',
            borderRadius: '16px',
            overflow: 'hidden',
          },
        }}
        ariaHideApp={false}
      >
        <button
          onClick={() => setIsVideoModalOpen(false)}
          className="absolute top-3 right-3 z-50 cursor-pointer rounded-full bg-black/40 p-2 text-white/70 shadow transition-colors hover:bg-black/60 hover:text-white"
          aria-label="Закрити відео"
        >
          <X size={18} />
        </button>
        <iframe
          width="100%"
          height="100%"
          src={getYoutubeEmbedUrl(product.videoUrl || '')}
          title={product.name}
          frameBorder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="h-full w-full"
        ></iframe>
      </Modal>

      {isLightboxOpen && (
        <ProductLightboxModal
          isOpen={isLightboxOpen}
          onClose={() => setIsLightboxOpen(false)}
          images={galleryImages}
          initialIndex={activeImageIndex}
          productTitle={product.name}
          productArticle={product.article}
          onIndexChange={setActiveImageIndex}
        />
      )}
    </>
  );
}

// Custom Close icon for react-modal close trigger
const X = ({ size, className }: { size?: number; className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size || 24}
    height={size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);
