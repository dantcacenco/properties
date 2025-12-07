import { getProperties } from '../actions';
import { PropertiesTable } from '@/components/properties/properties-table';
import { PropertiesFilters } from '@/components/properties/properties-filters';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface Props {
  searchParams: Promise<{
    page?: string;
    state?: string;
    propertyType?: string;
    search?: string;
    minValue?: string;
    maxValue?: string;
  }>;
}

export default async function PropertiesPage({ searchParams }: Props) {
  const params = await searchParams;
  const page = parseInt(params.page || '1');
  const state = params.state;
  const propertyType = params.propertyType;
  const search = params.search;
  const minValue = params.minValue ? parseFloat(params.minValue) : undefined;
  const maxValue = params.maxValue ? parseFloat(params.maxValue) : undefined;

  const { properties, total, totalPages } = await getProperties({
    page,
    limit: 20,
    state,
    propertyType,
    search,
    minValue,
    maxValue,
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Properties Database</h1>
        <p className="text-muted-foreground">
          Browse and manage scraped unclaimed property records
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Search & Filter</CardTitle>
          <CardDescription>Find properties by owner name, state, type, or value</CardDescription>
        </CardHeader>
        <CardContent>
          <PropertiesFilters />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Properties ({total} total)</CardTitle>
          <CardDescription>
            Click on a property to view details or create a lead
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PropertiesTable
            properties={properties}
            page={page}
            totalPages={totalPages}
            total={total}
          />
        </CardContent>
      </Card>
    </div>
  );
}
