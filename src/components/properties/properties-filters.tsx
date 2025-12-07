'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Search, X } from 'lucide-react';
import { states, propertyTypes } from '@/lib/db/schema';

export function PropertiesFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [state, setState] = useState(searchParams.get('state') || '');
  const [propertyType, setPropertyType] = useState(searchParams.get('propertyType') || '');
  const [minValue, setMinValue] = useState(searchParams.get('minValue') || '');
  const [maxValue, setMaxValue] = useState(searchParams.get('maxValue') || '');

  const updateUrl = useCallback(() => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (state) params.set('state', state);
    if (propertyType) params.set('propertyType', propertyType);
    if (minValue) params.set('minValue', minValue);
    if (maxValue) params.set('maxValue', maxValue);
    params.set('page', '1');

    router.push(`/properties?${params.toString()}`);
  }, [search, state, propertyType, minValue, maxValue, router]);

  const clearFilters = () => {
    setSearch('');
    setState('');
    setPropertyType('');
    setMinValue('');
    setMaxValue('');
    router.push('/properties');
  };

  const hasFilters = search || state || propertyType || minValue || maxValue;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <div className="flex-1 min-w-[200px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by owner name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && updateUrl()}
              className="pl-10"
            />
          </div>
        </div>

        <Select value={state} onValueChange={setState}>
          <SelectTrigger className="w-[120px]">
            <SelectValue placeholder="State" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All States</SelectItem>
            {states.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={propertyType} onValueChange={setPropertyType}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Property Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {propertyTypes.map((type) => (
              <SelectItem key={type} value={type}>
                {type.charAt(0).toUpperCase() + type.slice(1).replace('_', ' ')}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2">
          <Input
            type="number"
            placeholder="Min $"
            value={minValue}
            onChange={(e) => setMinValue(e.target.value)}
            className="w-24"
          />
          <span className="text-muted-foreground">-</span>
          <Input
            type="number"
            placeholder="Max $"
            value={maxValue}
            onChange={(e) => setMaxValue(e.target.value)}
            className="w-24"
          />
        </div>
      </div>

      <div className="flex gap-2">
        <Button onClick={updateUrl}>
          <Search className="h-4 w-4 mr-2" />
          Search
        </Button>
        {hasFilters && (
          <Button variant="outline" onClick={clearFilters}>
            <X className="h-4 w-4 mr-2" />
            Clear Filters
          </Button>
        )}
      </div>
    </div>
  );
}
