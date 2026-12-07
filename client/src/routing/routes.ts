export const routes = Object.freeze({
    home: '/', education: '/giao-duc', educationLegacy: '/giao-duc.htm',
    latest: '/tin-moi-nhat', popular: '/tin-xem-nhieu', video: '/video',
    guides: '/can-biet', topic: '/chu-de',
    vehicles: '/xe', travel: '/du-lich', culture: '/van-hoa', entertainment: '/giai-tri', sports: '/the-thao',
    realEstate: '/nha-dat', health: '/suc-khoe', factCheck: '/gia-that', community: '/cong-dong',
    thoiSu: '/thoi-su', theGioi: '/the-gioi', phapLuat: '/phap-luat',kinhDoanh: '/kinh-doanh', congNghe: '/cong-nghe'
});

export const newsArticlePath = (id: number): string => `/bai/${id}`;
export const newsTopicPath = (topic: string): string => `${routes.topic}?${new URLSearchParams({ q: topic })}`;

export const categoryArticlePath = (sectionPath: string, id: string): string => `${sectionPath}/bai/${encodeURIComponent(id)}`;
export const editorialArticlePath = categoryArticlePath;
export const categoryTopicPath = (path: string, topic: string): string => topic ? `${path}?${new URLSearchParams({ muc: topic })}` : path;

export const educationArticlePath = (id: string): string => categoryArticlePath(routes.education, id);
export const realEstateArticlePath = (id: string): string => `${routes.realEstate}/bai/${encodeURIComponent(id)}`;
export const healthArticlePath = (id: string): string => `${routes.health}/bai/${encodeURIComponent(id)}`;
export const factCheckArticlePath = (id: string): string => `${routes.factCheck}/bai/${encodeURIComponent(id)}`;

export const communityArticlePath = (id: string): string => `${routes.community}/bai/${encodeURIComponent(id)}`;

export const thoiSuArticlePath = (id: string): string => `${routes.thoiSu}/bai/${encodeURIComponent(id)}`;
export const theGioiArticlePath = (id: string): string => `${routes.theGioi}/bai/${encodeURIComponent(id)}`;
export const phapLuatArticlePath = (id: string): string => `${routes.phapLuat}/bai/${encodeURIComponent(id)}`;
export const kinhDoanhArticlePath = (id: string): string => `${routes.kinhDoanh}/bai/${encodeURIComponent(id)}`;
export const congNgheArticlePath = (id: string): string => `${routes.congNghe}/bai/${encodeURIComponent(id)}`;
