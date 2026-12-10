import { useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { selectCommunityPollData, selectCommunityPolls } from '../../store/communitySelectors.ts';
import { voteInCommunityPoll } from '../../store/communityActions.ts';
import type { CommunityPoll } from '../../types/community.ts';

export default function CommunityPolls() {
    const communityPolls = useAppSelector(selectCommunityPolls);
    return <section className="community-panel community-polls" aria-labelledby="community-polls-title"><h2 id="community-polls-title">BÌNH CHỌN NHANH</h2><p className="community-muted">Bình chọn demo trên trình duyệt. Số ban đầu là fixture minh họa, không phải thống kê thật của Tuổi Trẻ.</p>{communityPolls.map(poll => <Poll key={poll.id} poll={poll} />)}</section>;
}

function Poll({ poll }: { poll: CommunityPoll }) {
    const dispatch = useAppDispatch();
    const { voted, counts, total, percentages } = useAppSelector(state => selectCommunityPollData(state, poll.id));
    const [choice, setChoice] = useState('');
    const [error, setError] = useState<{ message: string } | null>(null);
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

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!choice) { setError({ message: 'Vui lòng chọn một đáp án trước khi bình chọn.' }); return; }
        if (!dispatch(voteInCommunityPoll(poll.id, choice))) return;
        focusResults.current = true;
        setError(null);
    }
    return <form className="community-poll" onSubmit={submit} noValidate aria-label={poll.question}>
        <fieldset disabled={Boolean(voted)} aria-describedby={error ? `${poll.id}-error` : undefined}><legend>{poll.question}</legend>
            {voted ? <div ref={results} className="community-poll__results" role="status" tabIndex={-1}>{poll.options.map((option, index) => <div key={option.id} className="community-poll__result"><div><span>{option.label}{voted === option.id ? ' · Bạn đã chọn' : ''}</span><strong>{percentages[index]}%</strong></div><progress value={percentages[index]} max={100} aria-label={`${option.label}: ${counts[index]} lượt demo, ${percentages[index]}%`} /></div>)}<p className="community-muted">Tổng {total} lượt demo (gồm 1 lựa chọn trên trình duyệt này).</p></div>
                : poll.options.map((option, index) => <label key={option.id} className="community-radio"><input ref={index === 0 ? firstOption : undefined} type="radio" name={poll.id} value={option.id} checked={choice === option.id} onChange={() => { setChoice(option.id); setError(null); }} />{option.label}</label>)}
        </fieldset>
        {error && <p id={`${poll.id}-error`} className="community-error" role="alert">{error.message}</p>}
        <button type="submit" disabled={Boolean(voted)}>{voted ? 'Đã bình chọn trên trình duyệt này' : 'Bình chọn'}</button>
    </form>;
}
