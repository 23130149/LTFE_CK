import { useRevalidator, useRouteLoaderData } from 'react-router-dom'

export default function NewsLoadError() {
    const { newsError } = useRouteLoaderData('root') as { newsError: string }
    const { revalidate, state } = useRevalidator()
    if (!newsError) return <p className="container">Chưa có tin tức.</p>
    return <div className="container" role="alert">
        Không thể tải tin tức. <button type="button" disabled={state === 'loading'} onClick={() => void revalidate()}>
            {state === 'loading' ? 'Đang tải…' : 'Thử lại'}
        </button>
    </div>
}