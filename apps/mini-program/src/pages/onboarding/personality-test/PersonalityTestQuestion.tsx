import { useMemo, useState } from 'react'
import { View, Text, ScrollView, Image } from '@tarojs/components'
import Button from '../../../components/ui/Button'
import SegmentedProgress from '../../../components/ui/SegmentedProgress'
import TypewriterText from '../../../components/ui/TypewriterText'
import MascotQuestionHeader from './MascotQuestionHeader'
import PersonalityTestAnswerArea from './PersonalityTestAnswerArea'
import { getNearestSliderOption } from './personalityTestLogic'
import { getOptionFeedback } from '@shared/personality/feedback'
import QuestionTransition from './QuestionTransition'
import { HalfwayMilestone } from './HalfwayMilestone'
import XiaoyueInlineError from '../../../components/mascot/XiaoyueInlineError'
import { getXiaoyueExpressionAsset, PERSONALITY_TEST_QUESTION_EXPRESSION } from './visuals'
import type { XiaoyueExpressionId } from '../../../lib/mascot/xiaoyueExpressions'
import type {
  Phase,
  AssessmentQuestion,
  AssessmentOption,
  AssessmentQuestionType,
  AssessmentProgress,
  AssessmentMatch,
} from './types'

function getQuestionType(
  question: AssessmentQuestion | null,
): Exclude<AssessmentQuestionType, 'ipsative'> {
  if (!question?.questionType) {
    return 'choice'
  }
  // Plan Item 1: ipsative (equal-SDI forced-choice) items render through the
  // standard choice surface — two options, same card list, no test-length or
  // layout change. Intentionally minimal; visual polish is a taro-engineer
  // follow-up. The server never serves ipsative items while the
  // enableIpsativeItems flag is off, so this branch is dark in production.
  if (question.questionType === 'ipsative') {
    return 'choice'
  }
  return question.questionType
}

/**
 * Pose grammar (2026-09-16): the mascot visibly attends to each question
 * instead of holding one frozen pose. Slider and emoji-tap questions use
 * their dedicated listening/welcoming poses; choice questions rotate
 * deterministically (curious → surprised → nod) keyed by question id, so a
 * given question always wears the same pose within and across sessions.
 */
const CHOICE_POSES: readonly XiaoyueExpressionId[] = [
  PERSONALITY_TEST_QUESTION_EXPRESSION.choice,
  PERSONALITY_TEST_QUESTION_EXPRESSION.milestone,
  PERSONALITY_TEST_QUESTION_EXPRESSION.acknowledged,
]

export function getQuestionMascotPose(
  questionId: string,
  questionType: Exclude<AssessmentQuestionType, 'ipsative'> = 'choice',
): XiaoyueExpressionId {
  if (questionType === 'slider') return PERSONALITY_TEST_QUESTION_EXPRESSION.slider
  if (questionType === 'emoji_tap') return PERSONALITY_TEST_QUESTION_EXPRESSION.emoji_tap
  let hash = 0
  for (let i = 0; i < questionId.length; i += 1) {
    hash = (hash * 31 + questionId.charCodeAt(i)) >>> 0
  }
  return CHOICE_POSES[hash % CHOICE_POSES.length]
}

export type SpeechBubbleMode = 'idle' | 'commentary' | 'review' | 'drag' | 'none'

/**
 * WS-1 (2026-09-02): the speech bubble has two mutually exclusive modes.
 * `commentary` (per-option reaction) always wins; `idle` (per-question
 * whisper) fills the bubble on question entry before any answer. The two
 * never share state — whisper taps only fast-forward typing and never feed
 * the commentary completion/auto-advance bookkeeping.
 * WS-2 (2026-09-08): `review` is the back-review echo (这题你选了「…」),
 * rendered statically (no typewriter, no tap) in the floating register.
 * 2026-12-11: `drag` is the live slider read-back — the nearest bucket's
 * feedback line, swapped on every bucket crossing while the thumb moves.
 * It is status, not content: no typewriter (typing 5 lines mid-drag would
 * lag the thumb), no tap action, and it never covers the back-review echo.
 */
export function resolveSpeechBubble(
  postAnswerCommentary: string | null,
  idleWhisperText: string | null,
  backReviewEchoText?: string | null,
  sliderFeedbackText?: string | null,
): { mode: SpeechBubbleMode; text: string } {
  if (postAnswerCommentary) return { mode: 'commentary', text: postAnswerCommentary }
  if (sliderFeedbackText && !backReviewEchoText) return { mode: 'drag', text: sliderFeedbackText }
  if (idleWhisperText) return { mode: 'idle', text: idleWhisperText }
  if (backReviewEchoText) return { mode: 'review', text: backReviewEchoText }
  return { mode: 'none', text: '' }
}

/**
 * Live slider read-back (2026-12-11). Until the thumb has moved, the bubble
 * keeps the per-question whisper; once it has, the nearest bucket's feedback
 * line replaces it and swaps as the thumb crosses buckets — the mid-drag
 * "middle status" the slider used to carry. Option commentary is served
 * pre-attached; the shared feedback table is the offline/test fallback.
 */
export function resolveSliderFeedbackText(
  question: AssessmentQuestion | null,
  questionType: Exclude<AssessmentQuestionType, 'ipsative'>,
  sliderValue: number,
  sliderTouched: boolean,
): string | null {
  if (questionType !== 'slider' || !question || !sliderTouched) return null
  const nearest = getNearestSliderOption(question.options, sliderValue)
  if (!nearest) return null
  return nearest.commentary ?? getOptionFeedback(question.id, nearest.value) ?? null
}

interface PersonalityTestQuestionProps {
  isPageExiting: boolean
  isDegradation: boolean
  phase: Phase
  question: AssessmentQuestion | null
  progress: AssessmentProgress | null
  estimatedTotal: number
  progressPercent: number
  currentMatches: AssessmentMatch[]
  sliderValue: number
  /** True once the user has dragged the slider on the current question. */
  sliderTouched: boolean
  isSubmitting: boolean
  isSkipping: boolean
  skipsRemaining: number
  /** PR-4: tap-submit landed and the next question is held behind the
   *  commentary guard — 下一题 stays live and reads 「下一题 →」. */
  isAdvancePending: boolean
  error: string
  postAnswerCommentary: string | null
  /** WS-1: per-question idle whisper (null in back-review / when absent). */
  idleWhisperText: string | null
  /** WS-2: true only during the very first commentary of the session —
   *  renders the one-time 「点我继续」 affordance cue inside the bubble. */
  showCommentaryHint: boolean
  /** WS-2: static back-review echo (这题你选了「…」) — non-interactive,
   *  no typewriter; keeps Zone C alive while walking history. */
  backReviewEchoText: string | null
  shouldShowEcho: boolean
  isEchoExiting: boolean
  echoEnabled: boolean
  currentSelection: AssessmentOption | null
  canGoNext: boolean
  canGoPrevious: boolean
  lastAttemptedOptionRef: React.MutableRefObject<AssessmentOption | null>
  onAnswer: (option: AssessmentOption) => void
  onSliderChange: (value: number) => void
  onSliderSubmit: () => void
  /** PR-4: commentary typewriter finished — starts the auto-advance guard. */
  onCommentaryComplete?: () => void
  /** PR-4: tapping the bubble = "I've read it" — advance now / ASAP. */
  onCommentaryBubbleTap?: () => void
  /** WS-1: idle whisper bubble tapped (analytics; typing fast-forwards locally). */
  onIdleWhisperTap?: () => void
  onNext: () => void
  onPrevious: () => void
  onSkip: () => void
  onRetry: () => void
  onMilestoneReached: (info: { answered: number; estimatedTotal: number }) => void
}

export default function PersonalityTestQuestion({
  isPageExiting,
  isDegradation,
  phase,
  question,
  progress,
  estimatedTotal,
  progressPercent,
  sliderValue,
  sliderTouched,
  isSubmitting,
  isSkipping,
  skipsRemaining,
  isAdvancePending,
  error,
  postAnswerCommentary,
  idleWhisperText,
  showCommentaryHint,
  backReviewEchoText,
  shouldShowEcho,
  isEchoExiting,
  echoEnabled,
  currentSelection,
  canGoNext,
  canGoPrevious,
  lastAttemptedOptionRef,
  onAnswer,
  onSliderChange,
  onSliderSubmit,
  onCommentaryComplete,
  onCommentaryBubbleTap,
  onIdleWhisperTap,
  onNext,
  onPrevious,
  onSkip,
  onRetry,
  onMilestoneReached,
}: PersonalityTestQuestionProps) {
  const currentQuestion = question
  const questionType = getQuestionType(currentQuestion)

  const questionStub = useMemo(
    () => ({ scenarioText: question?.scenarioText, questionText: question?.questionText ?? '' }),
    [question?.scenarioText, question?.questionText],
  )

  const pageClassName = [
    'personality-test',
    'personality-test--mascot-layout',
    isPageExiting ? 'personality-test--exiting' : '',
    isDegradation ? 'personality-test--low-end' : '',
  ]
    .filter(Boolean)
    .join(' ')

  // Live slider read-back (2026-12-11): see resolveSliderFeedbackText. This is
  // the mid-drag "middle status" the web slider used to show.
  const sliderFeedbackText = useMemo(
    () => resolveSliderFeedbackText(currentQuestion, questionType, sliderValue, sliderTouched),
    [currentQuestion, questionType, sliderValue, sliderTouched],
  )

  // Mode-aware speech bubble: `commentary` is the per-option reaction (set
  // instantly from pre-attached option data, or late from the server);
  // `idle` is the per-question whisper shown on question entry. The question
  // itself already renders in the banner above — typewriting it here again
  // duplicated the text and stacked extra latency on every question.
  const speech = useMemo(
    () => resolveSpeechBubble(postAnswerCommentary, idleWhisperText, backReviewEchoText, sliderFeedbackText),
    [postAnswerCommentary, idleWhisperText, backReviewEchoText, sliderFeedbackText],
  )
  // Idle-mode tap = fast-forward the typing only (never advances, never
  // touches commentary bookkeeping). Keyed by question id so a new
  // question's whisper always starts typing fresh.
  const [idleFastForwardId, setIdleFastForwardId] = useState<string | null>(null)

  // PR-4: 上一题 stays locked while a submit is in flight (history walk mid-
  // request would strand the response); 下一题 stays live when there's a
  // selection/advance to work with — mid-flight taps mark advance-ASAP.
  const isNavLocked = isSubmitting || isSkipping
  const isNextLocked = isSkipping || (isSubmitting && !canGoNext)

  // Forces a remount (and typing restart) whenever the commentary changes.
  const speechKey = `commentary-${progress?.answered ?? 0}`
  // Whisper typewriter waits for the banner to read first (360ms); low-end
  // tier drops to the commentary delay so the bubble never lags the answers.
  const speechDelay = speech.mode === 'idle' && !isDegradation ? 360 : 120

  return (
    <View className={pageClassName}>
      {/* Zone A: Segmented progress bar */}
      <View className='personality-test__progress-bar-shell'>
        <SegmentedProgress
          progress={progressPercent}
          totalSegments={Math.max(1, ((progress?.answered ?? 0) + (progress?.estimatedRemaining ?? 0)) || 10)}
          variant='duolingo'
        />
      </View>
      <View className='personality-test__progress-meta-row'>
        <View className='personality-test__progress-label'>
          <Text className='personality-test__progress-text'>
            已答 {progress?.answered ?? 0} 题 · 还剩约 {progress?.estimatedRemaining ?? 0} 题
          </Text>
        </View>

        {/* D3 — Quiz halfway cheer badge (Batch D) — appears at >=50% progress.
            Renders as a fixed interstitial overlay (see HalfwayMilestone.scss):
            a deliberate full-veil celebration beat that never half-occludes
            the question surface. Tap anywhere to dismiss early. */}
        <HalfwayMilestone
          progressPercent={progressPercent}
          phase={phase}
          answered={progress?.answered ?? 0}
          estimatedTotal={estimatedTotal}
          onMilestoneReached={onMilestoneReached}
        />
      </View>

      {/* Zone B: Full-width glassmium question banner */}
      <View className='personality-test__question-zone'>
        {currentQuestion ? (
          <QuestionTransition questionId={currentQuestion.id}>
            <MascotQuestionHeader
              question={questionStub}
              isLoading={isSubmitting}
            />
          </QuestionTransition>
        ) : null}
      </View>

      {/* Zone C: Mascot + speech bubble row */}
      <View className='personality-test__mascot-zone'>
        {currentQuestion ? (
          (() => {
            const pose = getQuestionMascotPose(currentQuestion.id, questionType)
            return (
              <View className='personality-test__mascot-row'>
                <View className='personality-test__mascot-avatar'>
                  <Image
                    src={getXiaoyueExpressionAsset(pose)}
                    mode='aspectFit'
                    className='personality-test__mascot-animator'
                    aria-hidden='true'
                  />
                </View>
                {speech.text ? (
                  <View
                    className={[
                      'personality-test__speech-bubble',
                      `personality-test__speech-bubble--${speech.mode}`,
                      showCommentaryHint && speech.mode === 'commentary'
                        ? 'personality-test__speech-bubble--hint'
                        : '',
                    ].filter(Boolean).join(' ')}
                    hoverClass={
                      speech.mode === 'commentary' || speech.mode === 'idle'
                        ? 'personality-test__speech-bubble--active'
                        : 'none'
                    }
                    onClick={
                      speech.mode === 'commentary'
                        ? onCommentaryBubbleTap
                        : speech.mode === 'idle'
                          ? () => {
                              setIdleFastForwardId(currentQuestion.id)
                              onIdleWhisperTap?.()
                            }
                          : undefined
                    }
                  >
                    {speech.mode === 'drag' ? (
                      <Text
                        className='personality-test__speech-bubble-text personality-test__speech-bubble-text--drag'
                        numberOfLines={3}
                      >
                        {speech.text}
                      </Text>
                    ) : (
                      <TypewriterText
                        key={
                          speech.mode === 'idle'
                            ? `whisper-${currentQuestion.id}`
                            : speech.mode === 'review'
                              ? `review-${currentQuestion.id}`
                              : speechKey
                        }
                        className={
                          speech.mode === 'idle'
                            ? 'personality-test__speech-bubble-text personality-test__speech-bubble-text--idle'
                            : speech.mode === 'review'
                              ? 'personality-test__speech-bubble-text personality-test__speech-bubble-text--review'
                              : 'personality-test__speech-bubble-text'
                        }
                        text={speech.text}
                        speed={40}
                        delay={speechDelay}
                        enabled={
                          speech.mode === 'review'
                            ? false
                            : !(speech.mode === 'idle' && idleFastForwardId === currentQuestion.id)
                        }
                        showCursor={speech.mode !== 'review'}
                        numberOfLines={3}
                        onComplete={speech.mode === 'commentary' ? onCommentaryComplete : undefined}
                      />
                    )}
                    {showCommentaryHint && speech.mode === 'commentary' ? (
                      <Text className='personality-test__speech-bubble-hint'>点我继续 →</Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            )
          })()
        ) : null}
      </View>

      {/* Zone D: Answers — explicit ScrollView scroll port inside the locked page shell.
          No QuestionTransition wrapper here: the option buttons carry their own
          staggered enter animation (keyed by option value), so wrapping the whole
          area in a second 360ms enter produced a nested double animation. */}
      <ScrollView className='personality-test__answer-zone' scrollY enhanced showScrollbar={false}>
        {currentQuestion ? (
          <PersonalityTestAnswerArea
            questionType={questionType}
            options={currentQuestion.options}
            sliderConfig={currentQuestion.sliderConfig}
            sliderValue={sliderValue}
            sliderTouched={sliderTouched}
            isSubmitting={isSubmitting}
            onAnswer={onAnswer}
            onSliderChange={onSliderChange}
            onSliderSubmit={onSliderSubmit}
            committedValue={currentSelection?.value ?? null}
            hideSliderSubmit={true}
          />
        ) : null}

        {/* Echo overlay — covers the answer zone during submission, but only
            when there is no instant per-option commentary (the bubble already
            delivers that feedback; showing both duplicated the beat). */}
        {(shouldShowEcho || isEchoExiting) && echoEnabled && !postAnswerCommentary && (
          <View
            className={`personality-test__answer-echo-overlay${isEchoExiting ? ' personality-test__answer-echo-overlay--exiting' : ''}`}
            aria-live='polite'
            role='status'
            aria-label={`已选择：${lastAttemptedOptionRef.current?.text ?? ''}，正在提交`}
          >
            <View className='personality-test__answer-echo-card'>
              <Text className='personality-test__answer-echo-text' numberOfLines={2}>
                {lastAttemptedOptionRef.current?.text ?? '处理中…'}
              </Text>
            </View>
            <View className='personality-test__answer-echo-whisper'>
              <View className='personality-test__answer-echo-whisper-line' />
            </View>
            <View className='personality-test__answer-echo-brand-row'>
              <Image
                className='personality-test__answer-echo-mascot-icon'
                src={getXiaoyueExpressionAsset(PERSONALITY_TEST_QUESTION_EXPRESSION.loading)}
                mode='aspectFit'
                aria-hidden='true'
              />
              <Text className='personality-test__answer-echo-caption'>
                悦仔收到了，正在分析…
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Navigation row: 上一题 / 下一题 */}
      <View className='personality-test__nav-row'>
        <Button
          variant='secondary'
          className={[
            'personality-test__nav-btn',
            'personality-test__nav-btn--prev',
            !canGoPrevious || isNavLocked ? 'personality-test__nav-btn--disabled' : '',
          ].filter(Boolean).join(' ')}
          onClick={() => {
            if (isNavLocked || !canGoPrevious) return
            onPrevious()
          }}
          disabled={isNavLocked || !canGoPrevious}
          hoverClass='personality-test__nav-btn--active'
        >
          上一题
        </Button>
        {/* The next Button owns its disabled state; no tap handler here, so a
            disabled control is genuinely inert. */}
        <View className='personality-test__nav-next-wrap'>
          {isAdvancePending && !isSubmitting ? (
            <Text
              className='personality-test__nav-skip-link'
              onClick={() => {
                if (isNextLocked || !canGoNext) return
                onNext()
              }}
            >
              先走一步 →
            </Text>
          ) : (
            <Button
              variant='brand'
              className={[
                'personality-test__nav-btn',
                'personality-test__nav-btn--next',
                !canGoNext || isNextLocked ? 'personality-test__nav-btn--disabled' : '',
              ].filter(Boolean).join(' ')}
              onClick={() => {
                if (isNextLocked || !canGoNext) return
                onNext()
              }}
              disabled={isNextLocked || !canGoNext}
              loading={isSubmitting}
              hoverClass='personality-test__nav-btn--active'
            >
              {isSubmitting ? '提交中…' : '下一题'}
            </Button>
          )}
        </View>
      </View>

      {/* Skip button */}
      <View className='personality-test__skip-row'>
        {skipsRemaining > 0 ? (
          <View
            className={`personality-test__skip-btn personality-test__skip-btn--enter${isSubmitting || isSkipping ? ' personality-test__skip-btn--busy' : ''}`}
            hoverClass='personality-test__skip-btn--active'
            hoverStartTime={0}
            hoverStayTime={100}
            onClick={() => {
              if (isSubmitting || isSkipping) return
              onSkip()
            }}
          >
            {isSkipping ? (
              <View className='personality-test__skip-btn-dots'>
                <View className='personality-test__skip-btn-dot personality-test__skip-btn-dot--1' />
                <View className='personality-test__skip-btn-dot personality-test__skip-btn-dot--2' />
                <View className='personality-test__skip-btn-dot personality-test__skip-btn-dot--3' />
              </View>
            ) : (
              <>
                <Text className='personality-test__skip-btn-icon'>↻</Text>
                <Text className='personality-test__skip-btn-text'>换一题</Text>
                <Text className='personality-test__skip-btn-count'>还剩 {skipsRemaining} 次</Text>
              </>
            )}
          </View>
        ) : (
          <View className='personality-test__skip-hint personality-test__skip-hint--enter'>
            <Text className='personality-test__skip-hint-text'>这些题目都是为你挑选的，试试看～</Text>
            <Text className='personality-test__skip-hint-subtext'>换题次数用完啦，凭直觉选也很准。</Text>
          </View>
        )}
      </View>

      {error ? (
        <View className='personality-test__error-row'>
          <XiaoyueInlineError message={error} />
          {lastAttemptedOptionRef.current ? (
            <Button
              variant='secondary'
              className='personality-test__retry-btn'
              onClick={onRetry}
              disabled={isSubmitting}
            >
              重试
            </Button>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}
