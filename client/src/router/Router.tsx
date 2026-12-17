import type { ReactNode } from 'react'
import { createBrowserRouter, Outlet } from 'react-router-dom'
import type { LoaderFunctionArgs, RouteObject } from 'react-router-dom'
import Layout from './Layout.tsx'
import EducationAlias from './EducationAlias.tsx'
import ErrorPage from './Error.tsx'
import Home from '../pages/Home.tsx'
import { store } from '../store/Store.ts'
import { load, markNewsNetworkError } from '../store/slice/NewsSlice.ts'
import { fetchNewsWithMeta } from '../services/newsDataService.ts'
import {
    congNgheConfig,
    educationConfig, factCheckConfig, healthConfig,
    kinhDoanhConfig,
    phapLuatConfig, realEstateConfig,
    theGioiConfig,
    thoiSuConfig
} from '../config/categoryConfig.ts'
import { routes } from '../routing/routes.ts'
import { editorialSections } from '../data/editorialSections.ts'
import {
    ApiArticleDetail,
    ArticleDetail,
    Category,
    CategoryPage,
    CommunityDetail,
    CommunityPage,
    CommunityProvider,
    EditorialArticleDetail,
    EditorialSectionPage,
    NotFoundPage,
    RouteFallback,
    VideoPage,
} from './lazyPages.tsx'

const withSuspense = (element: ReactNode) => <RouteFallback>{element}</RouteFallback>

const newsLoader = async ({ request }: LoaderFunctionArgs) => {
    try {
        const { articles, freshness } = await fetchNewsWithMeta(request.signal)
        request.signal.throwIfAborted()
        store.dispatch(load({ articles, freshness }))
        return { newsError: '', loaderFailedAt: 0 }
    } catch (error) {
        request.signal.throwIfAborted()
        if (store.getState().news.articles.length > 0) {
            store.dispatch(markNewsNetworkError())
        }
        return {
            newsError: error instanceof Error ? error.message : 'Không tải được tin tức.',
            loaderFailedAt: Date.now(),
        }
    }
}

export const appRoutes: RouteObject[] = [
    {
        path: '/',
        id: 'root',
        element: <Layout />,
        errorElement: <ErrorPage />,
        loader: newsLoader,
        shouldRevalidate: ({ currentUrl, nextUrl, defaultShouldRevalidate }) =>
            currentUrl.href === nextUrl.href ? defaultShouldRevalidate : false,
        hydrateFallbackElement: <p role="status">Đang tải tin…</p>,
        children: [
            {
                element: <main className="main" id="main-content" tabIndex={-1}><Outlet /></main>,
                children: [
                    { index: true, element: <Home /> },
                    { path: 'bai/:id', element: withSuspense(<ArticleDetail />) },
                    { path: routes.video.slice(1), element: withSuspense(<VideoPage />) },
                    { path: ':zone', element: withSuspense(<Category />) },
                    { path: '*', element: withSuspense(<NotFoundPage embedded />) },
                ],
            },
            { path: routes.education.slice(1), element: withSuspense(<CategoryPage config={educationConfig} />) },
            { path: `${routes.education.slice(1)}/bai/:id`, element: withSuspense(<ApiArticleDetail config={educationConfig} />) },
            { path: routes.educationLegacy.slice(1), element: <EducationAlias /> },
            ...editorialSections.flatMap(section => [
                { path: section.path.slice(1), element: withSuspense(<EditorialSectionPage section={section} />) },
                { path: `${section.path.slice(1)}/bai/:id`, element: withSuspense(<EditorialArticleDetail section={section} />) },
            ]),
            { path: routes.realEstate.slice(1), element: withSuspense(<CategoryPage config={realEstateConfig} />) },
            { path: `${routes.realEstate.slice(1)}/bai/:id`, element: withSuspense(<ApiArticleDetail config={realEstateConfig} />) },
            { path: routes.health.slice(1), element: withSuspense(<CategoryPage config={healthConfig} />) },
            { path: `${routes.health.slice(1)}/bai/:id`, element: withSuspense(<ApiArticleDetail config={healthConfig} />) },
            { path: routes.factCheck.slice(1), element: withSuspense(<CategoryPage config={factCheckConfig} />) },
            { path: `${routes.factCheck.slice(1)}/bai/:id`, element: withSuspense(<ApiArticleDetail config={factCheckConfig} />) },
            {
                path: routes.community.slice(1),
                element: withSuspense(<CommunityProvider><Outlet /></CommunityProvider>),
                children: [
                    { index: true, element: withSuspense(<CommunityPage />) },
                    { path: 'bai/:id', element: withSuspense(<CommunityDetail />) },
                ],
            },
            { path: routes.thoiSu.slice(1), element: withSuspense(<CategoryPage config={thoiSuConfig} />) },
            { path: `${routes.thoiSu.slice(1)}/bai/:id`, element: withSuspense(<ApiArticleDetail config={thoiSuConfig} />) },
            { path: routes.theGioi.slice(1), element: withSuspense(<CategoryPage config={theGioiConfig} />) },
            { path: `${routes.theGioi.slice(1)}/bai/:id`, element: withSuspense(<ApiArticleDetail config={theGioiConfig} />) },
            { path: routes.phapLuat.slice(1), element: withSuspense(<CategoryPage config={phapLuatConfig} />) },
            { path: `${routes.phapLuat.slice(1)}/bai/:id`, element: withSuspense(<ApiArticleDetail config={phapLuatConfig} />) },
            { path: routes.kinhDoanh.slice(1), element: withSuspense(<CategoryPage config={kinhDoanhConfig} />) },
            { path: `${routes.kinhDoanh.slice(1)}/bai/:id`, element: withSuspense(<ApiArticleDetail config={kinhDoanhConfig} />) },
            { path: routes.congNghe.slice(1), element: withSuspense(<CategoryPage config={congNgheConfig} />) },
            { path: `${routes.congNghe.slice(1)}/bai/:id`, element: withSuspense(<ApiArticleDetail config={congNgheConfig} />) },
        ],
    },
]

export const router = createBrowserRouter(appRoutes)
