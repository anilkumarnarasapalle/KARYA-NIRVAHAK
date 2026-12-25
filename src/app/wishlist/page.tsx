'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { ProductCard } from '@/components/ProductCard';
import { Product } from '@/types';

export default function WishlistPage() {
  const { user, wishlistIds } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    fetch('/api/wishlist')
      .then((r) => r.json())
      .then((d) => setProducts(d.products || []))
      .finally(() => setLoading(false));
  }, [user, wishlistIds]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
        <Heart className="w-6 h-6 text-rose-500 fill-rose-500" /> Saved Wishlist ({products.length})
      </h1>

      {!user ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
          <p className="text-sm text-slate-600">Sign in to view your saved event rentals.</p>
          <Link href="/auth" className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">
            Sign In
          </Link>
        </div>
      ) : loading ? (
        <div className="h-48 rounded-2xl bg-slate-200 animate-pulse" />
      ) : products.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <p className="text-sm text-slate-500">Your wishlist is empty. Tap the heart icon on any item to save it.</p>
          <Link href="/explore" className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">
            Explore Items
          </Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
