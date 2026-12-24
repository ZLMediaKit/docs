import { defineRouteMiddleware } from "@astrojs/starlight/route-data";

/**
 * Cloudflare Pages serves `name.html` at `/name` and redirects the longer
 * address, so the addresses given to search engines must be the short ones.
 */
export const onRequest = defineRouteMiddleware(({ locals, site }) => {
  for (const { attrs } of locals.starlightRoute.head)
    for (const name of ["href", "content"]) {
      const value = attrs?.[name];
      if (typeof value === "string" && value.startsWith(site!.origin))
        attrs![name] = new URL(value.replace(/(\/index)?\.html$/, "")).href;
    }
});
