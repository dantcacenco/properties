/**
 * Contact Finder Service
 * Generates search URLs and queries for finding contact information
 * MVP version - returns links for manual review
 */

export interface SearchResult {
  source: string;
  url: string;
  description: string;
  category: 'people_search' | 'social' | 'public_records' | 'general';
}

export interface ContactSearchParams {
  firstName: string;
  lastName: string;
  city?: string;
  state?: string;
  age?: number;
}

/**
 * Generate search URLs for a person across multiple free sources
 */
export function generateSearchUrls(params: ContactSearchParams): SearchResult[] {
  const { firstName, lastName, city, state } = params;
  const fullName = `${firstName} ${lastName}`;
  const nameEncoded = encodeURIComponent(fullName);
  const locationQuery = city && state ? `${city}, ${state}` : state || '';
  const locationEncoded = encodeURIComponent(locationQuery);

  const results: SearchResult[] = [];

  // Google Search
  const googleQuery = locationQuery
    ? `${fullName} ${locationQuery}`
    : fullName;
  results.push({
    source: 'Google',
    url: `https://www.google.com/search?q=${encodeURIComponent(googleQuery)}`,
    description: 'General web search',
    category: 'general',
  });

  // Google with phone/address modifier
  results.push({
    source: 'Google (Contact Info)',
    url: `https://www.google.com/search?q=${encodeURIComponent(`"${fullName}" ${locationQuery} phone OR address OR email`)}`,
    description: 'Search for contact details',
    category: 'general',
  });

  // TruePeopleSearch (free)
  if (state) {
    results.push({
      source: 'TruePeopleSearch',
      url: `https://www.truepeoplesearch.com/results?name=${nameEncoded}&citystatezip=${locationEncoded}`,
      description: 'Free people search - phone, address, relatives',
      category: 'people_search',
    });
  }

  // FastPeopleSearch (free)
  results.push({
    source: 'FastPeopleSearch',
    url: `https://www.fastpeoplesearch.com/name/${firstName.toLowerCase()}-${lastName.toLowerCase()}${state ? `_${state.toLowerCase()}` : ''}`,
    description: 'Free people search with contact info',
    category: 'people_search',
  });

  // WhitePages
  const wpLocation = city && state ? `${city.toLowerCase().replace(/\s+/g, '-')}-${state.toLowerCase()}` : '';
  results.push({
    source: 'WhitePages',
    url: `https://www.whitepages.com/name/${firstName}-${lastName}${wpLocation ? `/${wpLocation}` : ''}`,
    description: 'Phone numbers, addresses, background',
    category: 'people_search',
  });

  // Spokeo
  results.push({
    source: 'Spokeo',
    url: `https://www.spokeo.com/${firstName}-${lastName}${state ? `/${state}` : ''}`,
    description: 'People search aggregator',
    category: 'people_search',
  });

  // That's Them
  results.push({
    source: "That's Them",
    url: `https://thatsthem.com/name/${firstName}-${lastName}${city && state ? `/${city.replace(/\s+/g, '-')}-${state}` : ''}`,
    description: 'Free contact info lookup',
    category: 'people_search',
  });

  // LinkedIn
  results.push({
    source: 'LinkedIn',
    url: `https://www.linkedin.com/search/results/all/?keywords=${nameEncoded}${locationEncoded ? `%20${locationEncoded}` : ''}`,
    description: 'Professional network profile',
    category: 'social',
  });

  // Facebook
  results.push({
    source: 'Facebook',
    url: `https://www.facebook.com/search/top?q=${nameEncoded}`,
    description: 'Social media profile',
    category: 'social',
  });

  // State voter records (some states have public lookup)
  if (state === 'NC') {
    results.push({
      source: 'NC Voter Lookup',
      url: `https://vt.ncsbe.gov/RegLkup/`,
      description: 'NC voter registration lookup (search manually)',
      category: 'public_records',
    });
  } else if (state === 'SC') {
    results.push({
      source: 'SC Voter Lookup',
      url: `https://info.scvotes.sc.gov/eng/voterinquiry/VoterInformationRequest.aspx?PageMode=VoterInfo`,
      description: 'SC voter registration lookup',
      category: 'public_records',
    });
  }

  // BeenVerified (paid but shows preview)
  results.push({
    source: 'BeenVerified',
    url: `https://www.beenverified.com/f/search/name?fn=${firstName}&ln=${lastName}${city ? `&ci=${city}` : ''}${state ? `&st=${state}` : ''}`,
    description: 'Background check service (paid)',
    category: 'people_search',
  });

  // Obituary search (for finding heirs/relatives)
  results.push({
    source: 'Legacy.com Obituaries',
    url: `https://www.legacy.com/obituaries/search?firstName=${firstName}&lastName=${lastName}${state ? `&state=${state}` : ''}`,
    description: 'Obituary search - find relatives/heirs',
    category: 'public_records',
  });

  // FindAGrave (for deceased property owners)
  results.push({
    source: 'Find A Grave',
    url: `https://www.findagrave.com/memorial/search?firstname=${firstName}&lastname=${lastName}${state ? `&stateid=${getStateId(state)}` : ''}`,
    description: 'Cemetery records - find death date, relatives',
    category: 'public_records',
  });

  return results;
}

/**
 * Get FindAGrave state ID
 */
function getStateId(state: string): number {
  const stateIds: Record<string, number> = {
    NC: 37,
    SC: 45,
    WV: 54,
    // Add more as needed
  };
  return stateIds[state] || 0;
}

/**
 * Parse a name string like "JOHNSON, MICHAEL" into first/last
 */
export function parseName(fullName: string): { firstName: string; lastName: string } {
  // Handle "LAST, FIRST" format
  if (fullName.includes(',')) {
    const [lastName, firstName] = fullName.split(',').map(s => s.trim());
    return {
      firstName: firstName || '',
      lastName: lastName || '',
    };
  }

  // Handle "FIRST LAST" format
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    return { firstName: '', lastName: parts[0] };
  }

  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

/**
 * Format name for display (Title Case)
 */
export function formatName(name: string): string {
  return name
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
