import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  facilitySchema,
  searchResultSchema,
  type Facility,
  type SearchResult,
} from './facility.js';
import { FacilitySearchService } from './facility-search.service.js';
import { searchQuerySchema, type SearchQuery } from './search-query.schema.js';

/**
 * The HTTP layer: maps URLs to service calls and nothing else.
 * Both routes need a token, because AuthGuard protects every route
 * that is not marked @Public().
 */
@ApiTags('facilities')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid token' })
@ApiTooManyRequestsResponse({
  description: 'Rate limit reached; see the Retry-After header',
})
@Controller('facilities')
export class FacilitySearchController {
  constructor(private readonly facilitySearch: FacilitySearchService) {}

  /** GET /facilities?q=city&amenities=Pool,Sauna&page=1&limit=20 */
  @Get()
  @ApiOperation({ summary: 'Search facilities by name and amenities' })
  @ApiOkResponse({
    description: 'One page of matches, sorted by name',
    standardSchema: searchResultSchema,
  })
  @ApiBadRequestResponse({ description: 'Invalid query parameter' })
  search(
    @Query({ schema: searchQuerySchema }) query: SearchQuery,
  ): SearchResult {
    return this.facilitySearch.search(query);
  }

  /** GET /facilities/facility-001 */
  @Get(':id')
  @ApiOperation({ summary: 'Get all details of one facility' })
  @ApiOkResponse({
    description: 'The facility',
    standardSchema: facilitySchema,
  })
  @ApiNotFoundResponse({ description: 'No facility has that id' })
  findOne(@Param('id') id: string): Facility {
    return this.facilitySearch.findOne(id);
  }
}
