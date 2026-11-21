import type { Progress, RecipeResult } from './sse';

export type JobStatus = 'queued' | 'running' | 'done' | 'failed';

export type Job = {
  id: string;
  url: string;
  tags: string[];
  status: JobStatus;
  progress: Progress;
  recipe?: RecipeResult;
  error?: string;
  createdAt: number;
};

export const EMPTY_PROGRESS: Progress = {
  videoDownloaded: null,
  audioTranscribed: null,
  recipeCreated: null,
};
