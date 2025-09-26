'use client';

import { useState } from 'react';
import { dreambeesartAPI } from '@/lib/api/dreamfast';

interface AuthStatus {
  authenticated: boolean;
  method: string;
  message: string;
}

export default function APITestComponent() {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [testing, setTesting] = useState(false);
  const [apiKeyConfigured, setApiKeyConfigured] = useState(false);

  const testConnection = async () => {
    setTesting(true);
    setAuthStatus(null);
    
    try {
      const isConfigured = dreambeesartAPI.isApiKeyConfigured();
      setApiKeyConfigured(isConfigured);
      
      const status = await dreambeesartAPI.testAuthentication();
      setAuthStatus(status);
    } catch (error) {
      setAuthStatus({
        authenticated: false,
        method: 'error',
        message: `Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-xl font-semibold mb-4">API Connection Test</h2>
      
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <button
            onClick={testConnection}
            disabled={testing}
            className="bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white px-4 py-2 rounded-md transition-colors"
          >
            {testing ? 'Testing...' : 'Test API Connection'}
          </button>
          
          {authStatus && (
            <div className={`flex items-center gap-2 px-3 py-2 rounded-md ${
              authStatus.authenticated 
                ? 'bg-green-100 text-green-800' 
                : 'bg-red-100 text-red-800'
            }`}>
              <div className={`w-3 h-3 rounded-full ${
                authStatus.authenticated ? 'bg-green-500' : 'bg-red-500'
              }`} />
              <span className="font-medium">
                {authStatus.authenticated ? 'Connected' : 'Connection Failed'}
              </span>
            </div>
          )}
        </div>

        {authStatus && (
          <div className="bg-gray-50 rounded-md p-4">
            <h3 className="font-medium mb-2">Connection Details:</h3>
            <ul className="space-y-1 text-sm">
              <li><strong>Status:</strong> {authStatus.authenticated ? 'Authenticated' : 'Not Authenticated'}</li>
              <li><strong>Method:</strong> {authStatus.method}</li>
              <li><strong>Message:</strong> {authStatus.message}</li>
              <li><strong>API Key Configured:</strong> {apiKeyConfigured ? 'Yes' : 'No'}</li>
            </ul>
          </div>
        )}

        {!apiKeyConfigured && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
            <h3 className="font-medium text-yellow-800 mb-2">⚠️ API Key Not Configured</h3>
            <p className="text-yellow-700 text-sm">
              To connect to an external DreamBeesArt backend, you need to set the <code>DREAMBEESART_API_KEY</code> 
              environment variable. Check the deployment documentation for setup instructions.
            </p>
          </div>
        )}

        <div className="text-sm text-gray-600">
          <p>
            <strong>Backend URL:</strong> {process.env.NEXT_PUBLIC_DREAMBEESART_API_URL || 'http://localhost:8000'}
          </p>
        </div>
      </div>
    </div>
  );
}
