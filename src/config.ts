/** Where the model files come from. Change these two (and nothing else) to serve them from another place, such as this site. */
export const MODEL_HOST = 'https://huggingface.co/';
export const MODEL_PATH = '{model}/resolve/{revision}/';
/** The model host sends large files from these addresses, so the page has to allow them too. */
export const MODEL_FILE_HOSTS = ['https://*.hf.co'];

/** Browser storage is shared with other apps on the same address, so every name starts with this. */
export const PREFIX = 'speakeasy-trial:';
export const MODEL_CACHE = `${PREFIX}models`;
/** Models that understand the learner. Not shared with the speech model trial, whose “delete” button would empty it. */
export const EXAMINER_CACHE = 'speakeasy:models';
/** The two large models that make their own replies, in parts. */
export const CHAT_CACHE = 'speakeasy:chat-models';
