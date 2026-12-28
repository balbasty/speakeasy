import examples from '../../../content/understand/gese-7.json';

/** The invented situations get the examples of a real one, so that a real clip can be understood in them: fake thing 1 is what the first reply of “dog” is about, and so on. */
const { dog } = examples.tasks, named = (task: string) => ({ ...dog, replies: Object.fromEntries(Object.values(dog.replies).slice(0, 5).map((list, i) => [`${task}-reply-${i + 1}`, list])) });
export default { ...examples, tasks: { 'task-1': named('task-1'), 'task-2': named('task-2') } };
