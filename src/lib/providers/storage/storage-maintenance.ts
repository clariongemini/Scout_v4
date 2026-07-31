export interface StorageMaintenance {
  deleteObservationRun(runId: string): Promise<number>
  deleteRawPayloadsOlderThan(timestamp: string): Promise<number>
}
