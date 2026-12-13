import { useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { selectCommunityPollData, selectCommunityPolls } from '../../store/communitySelectors.ts';
import { voteInCommunityPoll } from '../../store/communityActions.ts';
import type { CommunityPoll } from '../../types/community.ts';

export default function CommunityPolls() {
    const communityPolls = useAppSelector(selectCommunityPolls);
    return <section className="community-panel community-polls" aria-labelledby="community-polls-title"><h2 id="community-polls-title">BÌNH CHỌN NHANH</h2><p className="community-muted">Mỗi bình chọn ghi nhận một lựa chọn trên trình duyệt này. Số liệu ban đầu là giả định.</p>{communityPolls.map(poll => <Poll key={poll.id} poll={poll} />)}</section>;
}

function Poll({ poll }: { poll: CommunityPoll }) {
    const dispatch = useAppDispatch();
    const { voted, counts, total, percentages } = useAppSelector(state => selectCommunityPollData(state, poll.id));
    const [choice, setChoice] = useState('');
    const [error, setError] = useState<{ message: string } | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const pending = useRef(false);
    const firstOption = useRef<HTMLInputElement>(null);
    const results = useRef<HTMLDivElement>(null);
    const focusResults = useRef(false);
    useLayoutEffect(() => {
        if (error) firstOption.current?.focus();
    }, [error]);
    useLayoutEffect(() => {
        if (!voted || !focusResults.current) return;
        focusResults.current = false;
        results.current?.focus();
    }, [voted]);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending.current || voted) return;
        if (!choice) { setError({ message: 'Vui lòng chọn một đáp án trước khi bình chọn.' }); return; }
        pending.current = true;
        setSubmitting(true);
        focusResults.current = true;
        const accepted = await dispatch(voteInCommunityPoll(poll.id, choice));
        pending.current = false;
        setSubmitting(false);
        if (!accepted) focusResults.current = false;
        setError(accepted ? null : { message: 'Không thể ghi nhận lựa chọn mới. Mỗi bình chọn chỉ nhận một lựa chọn trên trình duyệt này.' });
    }
    const question = poll.id === 'di-lai' ? 'Bạn chọn cách nào để đến trường?' : poll.question;
    return <form className="community-poll" onSubmit={submit} noValidate aria-busy={submitting} aria-label={question}>
        <fieldset disabled={Boolean(voted) || submitting} aria-describedby={error ? `${poll.id}-error` : undefined}><legend>{question}</legend>
            {voted ? <div ref={results} className="community-poll__results" role="status" tabIndex={-1}>{poll.options.map((option, index) => <div key={option.id} className="community-poll__result"><div><span>{option.label}{voted === option.id ? ' · Bạn đã chọn' : ''}</span><strong>{percentages[index]}%</strong></div><progress value={percentages[index]} max={100} aria-label={`${option.label}: ${counts[index]} lượt trong kết quả tham khảo, ${percentages[index]}%`} /></div>)}<p className="community-muted">Tổng tham khảo gồm {total - 1} lượt giả định và lựa chọn của bạn.</p></div>
                : poll.options.map((option, index) => <label key={option.id} className="community-radio"><input ref={index === 0 ? firstOption : undefined} type="radio" name={poll.id} value={option.id} checked={choice === option.id} onChange={() => { setChoice(option.id); setError(null); }} />{option.label}</label>)}
        </fieldset>
        {error && <p id={`${poll.id}-error`} className="community-error" role="alert">{error.message}</p>}
        <button type="submit" disabled={Boolean(voted) || submitting}>{voted ? 'Đã chọn trên trình duyệt này' : submitting ? 'Đang ghi nhận…' : 'Bình chọn'}</button>
    </form>;
}
