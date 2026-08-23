export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Redirect www → apex
    if (url.hostname === "www.pinpoint-diagnostics.com") {
      url.hostname = "pinpoint-diagnostics.com";
      return Response.redirect(url.toString(), 308);
    }

    // Allow Web3Forms POST passthrough
    if (request.method === "POST") {
      return fetch(request);
    }

    // Serve static assets from /public
    return env.ASSETS.fetch(request);
  }
};
