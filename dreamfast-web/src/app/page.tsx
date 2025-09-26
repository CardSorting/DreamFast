import { Suspense } from 'react';
import Layout from '@/components/layout/Layout';
import GeneratePage from '@/components/pages/GeneratePage';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import APITestComponent from '@/components/APITestComponent';

export default function HomePage() {
  return (
    <Layout>
      <div className="max-w-6xl mx-auto px-4">
        {/* API Test Component - Only show in development or when needed */}
        {process.env.NODE_ENV === 'development' && (
          <div className="mb-6">
            <APITestComponent />
          </div>
        )}
        
        <Suspense fallback={<LoadingSpinner />}>
          <GeneratePage />
        </Suspense>
      </div>
    </Layout>
  );
}
