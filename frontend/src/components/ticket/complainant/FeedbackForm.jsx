import { useRef, useState } from 'react';
import { getApiError } from '../../../api/axiosClient';
import ticketsApi from '../../../api/tickets.api';
import { classNames } from '../../../utils/classNames';
import { formatDate } from '../../../utils/formatDate';
import Button from '../../ui/Button';
import FormField from '../../ui/FormField';
import InlineAlert from '../../ui/InlineAlert';
import styles from './complainant.module.css';

const COMMENT_MAX = 1000;
const RATINGS = [1, 2, 3, 4, 5];

/**
 * Post-resolution feedback form (FE-06): keyboard-accessible 1–5 star rating
 * + optional comment (≤1000 chars). Transitions to read-only display on
 * submit and handles 409 FEEDBACK_ALREADY_SUBMITTED gracefully.
 *
 * @param {{ticket: object, onSubmitted?: () => void}} props
 */
export default function FeedbackForm({ ticket, onSubmitted }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [ratingError, setRatingError] = useState(null);
  const [commentError, setCommentError] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [alreadySubmittedMsg, setAlreadySubmittedMsg] = useState(null);
  const [submittedFeedback, setSubmittedFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);
  const starRefs = useRef([]);

  if (submittedFeedback) {
    return (
      <div className={styles.readOnlyFeedback} aria-label="Submitted feedback">
        <span className={styles.ratingLabel}>Your Rating: {submittedFeedback.rating} / 5</span>
        {submittedFeedback.comment ? (
          <p className={styles.commentText}>{submittedFeedback.comment}</p>
        ) : null}
        {submittedFeedback.submittedAt ? (
          <span className={styles.metaText}>{formatDate(submittedFeedback.submittedAt)}</span>
        ) : null}
      </div>
    );
  }

  if (alreadySubmittedMsg) {
    return <InlineAlert variant="info">{alreadySubmittedMsg}</InlineAlert>;
  }

  function handleStarKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      nextIndex = Math.min(RATINGS.length - 1, index + 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      nextIndex = Math.max(0, index - 1);
    }

    if (nextIndex !== null) {
      event.preventDefault();
      setRating(RATINGS[nextIndex]);
      setRatingError(null);
      starRefs.current[nextIndex]?.focus();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlightRef.current) return;

    if (!rating || rating < 1 || rating > 5) {
      setRatingError('Please select a rating from 1 to 5 stars.');
      return;
    }
    const trimmedComment = comment.trim();
    if (trimmedComment.length > COMMENT_MAX) {
      setCommentError(`Comment must be at most ${COMMENT_MAX} characters.`);
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setRatingError(null);
    setCommentError(null);
    setApiError(null);

    try {
      const payload = trimmedComment ? { rating, comment: trimmedComment } : { rating };
      const data = await ticketsApi.feedback(ticket.id, payload);
      setSubmittedFeedback(
        data?.feedback ?? {
          rating,
          comment: trimmedComment || null,
          submittedAt: new Date().toISOString(),
        }
      );
      onSubmitted?.();
    } catch (err) {
      const parsed = getApiError(err);
      if (parsed.code === 'FEEDBACK_ALREADY_SUBMITTED') {
        setAlreadySubmittedMsg(
          parsed.message || 'Feedback has already been submitted for this grievance.'
        );
        onSubmitted?.();
      } else {
        const ratingDetail = parsed.details?.find((d) => d.field === 'rating');
        const commentDetail = parsed.details?.find((d) => d.field === 'comment');
        if (ratingDetail) setRatingError(ratingDetail.message);
        if (commentDetail) setCommentError(commentDetail.message);
        if (!ratingDetail && !commentDetail) setApiError(parsed.message);
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <form className={styles.stack} onSubmit={handleSubmit} noValidate>
      {apiError ? <InlineAlert variant="error">{apiError}</InlineAlert> : null}
      <FormField id="feedback-rating" label="Submit Feedback" error={ratingError} required>
        <div
          id="feedback-rating"
          role="radiogroup"
          aria-label="Rating"
          className={styles.starGroup}
        >
          {RATINGS.map((value, index) => {
            const selected = rating === value;
            const filled = value <= rating;
            return (
              <button
                key={value}
                ref={(el) => {
                  starRefs.current[index] = el;
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                tabIndex={selected || (rating === 0 && index === 0) ? 0 : -1}
                disabled={submitting}
                className={classNames(styles.starButton, filled && styles.starActive)}
                onClick={() => {
                  setRating(value);
                  setRatingError(null);
                }}
                onKeyDown={(e) => handleStarKeyDown(e, index)}
              >
                {filled ? '★' : '☆'}
              </button>
            );
          })}
        </div>
      </FormField>

      <FormField
        id="feedback-comment"
        label="Comment (optional)"
        error={commentError}
      >
        <textarea
          id="feedback-comment"
          className={styles.textarea}
          value={comment}
          maxLength={COMMENT_MAX}
          disabled={submitting}
          placeholder="Share any comments about the resolution…"
          onChange={(e) => {
            setComment(e.target.value);
            if (commentError) setCommentError(null);
          }}
        />
        <div className={styles.counterRow}>
          <span>
            {comment.length} / {COMMENT_MAX}
          </span>
        </div>
      </FormField>

      <div className={styles.submitRow}>
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit Feedback'}
        </Button>
      </div>
    </form>
  );
}
