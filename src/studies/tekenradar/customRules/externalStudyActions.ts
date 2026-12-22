import { StudyEngine } from "case-editor-tools/expression-utils/studyEngineExpressions";
import { Expression } from "survey-engine/data_types";
import { ParticipantFlags } from "../participantFlags";
import { emailKeys } from "../studyRules";
import {
  addFollowUpSurvey, isSurveyExpired, removeFollowUpMessagesForSurvey,
  QuitFollowUp_key, Standardflow_Adults_key, Standardflow_Kids_key,
  T3_Adults_key, T6_Adults_key, T9_Adults_key, T12_Adults_key,
  T3_Kids_key, T6_Kids_key, T9_Kids_key, T12_Kids_key,
} from "../utils/studyRuleUtils";

/**
 * Study actions for the recruitment list: what happens to a participant's 3-monthly Tekenradar
 * surveys when they join an external study. A researcher runs them from the participant's page.
 *
 * An action can't ask for a value when it runs, so each external study gets its own three files.
 * Upload them in the settings of that study's recruitment list ("Study Actions").
 */
const externalStudies = [
  // TODO: replace with the real study. The name is stored with the participant and in the report.
  { key: 'externalStudy', name: 'External study' },
];

const PAUSE_DAYS = 365;
/** After "continue", the next survey comes no sooner than this long after the pause started. */
const CONTINUE_EARLIEST_DAYS = 90;
const FOLLOW_UP_ACTIVE_DAYS = 89;
const STANDARDFLOW_ACTIVE_DAYS = 7 * 6;
/**
 * In the normal schedule the next survey is never more than 90 days away; in a paused one it is about
 * a year away. This tells them apart, so running "pause" twice doesn't add a second year.
 */
const NORMAL_SCHEDULE_DAYS = 100;

const standardflowKeys = [Standardflow_Adults_key, Standardflow_Kids_key];
const lastFollowUpKeys = [T12_Adults_key, T12_Kids_key];
const followUpKeys = [
  T3_Adults_key, T6_Adults_key, T9_Adults_key,
  T3_Kids_key, T6_Kids_key, T9_Kids_key,
  ...lastFollowUpKeys,
];
const flowKeys = [...standardflowKeys, ...followUpKeys];

const flags = ParticipantFlags.externalStudy;
type Decision = keyof typeof flags.decision.values;

const now = () => StudyEngine.timestampWithOffset({ seconds: 0 });
const assignedFrom = (surveyKey: string) => StudyEngine.participantState.getSurveyKeyAssignedFrom(surveyKey);
const isAssigned = (surveyKey: string) => StudyEngine.participantState.hasSurveyKeyAssigned(surveyKey);
const removeSurvey = (surveyKey: string) => StudyEngine.participantActions.assignedSurveys.remove(surveyKey, 'all');

const hasFlowSurvey = () => StudyEngine.or(...flowKeys.map(isAssigned));

/** The participant is in the 3-monthly flow, and it isn't paused. */
const isInNormalSchedule = () => StudyEngine.or(...flowKeys.map(key => StudyEngine.and(
  isAssigned(key),
  StudyEngine.lt(assignedFrom(key), StudyEngine.timestampWithOffset({ days: NORMAL_SCHEDULE_DAYS })),
)));

const flagAsTimestamp = (flagKey: string) => StudyEngine.parseValueAsNum(StudyEngine.participantState.getParticipantFlagValue(flagKey));

/**
 * The pause is still running and all surveys wait for its end. Not true when a new report restarted
 * the schedule during the pause: those surveys already come at the normal time.
 */
const isWaitingForPauseEnd = () => {
  // A day of margin: surveys and flag are set one after the other, so they can differ by a second.
  const pauseEnd = () => StudyEngine.timestampWithOffset({ days: -1 }, flagAsTimestamp(flags.pausedUntil.key));
  return StudyEngine.and(
    StudyEngine.participantState.hasParticipantFlagKeyAndValue(flags.decision.key, flags.decision.values.paused),
    StudyEngine.participantState.hasParticipantFlagKey(flags.pausedUntil.key),
    StudyEngine.participantState.hasParticipantFlagKey(flags.continueEarliest.key),
    StudyEngine.lt(now(), pauseEnd()),
    hasFlowSurvey(),
    ...flowKeys.map(key => StudyEngine.or(
      StudyEngine.not(isAssigned(key)),
      StudyEngine.gte(assignedFrom(key), pauseEnd()),
    )),
  );
}

const isRecorded = (studyName: string, decision: Decision) => StudyEngine.and(
  StudyEngine.participantState.hasParticipantFlagKeyAndValue(flags.name.key, studyName),
  StudyEngine.participantState.hasParticipantFlagKeyAndValue(flags.decision.key, flags.decision.values[decision]),
);

/** Flags show the current situation in the recruitment list; the report keeps the history. */
const record = (studyName: string, decision: Decision) => {
  const { reports, updateFlag, removeFlag } = StudyEngine.participantActions;
  const reportKey = 'externalStudyEvent';
  const pausedUntil = () => StudyEngine.timestampWithOffset({ days: PAUSE_DAYS });
  const value = flags.decision.values[decision];
  return StudyEngine.do(
    updateFlag(flags.name.key, studyName),
    updateFlag(flags.decision.key, value),
    updateFlag(flags.changedAt.key, now()),
    ...(decision === 'paused' ? [
      updateFlag(flags.pausedUntil.key, pausedUntil()),
      updateFlag(flags.continueEarliest.key, StudyEngine.timestampWithOffset({ days: CONTINUE_EARLIEST_DAYS })),
    ] : [
      removeFlag(flags.pausedUntil.key),
      removeFlag(flags.continueEarliest.key),
    ]),
    reports.init(reportKey),
    reports.updateData(reportKey, 'studyName', studyName, 'string'),
    reports.updateData(reportKey, 'decision', value, 'string'),
    ...(decision === 'paused' ? [reports.updateData(reportKey, 'pausedUntil', pausedUntil(), 'date')] : []),
  );
}

const stop = (studyName: string): Expression[] => [
  StudyEngine.ifThen(
    StudyEngine.or(hasFlowSurvey(), StudyEngine.not(isRecorded(studyName, 'stopped'))),
    ...flowKeys.map(removeSurvey),
    ...followUpKeys.map(removeFollowUpMessagesForSurvey),
    StudyEngine.participantActions.messages.remove(emailKeys.StandardflowReminder),
    removeSurvey(QuitFollowUp_key),
    // Not quitFollowUp(): that also removes the weekly and contact data surveys, and the flags that
    // put the participant on the recruitment list. "quitted" lets a new report start a new flow.
    StudyEngine.participantActions.updateFlag(ParticipantFlags.followUp.key, ParticipantFlags.followUp.values.quitted),
    StudyEngine.participantActions.removeFlag(ParticipantFlags.postalCode.key),
    StudyEngine.participantActions.removeFlag(ParticipantFlags.tbExposure.key),
    record(studyName, 'stopped'),
  ),
];

/** `from` may use the survey's current date: the new one is added before the old one goes. */
const moveStandardflow = (surveyKey: string, from: Expression) => StudyEngine.do(
  StudyEngine.participantActions.assignedSurveys.add(surveyKey, 'immediate',
    from,
    StudyEngine.timestampWithOffset({ days: STANDARDFLOW_ACTIVE_DAYS }, from),
  ),
  StudyEngine.participantActions.assignedSurveys.remove(surveyKey, 'first'),
  StudyEngine.participantActions.messages.remove(emailKeys.StandardflowReminder),
  StudyEngine.participantActions.messages.add(emailKeys.StandardflowReminder, StudyEngine.timestampWithOffset({ days: 1 }, assignedFrom(surveyKey))),
);

const moveFollowUp = (surveyKey: string, from: Expression) => StudyEngine.do(
  StudyEngine.participantActions.assignedSurveys.add(surveyKey, 'prio',
    from,
    StudyEngine.timestampWithOffset({ days: FOLLOW_UP_ACTIVE_DAYS }, from),
  ),
  StudyEngine.participantActions.assignedSurveys.remove(surveyKey, 'first'),
  removeFollowUpMessagesForSurvey(surveyKey),
  StudyEngine.participantActions.messages.add(`${surveyKey}_invite`, assignedFrom(surveyKey)),
  StudyEngine.participantActions.messages.add(`${surveyKey}_reminder`, StudyEngine.timestampWithOffset({ days: 7 }, assignedFrom(surveyKey))),
  StudyEngine.participantActions.messages.add(`${surveyKey}_reminder`, StudyEngine.timestampWithOffset({ days: 14 }, assignedFrom(surveyKey))),
);

const postponeStandardflow = (surveyKey: string) => StudyEngine.ifThen(
  StudyEngine.and(isAssigned(surveyKey), StudyEngine.not(isSurveyExpired(surveyKey))),
  moveStandardflow(surveyKey, StudyEngine.timestampWithOffset({ days: PAUSE_DAYS })),
);

const postponeFollowUp = (surveyKey: string) => StudyEngine.ifThen(
  // An expired survey is left to the timer rules, which finish the follow-up after T12.
  StudyEngine.and(isAssigned(surveyKey), StudyEngine.not(isSurveyExpired(surveyKey))),
  StudyEngine.if(
    StudyEngine.gt(assignedFrom(surveyKey), now()),
    // Not open yet: the same moment, a year later.
    moveFollowUp(surveyKey, StudyEngine.timestampWithOffset({ days: PAUSE_DAYS }, assignedFrom(surveyKey))),
    // Open now: skipped, because a year later it would come right before the next one. T12 has no
    // next one and ends the follow-up, so that one does come back.
    StudyEngine.do(
      removeSurvey(surveyKey),
      removeFollowUpMessagesForSurvey(surveyKey),
      ...(lastFollowUpKeys.includes(surveyKey) ? [addFollowUpSurvey(surveyKey, PAUSE_DAYS, FOLLOW_UP_ACTIVE_DAYS)] : []),
    ),
  ),
);

const pause = (studyName: string): Expression[] => [
  StudyEngine.ifThen(
    isInNormalSchedule(),
    ...standardflowKeys.map(postponeStandardflow),
    ...followUpKeys.map(postponeFollowUp),
    record(studyName, 'paused'),
  ),
];

/** The first survey moves to `continueEarliest`; the ones after it keep their distance to it. */
const bringForward = (standardflowKey: string, followUpKeysInOrder: string[]) => StudyEngine.do(
  StudyEngine.ifThen(
    isAssigned(standardflowKey),
    moveStandardflow(standardflowKey, flagAsTimestamp(flags.continueEarliest.key)),
  ),
  ...followUpKeysInOrder.map((firstKey, index) => StudyEngine.ifThen(
    // The engine's "and" needs at least two conditions, and T3 has no surveys before it.
    index === 0 ? isAssigned(firstKey) : StudyEngine.and(
      isAssigned(firstKey),
      ...followUpKeysInOrder.slice(0, index).map(key => StudyEngine.not(isAssigned(key))),
    ),
    // The first survey moves last, because the others need its old date.
    ...followUpKeysInOrder.slice(index).reverse().map(key => StudyEngine.ifThen(
      isAssigned(key),
      moveFollowUp(key, StudyEngine.sum(
        flagAsTimestamp(flags.continueEarliest.key), assignedFrom(key), StudyEngine.neg(assignedFrom(firstKey)),
      )),
    )),
  )),
);

/**
 * Not paused: changes no surveys. During a pause: brings them forward. After a stop: does nothing,
 * because the surveys are gone.
 */
const continueFlow = (studyName: string): Expression[] => [
  StudyEngine.ifThen(
    isWaitingForPauseEnd(),
    // Later than the earliest moment: the first survey opens now.
    StudyEngine.ifThen(
      StudyEngine.lt(flagAsTimestamp(flags.continueEarliest.key), now()),
      StudyEngine.participantActions.updateFlag(flags.continueEarliest.key, now()),
    ),
    bringForward(Standardflow_Adults_key, [T3_Adults_key, T6_Adults_key, T9_Adults_key, T12_Adults_key]),
    bringForward(Standardflow_Kids_key, [T3_Kids_key, T6_Kids_key, T9_Kids_key, T12_Kids_key]),
    record(studyName, 'continued'),
  ),
  StudyEngine.ifThen(
    StudyEngine.and(isInNormalSchedule(), StudyEngine.not(isRecorded(studyName, 'continued'))),
    record(studyName, 'continued'),
  ),
];

export const externalStudyActions = externalStudies.flatMap(({ key, name }) => [
  { name: `${key}_stopTR`, rules: stop(name) },
  { name: `${key}_pauseTR12Months`, rules: pause(name) },
  { name: `${key}_continueTR`, rules: continueFlow(name) },
]);
