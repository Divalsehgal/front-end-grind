import type { Topic } from '../../types';

export const fastifyTopic: Topic = {
  slug: 'fastify',
  title: 'Fastify',
  questions: [
    {
      kind: 'flashcard',
      id: 'nd-f3',
      title: 'Fastify vs Express: why is Fastify faster?',
      front: 'An interviewer asks: "Why is Fastify faster than Express?" Give the concrete reasons.',
      back: `- **Compiled serialization:** a route's response schema is compiled by \`fast-json-stringify\` into a dedicated serializer, much faster than generic \`JSON.stringify\`.
- **Compiled validation:** request schemas are compiled once by Ajv at startup, not interpreted per request.
- **Radix-tree router** (\`find-my-way\`): lookup cost depends on the URL length, not on how many routes you registered.
- **Hooks instead of a middleware chain:** each lifecycle step runs only the hooks registered for it, with no \`next()\` stack to walk.
- **Pino logger:** structured JSON logging with very low overhead, built in.

Express is not "slow" for most apps; the gap matters on hot JSON APIs. Fastify's other selling point is structure: encapsulated plugins and schemas that double as documentation.`,
    },
    {
      kind: 'order',
      id: 'nd-o2',
      title: 'Fastify request lifecycle hooks',
      prompt: 'Order the Fastify lifecycle hooks a request passes through, from arrival to after the response is sent.',
      items: ['onRequest', 'preParsing', 'preValidation', 'preHandler', 'handler (your route)', 'preSerialization', 'onSend', 'onResponse'],
      why: 'onRequest runs before the body is parsed (good for auth that only needs headers); preParsing can transform the raw stream; the body is then parsed, preValidation runs, then schema validation, then preHandler (the usual place for auth that needs the body). After your handler, preSerialization sees the payload object, onSend sees the serialized string or buffer, and onResponse runs once the response has been sent (metrics, logging). onError runs instead when something throws.',
    },
    {
      kind: 'quiz',
      id: 'nd-q7',
      title: 'Fastify response schema',
      prompt:
        'A Fastify route declares `response: { 200: schema }` where the schema lists only `id` and `name`. The handler returns a user object that also has `passwordHash`. What does the client get?',
      options: [
        'Only id and name: the compiled serializer drops passwordHash',
        'All three fields: response schemas are only documentation',
        'A 500 error, because the payload does not match the schema',
        'All three fields, plus a warning in the server log',
      ],
      answer: 0,
      why: 'Fastify compiles the response schema into a serializer with `fast-json-stringify`, and that serializer only writes the properties the schema declares. That makes it faster and stops internal fields from leaking. **Not documentation only:** the schema drives serialization. **Not a 500:** extra properties are skipped, not rejected. **Not a warning:** nothing is logged; the field just never reaches the wire.',
    },
    {
      kind: 'quiz',
      id: 'nd-q8',
      title: 'Fastify body validation fails',
      prompt: "A POST route has a `body` JSON schema with `required: ['email']`. A client sends `{}`. What happens by default?",
      options: [
        'Fastify replies 400 and the handler never runs',
        'The handler runs and request.body is {}',
        'Fastify replies 422 and the handler never runs',
        'The handler runs with request.validationError set',
      ],
      answer: 0,
      why: "Validation happens after preValidation and before preHandler; on failure Fastify answers 400 Bad Request with Ajv's error message and skips the handler. **Not the handler with {}:** that is what happens with no schema at all. **Not 422:** Fastify uses 400 by default (you can change it in a custom error handler). **Not request.validationError:** that only exists if the route sets `attachValidation: true`.",
    },
    {
      kind: 'quiz',
      id: 'nd-q9',
      title: 'Fastify plugin encapsulation',
      prompt:
        "You call `fastify.register(async (app) => { app.decorate('db', pool) })`. Can a route registered on the root instance, outside that plugin, use `fastify.db`?",
      options: [
        'No: it stays inside the plugin unless wrapped with fastify-plugin',
        'Yes: decorators are always global to the Fastify instance',
        'Yes, but only after the server has started listening',
        'No: decorators can only be read from inside hooks',
      ],
      answer: 0,
      why: 'Each `register` creates a child context; decorators, hooks and routes added inside are visible to that plugin and its children, never to the parent or siblings. Wrapping the plugin with `fastify-plugin` (fp) skips that encapsulation, which is how shared things like a DB pool are exposed. **Not always global:** that is the point of encapsulation. **Not after listen:** timing does not change scope. **Not only in hooks:** routes and hooks inside the plugin read it the same way.',
    },
    {
      kind: 'quiz',
      id: 'nd-q10',
      title: 'Fastify async handler with reply.send',
      prompt:
        'An `async` Fastify handler calls `reply.send(data)` inside a callback (say, a stream event) instead of returning a value. What should the handler do?',
      options: [
        'Return reply, so Fastify waits for the send instead of the promise result',
        'Return undefined, so Fastify knows the handler is finished',
        'Return data as well, so both paths send the same body',
        'Call reply.end() as soon as the callback is registered',
      ],
      answer: 0,
      why: "In an async handler Fastify sends whatever the promise resolves to. If you send through `reply.send` later, `return reply` (or `await reply`) tells Fastify the reply is handled there. **Not undefined:** Fastify treats a resolved undefined as a mistake and logs an error, and the request can end up with the wrong response. **Not returning data too:** sending twice causes a 'Reply was already sent' error. **Not reply.end():** that is not part of Fastify's reply API.",
    },
    {
      kind: 'quiz',
      id: 'nd-q11',
      title: 'Testing a Fastify route',
      prompt: 'What is the usual way to test a Fastify route in a unit or integration test?',
      options: [
        'app.inject(): a fake request through the full lifecycle, no socket',
        'Start the server on a random port and call it with fetch',
        'Call the route handler function directly with a mock request',
        'Mock the router so the test can hit the handler by name',
      ],
      answer: 0,
      why: '`app.inject()` (built on light-my-request) runs the request through routing, hooks, validation, the handler and serialization, with no network, so tests are fast and need no port. **Not a real port:** that works but is slower and can clash in parallel runs. **Not calling the handler directly:** it skips hooks, validation and serialization, which is where many bugs live. **Not mocking the router:** then you are no longer testing the real route.',
    },
    {
      kind: 'quiz',
      id: 'nd-q12',
      title: 'Fastify request decorators',
      prompt: 'You want every request to carry a `user` object set by an auth hook. Which setup is right?',
      options: [
        "decorateRequest('user', null), then set request.user in an onRequest hook",
        "decorateRequest('user', {}), then fill in its fields in an onRequest hook",
        'Set request.user in the hook with no decorateRequest call at all',
        "decorate('user', null) on the instance, then assign it in each hook",
      ],
      answer: 0,
      why: "Declaring the property with `decorateRequest` and a primitive initial value keeps every request object the same shape (fast for V8), and the hook gives each request its own value. **Not `{}`:** one object would be shared by every request, leaking one user's data into another's; recent Fastify versions reject reference types here. **Not skipping decorateRequest:** adding a property after creation changes the object's shape and slows things down. **Not the instance decorator:** that is one value for the whole server, not per request.",
    },
  ],
};
