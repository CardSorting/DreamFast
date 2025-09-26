import { Suspense } from 'react';
import Layout from '@/components/layout/Layout';
import APIKeyManager from '@/components/APIKeyManager';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

export default function APIKeysPage() {
  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">API Keys</h1>
          <p className="text-gray-600">
            Manage your API keys to access the DreamBeesArt backend directly from your applications.
          </p>
        </div>
        
        <Suspense fallback={<LoadingSpinner />}>
          <APIKeyManager />
        </Suspense>
      </div>
    </Layout>
  );
}
