// 静的アセット配信の薄い Worker。HTML・CSS・JS はすべて dist/ のアセットとして返す。
export default {
  async fetch(request, env) {
    if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
      return new Response('assets binding missing', { status: 500 });
    }
    return env.ASSETS.fetch(request);
  },
};
