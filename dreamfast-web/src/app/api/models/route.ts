import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { Session } from 'next-auth';
import { dreambeesartAPI } from '@/lib/api/dreamfast';
import { db } from '@/lib/db';
import { models } from '@/lib/db/schema';

interface ModelRecommendations {
  min: number;
  max: number;
  default: number;
}

interface ModelInfo {
  name: string;
  architecture: string;
  is_fallback?: boolean;
  recommended_cfg?: ModelRecommendations;
  recommended_steps?: ModelRecommendations;
  recommended_samplers?: string[];
}

export async function GET() {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get models from external API
    const apiModels = await dreambeesartAPI.getModels();

    if (!apiModels.success) {
      // Fallback to cached models in database
      const cachedModels = await db.select().from(models);
      
      return NextResponse.json({
        success: true,
        models: cachedModels.reduce((acc, model) => {
          acc[model.name] = {
            name: model.name,
            path: model.path,
            size_gb: model.sizeGb,
            architecture: model.architecture,
            is_fallback: model.isFallback,
            recommended_resolutions: [],
            recommended_cfg: { min: 1, max: 20, default: 7 },
            recommended_steps: { min: 10, max: 50, default: 20 },
            recommended_samplers: ['DPM++ 2M', 'Euler a', 'Euler', 'DDIM', 'LMS'],
          };
          return acc;
        }, {} as Record<string, ModelInfo>),
        model_count: cachedModels.length,
        architectures: [...new Set(cachedModels.map(m => m.architecture))],
        cached: true,
      });
    }

    // Update cached models in database
    const modelEntries = Object.entries(apiModels.models);
    for (const [name, modelData] of modelEntries) {
      await db.insert(models)
        .values({
          name,
          path: modelData.path,
          sizeGb: modelData.size_gb,
          architecture: modelData.architecture,
          isFallback: modelData.is_fallback,
          isAvailable: true,
        })
        .onConflictDoUpdate({
          target: models.name,
          set: {
            path: modelData.path,
            sizeGb: modelData.size_gb,
            architecture: modelData.architecture,
            isFallback: modelData.is_fallback,
            isAvailable: true,
            lastChecked: new Date(),
          },
        });
    }

    return NextResponse.json(apiModels);

  } catch (error) {
    console.error('Models fetch error:', error);
    
    // Fallback to cached models
    try {
      const cachedModels = await db.select().from(models);
      
      return NextResponse.json({
        success: true,
        models: cachedModels.reduce((acc, model) => {
          acc[model.name] = {
            name: model.name,
            path: model.path,
            size_gb: model.sizeGb,
            architecture: model.architecture,
            is_fallback: model.isFallback,
            recommended_resolutions: [],
            recommended_cfg: { min: 1, max: 20, default: 7 },
            recommended_steps: { min: 10, max: 50, default: 20 },
            recommended_samplers: ['DPM++ 2M', 'Euler a', 'Euler', 'DDIM', 'LMS'],
          };
          return acc;
        }, {} as Record<string, ModelInfo>),
        model_count: cachedModels.length,
        architectures: [...new Set(cachedModels.map(m => m.architecture))],
        cached: true,
      });
    } catch (dbError) {
      console.error('Database fallback error:', dbError);
      return NextResponse.json({ 
        error: 'Failed to fetch models' 
      }, { status: 500 });
    }
  }
}
