'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, Play } from 'lucide-react';

interface RunScraperButtonProps {
  state: 'NC' | 'SC' | 'WV';
}

export function RunScraperButton({ state }: RunScraperButtonProps) {
  const router = useRouter();
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleRun = async () => {
    setIsRunning(true);
    setResult(null);

    try {
      const response = await fetch(`/api/scrape/${state.toLowerCase()}`, {
        method: 'POST',
      });
      const data = await response.json();

      setResult({
        success: response.ok,
        message: data.message || (response.ok ? 'Scrape completed' : 'Scrape failed'),
      });

      router.refresh();
    } catch (error) {
      setResult({
        success: false,
        message: 'Failed to run scraper',
      });
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="p-4 border rounded-lg">
      <div className="flex items-center justify-between mb-3">
        <Badge variant="outline" className="font-mono text-lg">
          {state}
        </Badge>
        <Button size="sm" onClick={handleRun} disabled={isRunning}>
          {isRunning ? (
            <>
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              Running...
            </>
          ) : (
            <>
              <Play className="h-4 w-4 mr-2" />
              Run Scraper
            </>
          )}
        </Button>
      </div>
      {result && (
        <p className={`text-sm ${result.success ? 'text-green-600' : 'text-red-600'}`}>
          {result.message}
        </p>
      )}
    </div>
  );
}
