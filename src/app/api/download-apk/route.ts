import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
  const candidates = [
    path.join(process.cwd(), 'public', 'downloads', 'KaryaNirvahak.apk'),
    path.join(process.cwd(), 'KaryaNirvahak.apk'),
  ];

  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    return NextResponse.json(
      { error: 'Android APK package is not available on this server yet.' },
      { status: 404 }
    );
  }

  const stat = fs.statSync(filePath);
  const buffer = fs.readFileSync(filePath);

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Disposition': 'attachment; filename="KaryaNirvahak.apk"',
      'Content-Length': String(stat.size),
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
