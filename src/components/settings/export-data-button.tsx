'use client';

import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';

interface ExportDataButtonProps {
  type: 'properties' | 'leads' | 'contacts' | 'claims';
  label: string;
}

export function ExportDataButton({ type, label }: ExportDataButtonProps) {
  const handleExport = async () => {
    try {
      const response = await fetch(`/api/export/${type}`);
      if (!response.ok) throw new Error('Export failed');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type}-export-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  return (
    <Button variant="outline" onClick={handleExport} className="w-full">
      <Download className="h-4 w-4 mr-2" />
      {label}
    </Button>
  );
}
