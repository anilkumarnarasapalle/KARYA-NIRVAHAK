import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import { getCurrentUser } from '@/services/auth';
import { generateId } from '@/utils/format';

const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Please sign in to upload photos.' }, { status: 401 });
    }

    const formData = await req.formData();
    const files = formData.getAll('files');
    const singleFile = formData.get('file');
    const allFiles = [...files, ...(singleFile ? [singleFile] : [])].filter(
      (f): f is File => f instanceof File
    );

    if (allFiles.length === 0) {
      return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
    }

    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const urls: string[] = [];
    for (const file of allFiles.slice(0, 6)) {
      if (file.size > MAX_SIZE_BYTES) {
        return NextResponse.json({ error: `File ${file.name} exceeds 5MB limit.` }, { status: 400 });
      }
      const ext = path.extname(file.name || '.png').toLowerCase() || '.png';
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        return NextResponse.json(
          { error: `Unsupported image type (${ext}). Use PNG, JPG, WEBP, GIF, or SVG.` },
          { status: 400 }
        );
      }

      const filename = `${generateId('img')}${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      fs.writeFileSync(path.join(uploadDir, filename), buffer);
      urls.push(`/uploads/${filename}`);
    }

    return NextResponse.json({ urls, url: urls[0] });
  } catch (err) {
    console.error('Upload error:', err);
    return NextResponse.json({ error: 'Failed to process image upload.' }, { status: 500 });
  }
}
