export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // --- 1. Redirect www → apex
    if (url.hostname === "www.pinpoint-diagnostics.com") {
      url.hostname = "pinpoint-diagnostics.com";
      return Response.redirect(url.toString(), 308);
    }

    // --- 2. Allow Web3Forms POST passthrough
    if (request.method === "POST") {
      return fetch(request);
    }

    // --- 3. Serve static assets from /public
    return env.ASSETS.fetch(request);
  }
};
