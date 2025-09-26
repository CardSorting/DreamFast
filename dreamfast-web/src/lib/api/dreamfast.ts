import axios from 'axios';

// Types for DreamBeesArt API
export interface DreamBeesArtModelsResponse {
  success: boolean;
  models: Record<string, DreamBeesArtModel>;
  model_count: number;
  architectures: string[];
}

export interface DreamBeesArtModel {
  name: string;
  path: string;
  size_gb: number;
  architecture: string;
  is_fallback: boolean;
  recommended_resolutions: Array<{
    width: number;
    height: number;
    description: string;
  }>;
  recommended_cfg: {
    min: number;
    max: number;
    default: number;
  };
  recommended_steps: {
    min: number;
    max: number;
    default: number;
  };
  recommended_samplers: string[];
}

export interface DreamBeesArtLoRAModelsResponse {
  success: boolean;
  lora_models: Record<string, DreamBeesArtLoRAModel>;
  lora_count: number;
  message?: string;
}

export interface DreamBeesArtLoRAModel {
  name: string;
  path: string;
  trigger_word: string;
  description: string;
  size_mb: number;
  is_favorite: boolean;
  scale_range: {
    min: number;
    max: number;
    default: number;
  };
}

export interface DreamBeesArtGenerationRequest {
  model: string;
  prompt: string;
  n?: number;
  size?: string;
  response_format?: 'url' | 'b64_json';
  quality?: 'standard' | 'hd';
  style?: 'vivid' | 'natural';
  user?: string;
  negative_prompt?: string;
  num_inference_steps?: number;
  guidance_scale?: number;
  seed?: number;
  scheduler?: string;
  lora_scale?: number;
  additional_lora_model?: string;
  additional_lora_scale?: number;
}

export interface DreamBeesArtGenerationResponse {
  created: number;
  data: Array<{
    url?: string;
    b64_json?: string;
    revised_prompt?: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  metadata?: Record<string, unknown>;
}

export interface DreamBeesArtTaskResponse {
  task_id: string;
  status: string;
  message: string;
  estimated_duration: string;
}

export interface DreamBeesArtTaskStatus {
  task_id: string;
  state: string;
  result?: {
    image_url?: string;
    image_path?: string;
    metadata?: Record<string, unknown>;
  };
  info?: {
    message?: string;
    error?: string;
  };
  progress?: number;
  message?: string;
}

export interface DreamBeesArtQueueStats {
  active_tasks: number;
  pending_tasks: number;
  total_queued: number;
  queue_healthy: boolean;
}

export interface DreamBeesArtSystemStatus {
  success: boolean;
  pipeline_loaded: boolean;
  current_model: string | null;
  fallback_model: string | null;
  available_models: string[];
  memory_usage_mb: number;
  device: string;
  lora_loaded: boolean;
  uptime_seconds: number;
  stats: Record<string, unknown>;
  adaptive_config: Record<string, unknown> | null;
}

class DreamBeesArtAPI {
  private baseURL: string;
  private apiKey?: string;

  constructor() {
    this.baseURL = process.env.DREAMBEESART_API_URL || 'http://localhost:8000';
    this.apiKey = process.env.DREAMBEESART_API_KEY;
  }

  private getHeaders() {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    return headers;
  }

  // Check if API key is configured
  isApiKeyConfigured(): boolean {
    return !!this.apiKey;
  }

  // Test authentication status
  async testAuthentication(): Promise<{ authenticated: boolean; method: string; message: string }> {
    try {
      const response = await axios.get(`${this.baseURL}/auth/status`, {
        headers: this.getHeaders(),
      });
      return response.data;
    } catch (error: unknown) {
      return {
        authenticated: false,
        method: 'none',
        message: error.response?.data?.message || 'Authentication test failed'
      };
    }
  }

  // Health and Status
  async getHealth(): Promise<{ success: boolean; status?: string; error?: string }> {
    const response = await axios.get(`${this.baseURL}/health`, {
      headers: this.getHeaders(),
    });
    return response.data;
  }

  async getStatus(): Promise<DreamBeesArtSystemStatus> {
    const response = await axios.get(`${this.baseURL}/status`, {
      headers: this.getHeaders(),
    });
    return response.data;
  }

  // Model Management
  async getModels(): Promise<DreamBeesArtModelsResponse> {
    const response = await axios.get(`${this.baseURL}/models`, {
      headers: this.getHeaders(),
    });
    return response.data;
  }

  async getLoRAModels(): Promise<DreamBeesArtLoRAModelsResponse> {
    const response = await axios.get(`${this.baseURL}/models/lora`, {
      headers: this.getHeaders(),
    });
    return response.data;
  }

  async getModelInfo(modelName: string): Promise<DreamBeesArtModel> {
    const response = await axios.get(`${this.baseURL}/models/${modelName}`, {
      headers: this.getHeaders(),
    });
    return response.data;
  }

  // Image Generation
  async generateImage(request: DreamBeesArtGenerationRequest): Promise<DreamBeesArtGenerationResponse> {
    const response = await axios.post(`${this.baseURL}/v1/images/generations`, request, {
      headers: this.getHeaders(),
      timeout: 300000, // 5 minutes
    });
    return response.data;
  }

  // Async Task Management
  async submitGenerationTask(request: DreamBeesArtGenerationRequest): Promise<DreamBeesArtTaskResponse> {
    const response = await axios.post(`${this.baseURL}/v1/tasks/generate`, request, {
      headers: this.getHeaders(),
    });
    return response.data;
  }

  async getTaskStatus(taskId: string): Promise<DreamBeesArtTaskStatus> {
    const response = await axios.get(`${this.baseURL}/v1/tasks/${taskId}/status`, {
      headers: this.getHeaders(),
    });
    return response.data;
  }

  async getQueueStats(): Promise<DreamBeesArtQueueStats> {
    const response = await axios.get(`${this.baseURL}/v1/tasks/queue/stats`, {
      headers: this.getHeaders(),
    });
    return response.data;
  }

  // Streaming Generation
  async generateImageStream(
    request: DreamBeesArtGenerationRequest,
    onProgress: (progress: { percentage: number; status: string }) => void
  ): Promise<void> {
    const response = await fetch(`${this.baseURL}/v1/images/generations/stream`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('Failed to get response reader');
    }

    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              onProgress(data);
              
              if (data.status === 'complete' || data.status === 'error') {
                return;
              }
            } catch {
              console.warn('Failed to parse SSE data:', line);
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  // Gallery Management
  async getGalleryImages(): Promise<{ success: boolean; images?: string[]; error?: string }> {
    try {
      const response = await axios.get(`${this.baseURL}/gallery/images`, {
        headers: this.getHeaders(),
      });
      return { success: true, images: response.data.images };
    } catch (error: unknown) {
      return { 
        success: false, 
        error: error.response?.data?.error || error.message || 'Failed to load gallery images' 
      };
    }
  }

  async getImageMetadata(filename: string): Promise<{ success: boolean; record?: Record<string, unknown>; error?: string }> {
    try {
      const response = await axios.get(`${this.baseURL}/gallery/image/${filename}/metadata`, {
        headers: this.getHeaders(),
      });
      return response.data;
    } catch (error: unknown) {
      return { 
        success: false, 
        error: error.response?.data?.error || error.message || 'Failed to load image metadata' 
      };
    }
  }

  async deleteImage(filename: string): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const response = await axios.delete(`${this.baseURL}/gallery/image/${filename}`, {
        headers: this.getHeaders(),
      });
      return response.data;
    } catch (error: unknown) {
      return { 
        success: false, 
        error: error.response?.data?.error || error.message || 'Failed to delete image' 
      };
    }
  }

  // Utility methods
  createImageUrl(base64Data: string): string {
    return `data:image/png;base64,${base64Data}`;
  }

  downloadImage(base64Data: string, filename: string = 'generated_image.png'): void {
    const link = document.createElement('a');
    link.href = `data:image/png;base64,${base64Data}`;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

export const dreambeesartAPI = new DreamBeesArtAPI();
