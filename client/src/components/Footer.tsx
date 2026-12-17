import { Link, NavLink } from 'react-router-dom'
import { quickNewsLinks, sectionLinks } from '../data/menu.ts'
import { routes } from '../routing/routes.ts'

export default function Footer() {
    const footerNav = [
        { title: 'Trang chủ', href: routes.home, end: true, external: false },
        ...quickNewsLinks.map((item) => ({ ...item, end: false, external: Boolean(item.external) })),
        ...sectionLinks.map((item) => ({ ...item, end: false, external: false })),
    ]

    return (
        <footer className="site-footer" id="site-footer" tabIndex={-1}>
            <div className="container">
                <div className="site-footer__bar">
                    <nav aria-label="Danh mục chân trang">
                        <ul className="site-footer__quick">
                            {footerNav.map(({ title, href, end, external }) => (
                                <li key={href}>
                                    {external ? <a href={href}>{title}</a> : <NavLink to={href} end={end}>{title}</NavLink>}
                                </li>
                            ))}
                        </ul>
                    </nav>
                </div>

                <div className="site-footer__content">
                    <div className="site-footer__brand">
                        <Link to={routes.home} className="site-footer__logo" aria-label="Trang chủ · Nguồn tham khảo Tuổi Trẻ">
                            <img src="/tuoi-tre-logo.svg" alt="Tuổi Trẻ" />
                            <span>CƠ QUAN BÁO VÀ PHÁT THANH, TRUYỀN HÌNH TP.HCM</span>
                        </Link>
                    </div>

                    <div className="site-footer__col">
                        <p><strong>Tổng biên tập:</strong> TRẦN XUÂN TOÀN</p>
                        <p>Báo điện tử Tuổi Trẻ (tuoitre.vn)</p>
                        <p>Cơ quan Báo và Phát thanh, Truyền hình TP.HCM</p>
                        <p>Giấy phép hoạt động báo điện tử tiếng Việt, tiếng Anh Số 561/GP-BTTTT, cấp ngày 25-11-2022.</p>
                        <p><strong>Thông tin tòa soạn</strong> · Cơ quan Báo và Phát thanh, Truyền hình TP.HCM</p>
                    </div>

                    <div className="site-footer__col">
                        <p>Địa chỉ: 60A Hoàng Văn Thụ, phường Đức Nhuận, Tp. Hồ Chí Minh</p>
                        <p>Hotline: 0918.033.133 - Email: tto@tuoitre.com.vn</p>
                        <p>Quảng cáo: 028.39974848</p>
                        <ul className="site-footer__policy">
                            <li><a href="https://tuoitre.vn/thong-tin-toa-soan.htm" target="_blank" rel="noopener noreferrer">Thông tin tòa soạn</a></li>
                            <li><span>Điều khoản bảo mật</span></li>
                            <li><Link to={routes.community}>Liên hệ góp ý</Link></li>
                            <li><a href="/rss.xml">RSS</a></li>
                        </ul>
                    </div>

                    <div className="site-footer__social-col">
                        <div className="site-footer__socials">
                            <a href="https://www.youtube.com/@baotuoitre" aria-label="YouTube Tuổi Trẻ" title="YouTube">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <path d="M21.8 8.001a2.75 2.75 0 0 0-1.94-1.95C18.14 5.6 12 5.6 12 5.6s-6.14 0-7.86.45a2.75 2.75 0 0 0-1.94 1.95A28.7 28.7 0 0 0 1.75 12a28.7 28.7 0 0 0 .45 3.999 2.75 2.75 0 0 0 1.94 1.95c1.72.45 7.86.45 7.86.45s6.14 0 7.86-.45a2.75 2.75 0 0 0 1.94-1.95A28.7 28.7 0 0 0 22.25 12a28.7 28.7 0 0 0-.45-3.999zM10 15V9l5.2 3L10 15z" />
                                </svg>
                            </a>
                            <a href="https://www.facebook.com/baotuoitre" aria-label="Facebook Tuổi Trẻ" title="Facebook">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
                                </svg>
                            </a>
                        </div>
                        <a className="site-footer__top-link" href="#site-top" aria-label="Lên đầu trang" title="Lên đầu trang">
                            <span aria-hidden="true">↑</span>
                        </a>
                    </div>
                </div>

                <p className="site-footer__disclosure">Trang không thuộc hệ thống chính thức của Báo Tuổi Trẻ.</p>
            </div>
        </footer>
    )
}
