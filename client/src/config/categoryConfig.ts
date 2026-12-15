import type { CategoryConfig } from '../types/category.ts';
import { routes } from '../routing/routes.ts';

export const categoryMessages = Object.freeze({
    loading: 'Đang tải dữ liệu…',
    emptyTitle: 'Chưa có tin trong chuyên mục',
    emptyDescription: 'Bạn có thể thử tải lại danh sách sau.',
    errorTitle: 'Không tải được dữ liệu',
    invalidData: 'Dữ liệu chuyên mục chưa đúng định dạng. Vui lòng thử lại.',
    retry: 'Thử lại', missingSummary: 'Chưa có mô tả cho bài viết.',
    missingImage: 'Ảnh minh họa chưa sẵn sàng',
    more: 'Xem thêm tin', end: 'Bạn đã xem hết danh sách tin.',
});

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
    navigationNote: 'Chọn chủ đề để đọc nội dung minh họa cùng chuyên mục.',
    subcategories: ['Dinh dưỡng', 'Mẹ & Bé', 'Giới tính', 'Phòng mạch', 'Biết để khỏe'],
    filterSections: true, featuredLayout: 'editorial',
    featuredCount: 4, pageSize: 6, listTitle: 'Tin sức khỏe',
    sidebarEyebrow: 'CÙNG BẠN ĐỌC',
    sidebarTitle: 'Sức khỏe đáng chú ý',
    sidebarDescription: 'Đọc thêm những câu chuyện cùng chủ đề trong bản demo.',
    imageCaption: 'Tranh minh họa tự tạo cho đồ án, không mô tả người bệnh hoặc cơ sở y tế có thật.',
});

export const factCheckConfig = Object.freeze<CategoryConfig>({
    slug: 'gia-that', path: routes.factCheck, title: 'Giả - Thật',
    pageTitle: 'Giả - Thật | Tuổi Trẻ',
    description: 'Chậm một nhịp trước khi tin, thêm một bước trước khi chia sẻ.',
    layout: 'classic',
    navigationLabel: 'Lọc chủ đề Giả thật trong bản demo',
    navigationNote: 'Hai nhãn tham khảo từ Tuổi Trẻ được dùng để tổ chức dữ liệu demo, không phải kết luận kiểm chứng.',
    subcategories: ['Chống tin giả, tin lừa đảo', 'Tin giả'],
    filterSections: true, featuredLayout: 'editorial',
    featuredCount: 4, pageSize: 6, listTitle: 'Đọc và đối chiếu thông tin',
    sidebarEyebrow: 'TRƯỚC KHI CHIA SẺ',
    sidebarTitle: 'Góc đọc thận trọng',
    sidebarDescription: 'Những tình huống minh họa về đường dẫn, hình ảnh và nguồn thông tin.',
    imageCaption: 'Tranh SVG tự tạo cho đồ án, không phải ảnh chụp sự kiện hoặc bằng chứng xác minh.',
});

export const educationConfig = Object.freeze<CategoryConfig>({
    slug: 'giao-duc', path: routes.education, title: 'Giáo dục',
    pageTitle: 'Giáo dục | Tuổi Trẻ',
    description: 'Góc nhìn về học tập, nhà trường và hành trình trưởng thành.',
    layout: 'classic',
    navigationLabel: 'Các nhóm nội dung Giáo dục',
    navigationNote: 'Chuyên mục con đang ở chế độ giới thiệu.',
    subcategories: ['Tuyển sinh', 'Nhịp sống học đường', 'Chân dung nhà giáo', 'Du học', 'Câu chuyện giáo dục'],
    featuredCount: 4, pageSize: 6, listTitle: 'Tin giáo dục',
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
    pageTitle: 'Thời sự | Tuổi Trẻ',
    description: 'Dòng chảy tin tức thời sự, cập nhật liên tục.',
    layout: 'thoi-su',
    subcategories: ['Mới nhất', 'Nổi bật', 'Xã hội', 'Phóng sự'],
});

export const theGioiConfig = Object.freeze<CategoryConfig>({
    slug: 'the-gioi', path: routes.theGioi, title: 'Thế giới',
    pageTitle: 'Thế giới | Tuổi Trẻ',
    description: 'Tin tức quốc tế, bình luận và góc nhìn từ nhiều khu vực.',
    layout: 'magazine',
    subcategories: ['Bình luận', 'Kiều bào', 'Muôn màu', 'Hồ sơ'],
});

export const phapLuatConfig = Object.freeze<CategoryConfig>({
    slug: 'phap-luat', path: routes.phapLuat, title: 'Pháp luật',
    pageTitle: 'Pháp luật | Tuổi Trẻ',
    description: 'Tin pháp luật, chuyện pháp đình và giải đáp thắc mắc thường gặp.',
    layout: 'magazine',
    subcategories: ['Chuyện pháp đình', 'Tư vấn', 'Pháp lý'],
});

export const kinhDoanhConfig = Object.freeze<CategoryConfig>({
    slug: 'kinh-doanh', path: routes.kinhDoanh, title: 'Kinh doanh',
    pageTitle: 'Kinh doanh | Tuổi Trẻ',
    description: 'Thị trường, doanh nghiệp và các chính sách tác động đến đời sống kinh tế.',
    layout: 'magazine',
    subcategories: ['Thị trường', 'Doanh nghiệp', 'Tài chính', 'Chính sách'],
});

export const congNgheConfig = Object.freeze<CategoryConfig>({
    slug: 'cong-nghe', path: routes.congNghe, title: 'Công nghệ',
    pageTitle: 'Công nghệ | Tuổi Trẻ',
    description: 'Sản phẩm mới, trí tuệ nhân tạo và chuyển đổi số trong đời sống.',
    layout: 'magazine',
    subcategories: ['Sản phẩm mới', 'Trí tuệ nhân tạo', 'An toàn thông tin', 'Chuyển đổi số'],
});
