import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { Session } from 'next-auth';
import { dreambeesartAPI } from '@/lib/api/dreamfast';
import { db } from '@/lib/db';
import { generations } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    const session: Session | null = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { taskId } = await context.params;

    // Get task status from external API
    const taskStatus = await dreambeesartAPI.getTaskStatus(taskId);

    // Find the generation record in our database
    const generationRecords = await db.select()
      .from(generations)
      .where(eq(generations.userId, session.user.id));

    const generationRecord = generationRecords.find(record => {
      const metadata = record.metadata ? JSON.parse(record.metadata) : {};
      return metadata.taskId === taskId;
    });

    if (!generationRecord) {
      return NextResponse.json({ error: 'Generation not found' }, { status: 404 });
    }

    // Update generation record based on task status
    if (taskStatus.state === 'SUCCESS' && taskStatus.result) {
      await db.update(generations)
        .set({
          status: 'completed',
          imageUrl: taskStatus.result.image_url,
          imagePath: taskStatus.result.image_path,
          completedAt: new Date(),
          metadata: JSON.stringify({
            ...JSON.parse(generationRecord.metadata || '{}'),
            ...taskStatus.result.metadata,
            taskStatus: taskStatus.state,
          }),
        })
        .where(eq(generations.id, generationRecord.id));
    } else if (taskStatus.state === 'FAILURE') {
      await db.update(generations)
        .set({
          status: 'failed',
          metadata: JSON.stringify({
            ...JSON.parse(generationRecord.metadata || '{}'),
            error: taskStatus.info?.message || 'Generation failed',
            taskStatus: taskStatus.state,
          }),
        })
        .where(eq(generations.id, generationRecord.id));
    }

    return NextResponse.json({
      success: true,
      taskId,
      state: taskStatus.state,
      progress: taskStatus.progress || 0,
      message: taskStatus.message,
      result: taskStatus.result,
      generationId: generationRecord.id,
    });

  } catch (error) {
    console.error('Task status error:', error);
    return NextResponse.json({ 
      error: 'Failed to get task status' 
    }, { status: 500 });
  }
}
