'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { generateSearchUrls, parseName, formatName, type SearchResult } from '@/lib/contact-finder';
import { Search, ExternalLink, User, Globe, FileText, Users, Loader2 } from 'lucide-react';

interface ContactFinderProps {
  ownerName?: string;
  city?: string;
  state?: string;
}

const categoryIcons = {
  people_search: Users,
  social: User,
  public_records: FileText,
  general: Globe,
};

const categoryColors = {
  people_search: 'bg-blue-100 text-blue-800',
  social: 'bg-purple-100 text-purple-800',
  public_records: 'bg-green-100 text-green-800',
  general: 'bg-gray-100 text-gray-800',
};

export function ContactFinder({ ownerName, city, state }: ContactFinderProps) {
  const parsed = ownerName ? parseName(ownerName) : { firstName: '', lastName: '' };

  const [firstName, setFirstName] = useState(formatName(parsed.firstName));
  const [lastName, setLastName] = useState(formatName(parsed.lastName));
  const [searchCity, setSearchCity] = useState(city || '');
  const [searchState, setSearchState] = useState(state || '');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = () => {
    if (!firstName && !lastName) return;

    setIsSearching(true);

    // Simulate a small delay for UX
    setTimeout(() => {
      const searchResults = generateSearchUrls({
        firstName,
        lastName,
        city: searchCity,
        state: searchState,
      });
      setResults(searchResults);
      setIsSearching(false);
      setHasSearched(true);
    }, 500);
  };

  const groupedResults = results.reduce((acc, result) => {
    if (!acc[result.category]) {
      acc[result.category] = [];
    }
    acc[result.category].push(result);
    return acc;
  }, {} as Record<string, SearchResult[]>);

  const categoryLabels = {
    people_search: 'People Search Sites',
    social: 'Social Media',
    public_records: 'Public Records',
    general: 'General Search',
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Search className="h-5 w-5" />
          Contact Finder
        </CardTitle>
        <CardDescription>
          Search multiple sources to find contact information for property owners
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Search Form */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label htmlFor="firstName">First Name</Label>
            <Input
              id="firstName"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="John"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName">Last Name</Label>
            <Input
              id="lastName"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Doe"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="searchCity">City</Label>
            <Input
              id="searchCity"
              value={searchCity}
              onChange={(e) => setSearchCity(e.target.value)}
              placeholder="Charlotte"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="searchState">State</Label>
            <Input
              id="searchState"
              value={searchState}
              onChange={(e) => setSearchState(e.target.value.toUpperCase())}
              placeholder="NC"
              maxLength={2}
            />
          </div>
        </div>

        <Button onClick={handleSearch} disabled={isSearching || (!firstName && !lastName)}>
          {isSearching ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Generating Links...
            </>
          ) : (
            <>
              <Search className="h-4 w-4 mr-2" />
              Find Contact Info
            </>
          )}
        </Button>

        {/* Results */}
        {hasSearched && results.length > 0 && (
          <div className="space-y-6 mt-6 pt-6 border-t">
            <div className="text-sm text-muted-foreground">
              Found {results.length} search sources. Click each link to search manually and review results.
            </div>

            {Object.entries(groupedResults).map(([category, categoryResults]) => {
              const Icon = categoryIcons[category as keyof typeof categoryIcons];
              return (
                <div key={category} className="space-y-3">
                  <h4 className="font-medium flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    {categoryLabels[category as keyof typeof categoryLabels]}
                  </h4>
                  <div className="grid gap-2">
                    {categoryResults.map((result, idx) => (
                      <a
                        key={idx}
                        href={result.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent transition-colors group"
                      >
                        <div className="flex items-center gap-3">
                          <Badge variant="secondary" className={categoryColors[result.category]}>
                            {result.source}
                          </Badge>
                          <span className="text-sm text-muted-foreground">
                            {result.description}
                          </span>
                        </div>
                        <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                      </a>
                    ))}
                  </div>
                </div>
              );
            })}

            <div className="text-sm text-muted-foreground bg-muted p-4 rounded-lg">
              <strong>Tip:</strong> Open multiple tabs and compare results. Look for:
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>Current address and phone number</li>
                <li>Email addresses</li>
                <li>Relatives (potential heirs if owner is deceased)</li>
                <li>Age (to verify correct person)</li>
              </ul>
            </div>
          </div>
        )}

        {hasSearched && results.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            No search results generated. Please enter a name and try again.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
