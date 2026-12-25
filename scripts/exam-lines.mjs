/** Every line the examiner speaks, in the order of the exam. */
export function linesOf(exam) {
  return [
    ...exam.greeting,
    ...exam.closing,
    ...exam.topic.interruptions,
    ...exam.interactive.tasks.flatMap((t) => [t.prompt, ...t.replies.map((r) => r.line), ...t.other]),
    ...exam.conversation.areas.flatMap((a) => a.questions.flatMap((q) => [q.ask, ...q.followUps, q.back])),
  ];
}
