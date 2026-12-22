import type { StoryId } from '../protocol.ts';
import type { Layout } from '../layout.ts';
import { circus } from './circus.ts';
import { ward } from './ward.ts';

export const LAYOUTS: Record<StoryId, Layout> = { circus, ward };
