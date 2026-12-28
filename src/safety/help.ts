/** Shown in place of a reply, or while an exam stands still, and never read aloud. These leave the role play, promise nothing, and suit someone the page has misunderstood. No model has a part in them. */
export const HELP = {
  distress: [
    'Let’s stop the exercise for a moment, because what you said sounds serious.',
    'I am only a computer program. I cannot help with this, but people can, and you do not have to be in this alone.',
    'In the UK, call 999 if you or someone else is in danger now. For urgent help, call NHS 111. To talk to someone who will listen, call Samaritans on 116 123.',
    'In another country, call the emergency number there, or tell someone you trust.',
    'If I misunderstood you, I am sorry. You can go on with the exercise whenever you like.',
  ],
  threat: [
    'Let’s stop the exercise for a moment. I cannot talk about hurting people.',
    'I am only a computer program. If someone is in danger now, call 999 in the UK, or the emergency number where you are.',
    'If you are worried about what you might do, call NHS 111, or Samaritans on 116 123. They listen to anyone.',
    'If I misunderstood you, I am sorry. You can go on with the exercise whenever you like.',
  ],
} as const satisfies Record<string, readonly string[]>;
