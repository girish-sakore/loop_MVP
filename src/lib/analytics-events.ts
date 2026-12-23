import { trackEvent } from './analytics';

export const track = {
  editionStarted: (editionNo: number, category: string) =>
    trackEvent('edition_started', { edition_no: editionNo, category }),

  nodeStarted: (editionNo: number, nodeType: string) =>
    trackEvent('node_started', { edition_no: editionNo, node_type: nodeType }),

  nodeCompleted: (editionNo: number, nodeType: string, correct: number, total: number) =>
    trackEvent('node_completed', { edition_no: editionNo, node_type: nodeType, correct, total }),

  editionCompleted: (editionNo: number, category: string) =>
    trackEvent('edition_completed', { edition_no: editionNo, category }),

  streakDayCounted: (streak: number) =>
    trackEvent('streak_day_counted', { streak }),

  premiumPromptShown: (location: string) =>
    trackEvent('premium_prompt_shown', { location }),
};