import { Module } from '@nestjs/common';
import { FacilitySearchController } from './facility-search.controller.js';
import { FacilitySearchService } from './facility-search.service.js';

@Module({
  controllers: [FacilitySearchController],
  providers: [FacilitySearchService],
})
export class FacilitySearchModule {}
