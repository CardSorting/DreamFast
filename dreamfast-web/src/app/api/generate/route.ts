import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { Session } from 'next-auth';
import { dreambeesartAPI } from '@/lib/api/dreamfast';
import { db } from '@/lib/db';
import { generations } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

const generateSchema = z.object({
  model: z.string().min(1),
  prompt: z.string().min(1).max(4000),
  negative_prompt: z.string().max(1000).optional(),
  n: z.number().min(1).max(10).default(1),
  size: z.string().regex(/^(256x256|512x512|1024x1024|1024x1792|1792x1024)$/).default('1024x1024'),
  response_format: z.enum(['url', 'b64_json']).default('b64_json'),
  quality: z.enum(['standard', 'hd']).default('standard'),
  style: z.enum(['vivid', 'natural']).optional(),
  num_inference_steps: z.number().min(1).max(100).default(20),
  guidance_scale: z.number().min(1).max(20).default(7.0),
  seed: z.number().optional(),
  scheduler: z.string().default('DPM++ 2M'),
  lora_scale: z.number().min(-3).max(3).optional(),
  additional_lora_model: z.string().optional(),
  additional_lora_scale: z.number().min(0.1).max(2.0).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validatedData = generateSchema.parse(body);

    // Create generation record in database
    const [generationRecord] = await db.insert(generations).values({
      userId: session.user.id,
      prompt: validatedData.prompt,
      negativePrompt: validatedData.negative_prompt,
      model: validatedData.model,
      width: parseInt(validatedData.size.split('x')[0]),
      height: parseInt(validatedData.size.split('x')[1]),
      steps: validatedData.num_inference_steps,
      guidanceScale: validatedData.guidance_scale,
      seed: validatedData.seed,
      scheduler: validatedData.scheduler,
      loraModel: validatedData.additional_lora_model,
      loraScale: validatedData.additional_lora_scale,
      status: 'pending',
    }).returning();

    // Submit task to external API
    const taskResponse = await dreambeesartAPI.submitGenerationTask({
      ...validatedData,
      user: session.user.id,
    });

    // Update generation record with task ID
    await db.update(generations)
      .set({ metadata: JSON.stringify({ taskId: taskResponse.task_id }) })
      .where(eq(generations.id, generationRecord.id));

    return NextResponse.json({
      success: true,
      taskId: taskResponse.task_id,
      generationId: generationRecord.id,
      message: 'Generation task submitted successfully',
    });

  } catch (error) {
    console.error('Generation error:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json({ 
        error: 'Invalid request data', 
        details: error.errors 
      }, { status: 400 });
    }

    return NextResponse.json({ 
      error: 'Failed to submit generation task' 
    }, { status: 500 });
  }
}
