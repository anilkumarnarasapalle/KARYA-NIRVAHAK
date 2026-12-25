'use client';

import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { useApp } from './AppProvider';

interface ImageUploaderProps {
  images: string[];
  onChange: (next: string[]) => void;
  multiple?: boolean;
  label?: string;
  maxImages?: number;
}

export function ImageUploader({
  images,
  onChange,
  multiple = true,
  label = 'Upload Photos',
  maxImages = 5,
}: ImageUploaderProps) {
  const { toast } = useApp();
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      const formData = new FormData();
      const slice = Array.from(fileList).slice(0, maxImages - images.length);
      for (const f of slice) formData.append('files', f);

      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Upload failed', 'error');
        return;
      }
      const next = multiple ? [...images, ...(data.urls || [])].slice(0, maxImages) : [data.url];
      onChange(next);
      toast(`Uploaded ${data.urls?.length || 1} photo(s)`, 'success');
    } catch {
      toast('Error uploading image', 'error');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-3 items-center">
        {images.map((url, idx) => (
          <div key={`${url}_${idx}`} className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 group">
            <img src={url} alt="Uploaded" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(images.filter((_, i) => i !== idx))}
              className="absolute top-1 right-1 bg-slate-900/75 text-white rounded-full p-0.5 hover:bg-rose-600"
              title="Remove image"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}

        {(multiple ? images.length < maxImages : images.length === 0) && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="w-24 h-20 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-50 text-blue-700 flex flex-col items-center justify-center gap-1 text-xs font-medium transition cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <ImagePlus className="w-5 h-5" />
            )}
            <span>{uploading ? 'Uploading...' : label}</span>
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  );
}
