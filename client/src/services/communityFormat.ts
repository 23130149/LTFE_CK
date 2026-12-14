const formatter = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' });

export const communityDate = (value: string): string => formatter.format(new Date(value));

export function communityAuthor(id: string, author: string) {
    return id.startsWith('local-') && author === 'Bạn đọc · demo' ? 'Bạn đọc' : author;
}
