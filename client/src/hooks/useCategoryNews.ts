import { normalizeCategoryArticles } from '../services/categoryDataService.ts';
import { useAPI } from './useAPI.ts';

export function useCategoryNews(slug: string) {
    return useAPI(`/api/categories/${encodeURIComponent(slug)}`, normalizeCategoryArticles);
}
