/** One facility, exactly as it is stored in data/facilities.json. */
export interface Facility {
  id: string;
  name: string;
  address: string;
  location: { latitude: number; longitude: number };
  /** The amenities of this facility, e.g. "Pool", "Sauna". */
  facilities: string[];
}

/** What the search returns for each match: just enough to show a result list. */
export interface FacilitySummary {
  id: string;
  name: string;
  address: string;
}

export interface SearchResult {
  data: FacilitySummary[];
  meta: {
    page: number;
    limit: number;
    /** How many facilities match, on all pages together. */
    total: number;
    totalPages: number;
  };
}
