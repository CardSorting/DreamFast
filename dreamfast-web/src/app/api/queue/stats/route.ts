import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { Session } from 'next-auth';
import { dreambeesartAPI } from '@/lib/api/dreamfast';

export async function GET() {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const stats = await dreambeesartAPI.getQueueStats();
    return NextResponse.json(stats);
  } catch (error) {
    console.error('Queue stats error:', error);
    return NextResponse.json({ 
      error: 'Failed to get queue stats' 
    }, { status: 500 });
  }
}
