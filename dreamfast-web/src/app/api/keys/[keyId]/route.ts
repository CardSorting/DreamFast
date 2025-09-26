import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { Session } from 'next-auth';
import { db } from '@/lib/db';
import { apiKeys } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { keyId: string } }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const keyId = params.keyId;

    // Verify the API key belongs to the user
    const [existingKey] = await db
      .select()
      .from(apiKeys)
      .where(and(
        eq(apiKeys.id, keyId),
        eq(apiKeys.userId, session.user.id)
      ));

    if (!existingKey) {
      return NextResponse.json({ error: 'API key not found' }, { status: 404 });
    }

    // Delete the API key
    await db
      .delete(apiKeys)
      .where(and(
        eq(apiKeys.id, keyId),
        eq(apiKeys.userId, session.user.id)
      ));

    return NextResponse.json({
      success: true,
      message: 'API key revoked successfully'
    });

  } catch (error) {
    console.error('API key deletion error:', error);
    return NextResponse.json({ 
      error: 'Failed to revoke API key' 
    }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { keyId: string } }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const keyId = params.keyId;
    const body = await request.json();
    const { isActive } = body;

    // Verify the API key belongs to the user
    const [existingKey] = await db
      .select()
      .from(apiKeys)
      .where(and(
        eq(apiKeys.id, keyId),
        eq(apiKeys.userId, session.user.id)
      ));

    if (!existingKey) {
      return NextResponse.json({ error: 'API key not found' }, { status: 404 });
    }

    // Update the API key status
    await db
      .update(apiKeys)
      .set({ isActive: !!isActive })
      .where(and(
        eq(apiKeys.id, keyId),
        eq(apiKeys.userId, session.user.id)
      ));

    return NextResponse.json({
      success: true,
      message: isActive ? 'API key activated' : 'API key deactivated'
    });

  } catch (error) {
    console.error('API key update error:', error);
    return NextResponse.json({ 
      error: 'Failed to update API key' 
    }, { status: 500 });
  }
}
