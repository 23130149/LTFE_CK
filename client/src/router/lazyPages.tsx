import { lazy, Suspense } from 'react'
import type { ReactNode } from 'react'

export const Category = lazy(() => import('../pages/Category.tsx'))
export const ArticleDetail = lazy(() => import('../pages/ArticleDetail.tsx'))
export const VideoPage = lazy(() => import('../pages/VideoPage.tsx'))
export const CategoryPage = lazy(() => import('../pages/CategoryPage.tsx'))
export const ApiArticleDetail = lazy(() => import('../pages/CategoryArticleDetail.tsx').then((m) => ({ default: m.ApiArticleDetail })))
export const EditorialSectionPage = lazy(() => import('../pages/EditorialSectionPage.tsx'))
export const EditorialArticleDetail = lazy(() => import('../pages/EditorialSectionPage.tsx').then((m) => ({ default: m.EditorialArticleDetail })))
export const CommunityProvider = lazy(() => import('../components/community/CommunityProvider.tsx'))
export const CommunityPage = lazy(() => import('../pages/CommunityPage.tsx'))
export const CommunityDetail = lazy(() => import('../pages/CommunityDetail.tsx'))
export const NotFoundPage = lazy(() => import('../pages/NotFoundPage.tsx'))

export function RouteFallback({ children }: { children: ReactNode }) {
    return <Suspense fallback={<p className="container" role="status">Đang tải…</p>}>{children}</Suspense>
}
