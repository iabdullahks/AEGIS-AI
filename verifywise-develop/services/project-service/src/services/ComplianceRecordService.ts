import { ComplianceRecordRepository } from '../repositories/ComplianceRecordRepository';
import { ProjectRepository } from '../repositories/ProjectRepository';
import { ComplianceRecord, ComplianceFramework, CEMarkingStatus } from '../types/project';
import logger from '../utils/logger';
import { eventPublisher } from '../utils/eventPublisher';
import { EventTypes } from '../types/events';

export interface CreateComplianceRecordRequest {
  projectId: string;
  framework: ComplianceFramework;
  ceMarkingStatus?: CEMarkingStatus;
  ceMarkingNumber?: string;
  ceMarkingDate?: Date;
  documentationUrl?: string;
  notes?: string;
}

export interface UpdateComplianceRecordRequest {
  framework?: ComplianceFramework;
  ceMarkingStatus?: CEMarkingStatus;
  ceMarkingNumber?: string;
  ceMarkingDate?: Date;
  documentationUrl?: string;
  notes?: string;
}

export interface ComplianceRecordFilters {
  projectId?: string;
  framework?: ComplianceFramework;
  ceMarkingStatus?: CEMarkingStatus;
  expiringSoon?: boolean;
}

export class ComplianceRecordService {
  private complianceRecordRepository: ComplianceRecordRepository;
  private projectRepository: ProjectRepository;

  constructor() {
    this.complianceRecordRepository = new ComplianceRecordRepository();
    this.projectRepository = new ProjectRepository();
  }

  async createComplianceRecord(recordData: CreateComplianceRecordRequest): Promise<ComplianceRecord> {
    try {
      // Verify project exists
      const project = await this.projectRepository.findById(recordData.projectId);
      if (!project) {
        throw new Error(`Project with ID ${recordData.projectId} not found`);
      }

      // Check if CE marking number is unique (if provided)
      if (recordData.ceMarkingNumber) {
        const existingRecord = await this.complianceRecordRepository.findByCEMarkingNumber(recordData.ceMarkingNumber);
        if (existingRecord) {
          throw new Error(`CE marking number ${recordData.ceMarkingNumber} already exists`);
        }
      }

      const record = await this.complianceRecordRepository.create({
        ...recordData,
        ceMarkingStatus: recordData.ceMarkingStatus || CEMarkingStatus.NOT_STARTED,
      });

      logger.info(`Compliance record created: ${record.id} for project ${recordData.projectId}`);
      return record;
    } catch (error) {
      logger.error('Error creating compliance record:', error);
      throw error;
    }
  }

  async getComplianceRecordById(id: string): Promise<ComplianceRecord | null> {
    try {
      return await this.complianceRecordRepository.findById(id);
    } catch (error) {
      logger.error(`Error fetching compliance record ${id}:`, error);
      throw error;
    }
  }

  async getComplianceRecordsByProject(projectId: string): Promise<ComplianceRecord[]> {
    try {
      // Verify project exists
      const project = await this.projectRepository.findById(projectId);
      if (!project) {
        throw new Error(`Project with ID ${projectId} not found`);
      }

      return await this.complianceRecordRepository.findByProjectId(projectId);
    } catch (error) {
      logger.error(`Error fetching compliance records for project ${projectId}:`, error);
      throw error;
    }
  }

  async getFilteredComplianceRecords(filters: ComplianceRecordFilters): Promise<ComplianceRecord[]> {
    try {
      if (filters.expiringSoon) {
        return await this.complianceRecordRepository.findExpiringSoon();
      }

      if (filters.ceMarkingStatus) {
        return await this.complianceRecordRepository.findByCEMarkingStatus(filters.ceMarkingStatus, filters.projectId);
      }

      if (filters.framework) {
        return await this.complianceRecordRepository.findByFramework(filters.framework, filters.projectId);
      }

      if (filters.projectId) {
        return await this.complianceRecordRepository.findByProjectId(filters.projectId);
      }

      throw new Error('At least one filter must be provided');
    } catch (error) {
      logger.error('Error fetching filtered compliance records:', error);
      throw error;
    }
  }

  async updateComplianceRecord(id: string, updates: UpdateComplianceRecordRequest): Promise<ComplianceRecord | null> {
    try {
      const existingRecord = await this.complianceRecordRepository.findById(id);
      if (!existingRecord) {
        throw new Error(`Compliance record with ID ${id} not found`);
      }

      // Check if CE marking number is unique (if being updated)
      if (updates.ceMarkingNumber && updates.ceMarkingNumber !== existingRecord.ceMarkingNumber) {
        const existingWithNumber = await this.complianceRecordRepository.findByCEMarkingNumber(updates.ceMarkingNumber);
        if (existingWithNumber && existingWithNumber.id !== id) {
          throw new Error(`CE marking number ${updates.ceMarkingNumber} already exists`);
        }
      }

      const updatedRecord = await this.complianceRecordRepository.update(id, updates);
      
      if (updatedRecord) {
        logger.info(`Compliance record updated: ${id}`);
      }

      return updatedRecord;
    } catch (error) {
      logger.error(`Error updating compliance record ${id}:`, error);
      throw error;
    }
  }

  async deleteComplianceRecord(id: string): Promise<boolean> {
    try {
      const existingRecord = await this.complianceRecordRepository.findById(id);
      if (!existingRecord) {
        throw new Error(`Compliance record with ID ${id} not found`);
      }

      const deleted = await this.complianceRecordRepository.delete(id);
      
      if (deleted) {
        logger.info(`Compliance record deleted: ${id}`);
      }

      return deleted;
    } catch (error) {
      logger.error(`Error deleting compliance record ${id}:`, error);
      throw error;
    }
  }

  async updateCEMarkingStatus(
    id: string, 
    status: CEMarkingStatus, 
    ceMarkingNumber?: string, 
    ceMarkingDate?: Date
  ): Promise<ComplianceRecord | null> {
    try {
      const existingRecord = await this.complianceRecordRepository.findById(id);
      if (!existingRecord) {
        throw new Error(`Compliance record with ID ${id} not found`);
      }

      // Check if CE marking number is unique (if provided)
      if (ceMarkingNumber && ceMarkingNumber !== existingRecord.ceMarkingNumber) {
        const existingWithNumber = await this.complianceRecordRepository.findByCEMarkingNumber(ceMarkingNumber);
        if (existingWithNumber && existingWithNumber.id !== id) {
          throw new Error(`CE marking number ${ceMarkingNumber} already exists`);
        }
      }

      const updatedRecord = await this.complianceRecordRepository.updateCEMarkingStatus(
        id, 
        status, 
        ceMarkingNumber, 
        ceMarkingDate
      );
      
      if (updatedRecord) {
        logger.info(`CE marking status updated for record ${id}: ${status}`);
        
        // Publish events for significant status changes
        if (status === CEMarkingStatus.APPROVED && ceMarkingNumber) {
          // Could publish a CE marking approved event here
          logger.info(`CE marking approved: ${ceMarkingNumber} for project ${updatedRecord.projectId}`);
        }
      }

      return updatedRecord;
    } catch (error) {
      logger.error(`Error updating CE marking status for record ${id}:`, error);
      throw error;
    }
  }

  async getCEMarkingByNumber(ceMarkingNumber: string): Promise<ComplianceRecord | null> {
    try {
      return await this.complianceRecordRepository.findByCEMarkingNumber(ceMarkingNumber);
    } catch (error) {
      logger.error(`Error fetching CE marking by number ${ceMarkingNumber}:`, error);
      throw error;
    }
  }

  async getCEMarkingStatistics(): Promise<{
    total: number;
    byStatus: Record<CEMarkingStatus, number>;
    byFramework: Record<ComplianceFramework, number>;
    expiringSoon: number;
  }> {
    try {
      return await this.complianceRecordRepository.getCEMarkingStatistics();
    } catch (error) {
      logger.error('Error fetching CE marking statistics:', error);
      throw error;
    }
  }

  async getExpiringSoonRecords(daysAhead: number = 30): Promise<ComplianceRecord[]> {
    try {
      return await this.complianceRecordRepository.findExpiringSoon(daysAhead);
    } catch (error) {
      logger.error('Error fetching expiring CE marking records:', error);
      throw error;
    }
  }
}