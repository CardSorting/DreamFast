import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { Session } from 'next-auth';
import { dreambeesartAPI } from '@/lib/api/dreamfast';
import { db } from '@/lib/db';
import { loraModels } from '@/lib/db/schema';

interface LoRAWeightConfig {
  min: number;
  max: number;
  default: number;
}

interface LoRAModelInfo {
  name: string;
  type: string;
  description?: string;
  weight_config?: LoRAWeightConfig;
}

export async function GET() {
  try {
    const session: Session | null = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get LoRA models from external API
    const apiLoRAModels = await dreambeesartAPI.getLoRAModels();

    if (!apiLoRAModels.success) {
      // Fallback to cached models in database
      const cachedLoRAModels = await db.select().from(loraModels);
      
      return NextResponse.json({
        success: true,
        lora_models: cachedLoRAModels.reduce((acc, model) => {
          acc[model.name] = {
            name: model.name,
            path: model.path,
            trigger_word: model.triggerWord,
            description: model.description || `LoRA model: ${model.name}`,
            size_mb: model.sizeMb,
            is_favorite: false,
            scale_range: {
              min: 0.1,
              max: 2.0,
              default: 1.0,
            },
          };
          return acc;
        }, {} as Record<string, LoRAModelInfo>),
        lora_count: cachedLoRAModels.length,
        cached: true,
      });
    }

    // Update cached LoRA models in database
    const loRAModelEntries = Object.entries(apiLoRAModels.lora_models);
    for (const [name, modelData] of loRAModelEntries) {
      await db.insert(loraModels)
        .values({
          name,
          path: modelData.path,
          triggerWord: modelData.trigger_word,
          description: modelData.description,
          sizeMb: modelData.size_mb,
          isAvailable: true,
        })
        .onConflictDoUpdate({
          target: loraModels.name,
          set: {
            path: modelData.path,
            triggerWord: modelData.trigger_word,
            description: modelData.description,
            sizeMb: modelData.size_mb,
            isAvailable: true,
            lastChecked: new Date(),
          },
        });
    }

    return NextResponse.json(apiLoRAModels);

  } catch (error) {
    console.error('LoRA models fetch error:', error);
    
    // Fallback to cached models
    try {
      const cachedLoRAModels = await db.select().from(loraModels);
      
      return NextResponse.json({
        success: true,
        lora_models: cachedLoRAModels.reduce((acc, model) => {
          acc[model.name] = {
            name: model.name,
            path: model.path,
            trigger_word: model.triggerWord,
            description: model.description || `LoRA model: ${model.name}`,
            size_mb: model.sizeMb,
            is_favorite: false,
            scale_range: {
              min: 0.1,
              max: 2.0,
              default: 1.0,
            },
          };
          return acc;
        }, {} as Record<string, LoRAModelInfo>),
        lora_count: cachedLoRAModels.length,
        cached: true,
      });
    } catch (dbError) {
      console.error('Database fallback error:', dbError);
      return NextResponse.json({ 
        error: 'Failed to fetch LoRA models' 
      }, { status: 500 });
    }
  }
}
