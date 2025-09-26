import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { Session } from 'next-auth';
import { dreambeesartAPI } from '@/lib/api/dreamfast';
import { db } from '@/lib/db';
import { generations } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';

export async function GET(request: NextRequest) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get('limit') || '50');
    const offset = parseInt(url.searchParams.get('offset') || '0');

    // Get user's completed generations from database
    const userGenerations = await db.select()
      .from(generations)
      .where(eq(generations.userId, session.user.id))
      .orderBy(desc(generations.completedAt))
      .limit(limit)
      .offset(offset);

    // Filter only completed generations with images
    const completedGenerations = userGenerations.filter(
      gen => gen.status === 'completed' && (gen.imageUrl || gen.imagePath)
    );

    // Also try to get gallery images from external API (if available)
    let externalImages: string[] = [];
    try {
      const galleryResponse = await dreambeesartAPI.getGalleryImages();
      if (galleryResponse.success && galleryResponse.images) {
        externalImages = galleryResponse.images;
      }
    } catch (error) {
      console.warn('Failed to fetch external gallery images:', error);
    }

    const galleryItems = completedGenerations.map(gen => ({
      id: gen.id,
      prompt: gen.prompt,
      negativePrompt: gen.negativePrompt,
      model: gen.model,
      width: gen.width,
      height: gen.height,
      steps: gen.steps,
      guidanceScale: gen.guidanceScale,
      seed: gen.seed,
      scheduler: gen.scheduler,
      loraModel: gen.loraModel,
      loraScale: gen.loraScale,
      imageUrl: gen.imageUrl,
      imagePath: gen.imagePath,
      metadata: gen.metadata ? JSON.parse(gen.metadata) : {},
      createdAt: gen.createdAt,
      completedAt: gen.completedAt,
    }));

    return NextResponse.json({
      success: true,
      images: galleryItems,
      externalImages,
      total: completedGenerations.length,
      hasMore: userGenerations.length === limit,
    });

  } catch (error) {
    console.error('Gallery fetch error:', error);
    return NextResponse.json({ 
      error: 'Failed to fetch gallery images' 
    }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const generationId = searchParams.get('id');

    if (!generationId) {
      return NextResponse.json({ error: 'Generation ID is required' }, { status: 400 });
    }

    // Get the generation record
    const generationRecord = await db.select()
      .from(generations)
      .where(eq(generations.id, generationId))
      .limit(1);

    if (generationRecord.length === 0) {
      return NextResponse.json({ error: 'Generation not found' }, { status: 404 });
    }

    const gen = generationRecord[0];

    // Check if user owns this generation
    if (gen.userId !== session.user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // Try to delete from external API if imagePath exists
    if (gen.imagePath) {
      try {
        const filename = gen.imagePath.split('/').pop();
        if (filename) {
          await dreambeesartAPI.deleteImage(filename);
        }
      } catch (error) {
        console.warn('Failed to delete from external API:', error);
      }
    }

    // Delete from database
    await db.delete(generations).where(eq(generations.id, generationId));

    return NextResponse.json({
      success: true,
      message: 'Generation deleted successfully',
    });

  } catch (error) {
    console.error('Gallery delete error:', error);
    return NextResponse.json({ 
      error: 'Failed to delete generation' 
    }, { status: 500 });
  }
}
