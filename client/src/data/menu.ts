import type { NavigationItem } from '../types/navigation.ts';
import { routes } from '../routing/routes.ts';

export const menu: NavigationItem[] = [
    { title: 'Mới nhất', href: '/tin-moi-nhat' },
    { title: 'Xem nhiều', href: '/tin-xem-nhieu' },
export const quickNewsLinks: NavigationItem[] = [
    { title: 'Mới nhất', href: routes.latest },
    { title: 'Xem nhiều', href: routes.popular },
    { title: 'Video', href: routes.video },
];

export const sectionLinks: NavigationItem[] = [
    { title: 'Thời sự', href: '/thoi-su' },
    { title: 'Thế giới', href: '/the-gioi' },
    { title: 'Pháp luật', href: '/phap-luat' },
    { title: 'Kinh doanh', href: '/kinh-doanh' },
    { title: 'Công nghệ', href: '/cong-nghe' },
    { title: 'Xe', href: '/xe' },
    { title: 'Du lịch', href: '/du-lich' },
    { title: 'Văn hóa', href: '/van-hoa' },
    { title: 'Giải trí', href: '/giai-tri' },
    { title: 'Thể thao', href: '/the-thao' },
    { title: 'Giáo dục', href: '/giao-duc' },
    { title: 'Nhà đất', href: '/nha-dat' },
    { title: 'Sức khỏe', href: '/suc-khoe' },
    { title: 'Giả thật', href: '/gia-that' },
    { title: 'Cộng đồng', href: '/cong-dong' },
];

export const hotTags: string[] = [
    'Diễn đàn Kinh tế mùa Thu', 'El Nino trở lại', 'Cầu đi bộ qua sông Sài Gòn',
    'Kỳ họp thứ 2 Quốc hội khóa XVI', 'Tiếp sức đến trường 2026', 'TP.HCM miễn phí xe buýt',
];
