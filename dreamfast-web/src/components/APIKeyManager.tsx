'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Key, Plus, Copy, Trash2, Eye, EyeOff, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

interface APIKey {
  id: string;
  name: string;
  key?: string; // Only present when newly created
  keyPrefix: string;
  lastUsed: string | null;
  isActive: boolean;
  createdAt: string;
  expiresAt: string | null;
}

interface APIKeyManagerProps {
  className?: string;
}

export default function APIKeyManager({ className = '' }: APIKeyManagerProps) {
  const { data: session } = useSession();
  const [apiKeys, setApiKeys] = useState<APIKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showNewKey, setShowNewKey] = useState<APIKey | null>(null);
  const [createForm, setCreateForm] = useState({
    name: '',
    expiresInDays: 365,
  });

  // Load API keys
  const loadApiKeys = async () => {
    try {
      const response = await fetch('/api/keys');
      if (!response.ok) throw new Error('Failed to load API keys');
      
      const data = await response.json();
      setApiKeys(data.apiKeys || []);
    } catch (error) {
      console.error('Failed to load API keys:', error);
      toast.error('Failed to load API keys');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session) {
      loadApiKeys();
    }
  }, [session]);

  // Create new API key
  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!createForm.name.trim()) {
      toast.error('Please enter a name for your API key');
      return;
    }

    try {
      const response = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm),
      });

      if (!response.ok) throw new Error('Failed to create API key');

      const data = await response.json();
      setShowNewKey(data.apiKey);
      setShowCreateForm(false);
      setCreateForm({ name: '', expiresInDays: 365 });
      
      toast.success('API key created successfully!');
      loadApiKeys(); // Refresh the list
    } catch (error) {
      console.error('Failed to create API key:', error);
      toast.error('Failed to create API key');
    }
  };

  // Copy API key to clipboard
  const handleCopyKey = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      toast.success('API key copied to clipboard!');
    } catch (error) {
      toast.error('Failed to copy API key');
    }
  };

  // Revoke API key
  const handleRevokeKey = async (keyId: string) => {
    if (!confirm('Are you sure you want to revoke this API key? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch(`/api/keys/${keyId}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to revoke API key');

      toast.success('API key revoked successfully');
      loadApiKeys(); // Refresh the list
    } catch (error) {
      console.error('Failed to revoke API key:', error);
      toast.error('Failed to revoke API key');
    }
  };

  // Toggle API key status
  const handleToggleStatus = async (keyId: string, isActive: boolean) => {
    try {
      const response = await fetch(`/api/keys/${keyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      });

      if (!response.ok) throw new Error('Failed to update API key');

      toast.success(isActive ? 'API key activated' : 'API key deactivated');
      loadApiKeys(); // Refresh the list
    } catch (error) {
      console.error('Failed to update API key:', error);
      toast.error('Failed to update API key');
    }
  };

  // Format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Check if key is expired
  const isExpired = (expiresAt: string | null) => {
    if (!expiresAt) return false;
    return new Date(expiresAt) < new Date();
  };

  if (!session) {
    return (
      <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
        <div className="text-center">
          <Key className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">API Key Management</h2>
          <p className="text-gray-600">Please sign in to manage your API keys.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-gray-900 flex items-center">
            <Key className="h-5 w-5 mr-2" />
            API Key Management
          </h2>
          <p className="text-gray-600 text-sm mt-1">
            Generate API keys to access the DreamBeesArt backend directly
          </p>
        </div>
        <button
          onClick={() => setShowCreateForm(true)}
          className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-md flex items-center gap-2 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Create Key
        </button>
      </div>

      {/* New API Key Display */}
      {showNewKey && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-lg font-semibold text-green-800">🎉 API Key Created!</h3>
            <button
              onClick={() => setShowNewKey(null)}
              className="text-green-600 hover:text-green-800"
            >
              ×
            </button>
          </div>
          <p className="text-green-700 text-sm mb-3">
            Your new API key has been created. Store it securely - you won't be able to see it again.
          </p>
          <div className="bg-white p-3 rounded border border-green-300">
            <div className="flex items-center justify-between">
              <code className="text-sm font-mono text-gray-800 break-all">
                {showNewKey.key}
              </code>
              <button
                onClick={() => handleCopyKey(showNewKey.key!)}
                className="ml-2 p-1 hover:bg-gray-100 rounded"
                title="Copy to clipboard"
              >
                <Copy className="h-4 w-4 text-gray-600" />
              </button>
            </div>
          </div>
          <div className="mt-2 text-xs text-green-600">
            <strong>Name:</strong> {showNewKey.name} • 
            <strong> Expires:</strong> {showNewKey.expiresAt ? formatDate(showNewKey.expiresAt) : 'Never'}
          </div>
        </div>
      )}

      {/* Create Form */}
      {showCreateForm && (
        <div className="mb-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Create New API Key</h3>
          <form onSubmit={handleCreateKey} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Key Name
              </label>
              <input
                type="text"
                value={createForm.name}
                onChange={(e) => setCreateForm(prev => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., My Development Key"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Expires In (days)
              </label>
              <input
                type="number"
                value={createForm.expiresInDays}
                onChange={(e) => setCreateForm(prev => ({ ...prev, expiresInDays: parseInt(e.target.value) || 365 }))}
                min="1"
                max="365"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                Leave blank for no expiration
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-md transition-colors"
              >
                Create Key
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-md transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* API Keys List */}
      {loading ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
          <p className="text-gray-600 mt-2">Loading API keys...</p>
        </div>
      ) : apiKeys.length === 0 ? (
        <div className="text-center py-8">
          <Key className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No API Keys</h3>
          <p className="text-gray-600 mb-4">
            Create your first API key to start using the DreamBeesArt API directly.
          </p>
          <button
            onClick={() => setShowCreateForm(true)}
            className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-md flex items-center gap-2 mx-auto transition-colors"
          >
            <Plus className="h-4 w-4" />
            Create Your First Key
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {apiKeys.map((key) => (
            <div key={key.id} className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-semibold text-gray-900">{key.name}</h3>
                    <div className="flex items-center gap-2">
                      {key.isActive ? (
                        <span className="flex items-center gap-1 px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                          <CheckCircle className="h-3 w-3" />
                          Active
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-800 text-xs rounded-full">
                          <AlertCircle className="h-3 w-3" />
                          Inactive
                        </span>
                      )}
                      {isExpired(key.expiresAt) && (
                        <span className="flex items-center gap-1 px-2 py-1 bg-red-100 text-red-800 text-xs rounded-full">
                          <Clock className="h-3 w-3" />
                          Expired
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-sm text-gray-600 space-y-1">
                    <p><strong>Key:</strong> {key.keyPrefix}••••••••</p>
                    <p><strong>Created:</strong> {formatDate(key.createdAt)}</p>
                    {key.lastUsed && (
                      <p><strong>Last Used:</strong> {formatDate(key.lastUsed)}</p>
                    )}
                    {key.expiresAt && (
                      <p><strong>Expires:</strong> {formatDate(key.expiresAt)}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleStatus(key.id, !key.isActive)}
                    className={`px-3 py-1 text-xs rounded-md transition-colors ${
                      key.isActive
                        ? 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200'
                        : 'bg-green-100 text-green-800 hover:bg-green-200'
                    }`}
                  >
                    {key.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    onClick={() => handleRevokeKey(key.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-md transition-colors"
                    title="Revoke key"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* API Usage Instructions */}
      <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <h3 className="text-lg font-semibold text-blue-900 mb-2">How to Use Your API Keys</h3>
        <div className="text-sm text-blue-800 space-y-2">
          <p>Include your API key in the Authorization header of your requests:</p>
          <code className="block bg-blue-100 p-2 rounded text-xs font-mono">
            Authorization: Bearer df_your_api_key_here
          </code>
          <p>Example with curl:</p>
          <code className="block bg-blue-100 p-2 rounded text-xs font-mono">
            curl -H "Authorization: Bearer df_your_api_key_here" https://your-backend.com/status
          </code>
        </div>
      </div>
    </div>
  );
}
