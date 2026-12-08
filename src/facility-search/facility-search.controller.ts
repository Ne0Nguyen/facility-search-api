import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Facility, SearchResult } from './facility.js';
import { FacilitySearchService } from './facility-search.service.js';
import { searchQuerySchema, type SearchQuery } from './search-query.schema.js';

/**
 * The HTTP layer: maps URLs to service calls and nothing else.
 * Both routes need a token, because AuthGuard protects every route
 * that is not marked @Public().
 */
@ApiTags('facilities')
@ApiBearerAuth()
@Controller('facilities')
export class FacilitySearchController {
  constructor(private readonly facilitySearch: FacilitySearchService) {}

  /** GET /facilities?q=city&amenities=Pool,Sauna&page=1&limit=20 */
  @Get()
  @ApiOperation({ summary: 'Search facilities by name and amenities' })
  search(
    @Query({ schema: searchQuerySchema }) query: SearchQuery,
  ): SearchResult {
    return this.facilitySearch.search(query);
  }

  /** GET /facilities/facility-001 */
  @Get(':id')
  @ApiOperation({ summary: 'Get all details of one facility' })
  findOne(@Param('id') id: string): Facility {
    return this.facilitySearch.findOne(id);
  }
}
