import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, useNavigate, useRevalidator, useRouteLoaderData } from 'react-router-dom'
import { headerLinks, menu, sectionLinks } from '../data/menu.ts'
import { fetchCategoryIndex, indexArticles, searchArticles } from '../services/articleSearch.ts'
import { routes } from '../routing/routes.ts'
import { useAppSelector } from '../store/hooks.ts'
import { selectNewsArticles } from '../store/slice/NewsSlice.ts'

function UtilityIcon({ kind }: { kind: string }) {
    if (kind === 'podcast') {
        return (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
            </svg>
        )
    }
    if (kind === 'youtube') {
        return (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="2" y="5" width="20" height="14" rx="4" />
                <polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none" />
            </svg>
        )
    }
    if (kind === 'pin') {
        return (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M12 21s-6-5.33-6-11a6 6 0 1 1 12 0c0 5.67-6 11-6 11z" />
                <circle cx="12" cy="10" r="2.2" />
            </svg>
        )
    }
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 11l14-6v14L3 13v-2z" />
            <path d="M11 16l1.5 4.5" />
        </svg>
    )
}

export default function Header() {
    const directory = useRef<HTMLDivElement>(null)
    const searchToggle = useRef<HTMLButtonElement>(null)
    const searchInput = useRef<HTMLInputElement>(null)
    const [searchOpen, setSearchOpen] = useState(false)
    const [query, setQuery] = useState('')
    const articles = useAppSelector(selectNewsArticles)
    const navigate = useNavigate()

    useEffect(() => { if (searchOpen) searchInput.current?.focus() }, [searchOpen])

    const rootData = useRouteLoaderData('root') as { newsError?: string } | undefined
    const newsError = rootData?.newsError ?? ''
    const revalidator = useRevalidator()
    const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof fetchCategoryIndex>> & { fetchedAt: number }>()
    const [retryNonce, setRetryNonce] = useState(0)
    const catalogRef = useRef(catalog)
    useEffect(() => {
        catalogRef.current = catalog
    }, [catalog])
    useEffect(() => {
        if (!searchOpen) return
        const current = catalogRef.current
        if (current && (Date.now() - current.fetchedAt) < 180_000) return
        const controller = new AbortController()
        fetchCategoryIndex(controller.signal).then(result => {
            if (!controller.signal.aborted) setCatalog({ ...result, fetchedAt: Date.now() })
        }).catch(() => {
            if (!controller.signal.aborted && !catalogRef.current) setCatalog({ entries: [], missing: ['chuyên mục'], fetchedAt: 0 })
        })
        return () => controller.abort()
    }, [searchOpen, retryNonce])

    const index = useMemo(() => catalog ? indexArticles(catalog.entries, articles) : [], [articles, catalog])
    const trimmed = query.trim()
    const loading = !catalog || revalidator.state === 'loading'
    const incomplete = newsError || catalog?.missing.length
    const matches = loading ? [] : searchArticles(index, trimmed)
    function retry() {
        catalogRef.current = undefined
        setCatalog(undefined)
        setRetryNonce(value => value + 1)
        if (newsError) void revalidator.revalidate()
    }

    return (
        <>
            <header className="site-masthead" id="site-top" tabIndex={-1}>
                <div className="container site-masthead__inner">
                    <Link to={routes.home} className="site-wordmark" aria-label="Trang chủ · Nguồn tham khảo Tuổi Trẻ">
                        <img src="/tuoi-tre-logo.svg" alt="Tuổi Trẻ" />
                        <span className="site-wordmark__tagline">CƠ QUAN BÁO VÀ PHÁT THANH, TRUYỀN HÌNH TP.HCM</span>
                    </Link>

                    <nav aria-label="Tiện ích" className="site-masthead__utilities">
                        {headerLinks.map(({ title, href, external }) => {
                            const icon = title === 'Podcast' ? 'podcast' : title === 'YouTube' ? 'youtube' : title === 'Cần biết' ? 'pin' : 'megaphone'
                            return external
                                ? <a key={title} href={href} className="site-masthead__util-link"><UtilityIcon kind={icon} /><span>{title}</span></a>
                                : <NavLink key={title} to={href} className="site-masthead__util-link"><UtilityIcon kind={icon} /><span>{title}</span></NavLink>
                        })}
                        <button
                            type="button"
                            className="site-masthead__icon-btn"
                            aria-label="Tìm kiếm tin tức"
                            ref={searchToggle}
                            aria-expanded={searchOpen}
                            onClick={() => setSearchOpen((v) => !v)}
                        >
                            <span className="search-icon" aria-hidden="true" />
                        </button>
                        <Link className="site-masthead__icon-btn" to={routes.community} aria-label="Bạn đọc & Cộng đồng" title="Bạn đọc">
                            <span className="account-icon" aria-hidden="true" />
                        </Link>
                        <Link className="site-masthead__subscribe" to={routes.latest}>Tin mới nhất</Link>
                    </nav>
                </div>

                {searchOpen && (
                    <div className="site-search-bar" onKeyDown={event => {
                        if (event.key === 'Escape') {
                            setSearchOpen(false)
                            searchToggle.current?.focus()
                        }
                    }}>
                        <div className="container site-search-bar__inner">
                            <form
                                className="site-search-bar__form"
                                onSubmit={(e) => {
                                    e.preventDefault()
                                    if (matches[0] && matches[0].headline === matches[1]?.headline) {
                                        document.querySelector<HTMLAnchorElement>('.site-search-bar__results a')?.focus()
                                    } else if (matches[0]) {
                                        setSearchOpen(false)
                                        setQuery('')
                                        navigate(matches[0].path)
                                    }
                                }}
                            >
                                <input
                                    ref={searchInput}
                                    type="search"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Nhập từ khóa tìm kiếm tin tức, chuyên mục..."
                                    aria-label="Tìm kiếm tin tức"
                                />
                                <button type="button" onClick={() => { setSearchOpen(false); searchToggle.current?.focus() }} aria-label="Đóng tìm kiếm">Đóng</button>
                            </form>
                            {trimmed && (
                                <ul className="site-search-bar__results">
                                    <li role="status" className="site-search-bar__empty" hidden={!loading && !incomplete && matches.length > 0}>
                                        {loading ? 'Đang tải danh sách tin…' : incomplete ? <>
                                            {index.length ? 'Chỉ tìm được trong một số nguồn tin.' : 'Không thể tải dữ liệu tìm kiếm.'}
                                            {' '}<button type="button" onClick={retry}>Thử lại</button>
                                        </> : !matches.length && <>Không tìm thấy bài viết phù hợp với “{trimmed}”.</>}
                                    </li>
                                    {matches.map((item) => (
                                        <li key={item.path}>
                                            <Link
                                                to={item.path}
                                                onClick={() => { setSearchOpen(false); setQuery('') }}
                                            >
                                                <span className="site-search-bar__zone">{item.zone}</span>
                                                <span>{item.title}{matches.some(other => other.path !== item.path && other.headline === item.headline)
                                                    && <small> · {item.summary}</small>}</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                )}
            </header>

            <nav className="site-nav" aria-label="Chuyên mục chính">
                <div className="container site-nav__inner">
                    <NavLink className="site-nav__home" to={routes.home} end aria-label="Trang chủ">
                        <span aria-hidden="true" className="site-nav__home-icon" />
                    </NavLink>
                    <ul className="site-nav__list">
                        {menu.map(({ title, href, external }) => (
                            <li key={title}>
                                {external ? (
                                    <a href={href} className={title === 'Zoom' ? 'site-nav__zoom' : undefined}>
                                        {title}
                                    </a>
                                ) : (
                                    <NavLink to={href}>
                                        {title}
                                    </NavLink>
                                )}
                            </li>
                        ))}
                    </ul>
                    <button
                        type="button"
                        className="site-nav__toggle"
                        popoverTarget="site-section-directory"
                        aria-label="Tất cả chuyên mục"
                        title="Tất cả chuyên mục"
                    >
                        <span aria-hidden="true" className="site-nav__menu-icon" />
                    </button>
                    <div ref={directory} id="site-section-directory" popover="auto" className="site-nav__directory">
                        <h2>Tất cả chuyên mục</h2>
                        <ul>
                            <li>
                                <NavLink to={routes.video} onClick={() => directory.current?.hidePopover()}>Video</NavLink>
                            </li>
                            <li>
                                <a href="https://tuoitre.vn/short-video.htm" onClick={() => directory.current?.hidePopover()}>Zoom</a>
                            </li>
                            {sectionLinks.map(({ title, href }) => (
                                <li key={href}>
                                    <NavLink to={href} onClick={() => directory.current?.hidePopover()}>{title}</NavLink>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </nav>

            <div className="site-notice">
                <div className="container">
                    <span>Nguồn tham khảo: Báo điện tử Tuổi Trẻ (tuoitre.vn) · Trang không thuộc hệ thống chính thức của Báo Tuổi Trẻ.</span>
                </div>
            </div>
        </>
    )
}
