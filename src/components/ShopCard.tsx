'use client';

import React from 'react';
import Link from 'next/link';
import { Clock, MapPin, Navigation, PackageCheck, ShieldCheck, Star, Truck } from 'lucide-react';
import { getGoogleMapsPinUrl, getMapplsPinUrl } from '@/services/location';
import { Shop } from '@/types';

export function ShopCard({ shop }: { shop: Shop }) {
  return (
    <Link
      href={`/shops/${shop.id}`}
      className="bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md hover:border-blue-300 transition-all overflow-hidden flex flex-col group"
    >
      <div className="relative h-28 bg-slate-100 overflow-hidden">
        <img
          src={shop.bannerUrl}
          alt={shop.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent" />
        <div className="absolute top-2.5 right-2.5 flex gap-1.5">
          {shop.temporaryClosed ? (
            <span className="bg-rose-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-sm">
              UNAVAILABLE
            </span>
          ) : shop.featured ? (
            <span className="bg-amber-400 text-slate-950 text-[10px] font-bold px-2 py-0.5 rounded-full">
              TOP PARTNER
            </span>
          ) : null}
          {shop.distanceKm !== undefined && (
            <span className="bg-white/95 text-slate-800 text-[11px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
              <MapPin className="w-3 h-3 text-blue-600" />
              {shop.distanceKm} km away
            </span>
          )}
        </div>
      </div>

      <div className="p-4 pt-0 flex-1 flex flex-col">
        <div className="flex items-end gap-3 -mt-6 mb-2.5 relative z-10">
          <img
            src={shop.logoUrl}
            alt={shop.name}
            className="w-14 h-14 rounded-xl border-2 border-white shadow-md object-cover bg-white"
          />
          <div className="min-w-0 flex-1 pt-5">
            <div className="flex items-center gap-1.5">
              <h3 className="font-bold text-slate-900 text-base truncate group-hover:text-blue-600">
                {shop.name}
              </h3>
              {shop.verified && (
                <span title="Verified Rental Shop" className="shrink-0">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 truncate">
              {shop.area}, {shop.city}
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-600 line-clamp-2 mb-2.5">{shop.description}</p>

        <div className="flex flex-wrap gap-1 mb-2.5">
          {(shop.serviceTypes || ['rentals']).length >= 3 ? (
            <span className="text-[10px] font-bold bg-gradient-to-r from-blue-600 to-violet-600 text-white px-2 py-0.5 rounded-full">
              ✨ All-in-One: Hall + Catering + Rentals
            </span>
          ) : (
            (shop.serviceTypes || ['rentals']).map((st) => (
              <span
                key={st}
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  st === 'hall'
                    ? 'bg-indigo-50 text-indigo-700'
                    : st === 'catering'
                    ? 'bg-emerald-50 text-emerald-700'
                    : st === 'studio'
                    ? 'bg-purple-50 text-purple-700'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {st === 'hall'
                  ? '🏛️ Function Hall'
                  : st === 'catering'
                  ? `🍛 Catering (${shop.cateringDietType === 'veg' ? 'Veg' : shop.cateringDietType === 'non_veg' ? 'Non-Veg' : 'Veg & Non-Veg'})`
                  : st === 'studio'
                  ? '📸 Photo Studio & Coverage'
                  : '🪑 Event Rentals'}
              </span>
            ))
          )}
        </div>

        {shop.categories && shop.categories.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {shop.categories.slice(0, 3).map((cat) => (
              <span
                key={cat}
                className="text-[10px] font-medium bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full"
              >
                {cat}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 bg-emerald-600 text-white px-1.5 py-0.5 rounded font-bold">
              {shop.rating.toFixed(1)} <Star className="w-3 h-3 fill-white" />
            </span>
            <span className="text-slate-500">({shop.reviewCount})</span>
          </div>
          <div className="flex items-center gap-2 text-slate-600 font-medium">
            <span className="inline-flex items-center gap-1">
              <PackageCheck className="w-3.5 h-3.5 text-violet-600" />
              {shop.availableItemsCount ?? 0}+ items
            </span>
            {shop.deliveryAvailable && (
              <span title="Delivery Available">
                <Truck className="w-3.5 h-3.5 text-emerald-600" />
              </span>
            )}
          </div>
        </div>
        <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 truncate">
            <Clock className="w-3 h-3 shrink-0" /> {shop.responseTimeText}
          </span>
          <span className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                window.open(getGoogleMapsPinUrl(shop.lat, shop.lng, shop.name), '_blank', 'noopener,noreferrer');
              }}
              className="text-[10px] font-bold text-blue-600 hover:underline flex items-center gap-0.5 cursor-pointer"
              title="Open shop GPS in Google Maps"
            >
              <Navigation className="w-2.5 h-2.5" /> G-Maps
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                window.open(getMapplsPinUrl(shop.lat, shop.lng, shop.name), '_blank', 'noopener,noreferrer');
              }}
              className="text-[10px] font-bold text-emerald-600 hover:underline cursor-pointer"
              title="Open shop GPS in Mappls"
            >
              Mappls
            </button>
          </span>
        </div>
      </div>
    </Link>
  );
}
