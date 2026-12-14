import { usePageTitle } from '../hooks/usePageTitle.ts';
import { Link } from 'react-router-dom';
import { routes } from '../routing/routes.ts';

export default function NotFoundPage({ embedded = false }: { embedded?: boolean }) {
    usePageTitle('404 | Không tìm thấy trang');
    const Container = embedded ? 'div' : 'main';
    return <Container id={embedded ? undefined : 'main-content'} className="category-page route-not-found">
        <span className="route-not-found__code">404</span><h1>Không tìm thấy trang</h1>
        <p>Đường dẫn có thể đã thay đổi hoặc không còn tồn tại.</p>
        <div><Link to={routes.home}>Về trang chủ</Link><Link to={routes.education}>Xem chuyên mục Giáo dục</Link></div>
    </Container>;
}
