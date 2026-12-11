// Starlight route middleware: generated reference pages have no source file in this repository,
// so they get no "Edit page" link (it would lead to a 404).
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';

const GENERATED = /^reference\/(js\/|rust\/[^/]+\/|wit\/(?!index$))/;

export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  if (GENERATED.test(route.id)) route.editUrl = undefined;
});
