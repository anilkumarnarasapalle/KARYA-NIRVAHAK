'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Clock,
  ExternalLink,
  MapPin,
  MessageSquare,
  Navigation,
  PackageCheck,
  Phone,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { ProductCard } from '@/components/ProductCard';
import {
  getGoogleMapsDirectionsUrl,
  getGoogleMapsEmbedUrl,
  getMapplsDirectionsUrl,
  getMapplsPinUrl,
} from '@/services/location';
import { Category, Product, Review, Shop } from '@/types';
import { formatINR } from '@/utils/format';

export default function ShopProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { location, user, toast } = useApp();

  const [shop, setShop] = useState<Shop | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [tab, setTab] = useState<'overview' | 'products' | 'categories' | 'reviews' | 'about'>('overview');
  const [selectedCat, setSelectedCat] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/shops/${params.id}?lat=${location.lat}&lng=${location.lng}`)
      .then((r) => r.json())
      .then((d) => {
        setShop(d.shop || null);
        setProducts(d.products || []);
        setCategories(d.categories || []);
        setReviews(d.reviews || []);
      })
      .finally(() => setLoading(false));
  }, [params.id, location.lat, location.lng]);

  if (loading) {
    return <div className="max-w-7xl mx-auto p-8 text-sm text-slate-500">Loading shop profile...</div>;
  }
  if (!shop) {
    return <div className="max-w-7xl mx-auto p-12 text-center font-bold">Shop not found.</div>;
  }

  const filteredProducts = selectedCat
    ? products.filter((p) => p.categoryId === selectedCat)
    : products;

  const startChat = () => {
    if (!user) {
      toast('Please sign in to message this shop.', 'info');
      router.push('/auth');
      return;
    }
    router.push(`/messages?shopId=${shop.id}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Banner & Identity Card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="h-40 sm:h-56 bg-slate-200 relative">
          <img src={shop.bannerUrl} alt={shop.name} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-900/20 to-transparent" />
          {shop.temporaryClosed && (
            <div className="absolute top-4 left-4 bg-rose-600 text-white text-xs font-bold px-3 py-1 rounded-full">
              Temporarily Closed for Bookings
            </div>
          )}
        </div>

        <div className="p-5 sm:p-6 pt-0">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-10 relative z-10">
            <div className="flex items-end gap-4">
              <img
                src={shop.logoUrl}
                alt={shop.name}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-4 border-white shadow-lg bg-white object-cover"
              />
              <div className="pt-10">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{shop.name}</h1>
                  {shop.verified && (
                    <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 text-xs font-bold px-2.5 py-0.5 rounded-full border border-blue-200">
                      <ShieldCheck className="w-3.5 h-3.5" /> Verified Shop
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mt-1">
                  <span className="inline-flex items-center gap-1 bg-emerald-600 text-white font-bold px-2 py-0.5 rounded">
                    {shop.rating.toFixed(1)} ★
                  </span>
                  <span>{shop.reviewCount} Verified Reviews</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                    <MapPin className="w-3.5 h-3.5" /> {shop.distanceKm} km away ({shop.area})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <PackageCheck className="w-3.5 h-3.5 text-violet-600" /> {products.length}+ items available
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={getGoogleMapsDirectionsUrl(shop.lat, shop.lng, location.lat, location.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow"
              >
                <Navigation className="w-4 h-4" /> Google Maps
              </a>
              <a
                href={getMapplsDirectionsUrl(shop.lat, shop.lng, location.lat, location.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 shadow"
              >
                <ExternalLink className="w-4 h-4" /> Mappls
              </a>
              <button
                type="button"
                onClick={startChat}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" /> Chat with Shop
              </button>
              <a
                href={`tel:${shop.phone}`}
                className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5"
              >
                <Phone className="w-4 h-4 text-emerald-600" /> {shop.phone}
              </a>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-slate-100 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600 shrink-0" />
              <div>
                <div className="font-bold text-slate-800">Hours: {shop.openHours}</div>
                <div>{shop.responseTimeText}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <div className="font-bold text-slate-800">
                  {shop.deliveryAvailable ? 'Doorstep Delivery & Setup' : 'Self-Pickup Only'}
                </div>
                <div>
                  Base {formatINR(shop.deliveryBaseCharge)} • Free above {formatINR(shop.freeDeliveryAbove)}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-violet-600 shrink-0" />
              <div>
                <div className="font-bold text-slate-800">{shop.area}, {shop.city}</div>
                <div>PIN {shop.pincode}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="border-t border-slate-100 px-6 flex gap-6 overflow-x-auto text-sm font-semibold">
          {(['overview', 'products', 'categories', 'reviews', 'about'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`py-3 border-b-2 capitalize whitespace-nowrap cursor-pointer ${
                tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {t === 'about' ? 'About Shop' : t} {t === 'products' ? `(${products.length})` : ''} {t === 'reviews' ? `(${reviews.length})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      {(tab === 'overview' || tab === 'products') && (
        <div className="space-y-4">
          {tab === 'overview' && (
            <div className="grid lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-base text-slate-900">About {shop.name}</h2>
                <p className="text-sm text-slate-600">{shop.description}</p>
                <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-600 space-y-1">
                  <div><strong>Address:</strong> {shop.address}, {shop.area}, {shop.city} - {shop.pincode}</div>
                  <div><strong>GPS Coordinates:</strong> <span className="font-mono font-semibold text-slate-800">{shop.lat.toFixed(5)}, {shop.lng.toFixed(5)}</span> ({shop.distanceKm} km away)</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={getGoogleMapsDirectionsUrl(shop.lat, shop.lng, location.lat, location.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Navigation className="w-3.5 h-3.5" /> Directions in Google Maps
                  </a>
                  <a
                    href={getMapplsPinUrl(shop.lat, shop.lng, shop.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Locate on Mappls
                  </a>
                </div>
              </div>
              <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <iframe
                  title={`${shop.name} GPS Map`}
                  src={getGoogleMapsEmbedUrl(shop.lat, shop.lng)}
                  className="w-full h-56 lg:h-full min-h-[220px] border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCat('')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                selectedCat === '' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              All Items ({products.length})
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCat(c.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  selectedCat === c.id ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
                }`}
              >
                {c.icon} {c.name}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredProducts.map((p) => (
              <ProductCard key={p.id} product={{ ...p, distanceKm: shop.distanceKm }} />
            ))}
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
          {categories.map((c) => {
            const count = products.filter((p) => p.categoryId === c.id).length;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCat(c.id);
                  setTab('products');
                }}
                className="bg-white rounded-2xl border border-slate-200 p-5 text-left hover:border-blue-400 transition cursor-pointer"
              >
                <div className="text-3xl mb-2">{c.icon}</div>
                <div className="font-bold text-slate-900">{c.name}</div>
                <div className="text-xs text-slate-500 mt-1">{count} rental items in this shop</div>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'reviews' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-slate-900">Verified Rental Reviews</h2>
            <span className="text-sm font-bold text-emerald-700">★ {shop.rating.toFixed(1)} Overall</span>
          </div>
          {reviews.length === 0 ? (
            <p className="text-sm text-slate-500">No customer reviews posted yet for this shop.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {reviews.map((r) => (
                <div key={r.id} className="py-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{r.userName}</span>
                      {r.verifiedRental && (
                        <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
                          ✓ Verified Rental
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-amber-600 flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {r.overallRating.toFixed(1)}
                    </span>
                  </div>
                  {r.productName && <div className="text-xs text-blue-700 font-medium">Rented: {r.productName}</div>}
                  <p className="text-sm text-slate-700">{r.comment}</p>
                  {r.images.length > 0 && (
                    <div className="flex gap-2">
                      {r.images.map((img, i) => (
                        <img key={i} src={img} alt="Review" className="w-16 h-16 rounded-lg object-cover border" />
                      ))}
                    </div>
                  )}
                  {r.vendorReply && (
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs text-slate-700">
                      <strong className="text-slate-900">Shop Reply:</strong> {r.vendorReply}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'about' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-sm text-slate-700">
          <h2 className="font-bold text-lg text-slate-900">Shop Details &amp; Policies</h2>
          <p>{shop.description}</p>
          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            <div className="bg-slate-50 rounded-xl p-4 space-y-1">
              <div className="font-bold text-slate-900 mb-1">Address, GPS &amp; Contact</div>
              <div>{shop.address}</div>
              <div>{shop.area}, {shop.city} - {shop.pincode}</div>
              <div className="font-mono text-xs text-slate-600">GPS: {shop.lat.toFixed(5)}, {shop.lng.toFixed(5)}</div>
              <div className="mt-1">Phone: {shop.phone}</div>
              <div className="flex flex-wrap gap-2 pt-2">
                <a
                  href={getGoogleMapsDirectionsUrl(shop.lat, shop.lng, location.lat, location.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold"
                >
                  Google Maps ↗
                </a>
                <a
                  href={getMapplsDirectionsUrl(shop.lat, shop.lng, location.lat, location.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                >
                  Mappls Directions ↗
                </a>
              </div>
            </div>
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="font-bold text-slate-900 mb-1">Cancellation Policy</div>
              <div>{shop.cancellationPolicy}</div>
            </div>
          </div>
          {shop.galleryImages.length > 0 && (
            <div>
              <div className="font-bold text-slate-900 mb-2">Warehouse &amp; Event Photos</div>
              <div className="grid sm:grid-cols-2 gap-3">
                {shop.galleryImages.map((img, i) => (
                  <img key={i} src={img} alt="Gallery" className="w-full h-44 object-cover rounded-xl border" />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
