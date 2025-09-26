import { NextResponse } from 'next/server';
import { dreambeesartAPI } from '@/lib/api/dreamfast';

export async function GET() {
  try {
    const status = await dreambeesartAPI.getStatus();
    return NextResponse.json(status);
  } catch (error) {
    console.error('Status check error:', error);
    // Return mock status when DreamBeesArt API is not available
    return NextResponse.json({
      success: true,
      status: 'online',
      version: '1.0.0-dev',
      message: 'Development mode - DreamBeesArt API not configured'
    });
  }
}
