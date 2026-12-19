// YOUR PART: write these tests while you implement src/services/escalation.js
// (ideally with Code0). The spec is at the top of that file.
// Replace each test.todo with a real test, using the helpers in ./setup.js.

describe('escalation', () => {
  test.todo('an unacknowledged critical incident escalates after 5 minutes');
  test.todo('an acknowledged incident is never escalated');
  test.todo('a low severity incident is never escalated');
  test.todo('escalation stops at the top of the chain (MAX_LEVEL)');
  test.todo('running the check twice does not escalate the same incident twice');
  test.todo('every escalation adds an ESCALATED entry to the timeline');
});
