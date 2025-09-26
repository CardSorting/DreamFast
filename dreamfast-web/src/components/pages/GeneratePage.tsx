'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Download, Sparkles, RefreshCw, Square, Monitor, Smartphone, Maximize, ChevronDown, ChevronUp, Clock, CheckCircle, AlertCircle, Zap, Brain, Palette, Activity } from 'lucide-react';
import toast from 'react-hot-toast';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

interface GenerationFormData {
  prompt: string;
  negative_prompt: string;
  width: number;
  height: number;
  num_inference_steps: number;
  guidance_scale: number;
  seed: string;
  scheduler: string;
  model_name: string;
  lora_scale: string;
  additional_lora_model: string;
  additional_lora_scale: string;
}

interface ModelInfo {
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

interface LoRAModel {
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

const defaultFormData: GenerationFormData = {
  prompt: '',
  negative_prompt: 'blurry, low quality, distorted, ugly, bad anatomy, bad proportions, extra limbs, missing limbs, deformed, disfigured, poorly drawn, poorly rendered, amateur, worst quality, low resolution, pixelated, jpeg artifacts, watermark, signature, text, cropped, out of frame',
  width: 512,
  height: 512,
  num_inference_steps: 20,
  guidance_scale: 7.0,
  seed: '',
  scheduler: 'DPM++ 2M',
  model_name: '',
  lora_scale: '1.5',
  additional_lora_model: '',
  additional_lora_scale: '1.0',
};

export default function GeneratePage() {
  const { data: session } = useSession();
  const [formData, setFormData] = useState<GenerationFormData>(defaultFormData);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ image_url?: string; image_data?: string; metadata?: Record<string, unknown> } | null>(null);
  const [availableModels, setAvailableModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState<ModelInfo | null>(null);
  const [availableLoRAModels, setAvailableLoRAModels] = useState<LoRAModel[]>([]);
  const [selectedLoRA, setSelectedLoRA] = useState<LoRAModel | null>(null);
  const [showNegativePrompt, setShowNegativePrompt] = useState(false);
  const [currentPhase, setCurrentPhase] = useState<string>('');
  const [elapsedTime, setElapsedTime] = useState<number>(0);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [currentTaskId, setCurrentTaskId] = useState<string | null>(null);
  const [queueStats, setQueueStats] = useState<{active_tasks: number, pending_tasks: number, total_queued: number} | null>(null);
  const [submittedTasks, setSubmittedTasks] = useState<string[]>([]);
  const [savedImageUrl, setSavedImageUrl] = useState<string | null>(null);

  // Helper function to format time remaining
  const formatTimeRemaining = (seconds: number): string => {
    if (seconds < 60) {
      return `${Math.round(seconds)}s`;
    } else {
      const minutes = Math.floor(seconds / 60);
      const remainingSeconds = Math.round(seconds % 60);
      return `${minutes}m ${remainingSeconds}s`;
    }
  };

  // Function to generate image using async task submission
  const generateImageAsync = async () => {
    try {
      const wasGenerating = isGenerating;
      if (!wasGenerating) {
        setIsGenerating(true);
        setError(null);
        
        setProgress(0);
        setCurrentStep('');
        setCurrentPhase('');
        setElapsedTime(0);
        setStartTime(Date.now());
      }
      
      // Submit task asynchronously
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: selectedModel?.name || 'dreambeesart-sdxl-1.0',
          prompt: formData.prompt,
          negative_prompt: formData.negative_prompt || undefined,
          n: 1,
          size: `${formData.width}x${formData.height}`,
          response_format: 'b64_json',
          quality: 'standard',
          user: 'web-interface',
          num_inference_steps: formData.num_inference_steps,
          guidance_scale: formData.guidance_scale,
          seed: formData.seed ? parseInt(formData.seed) : undefined,
          scheduler: formData.scheduler,
          lora_scale: parseFloat(formData.lora_scale),
          additional_lora_model: selectedLoRA?.name || undefined,
          additional_lora_scale: selectedLoRA ? parseFloat(formData.additional_lora_scale) : undefined
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to submit generation task');
      }

      const taskResponse = await response.json();
      const taskId = taskResponse.task_id;
      setCurrentTaskId(taskId);
      setSubmittedTasks(prev => [...prev, taskId]);
      console.log(`Task submitted with ID: ${taskId}`);
      toast.success('Generation task submitted! Processing in background...');
      
      // Update queue stats
      await updateQueueStats();
      
      if (!wasGenerating) {
        await pollTaskStatus(taskId);
      }
      
    } catch (error) {
      console.error('Failed to submit task:', error);
      setError(error instanceof Error ? error.message : 'Failed to submit generation task');
      toast.error('Failed to submit generation task');
      setIsGenerating(false);
    }
  };

  // Function to poll task status until completion
  const pollTaskStatus = async (taskId: string) => {
    const maxPollTime = 10 * 60 * 1000; // 10 minutes
    const pollInterval = 2000; // 2 seconds
    const startTime = Date.now();
    
    const poll = async () => {
      try {
        const response = await fetch(`/api/generate/status/${taskId}`);
        if (!response.ok) {
          throw new Error('Failed to get task status');
        }
        
        const status = await response.json();
        
        if (status.progress !== undefined) {
          setProgress(status.progress);
        }
        
        if (status.message) {
          setCurrentStep(status.message);
        }
        
        if (status.state === 'STARTED') {
          setCurrentPhase('processing');
        } else if (status.state === 'PENDING') {
          setCurrentPhase('');
        }
        
        // Check if task is complete
        if (status.state === 'SUCCESS' && status.result) {
          const result = status.result;
          
          setResult(null);
          setSavedImageUrl(null);
          setResult({
            image_data: result.b64_json || result.image_data,
            metadata: result.metadata
          });
          
          toast.success('Image generated successfully!');
          
          if (result.image_url) {
            setSavedImageUrl(result.image_url);
            toast.success('Image saved to gallery!');
          }
          
          setIsGenerating(false);
          setProgress(100);
          setCurrentStep('Generation completed');
          setCurrentPhase('complete');
          setElapsedTime(0);
          setStartTime(null);
          
          setSubmittedTasks(prev => prev.filter(id => id !== taskId));
          updateQueueStats();
          
          return;
        }
        
        // Check if task failed
        if (status.state === 'FAILURE') {
          const errorMsg = status.result?.error_message || 'Generation failed';
          setError(errorMsg);
          toast.error(errorMsg);
          setIsGenerating(false);
          
          setSubmittedTasks(prev => prev.filter(id => id !== taskId));
          updateQueueStats();
          
          return;
        }
        
        // Check for timeout
        if (Date.now() - startTime > maxPollTime) {
          setError('Generation timeout - task took too long');
          toast.error('Generation timeout');
          setIsGenerating(false);
          
          setSubmittedTasks(prev => prev.filter(id => id !== taskId));
          updateQueueStats();
          
          return;
        }
        
        // Continue polling if task is still running
        if (status.state === 'PENDING' || status.state === 'STARTED') {
          updateQueueStats();
          setTimeout(poll, pollInterval);
        }
        
      } catch (error) {
        console.error('Error polling task status:', error);
        setError('Failed to check generation status');
        toast.error('Failed to check generation status');
        setIsGenerating(false);
      }
    };
    
    poll();
  };

  // Function to update queue statistics
  const updateQueueStats = async () => {
    try {
      const response = await fetch('/api/queue/stats');
      if (response.ok) {
        const stats = await response.json();
        setQueueStats(stats);
      }
    } catch (error) {
      console.error('Failed to update queue stats:', error);
    }
  };

  // Load available models
  useEffect(() => {
    const loadModels = async () => {
      try {
        const response = await fetch('/api/models');
        if (!response.ok) {
          throw new Error('Failed to load models');
        }
        
        const data = await response.json();
        
        if (!data.success || !data.models) {
          console.error('Invalid models response:', data);
          toast.error('Failed to load models from server');
          return;
        }
        
        const models = Object.values(data.models) as ModelInfo[];
        console.log('Loaded models:', models.length, 'models available');
        setAvailableModels(models);
        
        const fallbackModel = models.find((m) => m.is_fallback) || models[0];
        if (fallbackModel) {
          setSelectedModel(fallbackModel);
          setFormData(prev => ({ ...prev, model_name: fallbackModel.name }));
        }
      } catch (error) {
        console.error('Failed to load models:', error);
        toast.error(`Failed to load models: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    };

    loadModels();
  }, []);

  // Load available LoRA models
  useEffect(() => {
    const loadLoRAModels = async () => {
      try {
        console.log('Loading LoRA models from API...');
        const response = await fetch('/api/models/lora');
        if (!response.ok) {
          throw new Error('Failed to load LoRA models');
        }
        
        const data = await response.json();
        console.log('LoRA models response:', data);
        
        if (!data.success || !data.lora_models) {
          console.error('Invalid LoRA models response:', data);
          toast.error('Failed to load LoRA models from server');
          return;
        }
        
        const allLoraModels = Object.values(data.lora_models) as LoRAModel[];
        const loraModels = allLoraModels.filter(model => model.name !== 'add-detail-xl');
        console.log('Loaded LoRA models:', loraModels.length, 'additional models available');
        setAvailableLoRAModels(loraModels);
        
        if (loraModels.length === 0) {
          console.log('No additional LoRA models found');
        }
      } catch (error) {
        console.error('Failed to load LoRA models:', error);
        toast.error(`Failed to load LoRA models: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    };

    loadLoRAModels();
  }, []);

  // Handle form data changes
  const handleFormChange = (field: keyof GenerationFormData, value: string | number | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Handle model selection
  const handleModelSelect = (model: ModelInfo) => {
    setSelectedModel(model);
    setFormData(prev => ({ ...prev, model_name: model.name }));
  };

  // Handle LoRA model selection
  const handleLoRASelect = (lora: LoRAModel | null) => {
    setSelectedLoRA(lora);
    
    if (lora) {
      const triggerWord = lora.trigger_word;
      const currentPrompt = formData.prompt;
      
      if (!currentPrompt.toLowerCase().includes(triggerWord.toLowerCase())) {
        const newPrompt = currentPrompt ? `${currentPrompt}, ${triggerWord}` : triggerWord;
        setFormData(prev => ({ 
          ...prev, 
          additional_lora_model: lora.name,
          prompt: newPrompt
        }));
        toast.success(`Added trigger word "${triggerWord}" to prompt`);
      } else {
        setFormData(prev => ({ ...prev, additional_lora_model: lora.name }));
      }
    } else {
      setFormData(prev => ({ ...prev, additional_lora_model: '' }));
    }
  };

  // Generate image using async task submission
  const handleGenerate = async () => {
    if (!session) {
      toast.error('Please sign in to generate images');
      return;
    }

    if (!formData.prompt.trim()) {
      toast.error('Please enter a prompt');
      return;
    }

    try {
      await generateImageAsync();
    } catch (error) {
      console.error('Generation failed:', error);
      setError(error instanceof Error ? error.message : 'Generation failed');
      toast.error('Generation failed');
    }
  };

  // Download image
  const handleDownload = () => {
    if (result?.image_data) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `dreambeesart-${timestamp}.png`;
      
      const link = document.createElement('a');
      link.href = `data:image/png;base64,${result.image_data}`;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  // Generate new random seed
  const handleRandomSeed = () => {
    const randomSeed = Math.floor(Math.random() * 1000000).toString();
    setFormData(prev => ({ ...prev, seed: randomSeed }));
  };

  // Timer for elapsed time during generation
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;

    if (isGenerating && startTime) {
      timer = setInterval(() => {
        const now = Date.now();
        const elapsed = Math.floor((now - startTime) / 1000);
        setElapsedTime(elapsed);
      }, 100);
    }

    return () => {
      if (timer) {
        clearInterval(timer);
      }
    };
  }, [isGenerating, startTime]);

  // Load initial queue stats and update periodically
  useEffect(() => {
    updateQueueStats();
    
    const interval = setInterval(() => {
      if (submittedTasks.length > 0) {
        updateQueueStats();
      }
    }, 5000);
    
    return () => clearInterval(interval);
  }, [submittedTasks.length]);

  if (!session) {
    return (
      <div className="max-w-4xl mx-auto px-4">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">Welcome to DreamBeesArt</h1>
          <p className="text-lg text-gray-600 mb-8">
            Sign in to start generating amazing AI artwork
          </p>
          <div className="card max-w-md mx-auto">
            <div className="card-body text-center">
              <Sparkles className="h-12 w-12 text-primary-600 mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">Sign in required</h2>
              <p className="text-gray-600 mb-4">
                Please sign in to access the image generation features.
              </p>
              <div className="space-y-3">
                <button
                  onClick={() => window.location.href = '/api/auth/signin'}
                  className="btn-primary w-full"
                >
                  Sign In
                </button>
                <p className="text-sm text-gray-500">
                  Use the &quot;Demo User&quot; option for quick testing
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Generate Images</h1>
        <p className="text-gray-600">Create stunning AI artwork with DreamBeesArt</p>
      </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column - Form */}
          <div className="space-y-6">
            {/* Model Selection */}
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">Model</h2>
              </div>
              <div className="card-body">
                {availableModels.length > 0 ? (
                  <div className="space-y-2">
                    {availableModels.map((model) => (
                      <button
                        key={model.name}
                        onClick={() => handleModelSelect(model)}
                        className={`w-full p-3 text-left rounded-lg border transition-colors ${
                          selectedModel?.name === model.name
                            ? 'bg-primary-100 border-primary-300 text-primary-900'
                            : 'bg-white border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-medium">{model.name}</div>
                            <div className="text-sm text-gray-500">
                              {model.architecture} • {model.size_gb.toFixed(1)}GB
                              {model.is_fallback && ' • Recommended'}
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <LoadingSpinner />
                )}
              </div>
            </div>

            {/* Prompt */}
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">Prompt</h2>
              </div>
              <div className="card-body">
                <textarea
                  value={formData.prompt}
                  onChange={(e) => handleFormChange('prompt', e.target.value)}
                  placeholder="A beautiful landscape with mountains and a lake, digital art, highly detailed..."
                  className="input min-h-[120px] resize-none"
                  rows={4}
                />
              </div>
            </div>

            {/* Negative Prompt */}
            <div className="card">
              <div className="card-header">
                <button
                  onClick={() => setShowNegativePrompt(!showNegativePrompt)}
                  className="flex items-center justify-between w-full text-left"
                >
                  <h2 className="text-lg font-semibold text-gray-900">Negative Prompt (Auto-filled)</h2>
                  {showNegativePrompt ? (
                    <ChevronUp className="h-5 w-5 text-gray-400" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-gray-400" />
                  )}
                </button>
              </div>
              {showNegativePrompt && (
                <div className="card-body">
                  <textarea
                    value={formData.negative_prompt}
                    onChange={(e) => handleFormChange('negative_prompt', e.target.value)}
                    placeholder="blurry, low quality, distorted..."
                    className="input min-h-[80px] resize-none"
                    rows={2}
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    Common negative terms are pre-filled to improve image quality. You can modify or clear them.
                  </p>
                </div>
              )}
            </div>

            {/* Basic Settings */}
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">Settings</h2>
              </div>
              <div className="card-body space-y-4">
                <div>
                  <label className="label">Image Size</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: '512×512', width: 512, height: 512, icon: Square, description: 'Small Square' },
                      { label: '768×768', width: 768, height: 768, icon: Square, description: 'Medium Square' },
                      { label: '1024×1024', width: 1024, height: 1024, icon: Square, description: 'Large Square' },
                      { label: '512×768', width: 512, height: 768, icon: Smartphone, description: 'Portrait' },
                      { label: '768×512', width: 768, height: 512, icon: Monitor, description: 'Landscape' },
                      { label: '1024×768', width: 1024, height: 768, icon: Maximize, description: 'Wide Screen' },
                    ].map((size) => {
                      const IconComponent = size.icon;
                      return (
                        <button
                          key={size.label}
                          onClick={() => {
                            handleFormChange('width', size.width);
                            handleFormChange('height', size.height);
                          }}
                          className={`px-3 py-2 text-sm rounded border flex items-center justify-center space-x-2 ${
                            formData.width === size.width && formData.height === size.height
                              ? 'bg-primary-100 text-primary-800 border-primary-300'
                              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                          }`}
                          title={size.description}
                        >
                          <IconComponent className="h-4 w-4" />
                          <span>{size.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                
                <div>
                  <label className="label">Steps</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Fast (15)', value: 15, description: 'Quick generation' },
                      { label: 'Balanced (20)', value: 20, description: 'Good quality/speed' },
                      { label: 'Quality (30)', value: 30, description: 'Higher quality' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        onClick={() => handleFormChange('num_inference_steps', preset.value)}
                        className={`px-3 py-2 text-sm rounded border ${
                          formData.num_inference_steps === preset.value
                            ? 'bg-primary-100 text-primary-800 border-primary-300'
                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                        }`}
                        title={preset.description}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label">CFG Scale</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Creative (4)', value: 4.0, description: 'More creative freedom' },
                      { label: 'Balanced (7)', value: 7.0, description: 'Good balance' },
                      { label: 'Precise (10)', value: 10.0, description: 'Follows prompt closely' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        onClick={() => handleFormChange('guidance_scale', preset.value)}
                        className={`px-3 py-2 text-sm rounded border ${
                          formData.guidance_scale === preset.value
                            ? 'bg-primary-100 text-primary-800 border-primary-300'
                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                        }`}
                        title={preset.description}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label">Scheduler</label>
                  <select
                    value={formData.scheduler}
                    onChange={(e) => handleFormChange('scheduler', e.target.value)}
                    className="input"
                  >
                    <option value="DPM++ 2M">DPM++ 2M (Recommended)</option>
                    <option value="Euler a">Euler a (Fast)</option>
                    <option value="Euler">Euler (Stable)</option>
                    <option value="DDIM">DDIM (Classic)</option>
                    <option value="LMS">LMS (Alternative)</option>
                  </select>
                  <p className="text-xs text-gray-500 mt-1">
                    DPM++ 2M is recommended for best quality. Euler a is faster but may be less stable.
                  </p>
                </div>

                {/* LoRA Settings */}
                {selectedModel?.architecture === 'sdxl' && (
                  <div className="space-y-4">
                    <div>
                      <label className="label">Built-in LoRA Scale (add-detail-xl)</label>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { label: 'Subtle (0.5)', value: 0.5, description: 'Light detail boost' },
                          { label: 'Balanced (1.5)', value: 1.5, description: 'Good detail boost' },
                          { label: 'Strong (3.0)', value: 3.0, description: 'Maximum detail boost' },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            onClick={() => handleFormChange('lora_scale', preset.value.toString())}
                            className={`px-3 py-2 text-sm rounded border ${
                              parseFloat(formData.lora_scale) === preset.value
                                ? 'bg-primary-100 text-primary-800 border-primary-300'
                                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                            }`}
                            title={preset.description}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="label">Additional LoRA Model</label>
                      <div className="space-y-2">
                        {availableLoRAModels.map((lora) => (
                          <button
                            key={lora.name}
                            onClick={() => handleLoRASelect(selectedLoRA?.name === lora.name ? null : lora)}
                            className={`w-full p-3 text-left rounded-lg border transition-colors ${
                              selectedLoRA?.name === lora.name
                                ? 'bg-primary-100 border-primary-300 text-primary-900'
                                : 'bg-white border-gray-300 hover:bg-gray-50'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="font-medium">{lora.name}</div>
                                <div className="text-sm text-gray-500">
                                  Trigger: {lora.trigger_word} • {lora.size_mb.toFixed(1)}MB
                                </div>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                      {selectedLoRA && (
                        <div className="mt-4">
                          <label className="label">Additional LoRA Scale</label>
                          <input
                            type="range"
                            min="0.1"
                            max="2.0"
                            step="0.1"
                            value={formData.additional_lora_scale}
                            onChange={(e) => handleFormChange('additional_lora_scale', e.target.value)}
                            className="w-full"
                          />
                          <div className="flex justify-between text-xs text-gray-500 mt-1">
                            <span>0.1</span>
                            <span className="font-medium">{formData.additional_lora_scale}</span>
                            <span>2.0</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <label className="label">Seed (Optional)</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={formData.seed}
                      onChange={(e) => handleFormChange('seed', e.target.value)}
                      placeholder="Empty for random"
                      className="input flex-1"
                    />
                    <button
                      onClick={handleRandomSeed}
                      className="btn-outline px-3"
                      title="Generate random seed"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Generate Button */}
            <div className="card">
              <div className="card-body">
                <button
                  onClick={handleGenerate}
                  disabled={!formData.prompt.trim() || isGenerating}
                  className="w-full text-lg py-3 btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Sparkles className="h-5 w-5 mr-2" />
                  {isGenerating ? 'Generating...' : 'Generate Image'}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="card border-red-200 bg-red-50">
                <div className="card-body">
                  <p className="text-red-800">{error}</p>
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Results */}
          <div className="space-y-6">
            {result && result.image_data ? (
              <div className="card">
                <div className="card-header">
                  <h2 className="text-lg font-semibold text-gray-900">Generated Image</h2>
                </div>
                <div className="card-body">
                  <div className="space-y-4">
                    <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`data:image/png;base64,${result.image_data}`}
                        alt="Generated image"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    
                    <div className="flex gap-2">
                      <button
                        onClick={handleDownload}
                        className="btn-primary flex-1"
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Download
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : submittedTasks.length === 0 ? (
              <div className="card transition-all duration-500 ease-in-out">
                <div className="card-body">
                  <div className="aspect-square bg-gray-100 rounded-lg flex items-center justify-center transition-all duration-500 ease-in-out">
                    <div className="text-center text-gray-500 transition-all duration-500 ease-in-out">
                      <Sparkles className="h-12 w-12 mx-auto mb-2 opacity-50 transition-all duration-500 ease-in-out" />
                      <p className="transition-all duration-500 ease-in-out">Your generated image will appear here</p>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Enhanced Progress with Friendly Experience */}
            {(isGenerating && (currentPhase === 'initializing' || currentPhase === 'processing' || currentPhase === 'finalizing' || currentPhase === 'complete' || currentPhase === 'error')) && (
              <div className="card animate-in fade-in-0 slide-in-from-bottom-4 duration-500 ease-out">
                <div className="card-body">
                  <div className="aspect-square bg-gradient-to-br from-purple-50 to-blue-50 rounded-lg flex items-center justify-center border-2 border-purple-200 transition-all duration-500 ease-in-out">
                    <div className="text-center space-y-4 max-w-sm animate-in fade-in-0 slide-in-from-bottom-2 duration-700 ease-out delay-200">
                      {/* Main Status with Friendly Message */}
                      <div className="flex items-center justify-center">
                        <div className={`p-3 rounded-full transition-all duration-500 ease-in-out ${
                          currentPhase === 'initializing' ? 'bg-blue-100' :
                          currentPhase === 'processing' ? 'bg-purple-100' :
                          currentPhase === 'finalizing' ? 'bg-yellow-100' :
                          currentPhase === 'complete' ? 'bg-green-100' :
                          'bg-red-100'
                        }`}>
                          {currentPhase === 'initializing' && <Brain className="h-8 w-8 animate-pulse text-blue-600 transition-all duration-500" />}
                          {currentPhase === 'processing' && <Palette className="h-8 w-8 animate-bounce text-purple-600 transition-all duration-500" />}
                          {currentPhase === 'finalizing' && <Zap className="h-8 w-8 animate-pulse text-yellow-600 transition-all duration-500" />}
                          {currentPhase === 'complete' && <CheckCircle className="h-8 w-8 text-green-600 animate-bounce transition-all duration-500" />}
                          {currentPhase === 'error' && <AlertCircle className="h-8 w-8 text-red-600 transition-all duration-500" />}
                        </div>
                      </div>
                      
                      <div className="space-y-2 animate-in fade-in-0 slide-in-from-bottom-1 duration-600 ease-out delay-300">
                        <h3 className="text-lg font-bold text-gray-800 transition-all duration-500">
                          {currentPhase === 'initializing' && '🧠 Preparing Magic'}
                          {currentPhase === 'processing' && '🎨 Creating Art'}
                          {currentPhase === 'finalizing' && '✨ Adding Polish'}
                          {currentPhase === 'complete' && '🎉 Complete!'}
                          {currentPhase === 'error' && '😅 Oops!'}
                        </h3>
                        <p className="text-sm text-gray-600 leading-relaxed transition-all duration-500">
                          {currentStep}
                        </p>
                      </div>

                      {/* Compact Progress Bar */}
                      <div className="space-y-3 animate-in fade-in-0 slide-in-from-bottom-1 duration-600 ease-out delay-400">
                        <div className="relative">
                          <div className="h-2 rounded-full overflow-hidden bg-gray-200 transition-all duration-500">
                            <div 
                              className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 transition-all duration-1000 ease-out"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                        
                        {/* Compact Time Counter */}
                        <div className="flex items-center justify-center space-x-2 text-blue-700 transition-all duration-500">
                          <Clock className="h-4 w-4" />
                          <span className="text-lg font-bold font-mono">
                            {formatTimeRemaining(elapsedTime)}
                          </span>
                        </div>
                      </div>

                      {/* Clean Information Display */}
                      <div className="animate-in fade-in-0 slide-in-from-bottom-1 duration-600 ease-out delay-500">
                        <div className="bg-white/80 rounded-lg p-3 border border-gray-200">
                          {/* Prompt */}
                          <div className="mb-3">
                            <div className="flex items-center space-x-1 text-gray-700 mb-1">
                              <Sparkles className="h-3 w-3" />
                              <span className="text-xs font-semibold">Prompt</span>
                            </div>
                            <p className="text-xs text-gray-800 leading-relaxed line-clamp-2">
                              {formData.prompt}
                            </p>
                          </div>
                          
                          {/* Settings in a clean row */}
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center space-x-3">
                              <div>
                                <span className="text-gray-500">Model:</span>
                                <span className="font-semibold text-gray-800 ml-1">{selectedModel?.name}</span>
                              </div>
                              <div>
                                <span className="text-gray-500">Size:</span>
                                <span className="font-semibold text-gray-800 ml-1">{formData.width}×{formData.height}</span>
                              </div>
                            </div>
                            <div className="flex items-center space-x-3">
                              <div>
                                <span className="text-gray-500">Steps:</span>
                                <span className="font-semibold text-gray-800 ml-1">{formData.num_inference_steps}</span>
                              </div>
                              <div>
                                <span className="text-gray-500">CFG:</span>
                                <span className="font-semibold text-gray-800 ml-1">{formData.guidance_scale}</span>
                              </div>
                            </div>
                          </div>
                          
                          {/* LoRA if present */}
                          {selectedLoRA && (
                            <div className="mt-2 pt-2 border-t border-gray-200">
                              <div className="text-xs">
                                <span className="text-gray-500">LoRA:</span>
                                <span className="font-semibold text-gray-800 ml-1">{selectedLoRA.name} ({formData.additional_lora_scale})</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Queue Status Section */}
            {(queueStats || currentTaskId) && (
              <div className="card border-2 border-blue-200 shadow-lg">
                <div className="card-header">
                  <h3 className="text-lg font-semibold text-gray-900 flex items-center">
                    <Activity className="h-5 w-5 mr-2" />
                    Task Queue Status
                  </h3>
                </div>
                <div className="card-body">
                  {submittedTasks.length > 0 && (
                    <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-blue-800">
                          Submitted Tasks:
                        </span>
                        <span className="text-xs font-mono text-blue-600">
                          {submittedTasks.length} total
                        </span>
                      </div>
                      <div className="mt-2 space-y-1">
                        {submittedTasks.slice(-3).map((taskId) => (
                          <div key={taskId} className="flex items-center justify-between text-xs">
                            <span className="font-mono text-blue-600">
                              {taskId.substring(0, 8)}...
                            </span>
                            <span className={`px-2 py-1 rounded text-xs ${
                              taskId === currentTaskId 
                                ? 'bg-green-100 text-green-800' 
                                : 'bg-gray-100 text-gray-600'
                            }`}>
                              {taskId === currentTaskId ? 'Active' : 'Queued'}
                            </span>
                          </div>
                        ))}
                        {submittedTasks.length > 3 && (
                          <div className="text-xs text-blue-600 text-center">
                            ... and {submittedTasks.length - 3} more
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  
                  {queueStats && (
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="text-center p-2 bg-green-50 rounded">
                        <div className="font-semibold text-green-800">
                          {queueStats.active_tasks}
                        </div>
                        <div className="text-green-600">Active</div>
                      </div>
                      <div className="text-center p-2 bg-yellow-50 rounded">
                        <div className="font-semibold text-yellow-800">
                          {queueStats.pending_tasks}
                        </div>
                        <div className="text-yellow-600">Pending</div>
                      </div>
                    </div>
                  )}
                  
                  {queueStats && queueStats.total_queued > 0 && (
                    <div className="mt-3 text-xs text-gray-600 text-center">
                      Tasks are processed sequentially - your task will start when ready
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
    </div>
  );
}
