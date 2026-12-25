'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, MapPin, ShieldCheck, Star, Scale } from 'lucide-react';
import { Product } from '@/types';
import { formatINR } from '@/utils/format';
import { useApp } from './AppProvider';

export function ProductCard({ product }: { product: Product }) {
  const { wishlistIds, toggleWishlist, compareList, toggleCompare } = useApp();
  const isSaved = wishlistIds.includes(product.id);
  const isCompared = compareList.some((p) => p.id === product.id);
  const avail = product.dateAvailableQty ?? product.availableQuantity;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md hover:border-blue-200 transition-all overflow-hidden flex flex-col group">
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        <Link href={`/products/${product.id}`} className="block w-full h-full">
          <img
            src={product.images[0] || '/api/artwork'}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </Link>
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
          {product.featured && (
            <span className="bg-gradient-to-r from-blue-600 to-violet-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
              TRENDING
            </span>
          )}
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shadow-sm ${
              avail > 0 ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
            }`}
          >
            {avail > 0 ? `${avail} Available` : 'Booked Out'}
          </span>
        </div>

        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            className={`w-8 h-8 rounded-full flex items-center justify-center shadow-sm backdrop-blur transition ${
              isSaved ? 'bg-rose-500 text-white' : 'bg-white/90 text-slate-600 hover:text-rose-500'
            }`}
            title="Save to Wishlist"
          >
            <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(product)}
            className={`w-8 h-8 rounded-full flex items-center justify-center shadow-sm backdrop-blur transition ${
              isCompared ? 'bg-blue-600 text-white' : 'bg-white/90 text-slate-600 hover:text-blue-600'
            }`}
            title="Compare item"
          >
            <Scale className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-3.5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
          <span className="truncate font-medium text-blue-700">
            {product.categoryIcon} {product.categoryName || 'Event Rental'}
          </span>
          <span className="inline-flex items-center gap-0.5 bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded font-semibold shrink-0">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
            {product.rating.toFixed(1)}
          </span>
        </div>

        <Link
          href={`/products/${product.id}`}
          className="font-semibold text-slate-900 text-sm line-clamp-2 hover:text-blue-600 transition mb-1"
        >
          {product.name}
        </Link>

        <div className="text-xs text-slate-500 flex items-center gap-1 mb-2 truncate">
          {product.shopVerified && <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
          <Link href={`/shops/${product.shopId}`} className="hover:underline truncate">
            {product.shopName}
          </Link>
          {product.distanceKm !== undefined && (
            <span className="shrink-0 text-slate-400">• {product.distanceKm} km</span>
          )}
        </div>

        <div className="text-[11px] text-slate-500 mb-3 flex flex-wrap gap-1.5">
          {product.listingType === 'hall' ? (
            <>
              <span className="bg-indigo-50 text-indigo-700 font-semibold px-2 py-0.5 rounded">
                🏛️ {product.hallCapacity || 500} Guests
              </span>
              {product.hallAc && <span className="bg-sky-50 text-sky-700 font-semibold px-2 py-0.5 rounded">❄️ AC</span>}
              {product.hallParking && <span className="bg-slate-100 px-2 py-0.5 rounded">🚗 Parking</span>}
            </>
          ) : product.listingType === 'catering' ? (
            <>
              <span
                className={`font-semibold px-2 py-0.5 rounded ${
                  product.cateringDiet === 'veg'
                    ? 'bg-emerald-50 text-emerald-700'
                    : product.cateringDiet === 'non_veg'
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                {product.cateringDiet === 'veg' ? '🥬 Pure Veg' : product.cateringDiet === 'non_veg' ? '🍗 Non-Veg' : '🍛 Veg & Non-Veg'}
              </span>
              <span className="bg-slate-100 px-2 py-0.5 rounded">Min {product.minQuantity} members</span>
            </>
          ) : product.listingType === 'studio' ? (
            <>
              <span className="bg-purple-50 text-purple-700 font-semibold px-2 py-0.5 rounded">
                📸 {product.studioHours || '8 Hours'}
              </span>
              {(product.studioCoverageTypes || []).slice(0, 2).map((ct) => (
                <span key={ct} className="bg-slate-100 px-2 py-0.5 rounded truncate max-w-[140px]">
                  {ct}
                </span>
              ))}
            </>
          ) : (
            <>
              <span className="bg-slate-100 px-2 py-0.5 rounded">{product.dimensions}</span>
              {product.minQuantity > 1 && (
                <span className="bg-slate-100 px-2 py-0.5 rounded">Min {product.minQuantity}</span>
              )}
            </>
          )}
        </div>

        <div className="mt-auto pt-2 border-t border-slate-100 flex items-end justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-lg font-bold text-slate-900">{formatINR(product.rentalPrice)}</span>
              <span className="text-xs text-slate-500">
                {product.listingType === 'catering' ? '/member' : `/${product.pricingUnit}`}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              {product.listingType === 'catering' || product.listingType === 'studio'
                ? `Booking Deposit: ${formatINR(product.securityDeposit)}`
                : `Deposit: ${formatINR(product.securityDeposit)}/unit`}
            </div>
          </div>

          <Link
            href={`/products/${product.id}`}
            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition shrink-0"
          >
            {product.listingType === 'hall'
              ? 'Book Hall'
              : product.listingType === 'catering'
              ? 'Select Menu'
              : product.listingType === 'studio'
              ? 'Book Coverage'
              : 'Select Dates'}
          </Link>
        </div>
      </div>
    </div>
  );
}
