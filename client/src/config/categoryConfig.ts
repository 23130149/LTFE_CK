import type { CategoryConfig } from '../types/category.ts';
import { routes } from '../routing/routes.ts';

export const categoryMessages = Object.freeze({
    loading: 'Đang tải tin chuyên mục…',
    emptyTitle: 'Chưa có tin trong chuyên mục',
    emptyDescription: 'Bạn có thể thử tải lại danh sách sau.',
    errorTitle: 'Chưa thể hiển thị tin',
    errorDescription: 'Có lỗi khi tải dữ liệu chuyên mục. Vui lòng thử lại.',
    invalidData: 'Dữ liệu chuyên mục chưa đúng định dạng. Vui lòng thử lại.',
    cancelled: 'Việc tải tin đã bị hủy. Bạn có thể thử lại.',
    retry: 'Thử lại', missingSummary: 'Nội dung minh họa cho chuyên mục.',
    missingImage: 'Ảnh minh họa chưa sẵn sàng', demo: 'Bản demo học tập',
    demoDescription: 'Tin và thời gian dưới đây là dữ liệu minh họa, không phải tin mới từ Tuổi Trẻ. Bản demo chưa mở nội dung bài viết.',
    more: 'Xem thêm bài viết', end: 'Bạn đã xem hết bài viết trong chuyên mục.',
});

const sourceNoticePaths: ReadonlySet<string> = new Set([routes.education, routes.realEstate, routes.health, routes.factCheck]);

export const hasCategorySourceNotice = (path: string) => sourceNoticePaths.has(path);
export const categorySourceNoticeTitle = 'Nguồn gốc nội dung';

export function getCategoryLoadError(path: string, error: string) {
    return error && error !== categoryMessages.cancelled && hasCategorySourceNotice(path)
        ? 'Không thể tải nội dung. Vui lòng thử lại.' : error;
}

export function getCategorySummary(path: string, summary: string) {
    return summary === categoryMessages.missingSummary && hasCategorySourceNotice(path) ? '' : summary;
}

export const realEstateConfig = Object.freeze<CategoryConfig>({
    slug: 'nha-dat', path: routes.realEstate, title: 'Nhà đất',
    pageTitle: 'Nhà đất | Tuổi Trẻ',
    description: 'Thị trường, chính sách và những câu chuyện về chốn an cư.',
    layout: 'classic',
    navigationLabel: 'Các nhóm nội dung Nhà đất',
    navigationNote: 'Chọn một mục để xem các bài viết cùng chủ đề.',
    subcategories: ['Hỏi đáp', 'Thị trường', 'Chính sách', 'Dự án'],
    filterSections: true, featuredLayout: 'editorial',
    featuredCount: 4, pageSize: 6, listTitle: 'Tin nhà đất',
    demoDescription: 'Bài viết, ngày giờ và hình ảnh minh họa các tình huống giả định. Hãy đối chiếu thông tin dự án, giao dịch và pháp lý với nguồn chính thức.',
    imageCaption: 'Hình minh họa cho tình huống nhà đất giả định.',
    sidebarEyebrow: 'ĐỌC CÙNG CHỦ ĐỀ',
    sidebarTitle: 'Nhà đất đáng chú ý',
    sidebarDescription: 'Thêm góc nhìn về nhà ở, quy hoạch và không gian sống.',
    guides: [],
});

export const healthConfig = Object.freeze<CategoryConfig>({
    slug: 'suc-khoe', path: routes.health, title: 'Sức khỏe',
    pageTitle: 'Sức khỏe | Tuổi Trẻ',
    description: 'Những câu chuyện về bữa ăn, gia đình và sự quan tâm mỗi ngày.',
    layout: 'classic',
    navigationLabel: 'Các nhóm nội dung Sức khỏe',
    navigationNote: 'Chọn một chủ đề để xem các bài viết liên quan.',
    subcategories: ['Dinh dưỡng', 'Mẹ & Bé', 'Giới tính', 'Phòng mạch', 'Biết để khỏe'],
    filterSections: true, featuredLayout: 'editorial',
    featuredCount: 4, pageSize: 6, listTitle: 'Tin sức khỏe',
    demoDescription: 'Bài viết, ngày giờ và hình ảnh minh họa các tình huống giả định. Chẩn đoán và điều trị cần được nhân viên y tế tư vấn theo từng trường hợp.',
    sidebarEyebrow: 'CÙNG BẠN ĐỌC',
    sidebarTitle: 'Sức khỏe đáng chú ý',
    sidebarDescription: 'Đọc thêm những câu chuyện cùng chủ đề.',
    sidebarNote: 'Danh sách được chọn theo chủ đề. Hãy hỏi nhân viên y tế khi cần tư vấn sức khỏe.',
    imageCaption: 'Tranh minh họa cho tình huống sức khỏe giả định.',
});

export const factCheckConfig = Object.freeze<CategoryConfig>({
    slug: 'gia-that', path: routes.factCheck, title: 'Giả - Thật',
    pageTitle: 'Giả - Thật | Tuổi Trẻ',
    description: 'Chậm một nhịp trước khi tin, thêm một bước trước khi chia sẻ.',
    layout: 'classic',
    navigationLabel: 'Lọc theo chủ đề Giả - Thật',
    subcategories: ['Chống tin giả, tin lừa đảo', 'Tin giả'],
    filterSections: true, featuredLayout: 'editorial',
    featuredCount: 4, pageSize: 6, listTitle: 'Đọc và đối chiếu thông tin',
    demoDescription: 'Bài viết, ngày giờ và hình ảnh minh họa các tình huống giả định về cách đối chiếu thông tin. Kết luận kiểm chứng cần dựa trên nguồn và bằng chứng xác thực.',
    sidebarEyebrow: 'TRƯỚC KHI CHIA SẺ',
    sidebarTitle: 'Góc đọc thận trọng',
    sidebarDescription: 'Những tình huống minh họa về đường dẫn, hình ảnh và nguồn thông tin.',
    sidebarNote: 'Nhãn dùng để phân nhóm bài viết theo chủ đề.',
    imageCaption: 'Tranh minh họa cho tình huống giả định về kiểm chứng thông tin.',
});

export const educationConfig = Object.freeze<CategoryConfig>({
    slug: 'giao-duc', path: routes.education, title: 'Giáo dục',
    pageTitle: 'Giáo dục | Tuổi Trẻ',
    description: 'Góc nhìn về học tập, nhà trường và hành trình trưởng thành.',
    layout: 'classic',
    navigationLabel: 'Các nhóm nội dung Giáo dục',
    subcategories: ['Tuyển sinh', 'Nhịp sống học đường', 'Chân dung nhà giáo', 'Du học', 'Câu chuyện giáo dục'],
    featuredCount: 4, pageSize: 6, listTitle: 'Tin giáo dục',
    demoDescription: 'Bài viết, ngày giờ và hình ảnh minh họa các tình huống học tập giả định. Hãy xem thông báo tuyển sinh chính thức tại cơ sở đào tạo.',
    imageCaption: 'Ảnh minh họa chủ đề học tập.',
    sidebarTitle: 'Cùng bạn đến trường',
    sidebarDescription: 'Một vài gợi ý nhỏ cho hành trình học tập mỗi ngày.',
    guides: [
        { title: 'Chọn ngành từ điều bạn yêu thích', description: 'Tìm hiểu bản thân, trải nghiệm nghề và trò chuyện cùng người đi trước.' },
        { title: 'Học chủ động, nghỉ ngơi đúng lúc', description: 'Một kế hoạch vừa sức giúp việc học trở nên bền vững hơn.' },
        { title: 'Kiểm chứng thông tin tuyển sinh', description: 'Luôn đối chiếu với thông báo chính thức của cơ sở đào tạo.' },
    ],
});

export const thoiSuConfig = Object.freeze<CategoryConfig>({
    slug: 'thoi-su', path: routes.thoiSu, title: 'Thời sự',
    pageTitle: 'Thời sự | Tuổi Trẻ — Demo học tập',
    description: 'Dòng chảy tin tức thời sự, cập nhật liên tục.',
    layout: 'thoi-su',
    subcategories: ['Mới nhất', 'Nổi bật', 'Xã hội', 'Phóng sự'],
});

export const theGioiConfig = Object.freeze<CategoryConfig>({
    slug: 'the-gioi', path: routes.theGioi, title: 'Thế giới',
    pageTitle: 'Thế giới | Tuổi Trẻ — Demo học tập',
    description: 'Tin tức quốc tế, bình luận và góc nhìn từ nhiều khu vực.',
    layout: 'magazine',
    subcategories: ['Bình luận', 'Kiều bào', 'Muôn màu', 'Hồ sơ'],
});

export const phapLuatConfig = Object.freeze<CategoryConfig>({
    slug: 'phap-luat', path: routes.phapLuat, title: 'Pháp luật',
    pageTitle: 'Pháp luật | Tuổi Trẻ — Demo học tập',
    description: 'Tin pháp luật, chuyện pháp đình và giải đáp thắc mắc thường gặp.',
    layout: 'magazine',
    subcategories: ['Chuyện pháp đình', 'Tư vấn', 'Pháp lý'],
});

export const kinhDoanhConfig = Object.freeze<CategoryConfig>({
    slug: 'kinh-doanh', path: routes.kinhDoanh, title: 'Kinh doanh',
    pageTitle: 'Kinh doanh | Tuổi Trẻ — Demo học tập',
    description: 'Thị trường, doanh nghiệp và các chính sách tác động đến đời sống kinh tế.',
    layout: 'magazine',
    subcategories: ['Thị trường', 'Doanh nghiệp', 'Tài chính', 'Chính sách'],
});

export const congNgheConfig = Object.freeze<CategoryConfig>({
    slug: 'cong-nghe', path: routes.congNghe, title: 'Công nghệ',
    pageTitle: 'Công nghệ | Tuổi Trẻ — Demo học tập',
    description: 'Sản phẩm mới, trí tuệ nhân tạo và chuyển đổi số trong đời sống.',
    layout: 'magazine',
    subcategories: ['Sản phẩm mới', 'Trí tuệ nhân tạo', 'An toàn thông tin', 'Chuyển đổi số'],
});
