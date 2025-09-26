import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { Session } from 'next-auth';
import { db } from '@/lib/db';
import { apiKeys } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import crypto from 'crypto';

const createApiKeySchema = z.object({
  name: z.string().min(1).max(100),
  expiresInDays: z.number().min(1).max(365).optional(), // Optional expiration
});

export async function POST(request: NextRequest) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validatedData = createApiKeySchema.parse(body);

    // Generate a secure API key
    const apiKey = `df_${crypto.randomBytes(32).toString('base64url')}`;
    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
    const keyPrefix = apiKey.substring(0, 8);

    // Calculate expiration date if provided
    const expiresAt = validatedData.expiresInDays 
      ? new Date(Date.now() + validatedData.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    // Create API key record
    const [newApiKey] = await db.insert(apiKeys).values({
      userId: session.user.id,
      name: validatedData.name,
      keyHash,
      keyPrefix,
      expiresAt,
    }).returning();

    // Return the API key (only time it's shown in full)
    return NextResponse.json({
      success: true,
      apiKey: {
        id: newApiKey.id,
        name: newApiKey.name,
        key: apiKey, // Only returned on creation
        keyPrefix: newApiKey.keyPrefix,
        createdAt: newApiKey.createdAt,
        expiresAt: newApiKey.expiresAt,
      },
      message: 'API key created successfully. Store it securely - you won\'t be able to see it again.'
    });

  } catch (error) {
    console.error('API key creation error:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json({ 
        error: 'Invalid request data', 
        details: error.errors 
      }, { status: 400 });
    }

    return NextResponse.json({ 
      error: 'Failed to create API key' 
    }, { status: 500 });
  }
}

export async function GET() {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get all API keys for the user (without the actual key)
    const userApiKeys = await db
      .select({
        id: apiKeys.id,
        name: apiKeys.name,
        keyPrefix: apiKeys.keyPrefix,
        lastUsed: apiKeys.lastUsed,
        isActive: apiKeys.isActive,
        createdAt: apiKeys.createdAt,
        expiresAt: apiKeys.expiresAt,
      })
      .from(apiKeys)
      .where(eq(apiKeys.userId, session.user.id))
      .orderBy(apiKeys.createdAt);

    return NextResponse.json({
      success: true,
      apiKeys: userApiKeys,
    });

  } catch (error) {
    console.error('API key list error:', error);
    return NextResponse.json({ 
      error: 'Failed to fetch API keys' 
    }, { status: 500 });
  }
}
