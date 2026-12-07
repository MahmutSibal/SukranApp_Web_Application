import { createContext, useContext } from 'react';

import { resolveDesign } from './theme.js';

export const SiteDesignContext = createContext(null);

export const PREVIEW_MESSAGE = 'sukran-design-preview';
export const PREVIEW_READY = 'sukran-design-preview-ready';
export const PREVIEW_NAVIGATE = 'sukran-design-preview-navigate';
export const PREVIEW_SELECT_MODE = 'sukran-design-select-mode';
export const PREVIEW_SELECT = 'sukran-design-select';
export const PREVIEW_MOVE = 'sukran-design-move';

const FALLBACK = { design: resolveDesign('{}'), isPreview: false };

export function useSiteDesign() {
  return useContext(SiteDesignContext) ?? FALLBACK;
}
