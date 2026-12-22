import type { StoryId } from '../../src/shared/protocol.ts';
import { circus } from './circus.ts';
import type { Story } from './types.ts';
import { ward } from './ward.ts';

export const STORIES: Record<StoryId, Story> = { circus, ward };
