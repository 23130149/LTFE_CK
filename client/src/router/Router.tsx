import { createBrowserRouter, Outlet } from 'react-router-dom'
import type { LoaderFunctionArgs, RouteObject } from 'react-router-dom'
import Layout from './Layout.tsx'
import EducationAlias from './EducationAlias.tsx'
import ErrorPage from './Error.tsx'
import Home from '../pages/Home.tsx'
import Category from '../pages/Category.tsx'
import ArticleDetail from '../pages/ArticleDetail.tsx'
import VideoPage from '../pages/VideoPage.tsx'
import { store } from '../store/Store.ts'
import { load } from '../store/slice/NewsSlice.ts'
import { fetchNews } from '../services/newsDataService.ts'
import CategoryPage from '../pages/CategoryPage.tsx'
import { ApiArticleDetail } from '../pages/CategoryArticleDetail.tsx'
import NotFoundPage from '../pages/NotFoundPage.tsx'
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
import EditorialSectionPage, { EditorialArticleDetail } from '../pages/EditorialSectionPage.tsx'
import CommunityProvider from '../components/community/CommunityProvider.tsx'
import CommunityPage from '../pages/CommunityPage.tsx'
import CommunityDetail from '../pages/CommunityDetail.tsx'

const newsLoader = async ({ request }: LoaderFunctionArgs) => {
    try {
        const news = await fetchNews(request.signal)
        request.signal.throwIfAborted()
        store.dispatch(load(news))
        return { newsError: '' }
    } catch (error) {
        request.signal.throwIfAborted()
        store.dispatch(load([]))
        return { newsError: error instanceof Error ? error.message : 'Không tải được tin tức.' }
    }
}

export const appRoutes: RouteObject[] = [
    {
        path: '/',
        id: 'root',
        element: <CommunityProvider><Layout /></CommunityProvider>,
        errorElement: <ErrorPage />,
        loader: newsLoader,
        hydrateFallbackElement: <p role="status">Đang tải tin…</p>,
        children: [
            {
                element: <main className="main" id="main-content" tabIndex={-1}><Outlet /></main>,
                children: [
                    { index: true, element: <Home /> },
                    { path: 'bai/:id', element: <ArticleDetail /> },
                    { path: routes.video.slice(1), element: <VideoPage /> },
                    { path: ':zone', element: <Category /> },
                    { path: '*', element: <NotFoundPage embedded /> },
                ],
            },
            { path: routes.education.slice(1), element: <CategoryPage config={educationConfig} /> },
            { path: `${routes.education.slice(1)}/bai/:id`, element: <ApiArticleDetail config={educationConfig} /> },
            { path: routes.educationLegacy.slice(1), element: <EducationAlias /> },
            ...editorialSections.flatMap(section => [
                { path: section.path.slice(1), element: <EditorialSectionPage section={section} /> },
                { path: `${section.path.slice(1)}/bai/:id`, element: <EditorialArticleDetail section={section} /> },
            ]),
            { path: routes.realEstate.slice(1), element: <CategoryPage config={realEstateConfig} /> },
            { path: `${routes.realEstate.slice(1)}/bai/:id`, element: <ApiArticleDetail config={realEstateConfig} /> },
            { path: routes.health.slice(1), element: <CategoryPage config={healthConfig} /> },
            { path: `${routes.health.slice(1)}/bai/:id`, element: <ApiArticleDetail config={healthConfig} /> },
            { path: routes.factCheck.slice(1), element: <CategoryPage config={factCheckConfig} /> },
            { path: `${routes.factCheck.slice(1)}/bai/:id`, element: <ApiArticleDetail config={factCheckConfig} /> },
            { path: routes.community.slice(1), children: [
                    { index: true, element: <CommunityPage /> },
                    { path: 'bai/:id', element: <CommunityDetail /> },
                ] },
            { path: routes.thoiSu.slice(1), element: <CategoryPage config={thoiSuConfig} /> },
            { path: `${routes.thoiSu.slice(1)}/bai/:id`, element: <ApiArticleDetail config={thoiSuConfig} /> },
            { path: routes.theGioi.slice(1), element: <CategoryPage config={theGioiConfig} /> },
            { path: `${routes.theGioi.slice(1)}/bai/:id`, element: <ApiArticleDetail config={theGioiConfig} /> },
            { path: routes.phapLuat.slice(1), element: <CategoryPage config={phapLuatConfig} /> },
            { path: `${routes.phapLuat.slice(1)}/bai/:id`, element: <ApiArticleDetail config={phapLuatConfig} /> },
            { path: routes.kinhDoanh.slice(1), element: <CategoryPage config={kinhDoanhConfig} /> },
            { path: `${routes.kinhDoanh.slice(1)}/bai/:id`, element: <ApiArticleDetail config={kinhDoanhConfig} /> },
            { path: routes.congNghe.slice(1), element: <CategoryPage config={congNgheConfig} /> },
            { path: `${routes.congNghe.slice(1)}/bai/:id`, element: <ApiArticleDetail config={congNgheConfig} /> },
        ],
    },
]

export const router = createBrowserRouter(appRoutes)
