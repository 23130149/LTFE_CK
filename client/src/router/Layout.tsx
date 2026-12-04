import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import Header from '../components/Header.tsx'
import Footer from '../components/Footer.tsx'
import { getScrollKey } from '../routing/educationNavigation.ts'

export default function Layout() {
    const { pathname } = useLocation()
    return (
        <div className={`site-shell${pathname === '/' ? '' : ' site-shell--category'}`}>
            <a className="skip-link" href="#main-content">Đến nội dung chính</a>
            <Header />
            <Outlet />
            <Footer />
            <ScrollRestoration getKey={getScrollKey} />
        </div>
    )
}
